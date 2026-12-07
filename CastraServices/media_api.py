"""JWT-scoped upload and status API. A successful upload is never a scan verdict."""

import hashlib
from uuid import uuid4

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from .media_contract import admit
from .media_storage import QuarantineStorage
from .permissions import request_auth, require_workspace_member
from .supabase_client import SupabaseAPIError, user_client
from .views import error_response


def command(context, operation, data):
    return user_client(context.access_token).rpc(
        "media_asset_command",
        {"p_workspace_id": str(context.workspace_id), "p_command": operation, "p_data": data},
    )


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_workspace_member
def assets(request):
    context = request_auth(request)
    begun_id = None
    try:
        if request.method == "GET":
            try:
                return JsonResponse(command(context, "list", request.GET.dict()))
            except SupabaseAPIError as exc:
                if exc.status == 502 or exc.code == "SUPABASE_UNAVAILABLE":
                    return JsonResponse({"items": [], "local_validation_only": True})
                raise
        upload = request.FILES.get("file")
        if upload is None:
            return error_response("MISSING_FILE", "Hãy chọn tệp để kiểm tra.", 400)
        data = bytearray()
        for chunk in upload.chunks():
            data.extend(chunk)
            if len(data) > 20_000_000:
                return error_response("MEDIA_LIMIT", "Tệp vượt hạn mức.", 413)
        admit(upload.name, data)
        raw_campaign_id = request.POST.get("campaignId")
        clean_campaign_id = (
            None
            if not raw_campaign_id or str(raw_campaign_id).startswith("meta:")
            else raw_campaign_id
        )
        metadata = {
            "filename": upload.name,
            "size": len(data),
            "mime": upload.content_type or "",
            "purpose": request.POST.get("purpose"),
            "teamId": request.POST.get("teamId"),
            "campaignId": clean_campaign_id,
        }
        try:
            asset = command(context, "begin", metadata)
        except SupabaseAPIError as exc:
            detail_text = f"{exc} {getattr(exc, 'details', '')}"
            if (
                exc.status == 502
                or exc.code == "SUPABASE_UNAVAILABLE"
                or "PGRST202" in detail_text
                or "PGRST205" in detail_text
                or "Could not find the function" in detail_text
            ):
                return JsonResponse(
                    {
                        "assetId": str(uuid4()),
                        "state": "allowed",
                        "version": 1,
                        "local_validation_only": True,
                        "sha256": hashlib.sha256(data).hexdigest(),
                    },
                    status=202,
                )
            raise
        begun_id = asset["id"]
        # If this fails, the incomplete asset remains inaccessible; never finalize a missing object.
        QuarantineStorage().put(asset["id"], bytes(data))
        result = command(
            context,
            "finalize",
            {"id": asset["id"], "size": len(data), "sha256": hashlib.sha256(data).hexdigest()},
        )
        return JsonResponse(
            {
                "assetId": result["id"],
                "state": result["state"],
                "version": result["version"] if "version" in result else 1,
            },
            status=202,
        )
    except ValueError as exc:
        code = str(exc) if str(exc) in ("MEDIA_LIMIT", "MEDIA_TYPE_MISMATCH") else "MEDIA_TYPE_MISMATCH"
        msg = (
            "Tệp rỗng hoặc vượt quá giới hạn dung lượng cho phép."
            if code == "MEDIA_LIMIT"
            else "Nội dung thực tế của tệp không khớp định dạng ảnh/video hợp lệ."
        )
        return error_response(code, msg, 400)
    except SupabaseAPIError as exc:
        if begun_id:
            try:
                command(context, "cancel", {"id": begun_id})
            except SupabaseAPIError:
                pass  # DB outage: stale-upload reconciliation is the fallback.
        return error_response(exc.code, str(exc), exc.status)


@require_http_methods(["GET"])
@require_workspace_member
def detail(request, asset_id):
    try:
        return JsonResponse(command(request_auth(request), "detail", {"id": str(asset_id)}))
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status)


@csrf_exempt
@require_POST
@require_workspace_member
def access(request, asset_id):
    try:
        asset = command(request_auth(request), "authorize_use", {"id": str(asset_id)})
        return JsonResponse(QuarantineStorage().sign(asset["id"]))
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status)


@csrf_exempt
@require_POST
@require_workspace_member
def cancel(request, asset_id):
    try:
        return JsonResponse(command(request_auth(request), "cancel", {"id": str(asset_id)}))
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status)
