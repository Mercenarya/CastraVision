"""System Troubleshooting diagnostics & System Admin feedback API."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from Agents.lang_nemotron_super import _get_nvidia_api_key
from Agents.nemotron_quota import get_nemotron_quota
from Agents.vector_store import DB_PATH as VECTORDB_DB_PATH, STATS_PATH as VECTORDB_STATS_PATH
from .env_settings_api import get_workspace_meta_credentials
from .permissions import request_auth, require_workspace_member
from .platform_api import endpoint as platform_endpoint
from .supabase_client import SupabaseAPIError, service_client, user_client
from .views import error_response

FEEDBACK_DB_PATH = Path(__file__).resolve().parent.parent / "Agents" / "vectordb" / "troubleshooting_feedback.sqlite"
_LOCK = threading.Lock()


def _connect_feedback_db() -> sqlite3.Connection:
    FEEDBACK_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(FEEDBACK_DB_PATH), timeout=10)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS troubleshooting_feedback (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            role TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            failed_checks_json TEXT NOT NULL,
            custom_checklist_json TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            created_at TEXT NOT NULL
        )
        """
    )
    return conn


def _run_check(check_id: str, category: str, title: str, fn) -> dict[str, Any]:
    started = time.perf_counter()
    try:
        status, detail = fn()
        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
        return {
            "id": check_id,
            "category": category,
            "title": title,
            "status": status,
            "detail": detail,
            "latency_ms": elapsed_ms,
        }
    except Exception as exc:
        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
        return {
            "id": check_id,
            "category": category,
            "title": title,
            "status": "fail",
            "detail": str(exc) or type(exc).__name__,
            "latency_ms": elapsed_ms,
        }


