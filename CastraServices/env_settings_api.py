"""Encrypted workspace integration & token settings backed by .env + Supabase."""

from __future__ import annotations

import base64
import hashlib
import json
import os
from typing import Any

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from Utils.access_token_refresh import FacebookTokenManager

from .account_api import _json_body
from .permissions import request_auth, require_workspace_member
from .supabase_client import SupabaseAPIError, service_client, user_client
from .ttl_cache import cache_invalidate_prefix
from .views import error_response


SCOPED_MEMBER_EDITABLE_KEYS = frozenset(
    {
        "FB_ACCESS_TOKEN",
        "OPENAI_API_KEY",
        "NVIDIA_API_KEY",
        "OPENAI_MODEL",
        "OPENAI_EMBEDDING_MODEL",
        "EMBEDDING_PROVIDER",
    }
)


ENV_SETTING_SPECS: list[dict[str, Any]] = [
    # AI / LLM & RAG
    {"key": "OPENAI_API_KEY", "group": "ai", "label": "OpenAI API Key", "secret": True, "max_len": 512},
    {"key": "NVIDIA_API_KEY", "group": "ai", "label": "NVIDIA NIM API Key (Nemotron)", "secret": True, "max_len": 512},
    {"key": "OPENAI_MODEL", "group": "ai", "label": "OpenAI Model", "secret": False, "max_len": 120},
    {"key": "OPENAI_EMBEDDING_MODEL", "group": "ai", "label": "Embedding Model", "secret": False, "max_len": 120},
    {"key": "EMBEDDING_PROVIDER", "group": "ai", "label": "Embedding Provider", "secret": False, "max_len": 60},
    {"key": "RAG_TOP_K", "group": "ai", "label": "RAG Top K", "secret": False, "max_len": 16},
    {"key": "ALLOW_LLM_FALLBACK", "group": "ai", "label": "Allow LLM Fallback", "secret": False, "max_len": 16},
    # Meta / Facebook Ads
    {"key": "FB_APP_ID", "group": "meta", "label": "Facebook App ID", "secret": False, "max_len": 120},
    {"key": "FB_APP_SECRET", "group": "meta", "label": "Facebook App Secret", "secret": True, "max_len": 512},
    {"key": "FB_ACCESS_TOKEN", "group": "meta", "label": "Meta Access Token", "secret": True, "max_len": 2048},
    {"key": "FB_AD_ACCOUNT_ID", "group": "meta", "label": "Meta Ad Account ID", "secret": False, "max_len": 120},
    {"key": "FB_PAGE_ID", "group": "meta", "label": "Facebook Page ID", "secret": False, "max_len": 120},
    {"key": "FB_PIXEL_ID", "group": "meta", "label": "Meta Pixel ID", "secret": False, "max_len": 120},
    # Google Ads
    {"key": "GOOGLE_ADS_DEVELOPER_TOKEN", "group": "google", "label": "Google Ads Developer Token", "secret": True, "max_len": 512},
    {"key": "GOOGLE_ADS_REFRESH_TOKEN", "group": "google", "label": "Google Ads Refresh Token", "secret": True, "max_len": 2048},
    {"key": "LOGIN_CUSTOMER_ID", "group": "google", "label": "Google Ads Login Customer ID", "secret": False, "max_len": 64},
    # Supabase (public/connection metadata)
    {"key": "SUPABASE_URL", "group": "supabase", "label": "Supabase Project URL", "secret": False, "max_len": 256},
    {"key": "SUPABASE_PUBLISHABLE_KEY", "group": "supabase", "label": "Supabase Publishable Key", "secret": False, "max_len": 512},
    {"key": "SUPABASE_JWT_AUDIENCE", "group": "supabase", "label": "Supabase JWT Audience", "secret": False, "max_len": 120},
    {"key": "SUPABASE_JWT_ALGORITHMS", "group": "supabase", "label": "Supabase JWT Algorithms", "secret": False, "max_len": 120},
]

SPEC_BY_KEY = {item["key"]: item for item in ENV_SETTING_SPECS}


