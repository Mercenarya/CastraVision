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


_VALID_FEEDBACK_STATUSES = {"open", "in_progress", "resolved", "dismissed"}
_VALID_FEEDBACK_CATEGORIES = {"bug", "improvement", "question", "other"}
_VALID_FEEDBACK_PRIORITIES = {"low", "medium", "high", "critical"}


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
            created_at TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'bug',
            priority TEXT NOT NULL DEFAULT 'medium',
            admin_note TEXT NOT NULL DEFAULT '',
            resolved_by TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT ''
        )
        """
    )
    existing_cols = {
        row[1] for row in conn.execute("PRAGMA table_info(troubleshooting_feedback)").fetchall()
    }
    migrations = [
        ("category", "TEXT NOT NULL DEFAULT 'bug'"),
        ("priority", "TEXT NOT NULL DEFAULT 'medium'"),
        ("admin_note", "TEXT NOT NULL DEFAULT ''"),
        ("resolved_by", "TEXT NOT NULL DEFAULT ''"),
        ("updated_at", "TEXT NOT NULL DEFAULT ''"),
    ]
    for col_name, col_def in migrations:
        if col_name not in existing_cols:
            conn.execute(f"ALTER TABLE troubleshooting_feedback ADD COLUMN {col_name} {col_def}")
    return conn


def _serialize_feedback_row(row: tuple) -> dict[str, Any]:
    return {
        "id": row[0],
        "workspace_id": row[1],
        "user_id": row[2],
        "role": row[3],
        "title": row[4],
        "description": row[5],
        "failed_checks": json.loads(row[6] or "[]"),
        "custom_checklist": json.loads(row[7] or "[]"),
        "status": row[8] or "open",
        "created_at": row[9] or "",
        "category": row[10] or "bug",
        "priority": row[11] or "medium",
        "admin_note": row[12] or "",
        "resolved_by": row[13] or "",
        "updated_at": row[14] or row[9] or "",
    }


_FEEDBACK_SELECT_COLS = (
    "id, workspace_id, user_id, role, title, description, failed_checks_json, "
    "custom_checklist_json, status, created_at, category, priority, admin_note, resolved_by, updated_at"
)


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
                    f"SELECT {_FEEDBACK_SELECT_COLS} FROM troubleshooting_feedback WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 50",
                    (str(ctx.workspace_id),),
                ).fetchall()
            finally:
                conn.close()
        return JsonResponse({"items": [_serialize_feedback_row(r) for r in rows]}, status=200)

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
    category = str(body.get("category") or "bug").strip().lower()
    if category not in _VALID_FEEDBACK_CATEGORIES:
        category = "bug"
    priority = str(body.get("priority") or "medium").strip().lower()
    if priority not in _VALID_FEEDBACK_PRIORITIES:
        priority = "medium"
    if not description and not failed_checks:
        return error_response("VALIDATION_ERROR", "Vui lòng nhập mô tả lỗi hoặc chọn mục kiểm tra bị lỗi.", 400)

    item_id = str(uuid.uuid4())
    now_iso = datetime.now(timezone.utc).isoformat()
    with _LOCK:
        conn = _connect_feedback_db()
        try:
            conn.execute(
                "INSERT INTO troubleshooting_feedback "
                "(id, workspace_id, user_id, role, title, description, failed_checks_json, custom_checklist_json, status, created_at, category, priority, admin_note, resolved_by, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
                    category,
                    priority,
                    "",
                    "",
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
                "user_id": str(ctx.user_id),
                "role": ctx.role,
                "title": title,
                "description": description,
                "failed_checks": failed_checks,
                "custom_checklist": custom_checklist,
                "status": "open",
                "created_at": now_iso,
                "category": category,
                "priority": priority,
                "admin_note": "",
                "resolved_by": "",
                "updated_at": now_iso,
            },
        },
        status=201,
    )


@platform_endpoint("GET", "POST", "PATCH")
def platform_troubleshooting_feedback(request):
    """System Admin xem, lọc và cập nhật trạng thái/ghi chú xử lý phản hồi từ người dùng."""
    if request.method in {"POST", "PATCH"}:
        try:
            body = json.loads(request.body or b"{}")
        except (json.JSONDecodeError, UnicodeDecodeError):
            return error_response("INVALID_JSON", "Dữ liệu JSON không hợp lệ.", 400)
        if not isinstance(body, dict):
            return error_response("VALIDATION_ERROR", "Cần truyền JSON object.", 400)

        item_id = str(body.get("id") or "").strip()
        next_status = str(body.get("status") or "resolved").strip().lower()
        if next_status not in _VALID_FEEDBACK_STATUSES:
            return error_response("VALIDATION_ERROR", "Trạng thái xử lý không hợp lệ.", 400)
        admin_note = str(body.get("admin_note") or "").strip()[:2000]
        now_iso = datetime.now(timezone.utc).isoformat()
        resolved_by = str(getattr(request, "platform_user_id", "") or "system_admin")

        if item_id:
            with _LOCK:
                conn = _connect_feedback_db()
                try:
                    conn.execute(
                        "UPDATE troubleshooting_feedback SET status = ?, admin_note = ?, resolved_by = ?, updated_at = ? WHERE id = ?",
                        (next_status, admin_note, resolved_by, now_iso, item_id),
                    )
                    conn.commit()
                finally:
                    conn.close()

    status_filter = str(request.GET.get("status") or "all").strip().lower()
    search_query = str(request.GET.get("q") or "").strip().lower()

    with _LOCK:
        conn = _connect_feedback_db()
        try:
            rows = conn.execute(
                f"SELECT {_FEEDBACK_SELECT_COLS} FROM troubleshooting_feedback ORDER BY created_at DESC LIMIT 200"
            ).fetchall()
        finally:
            conn.close()

    all_items = [_serialize_feedback_row(r) for r in rows]
    counts = {
        "total": len(all_items),
        "open": sum(1 for item in all_items if item["status"] == "open"),
        "in_progress": sum(1 for item in all_items if item["status"] == "in_progress"),
        "resolved": sum(1 for item in all_items if item["status"] == "resolved"),
        "dismissed": sum(1 for item in all_items if item["status"] == "dismissed"),
    }

    filtered = all_items
    if status_filter and status_filter != "all":
        filtered = [item for item in filtered if item["status"] == status_filter]
    if search_query:
        filtered = [
            item
            for item in filtered
            if search_query in item["title"].lower()
            or search_query in item["description"].lower()
            or search_query in item["role"].lower()
            or search_query in item["workspace_id"].lower()
            or search_query in item["admin_note"].lower()
        ]
    return JsonResponse({"items": filtered, "counts": counts}, status=200)