@csrf_exempt
@require_POST
@require_workspace_member
def run_troubleshooting(request):
    """Chạy bộ kiểm tra chẩn đoán hệ thống cho Workspace hiện tại."""
    ctx = request_auth(request)

    def check_auth():
        return "pass", f"JWT hợp lệ · Workspace {ctx.workspace_id} · Role: {ctx.role}"

    def check_supabase():
        if not settings.SUPABASE_URL:
            return "fail", "Chưa cấu hình SUPABASE_URL trên backend."
        client = user_client(ctx.access_token)
        rows = client.request(
            "GET",
            "workspaces",
            params={"id": f"eq.{ctx.workspace_id}", "select": "id,name", "limit": "1"},
        )
        if isinstance(rows, list) and rows:
            return "pass", f"Kết nối Supabase ổn định ({rows[0].get('name', 'Workspace')})."
        return "warn", "Kết nối Supabase phản hồi nhưng không tìm thấy bản ghi Workspace."

    def check_meta_ads():
        creds = get_workspace_meta_credentials(ctx)
        if not creds.get("access_token") or not creds.get("ad_account_id"):
            return "warn", "Chưa cấu hình FB_ACCESS_TOKEN hoặc FB_AD_ACCOUNT_ID cho Workspace."
        return "pass", f"Đã cấu hình Meta Ad Account ({creds.get('ad_account_id')})."

    def check_nemotron():
        key = _get_nvidia_api_key()
        quota = get_nemotron_quota(str(ctx.workspace_id))
        if not key:
            return "fail", "Thiếu NVIDIA_API_KEY cho mô hình Nemotron."
        if quota.get("remaining_tokens", 0) <= 0:
            return "warn", f"Nemotron đã chạm hạn mức quota ({quota['used_tokens']}/{quota['limit_tokens']} tokens)."
        return "pass", f"Nemotron sẵn sàng ({quota['used_tokens']}/{quota['limit_tokens']} tokens · {quota['usage_percent']}%)."

    def check_vectordb():
        if not VECTORDB_DB_PATH.exists():
            return "warn", "Chưa tìm thấy file VectorDB (castravision_vectordb.sqlite)."
        stats = json.loads(VECTORDB_STATS_PATH.read_text(encoding="utf-8")) if VECTORDB_STATS_PATH.exists() else {}
        total = stats.get("total_documents", 0)
        return "pass", f"VectorDB hoạt động ({total} tài liệu đã lập chỉ mục)."

    def check_media_storage():
        try:
            srv = service_client()
            srv.request("GET", "media_assets", params={"select": "id", "limit": "1"})
            return "pass", "Bảng media_assets và lưu trữ Media sẵn sàng."
        except SupabaseAPIError as exc:
            return "warn", f"Media Safety đang chạy chế độ kiểm duyệt nội bộ ({exc.code})."

    def check_approvals():
        client = user_client(ctx.access_token)
        rows = client.request(
            "GET",
            "approvals",
            params={"workspace_id": f"eq.{ctx.workspace_id}", "select": "id", "limit": "1"},
        )
        count_hint = len(rows) if isinstance(rows, list) else 0
        return "pass", f"Luồng Approvals & Workflows sẵn sàng (kiểm tra {count_hint}+ bản ghi)."

    checks = [
        _run_check("auth_session", "Auth & RBAC", "Xác thực phiên đăng nhập & phân quyền Workspace", check_auth),
        _run_check("supabase_db", "Database", "Kết nối cơ sở dữ liệu Supabase", check_supabase),
        _run_check("meta_ads", "Integrations", "Cấu hình kết nối Meta Marketing API", check_meta_ads),
        _run_check("ai_nemotron", "AI Engine", "Trạng thái mô hình Nemotron & hạn mức Quota", check_nemotron),
        _run_check("vectordb", "Knowledge Base", "Hệ thống VectorDB & tiêu chí Win Campaign", check_vectordb),
        _run_check("media_safety", "Media Storage", "Lưu trữ & kiểm duyệt tệp Media (Ảnh/Video)", check_media_storage),
        _run_check("approvals_flow", "Workflows", "Hệ thống xét duyệt Approvals & chiến dịch", check_approvals),
    ]

    summary = {
        "total": len(checks),
        "passed": sum(1 for c in checks if c["status"] == "pass"),
        "warnings": sum(1 for c in checks if c["status"] == "warn"),
        "failed": sum(1 for c in checks if c["status"] == "fail"),
    }
    return JsonResponse(
        {
            "status": "success",
            "checked_at": datetime.now(timezone.utc).isoformat(),
            "workspace_id": str(ctx.workspace_id),
            "role": ctx.role,
            "summary": summary,
            "checks": checks,
        },
        status=200,
    )


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_workspace_member
def troubleshooting_feedback(request):
    """Gửi phản hồi lỗi troubleshooting tới System Admin (POST) và xem danh sách (GET)."""
    ctx = request_auth(request)
    if request.method == "GET":
        with _LOCK:
            conn = _connect_feedback_db()
            try:
                rows = conn.execute(
                    "SELECT id, workspace_id, user_id, role, title, description, failed_checks_json, custom_checklist_json, status, created_at FROM troubleshooting_feedback WHERE workspace_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 50",
                    (str(ctx.workspace_id), str(ctx.user_id)),
                ).fetchall()
            finally:
                conn.close()
        items = [
            {
                "id": r[0],
                "workspace_id": r[1],
                "user_id": r[2],
                "role": r[3],
                "title": r[4],
                "description": r[5],
                "failed_checks": json.loads(r[6]),
                "custom_checklist": json.loads(r[7]),
                "status": r[8],
                "created_at": r[9],
            }
            for r in rows
        ]
        return JsonResponse({"items": items}, status=200)

    try:
        body = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return error_response("INVALID_JSON", "Dữ liệu JSON không hợp lệ.", 400)
    if not isinstance(body, dict):
        return error_response("VALIDATION_ERROR", "Cần truyền JSON object.", 400)

    title = str(body.get("title") or "Báo cáo lỗi từ System Troubleshooting").strip()[:160]
    description = str(body.get("description") or "").strip()[:2000]
    failed_checks = body.get("failed_checks") if isinstance(body.get("failed_checks"), list) else []
    custom_checklist = body.get("custom_checklist") if isinstance(body.get("custom_checklist"), list) else []
    if not description and not failed_checks:
        return error_response("VALIDATION_ERROR", "Vui lòng nhập mô tả lỗi hoặc chọn mục kiểm tra bị lỗi.", 400)

    from .content_policy import enforce, text_fields
    try:
        enforce(user_client(ctx.access_token), ctx.workspace_id, text_fields({
            'title': title, 'description': description, 'failed_checks': failed_checks,
            'custom_checklist': custom_checklist,
        }), context='feedback')
    except ValueError:
        return error_response('VALIDATION_ERROR', 'Nội dung phản hồi quá phức tạp.', 400)
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status, details=exc.details)

    item_id = str(uuid.uuid4())
    now_iso = datetime.now(timezone.utc).isoformat()
    with _LOCK:
        conn = _connect_feedback_db()
        try:
            conn.execute(
                "INSERT INTO troubleshooting_feedback (id, workspace_id, user_id, role, title, description, failed_checks_json, custom_checklist_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    item_id,
                    str(ctx.workspace_id),
                    str(ctx.user_id),
                    str(ctx.role),
                    title,
                    description,
                    json.dumps(failed_checks, ensure_ascii=False),
                    json.dumps(custom_checklist, ensure_ascii=False),
                    "open",
                    now_iso,
                ),
            )
            conn.commit()
        finally:
            conn.close()

    return JsonResponse(
        {
            "status": "success",
            "item": {
                "id": item_id,
                "workspace_id": str(ctx.workspace_id),
                "role": ctx.role,
                "title": title,
                "description": description,
                "failed_checks": failed_checks,
                "custom_checklist": custom_checklist,
                "status": "open",
                "created_at": now_iso,
            },
        },
        status=201,
    )


@platform_endpoint("GET", "POST")
def platform_troubleshooting_feedback(request):
    """System Admin xem và đánh dấu đã xử lý các phản hồi lỗi từ người dùng."""
    if request.method == "POST":
        try:
            body = json.loads(request.body or b"{}")
            item_id = str(body.get("id") or "").strip()
        except (json.JSONDecodeError, UnicodeDecodeError):
            return error_response("INVALID_JSON", "Dữ liệu JSON không hợp lệ.", 400)
        if item_id:
            with _LOCK:
                conn = _connect_feedback_db()
                try:
                    conn.execute(
                        "UPDATE troubleshooting_feedback SET status = 'resolved' WHERE id = ?",
                        (item_id,),
                    )
                    conn.commit()
                finally:
                    conn.close()

    with _LOCK:
        conn = _connect_feedback_db()
        try:
            rows = conn.execute(
                "SELECT id, workspace_id, user_id, role, title, description, failed_checks_json, custom_checklist_json, status, created_at FROM troubleshooting_feedback ORDER BY created_at DESC LIMIT 50"
            ).fetchall()
        finally:
            conn.close()
    items = [
        {
            "id": r[0],
            "workspace_id": r[1],
            "user_id": r[2],
            "role": r[3],
            "title": r[4],
            "description": r[5],
            "failed_checks": json.loads(r[6]),
            "custom_checklist": json.loads(r[7]),
            "status": r[8],
            "created_at": r[9],
        }
        for r in rows
    ]
    return JsonResponse({"items": items}, status=200)