def _resolve_fernet() -> tuple[Fernet, str]:
    raw_key = (os.getenv("CRYPTOGRAPHY_KEY") or "").strip()
    if raw_key:
        try:
            return Fernet(raw_key.encode("utf-8")), "CRYPTOGRAPHY_KEY"
        except Exception:
            digest = hashlib.sha256(raw_key.encode("utf-8")).digest()
            return Fernet(base64.urlsafe_b64encode(digest)), "CRYPTOGRAPHY_KEY_DERIVED"
    secret = (getattr(settings, "SECRET_KEY", "") or "castravision-local-fallback").encode("utf-8")
    digest = hashlib.sha256(secret).digest()
    return Fernet(base64.urlsafe_b64encode(digest)), "SECRET_KEY_DERIVED"


def encrypt_settings_payload(data: dict[str, str]) -> str:
    fernet, _ = _resolve_fernet()
    raw_json = json.dumps(data, ensure_ascii=False).encode("utf-8")
    return fernet.encrypt(raw_json).decode("utf-8")


def decrypt_settings_payload(token: str) -> dict[str, str]:
    if not token:
        return {}
    fernet, _ = _resolve_fernet()
    try:
        decrypted = fernet.decrypt(token.encode("utf-8"))
        parsed = json.loads(decrypted.decode("utf-8"))
        if isinstance(parsed, dict):
            return {str(k): str(v) for k, v in parsed.items() if v is not None}
    except (InvalidToken, json.JSONDecodeError, UnicodeDecodeError, TypeError):
        pass
    raise SupabaseAPIError(
        "Không thể giải mã cấu hình tích hợp của Workspace bằng khóa hiện tại. "
        "Cần khôi phục đúng CRYPTOGRAPHY_KEY/SECRET_KEY hoặc phục hồi cấu hình từ bản sao lưu. "
        "Hệ thống chưa ghi đè bản cấu hình cũ.",
        code="WORKSPACE_SETTINGS_DECRYPTION_FAILED",
        status=503,
    )


def _mask_secret(value: str) -> str:
    text = (value or "").strip()
    if not text:
        return ""
    if len(text) <= 8:
        return "•" * len(text)
    return f"{text[:4]}•••••{text[-4:]}"


def _build_settings_response(
    stored: dict[str, str],
    row: dict[str, Any] | None,
    *,
    role: str = "admin",
) -> dict[str, Any]:
    _, encryption_source = _resolve_fernet()
    is_admin = role == "admin"
    items = []
    for spec in ENV_SETTING_SPECS:
        key = spec["key"]
        editable = is_admin or (key in SCOPED_MEMBER_EDITABLE_KEYS)
        if not editable:
            continue
        stored_val = (stored.get(key) or "").strip()
        env_val = (os.getenv(key) or "").strip()

        if stored_val:
            source = "supabase"
            effective = stored_val
        elif env_val:
            source = "env"
            effective = env_val
        else:
            source = "unset"
            effective = ""

        items.append(
            {
                "key": key,
                "group": spec["group"],
                "label": spec["label"],
                "secret": spec["secret"],
                "max_len": spec["max_len"],
                "editable": editable,
                "configured": bool(stored_val),
                "available_in_env": bool(env_val),
                "source": source,
                "value": "" if spec["secret"] else effective,
                "masked_value": _mask_secret(effective) if spec["secret"] and effective else "",
            }
        )

    return {
        "status": "success",
        "role": role,
        "restricted_scope": not is_admin,
        "encryption": {
            "algorithm": "Fernet (AES-128-CBC + HMAC-SHA256)",
            "key_source": encryption_source,
        },
        "storage": {
            "backend": "supabase",
            "table": "workspace_env_settings",
            "saved_in_supabase": bool(row),
            "updated_at": row.get("updated_at") if row else None,
            "configured_keys_count": len(stored),
        },
        "items": items,
    }


def _workspace_settings_client(context):
    use_service = bool((getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "") or "").strip())
    return service_client() if use_service else user_client(context.access_token)


def _read_workspace_row(context) -> tuple[dict[str, Any] | None, dict[str, str]]:
    client = _workspace_settings_client(context)
    rows = client.request(
        "GET",
        "workspace_env_settings",
        params={
            "workspace_id": f"eq.{context.workspace_id}",
            "select": "id,workspace_id,encrypted_payload,configured_keys,updated_at",
            "limit": "1",
        },
    )
    if not rows:
        return None, {}
    row = rows[0]
    decrypted = decrypt_settings_payload(row.get("encrypted_payload") or "")
    return row, decrypted


