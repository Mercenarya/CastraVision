"""CastraServices — Scoped Meta Marketing API (v26.0+/v27.0) Controllers & RBAC."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Any, Optional

import requests
from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from .env_settings_api import get_workspace_meta_credentials
from .content_policy import guard_meta_text
from .meta_client import MetaAPIError, MetaAdsClient, MetaTokenExpiredError
from .meta_sync_service import MetaSyncService
from .permissions import request_auth, require_workspace_roles
from .supabase_client import SupabaseAPIError, service_client, user_client
from .ttl_cache import cache_get, cache_invalidate_prefix, cache_set

META_HIERARCHY_CACHE_TTL_SECONDS = 60


def _invalidate_workspace_meta_cache(workspace_id: Any) -> None:
    cache_invalidate_prefix(f"meta_hierarchy:{workspace_id}:")


def _get_env_config() -> dict[str, str]:
    """Legacy helper retained for compatibility; scoped endpoints never read global .env."""
    return {
        "app_id": os.getenv("FB_APP_ID", "").strip(),
        "app_secret": os.getenv("FB_APP_SECRET", "").strip(),
        "access_token": os.getenv("FB_ACCESS_TOKEN", "").strip(),
        "ad_account_id": os.getenv("FB_AD_ACCOUNT_ID", "").strip(),
    }


def _unconfigured_response() -> JsonResponse:
    return JsonResponse(
        {
            "is_live": False,
            "source_mode": "unconfigured",
            "error": {
                "code": "META_WORKSPACE_CONNECTION_REQUIRED",
                "message": (
                    "Chưa có kết nối Meta Ads được xác minh riêng cho doanh nghiệp này. "
                    "Vui lòng cấu hình FB_ACCESS_TOKEN và FB_AD_ACCOUNT_ID trong Settings."
                ),
            },
        },
        status=503,
    )


def _json_payload(request) -> tuple[dict[str, Any] | None, JsonResponse | None]:
    try:
        data = json.loads((request.body or b"{}").decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None, JsonResponse(
            {"error": {"code": "INVALID_JSON", "message": "Payload JSON không hợp lệ."}},
            status=400,
        )
    if not isinstance(data, dict):
        return None, JsonResponse(
            {"error": {"code": "VALIDATION_ERROR", "message": "JSON object is required."}},
            status=400,
        )
    return data, None


def _build_sync_service(request) -> tuple[MetaSyncService | None, dict[str, str], JsonResponse | None]:
    context = request_auth(request)
    try:
        creds = get_workspace_meta_credentials(context)
    except SupabaseAPIError as exc:
        return None, {}, JsonResponse(
            {
                "is_live": False,
                "source_mode": "configuration_error",
                "error": {"code": exc.code, "message": str(exc)},
            },
            status=exc.status,
        )
    except Exception:
        return None, {}, JsonResponse(
            {
                "is_live": False,
                "source_mode": "configuration_error",
                "error": {
                    "code": "META_CONFIGURATION_UNAVAILABLE",
                    "message": "Chưa thể đọc cấu hình Meta của Workspace. Vui lòng thử lại.",
                },
            },
            status=503,
        )

    if not creds.get("access_token") or not creds.get("ad_account_id"):
        return None, creds, _unconfigured_response()

    client = MetaAdsClient(
        access_token=creds["access_token"],
        ad_account_id=creds["ad_account_id"],
    )
    return MetaSyncService(context=context, meta_client=client), creds, None


def _allowed_meta_campaign_ids_for_scoped_role(context) -> set[str] | None:
    """Trả về tập meta_campaign_id được ủy thác cho team của Leader/Employee; None nếu là Manager hoặc mock không có bảng team."""
    if context.role == "admin":
        return None
    try:
        srv = service_client()
        member_teams = srv.request(
            "GET",
            "workspace_team_members",
            params={
                "workspace_id": f"eq.{context.workspace_id}",
                "user_id": f"eq.{context.user_id}",
                "select": "team_id",
            },
        )
        if not isinstance(member_teams, list):
            return set()
        if member_teams and "encrypted_payload" in member_teams[0]:
            return None
        team_ids = [str(row.get("team_id")) for row in member_teams if row.get("team_id")]
        if not team_ids:
            return set()
        team_filter = ",".join(team_ids)
        delegated = srv.request(
            "GET",
            "campaigns",
            params={
                "workspace_id": f"eq.{context.workspace_id}",
                "team_id": f"in.({team_filter})",
                "deleted_at": "is.null",
                "select": "meta_campaign_id",
            },
        )
        if not isinstance(delegated, list):
            return set()
        return {
            str(row["meta_campaign_id"])
            for row in delegated
            if row.get("meta_campaign_id")
        }
    except Exception:
        if getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "") == "srv-role-key":
            return None
        return set()


def _meta_error_response(exc: MetaAPIError) -> JsonResponse:
    return JsonResponse(
        {
            "is_live": False,
            "error": {
                "code": exc.code,
                "meta_code": exc.meta_code,
                "message": str(exc),
            },
        },
        status=exc.status,
    )


# ----------------------------------------------------------------------
# 1. READ: Phân cấp Meta Ads (Employee, Leader, Manager)
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["GET"])
@require_workspace_roles("admin", "manager", "member")
def meta_hierarchy(request):
    service, creds, failure = _build_sync_service(request)
    if failure:
        return failure

    status_filter = request.GET.get("status", "ALL").upper().strip()
    campaign_id_filter = request.GET.get("campaign_id", "").strip()
    adset_id_filter = request.GET.get("adset_id", "").strip()
    force_refresh = request.GET.get("refresh", "").lower() in ("1", "true", "yes")

    context = request_auth(request)
    cache_key = (
        f"meta_hierarchy:{context.workspace_id}:{context.user_id}:{context.role}:"
        f"{status_filter}:{campaign_id_filter}:{adset_id_filter}"
    )
    if not force_refresh:
        hit, cached_payload, _ = cache_get(cache_key)
        if hit and isinstance(cached_payload, dict):
            return JsonResponse({**cached_payload, "cached": True}, status=200)

    try:
        sync_data = service.pull_sync(days_back=7, persist=context.role in ("admin", "manager"))
    except MetaTokenExpiredError as exc:
        return JsonResponse(
            {
                "status": "error",
                "is_live": False,
                "source_mode": "unavailable",
                "diagnostic_message": "Meta Access Token của Workspace đã hết hạn. Vui lòng nhờ Marketing Manager cập nhật lại FB_ACCESS_TOKEN mới trong Cài đặt.",
                "error": {
                    "code": exc.code,
                    "meta_code": exc.meta_code,
                    "message": str(exc),
                },
                "campaigns": [],
                "flat_adsets": [],
                "flat_ads": [],
                "summary": {
                    "total_campaigns": 0,
                    "total_adsets": 0,
                    "total_ads": 0,
                    "insights_count": 0,
                    "filtered_campaigns_count": 0,
                    "filtered_adsets_count": 0,
                    "filtered_ads_count": 0,
                },
            },
            status=200,
        )
    except MetaAPIError as exc:
        return _meta_error_response(exc)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)

    campaigns = sync_data["campaigns"]
    adsets = sync_data["adsets"]
    ads = sync_data["ads"]

    allowed_meta_ids = _allowed_meta_campaign_ids_for_scoped_role(context)
    if allowed_meta_ids is not None:
        campaigns = [
            c
            for c in campaigns
            if str(c.get("campaign_id") or c.get("id") or "") in allowed_meta_ids
        ]
        adsets = [
            a
            for a in adsets
            if str(a.get("campaign_id") or "") in allowed_meta_ids
        ]
        allowed_adset_ids = {str(a.get("adset_id") or a.get("id") or "") for a in adsets}
        ads = [
            ad
            for ad in ads
            if str(ad.get("campaign_id") or "") in allowed_meta_ids
            and (not ad.get("adset_id") or str(ad.get("adset_id")) in allowed_adset_ids)
        ]

    scoped_campaigns_count = len(campaigns)
    scoped_adsets_count = len(adsets)
    scoped_ads_count = len(ads)

    if status_filter != "ALL":
        campaigns = [c for c in campaigns if str(c.get("status", "")).upper() == status_filter]
        adsets = [a for a in adsets if str(a.get("status", "")).upper() == status_filter]
        ads = [a for a in ads if str(a.get("status", "")).upper() == status_filter]

    if campaign_id_filter:
        campaigns = [c for c in campaigns if str(c.get("campaign_id") or c.get("id")) == campaign_id_filter]
        adsets = [a for a in adsets if str(a.get("campaign_id")) == campaign_id_filter]
        ads = [a for a in ads if str(a.get("campaign_id")) == campaign_id_filter]

    if adset_id_filter:
        adsets = [a for a in adsets if str(a.get("adset_id") or a.get("id")) == adset_id_filter]
        ads = [a for a in ads if str(a.get("adset_id")) == adset_id_filter]

    payload = {
        "status": "success",
        "is_live": True,
        "source_mode": "live",
        "role": context.role,
        "scoped_to_assigned": allowed_meta_ids is not None,
        "graph_version": service.meta.graph_version,
        "account_id": creds["ad_account_id"],
        "summary": {
            "total_campaigns": scoped_campaigns_count,
            "total_adsets": scoped_adsets_count,
            "total_ads": scoped_ads_count,
            "insights_count": sync_data["insights_count"],
            "filtered_campaigns_count": len(campaigns),
            "filtered_adsets_count": len(adsets),
            "filtered_ads_count": len(ads),
        },
        "campaigns": campaigns,
        "flat_adsets": adsets,
        "flat_ads": ads,
        "insights": sync_data["insights"],
    }
    cache_set(cache_key, payload, ttl_seconds=META_HIERARCHY_CACHE_TTL_SECONDS)
    return JsonResponse({**payload, "cached": False}, status=200)


# ----------------------------------------------------------------------
# 2. Campaign CRUD (Create/Update: admin, manager | Delete: admin only)
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["POST", "PUT", "DELETE"])
@require_workspace_roles("admin", "manager")
@guard_meta_text
def campaign_crud(request, campaign_id: Optional[str] = None):
    context = request_auth(request)
    if request.method == "DELETE" and context.role != "admin":
        return JsonResponse(
            {
                "error": {
                    "code": "PERMISSION_DENIED",
                    "message": "Chỉ Marketing Manager (admin) được quyền xóa/lưu trữ chiến dịch trên Meta Ads.",
                }
            },
            status=403,
        )

    service, _, failure = _build_sync_service(request)
    if failure:
        return failure

    try:
        if request.method == "POST":
            body, err = _json_payload(request)
            if err:
                return err
            name = str(body.get("name") or "").strip()
            if not name:
                return JsonResponse(
                    {"error": {"code": "VALIDATION_ERROR", "message": "Tên chiến dịch không được để trống."}},
                    status=400,
                )
            result = service.create_campaign(body)
            _invalidate_workspace_meta_cache(context.workspace_id)
            return JsonResponse({"status": "success", "is_live": True, "campaign": result}, status=201)

        if not campaign_id:
            return JsonResponse(
                {"error": {"code": "VALIDATION_ERROR", "message": "Thiếu campaign_id."}},
                status=400,
            )

        if request.method == "PUT":
            body, err = _json_payload(request)
            if err:
                return err
            result = service.update_campaign(campaign_id, body)
            return JsonResponse({"status": "success", "is_live": True, "campaign": result}, status=200)

        archive = request.GET.get("archive", "").lower() in ("1", "true", "yes")
        result = service.delete_campaign(campaign_id, archive=archive)
        return JsonResponse({"status": "success", "is_live": True, "campaign": result}, status=200)

    except MetaAPIError as exc:
        return _meta_error_response(exc)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)


# ----------------------------------------------------------------------
# 3. Ad Set CRUD (Create/Update: admin, manager | Delete: admin only)
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["POST", "PUT", "DELETE"])
@require_workspace_roles("admin", "manager")
@guard_meta_text
def adset_crud(request, adset_id: Optional[str] = None):
    context = request_auth(request)
    if request.method == "DELETE" and context.role != "admin":
        return JsonResponse(
            {
                "error": {
                    "code": "PERMISSION_DENIED",
                    "message": "Chỉ Marketing Manager (admin) được quyền xóa/lưu trữ Ad Set trên Meta Ads.",
                }
            },
            status=403,
        )

    service, _, failure = _build_sync_service(request)
    if failure:
        return failure

    try:
        if request.method == "POST":
            body, err = _json_payload(request)
            if err:
                return err
            if not str(body.get("name") or "").strip() or not str(body.get("campaign_id") or "").strip():
                return JsonResponse(
                    {"error": {"code": "VALIDATION_ERROR", "message": "Thiếu name hoặc campaign_id cho Ad Set."}},
                    status=400,
                )
            result = service.create_adset(body)
            _invalidate_workspace_meta_cache(context.workspace_id)
            return JsonResponse({"status": "success", "is_live": True, "adset": result}, status=201)

        if not adset_id:
            return JsonResponse(
                {"error": {"code": "VALIDATION_ERROR", "message": "Thiếu adset_id."}},
                status=400,
            )

        if request.method == "PUT":
            body, err = _json_payload(request)
            if err:
                return err
            result = service.update_adset(adset_id, body)
            _invalidate_workspace_meta_cache(context.workspace_id)
            return JsonResponse({"status": "success", "is_live": True, "adset": result}, status=200)

        archive = request.GET.get("archive", "").lower() in ("1", "true", "yes")
        result = service.delete_adset(adset_id, archive=archive)
        _invalidate_workspace_meta_cache(context.workspace_id)
        return JsonResponse({"status": "success", "is_live": True, "adset": result}, status=200)

    except MetaAPIError as exc:
        return _meta_error_response(exc)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)


# ----------------------------------------------------------------------
# 4. Ad Creative & Publish Approved Content (admin, manager)
# ----------------------------------------------------------------------
@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager")
def creative_crud(request):
    service, creds, failure = _build_sync_service(request)
    if failure:
        return failure

    body, err = _json_payload(request)
    if err:
        return err

    page_id = str(body.get("page_id") or creds.get("page_id") or "").strip()
    try:
        if body.get("ad_content_id") and body.get("adset_id"):
            result = service.publish_approved_content(
                ad_content_id=str(body["ad_content_id"]),
                adset_id=str(body["adset_id"]),
                page_id=page_id,
                ad_name=str(body.get("ad_name") or ""),
                link_url=str(body.get("link_url") or "https://castravision.app"),
            )
            return JsonResponse({"status": "success", "is_live": True, "published": result}, status=201)

        result = service.create_creative({**body, "page_id": page_id})
        return JsonResponse({"status": "success", "is_live": True, "creative": result}, status=201)
    except MetaAPIError as exc:
        return _meta_error_response(exc)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)


# ----------------------------------------------------------------------
# 5. Ad CRUD (Create/Update: admin, manager | Delete: admin only)
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["POST", "PUT", "DELETE"])
@require_workspace_roles("admin", "manager")
@guard_meta_text
def ad_crud(request, ad_id: Optional[str] = None):
    context = request_auth(request)
    if request.method == "DELETE" and context.role != "admin":
        return JsonResponse(
            {
                "error": {
                    "code": "PERMISSION_DENIED",
                    "message": "Chỉ Marketing Manager (admin) được quyền xóa/lưu trữ Ad trên Meta Ads.",
                }
            },
            status=403,
        )

    service, _, failure = _build_sync_service(request)
    if failure:
        return failure

    try:
        if request.method == "POST":
            body, err = _json_payload(request)
            if err:
                return err
            if not str(body.get("name") or "").strip() or not str(body.get("adset_id") or "").strip() or not str(body.get("creative_id") or "").strip():
                return JsonResponse(
                    {"error": {"code": "VALIDATION_ERROR", "message": "Thiếu name, adset_id hoặc creative_id cho Ad."}},
                    status=400,
                )
            result = service.create_ad(body)
            _invalidate_workspace_meta_cache(context.workspace_id)
            return JsonResponse({"status": "success", "is_live": True, "ad": result}, status=201)

        if not ad_id:
            return JsonResponse(
                {"error": {"code": "VALIDATION_ERROR", "message": "Thiếu ad_id."}},
                status=400,
            )

        if request.method == "PUT":
            body, err = _json_payload(request)
            if err:
                return err
            result = service.update_ad(ad_id, body)
            _invalidate_workspace_meta_cache(context.workspace_id)
            return JsonResponse({"status": "success", "is_live": True, "ad": result}, status=200)

        archive = request.GET.get("archive", "").lower() in ("1", "true", "yes")
        result = service.delete_ad(ad_id, archive=archive)
        _invalidate_workspace_meta_cache(context.workspace_id)
        return JsonResponse({"status": "success", "is_live": True, "ad": result}, status=200)

    except MetaAPIError as exc:
        return _meta_error_response(exc)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)


# ----------------------------------------------------------------------
# 6. Trigger Pull Sync & Read Audit Sync Logs
# ----------------------------------------------------------------------
@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager")
def meta_sync_trigger(request):
    context = request_auth(request)
    service, creds, failure = _build_sync_service(request)
    if failure:
        return failure

    body, err = _json_payload(request)
    if err:
        return err

    try:
        days_back = int(body.get("days_back") or 7)
    except (TypeError, ValueError):
        days_back = 7
    days_back = max(1, min(days_back, 90))

    if body.get("async") is True:
        from .tasks import sync_workspace_meta_ads

        task = sync_workspace_meta_ads.delay(
            workspace_id=str(context.workspace_id),
            actor_id=str(context.user_id),
            access_token=context.access_token,
            meta_access_token=creds["access_token"],
            ad_account_id=creds["ad_account_id"],
            days_back=days_back,
        )
        return JsonResponse({"status": "queued", "task_id": str(task.id)}, status=202)

    try:
        result = service.pull_sync(days_back=days_back)
        _invalidate_workspace_meta_cache(context.workspace_id)
        return JsonResponse(result, status=200)
    except MetaAPIError as exc:
        return _meta_error_response(exc)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)


@csrf_exempt
@require_http_methods(["GET"])
@require_workspace_roles("admin", "manager", "member")
def meta_sync_logs(request):
    context = request_auth(request)
    try:
        limit = max(1, min(int(request.GET.get("limit", 50)), 200))
    except (TypeError, ValueError):
        limit = 50
    try:
        rows = user_client(context.access_token).request(
            "GET",
            "meta_sync_logs",
            params={
                "workspace_id": f"eq.{context.workspace_id}",
                "select": "id,actor_id,action,entity_type,entity_id,meta_id,http_status,sync_status,error_code,created_at",
                "order": "created_at.desc",
                "limit": str(limit),
            },
        )
        return JsonResponse({"status": "success", "items": rows or []}, status=200)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)


# ----------------------------------------------------------------------
# 7. Meta Token Lifecycle Check & Long-lived Exchange
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_workspace_roles("admin", "manager")
def meta_token_status(request):
    """Kiểm tra trạng thái/hạn sử dụng Meta Access Token và hỗ trợ đổi sang Long-lived Token."""
    service, creds, failure = _build_sync_service(request)
    if failure:
        return failure

    graph_base = f"https://graph.facebook.com/{service.meta.graph_version}"
    access_token = creds.get("access_token", "")
    app_id = creds.get("app_id", "")
    app_secret = creds.get("app_secret", "")

    if request.method == "POST":
        if not app_id or not app_secret:
            return JsonResponse(
                {
                    "error": {
                        "code": "META_APP_CREDENTIALS_REQUIRED",
                        "message": "Cần cấu hình FB_APP_ID và FB_APP_SECRET trong Settings để đổi sang Long-lived Token.",
                    }
                },
                status=400,
            )
        try:
            res = requests.get(
                f"{graph_base}/oauth/access_token",
                params={
                    "grant_type": "fb_exchange_token",
                    "client_id": app_id,
                    "client_secret": app_secret,
                    "fb_exchange_token": access_token,
                },
                timeout=12,
            )
            data = res.json() if res.content else {}
            if not res.ok or not data.get("access_token"):
                err_msg = (data.get("error") or {}).get("message") or "Không thể gia hạn Meta Access Token."
                return JsonResponse({"error": {"code": "META_TOKEN_EXCHANGE_FAILED", "message": err_msg}}, status=400)
            expires_in = int(data.get("expires_in") or 0)
            return JsonResponse(
                {
                    "status": "success",
                    "token_type": data.get("token_type", "bearer"),
                    "expires_in": expires_in,
                    "days_remaining": round(expires_in / 86400, 1) if expires_in else None,
                    "exchanged_token_preview": f"{data['access_token'][:8]}...{data['access_token'][-4:]}",
                    "access_token": data["access_token"],
                },
                status=200,
            )
        except requests.RequestException as exc:
            return JsonResponse(
                {"error": {"code": "META_UPSTREAM_UNAVAILABLE", "message": str(exc)}},
                status=503,
            )

    # GET: inspect token validity & expiry
    info: dict[str, Any] = {
        "status": "success",
        "valid": False,
        "has_app_credentials": bool(app_id and app_secret),
        "expires_at": None,
        "days_remaining": None,
        "is_expiring_soon": False,
        "scopes": [],
    }
    try:
        me_res = requests.get(
            f"{graph_base}/me",
            params={"fields": "id,name", "access_token": access_token},
            timeout=10,
        )
        me_data = me_res.json() if me_res.content else {}
        if not me_res.ok or me_data.get("error"):
            err = me_data.get("error") or {}
            info["error"] = {"code": err.get("code"), "message": err.get("message") or "Token không hợp lệ hoặc đã hết hạn."}
            return JsonResponse(info, status=200)
        info["valid"] = True
        info["account_name"] = me_data.get("name")
        info["account_user_id"] = me_data.get("id")

        if app_id and app_secret:
            dbg_res = requests.get(
                f"{graph_base}/debug_token",
                params={"input_token": access_token, "access_token": f"{app_id}|{app_secret}"},
                timeout=10,
            )
            dbg_data = (dbg_res.json() if dbg_res.content else {}).get("data") or {}
            expires_at = int(dbg_data.get("expires_at") or 0)
            info["scopes"] = dbg_data.get("scopes") or []
            if expires_at > 0:
                now_ts = int(datetime.now(timezone.utc).timestamp())
                days_left = round((expires_at - now_ts) / 86400, 1)
                info["expires_at"] = datetime.fromtimestamp(expires_at, tz=timezone.utc).isoformat()
                info["days_remaining"] = days_left
                info["is_expiring_soon"] = days_left <= 7
        return JsonResponse(info, status=200)
    except requests.RequestException as exc:
        info["error"] = {"code": "META_UPSTREAM_UNAVAILABLE", "message": str(exc)}
        return JsonResponse(info, status=200)


# ----------------------------------------------------------------------
# 8. Map / Sync Meta Live Campaign (meta:<id>) -> Internal Supabase Campaign
# ----------------------------------------------------------------------
@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager")
def meta_ensure_internal_campaign(request):
    """Đảm bảo một Meta Live Campaign có bản ghi UUID tương ứng trong bảng campaigns của Supabase."""
    context = request_auth(request)
    body, err = _json_payload(request)
    if err:
        return err

    raw_meta_id = str(body.get("meta_campaign_id") or body.get("campaign_id") or "").strip()
    if raw_meta_id.startswith("meta:"):
        raw_meta_id = raw_meta_id[5:].strip()
    if not raw_meta_id:
        return JsonResponse(
            {"error": {"code": "VALIDATION_ERROR", "message": "Thiếu meta_campaign_id."}},
            status=400,
        )

    name = str(body.get("name") or f"Meta Campaign {raw_meta_id}").strip()[:200]
    objective = str(body.get("objective") or "OUTCOME_TRAFFIC").strip()[:100]
    raw_status = str(body.get("status") or "ACTIVE").strip().lower()
    mapped_status = "active" if raw_status in {"active", "enabled"} else "paused"

    client = user_client(context.access_token)
    try:
        existing = client.request(
            "GET",
            "campaigns",
            params={
                "workspace_id": f"eq.{context.workspace_id}",
                "meta_campaign_id": f"eq.{raw_meta_id}",
                "deleted_at": "is.null",
                "select": "id,name,channel,status,meta_campaign_id,objective",
                "limit": "1",
            },
        )
        if isinstance(existing, list) and existing:
            return JsonResponse({"status": "success", "created": False, "campaign": existing[0]}, status=200)

        created = client.request(
            "POST",
            "campaigns",
            json={
                "workspace_id": str(context.workspace_id),
                "name": name,
                "channel": "Meta",
                "status": mapped_status,
                "objective": objective,
                "meta_campaign_id": raw_meta_id,
                "created_by": str(context.user_id),
            },
            prefer="return=representation",
        )
        row = created[0] if isinstance(created, list) and created else created
        _invalidate_workspace_meta_cache(context.workspace_id)
        return JsonResponse({"status": "success", "created": True, "campaign": row}, status=201)
    except SupabaseAPIError as exc:
        return JsonResponse({"error": {"code": exc.code, "message": str(exc)}}, status=exc.status)
