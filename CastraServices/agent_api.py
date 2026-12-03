"""Agent endpoints for Content Generation & Meta Ads insights across workspace roles."""

import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from Agents.lang_nemotron_super import run_agent

from .content_policy import enforce
from .permissions import request_auth, require_workspace_roles
from .supabase_client import SupabaseAPIError, user_client
from .views import error_response


@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager", "member")
def content_gen_agent(request):
    if len(request.body) > 65536:
        return error_response("PAYLOAD_TOO_LARGE", "Payload must be under 64 KB.", 413)

    try:
        body = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return error_response("INVALID_JSON", "Request body must contain valid JSON.", 400)

    if not isinstance(body, dict):
        return error_response("VALIDATION_ERROR", "JSON object is required.", 400)

    message = str(body.get("message") or "").strip()
    if not message or len(message) > 2000:
        return error_response(
            "VALIDATION_ERROR",
            "Vui lòng nhập yêu cầu hợp lệ (1–2000 ký tự).",
            400,
        )

    channel = str(body.get("channel") or "").strip()
    tone = str(body.get("tone") or "").strip()
    campaign_name = str(body.get("campaign_name") or "").strip()

    raw_target_chars = (
        body.get("target_chars") if body.get("target_chars") is not None else body.get("max_chars")
    )
    target_chars = None
    if raw_target_chars is not None and str(raw_target_chars).strip() != "":
        try:
            target_chars = int(raw_target_chars)
        except (TypeError, ValueError):
            return error_response(
                "VALIDATION_ERROR",
                "Số lượng ký tự phải là số nguyên hợp lệ (50–4000).",
                400,
            )
        if not 50 <= target_chars <= 4000:
            return error_response(
                "VALIDATION_ERROR",
                "Số lượng ký tự yêu cầu phải nằm trong khoảng 50 đến 4000 ký tự.",
                400,
            )

    try:
        days_back = int(body.get("days_back") or 7)
    except (TypeError, ValueError):
        days_back = 7
    days_back = max(1, min(days_back, 90))

    auth_ctx = request_auth(request)
    context_hints = []
    if channel:
        context_hints.append(f"Kênh mục tiêu: {channel}")
    if tone:
        context_hints.append(f"Giọng điệu: {tone}")
    if campaign_name:
        context_hints.append(f"Chiến dịch/Doanh nghiệp: {campaign_name}")

    full_message = f"{message}\n({'; '.join(context_hints)})" if context_hints else message

    try:
        client = user_client(auth_ctx.access_token)
        enforce(
            client,
            auth_ctx.workspace_id,
            {"message": message, "tone": tone, "campaign_name": campaign_name},
        )
        result = run_agent(full_message, days_back=days_back, target_chars=target_chars)
        enforce(client, auth_ctx.workspace_id, {"body": result.get("reply", "")})
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status, details=exc.details)
    except Exception:
        return error_response(
            "AGENT_UNAVAILABLE",
            "Không thể kết nối AI Agent lúc này.",
            503,
        )

    return JsonResponse(
        {
            "status": "success",
            "role": auth_ctx.role,
            "workspace_id": str(auth_ctx.workspace_id),
            "reply": result.get("reply", ""),
            "char_count": result.get("char_count", len(result.get("reply", ""))),
            "target_chars": result.get("target_chars"),
            "max_chars": result.get("max_chars"),
            "model": result.get("model"),
            "meta_context": {
                "api_status": result.get("api_status", False),
                "account_id": result.get("account_id"),
                "metrics_count": result.get("metrics_count", 0),
                "ads_count": result.get("ads_count", 0),
                "media_count": result.get("media_count", 0),
            },
        },
        status=200,
    )