def get_workspace_meta_credentials(context) -> dict[str, str]:
    """Đọc credentials Meta Ads đã giải mã riêng cho workspace (Manager cấu hình -> Leader/Employee sử dụng)."""
    use_service = bool((getattr(settings, "SUPABASE_SERVICE_ROLE_KEY", "") or "").strip())
    client = service_client() if use_service else user_client(context.access_token)
    rows = client.request(
        "GET",
        "workspace_env_settings",
        params={
            "workspace_id": f"eq.{context.workspace_id}",
            "select": "id,workspace_id,encrypted_payload,configured_keys,updated_at",
            "limit": "1",
        },
    )
    stored = decrypt_settings_payload(rows[0].get("encrypted_payload") or "") if rows else {}
    ad_account_id = (stored.get("FB_AD_ACCOUNT_ID") or "").strip()
    if ad_account_id and not ad_account_id.startswith("act_"):
        ad_account_id = f"act_{ad_account_id}"
    return {
        "app_id": (stored.get("FB_APP_ID") or "").strip(),
        "app_secret": (stored.get("FB_APP_SECRET") or "").strip(),
        "access_token": (stored.get("FB_ACCESS_TOKEN") or "").strip(),
        "ad_account_id": ad_account_id,
        "page_id": (stored.get("FB_PAGE_ID") or "").strip(),
        "pixel_id": (stored.get("FB_PIXEL_ID") or "").strip(),
    }


def _upsert_workspace_settings(context, merged: dict[str, str]) -> dict[str, Any] | None:
    encrypted_payload = encrypt_settings_payload(merged)
    client = _workspace_settings_client(context)
    rows = client.request(
        "POST",
        "workspace_env_settings",
        params={"on_conflict": "workspace_id"},
        prefer="resolution=merge-duplicates,return=representation",
        json={
            "workspace_id": str(context.workspace_id),
            "encrypted_payload": encrypted_payload,
            "configured_keys": sorted(merged.keys()),
            "updated_by": str(context.user_id),
        },
    )
    cache_invalidate_prefix(f"meta_hierarchy:{context.workspace_id}:")
    return rows[0] if isinstance(rows, list) and rows else None


@csrf_exempt
@require_http_methods(["GET", "PUT"])
@require_workspace_member
def workspace_env_settings(request):
    context = request_auth(request)
    if context.role not in {"admin", "manager", "member"}:
        return error_response(
            "PERMISSION_DENIED",
            "Bạn không có quyền truy cập cấu hình .env của Workspace.",
            403,
        )

    is_admin = context.role == "admin"

    try:
        row, stored = _read_workspace_row(context)
        if request.method == "GET":
            return JsonResponse(_build_settings_response(stored, row, role=context.role), status=200)

        data, failure = _json_body(request)
        if failure:
            return failure

        values = data.get("values")
        if not isinstance(values, dict):
            return error_response("VALIDATION_ERROR", "Trường 'values' phải là JSON object.", 400)

        clear_keys = data.get("clear_keys") or []
        if not isinstance(clear_keys, list):
            return error_response("VALIDATION_ERROR", "Trường 'clear_keys' phải là mảng.", 400)

        if not is_admin:
            forbidden_keys = [
                k for k in list(values.keys()) + list(clear_keys)
                if k in SPEC_BY_KEY and k not in SCOPED_MEMBER_EDITABLE_KEYS
            ]
            if forbidden_keys:
                return error_response(
                    "PERMISSION_DENIED",
                    f"Vai trò {context.role} chỉ được phép chỉnh sửa FB_ACCESS_TOKEN, token AI và model AI.",
                    403,
                )

        merged = dict(stored)
        for key in clear_keys:
            if key in SPEC_BY_KEY and (is_admin or key in SCOPED_MEMBER_EDITABLE_KEYS):
                merged.pop(key, None)

        for key, raw_val in values.items():
            spec = SPEC_BY_KEY.get(key)
            if not spec:
                continue
            if not is_admin and key not in SCOPED_MEMBER_EDITABLE_KEYS:
                continue
            if raw_val is None:
                continue
            if not isinstance(raw_val, str):
                return error_response("VALIDATION_ERROR", f"Giá trị của {key} phải là chuỗi.", 400)
            cleaned = raw_val.strip()
            if len(cleaned) > spec["max_len"]:
                return error_response(
                    "VALIDATION_ERROR",
                    f"Giá trị của {key} vượt quá giới hạn {spec['max_len']} ký tự.",
                    400,
                )
            if cleaned:
                merged[key] = cleaned
            elif not spec["secret"]:
                merged.pop(key, None)

        saved_row = _upsert_workspace_settings(context, merged)
        return JsonResponse(_build_settings_response(merged, saved_row or row, role=context.role), status=200)

    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status)


@csrf_exempt
@require_POST
@require_workspace_member
def generate_long_lived_meta_token(request):
    """Đổi Short-lived FB_ACCESS_TOKEN sang Long-lived Access Token (60 ngày) và lưu vào Workspace."""
    context = request_auth(request)
    if context.role not in {"admin", "manager", "member"}:
        return error_response(
            "PERMISSION_DENIED",
            "Bạn không có quyền tạo Access Token dài hạn cho Workspace.",
            403,
        )

    data, failure = _json_body(request)
    if failure:
        return failure

    try:
        row, stored = _read_workspace_row(context)
        app_id = (stored.get("FB_APP_ID") or os.getenv("FB_APP_ID") or "").strip()
        app_secret = (stored.get("FB_APP_SECRET") or os.getenv("FB_APP_SECRET") or "").strip()
        short_token = (
            str(data.get("short_lived_token") or "").strip()
            or (stored.get("FB_ACCESS_TOKEN") or "").strip()
            or (os.getenv("FB_ACCESS_TOKEN") or "").strip()
        )

        if not app_id or not app_secret:
            return error_response(
                "META_APP_CREDENTIALS_REQUIRED",
                "Thiếu FB_APP_ID hoặc FB_APP_SECRET trong cấu hình Workspace/.env để tạo Access Token dài hạn.",
                400,
            )
        if not short_token:
            return error_response(
                "META_SHORT_TOKEN_REQUIRED",
                "Vui lòng nhập hoặc lưu FB_ACCESS_TOKEN ngắn hạn trước khi tạo token dài hạn.",
                400,
            )

        fb_manager = FacebookTokenManager(app_id=app_id, app_secret=app_secret)
        exchange_res = fb_manager.exchange_for_long_lived_user_token(short_token)
        long_token = str(exchange_res.get("access_token") or "").strip()
        if not long_token:
            return error_response(
                "META_TOKEN_EXCHANGE_FAILED",
                "Meta API không trả về access_token dài hạn hợp lệ.",
                502,
            )

        expires_in = int(exchange_res.get("expires_in") or 5184000)
        remain_days = max(1, round(expires_in / 86400))

        pages: list[dict[str, Any]] = []
        try:
            raw_pages = fb_manager.get_permanent_page_tokens(long_token)
            pages = [
                {
                    "page_id": p.get("page_id"),
                    "page_name": p.get("page_name"),
                    "has_token": bool(p.get("permanent_page_token")),
                }
                for p in raw_pages
            ]
        except Exception:
            pages = []

        merged = dict(stored)
        merged["FB_ACCESS_TOKEN"] = long_token[: SPEC_BY_KEY["FB_ACCESS_TOKEN"]["max_len"]]
        saved_row = _upsert_workspace_settings(context, merged)
        settings_payload = _build_settings_response(merged, saved_row or row, role=context.role)

        return JsonResponse(
            {
                "status": "success",
                "message": f"Đã tạo và lưu Long-lived Access Token (~{remain_days} ngày) thành công.",
                "remain": remain_days,
                "expires_in": expires_in,
                "token_preview": _mask_secret(long_token),
                "pages": pages,
                "settings": settings_payload,
            },
            status=200,
        )
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status)
    except Exception as exc:
        return error_response("META_TOKEN_EXCHANGE_FAILED", str(exc), 400)


@csrf_exempt
@require_POST
@require_workspace_member
def sync_env_to_supabase(request):
    """Đọc các giá trị hiện có trong .env (theo danh mục cho phép), mã hóa Fernet và lưu vào Supabase."""
    context = request_auth(request)
    if context.role != "admin":
        return error_response(
            "PERMISSION_DENIED",
            "Chỉ Marketing Manager / Workspace Admin được đồng bộ .env lên Supabase.",
            403,
        )
    try:
        row, stored = _read_workspace_row(context)
        merged = dict(stored)
        for spec in ENV_SETTING_SPECS:
            key = spec["key"]
            env_val = (os.getenv(key) or "").strip()
            # This explicit admin action imports current values, including a
            # rotated token. Unset environment variables never erase saved keys.
            if env_val:
                merged[key] = env_val[: spec["max_len"]]
        saved_row = _upsert_workspace_settings(context, merged)
        return JsonResponse(_build_settings_response(merged, saved_row or row), status=200)
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status)

