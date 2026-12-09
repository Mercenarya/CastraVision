"""Script & dịch vụ tính toán, lưu trữ và theo dõi lưu lượng Quota cho model Nemotron."""

from __future__ import annotations

import json
import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
QUOTA_DIR = BASE_DIR / "vectordb"
QUOTA_DB_PATH = QUOTA_DIR / "nemotron_quota.sqlite"
DEFAULT_NEMOTRON_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b"
DEFAULT_QUOTA_LIMIT = int(os.getenv("NEMOTRON_QUOTA_LIMIT", "100000") or "100000")

_LOCK = threading.Lock()


def estimate_tokens(text: str) -> int:
    clean = (text or "").strip()
    if not clean:
        return 0
    return max(1, (len(clean) + 3) // 4)


def _connect() -> sqlite3.Connection:
    QUOTA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(QUOTA_DB_PATH), timeout=10)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS nemotron_usage (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            workspace_id TEXT NOT NULL,
            model TEXT NOT NULL,
            endpoint TEXT NOT NULL,
            prompt_tokens INTEGER NOT NULL,
            completion_tokens INTEGER NOT NULL,
            total_tokens INTEGER NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS nemotron_limits (
            workspace_id TEXT PRIMARY KEY,
            limit_tokens INTEGER NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    conn.execute("CREATE INDEX IF NOT EXISTS idx_nemotron_usage_ws ON nemotron_usage(workspace_id, created_at)")
    return conn


def record_nemotron_usage(
    *,
    prompt_text: str = "",
    completion_text: str = "",
    prompt_tokens: int | None = None,
    completion_tokens: int | None = None,
    endpoint: str = "content_gen",
    workspace_id: str = "default",
    model: str = DEFAULT_NEMOTRON_MODEL,
) -> dict[str, Any]:
    p_tok = int(prompt_tokens) if prompt_tokens is not None else estimate_tokens(prompt_text)
    c_tok = int(completion_tokens) if completion_tokens is not None else estimate_tokens(completion_text)
    total = max(1, p_tok + c_tok)
    ws = str(workspace_id or "default").strip() or "default"
    now_iso = datetime.now(timezone.utc).isoformat()

    with _LOCK:
        conn = _connect()
        try:
            conn.execute(
                "INSERT INTO nemotron_usage (workspace_id, model, endpoint, prompt_tokens, completion_tokens, total_tokens, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (ws, model, endpoint, p_tok, c_tok, total, now_iso),
            )
            conn.commit()
        finally:
            conn.close()

    return {
        "workspace_id": ws,
        "model": model,
        "endpoint": endpoint,
        "prompt_tokens": p_tok,
        "completion_tokens": c_tok,
        "total_tokens": total,
        "created_at": now_iso,
    }


def set_quota_limit(limit_tokens: int, *, workspace_id: str = "default") -> dict[str, Any]:
    limit = max(1000, min(int(limit_tokens), 100_000_000))
    ws = str(workspace_id or "default").strip() or "default"
    now_iso = datetime.now(timezone.utc).isoformat()
    with _LOCK:
        conn = _connect()
        try:
            conn.execute(
                "INSERT INTO nemotron_limits (workspace_id, limit_tokens, updated_at) VALUES (?, ?, ?) ON CONFLICT(workspace_id) DO UPDATE SET limit_tokens=excluded.limit_tokens, updated_at=excluded.updated_at",
                (ws, limit, now_iso),
            )
            conn.commit()
        finally:
            conn.close()
    return get_nemotron_quota(workspace_id=ws)


def get_nemotron_quota(workspace_id: str | None = None) -> dict[str, Any]:
    ws = str(workspace_id or "default").strip() or "default"
    today_prefix = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    with _LOCK:
        conn = _connect()
        try:
            row_limit = conn.execute(
                "SELECT limit_tokens FROM nemotron_limits WHERE workspace_id = ?",
                (ws,),
            ).fetchone()
            limit_tokens = int(row_limit[0]) if row_limit else DEFAULT_QUOTA_LIMIT

            row_agg = conn.execute(
                "SELECT COALESCE(SUM(total_tokens), 0), COALESCE(SUM(prompt_tokens), 0), COALESCE(SUM(completion_tokens), 0), COUNT(*) FROM nemotron_usage WHERE workspace_id = ? OR ? = 'default'",
                (ws, ws),
            ).fetchone()
            used_tokens = int(row_agg[0] or 0)
            prompt_tokens = int(row_agg[1] or 0)
            completion_tokens = int(row_agg[2] or 0)
            requests_count = int(row_agg[3] or 0)

            # Nếu workspace chưa có log riêng nhưng đã có log toàn cục, vẫn hiển thị tổng lưu lượng hệ thống
            if used_tokens == 0 and ws != "default":
                row_global = conn.execute(
                    "SELECT COALESCE(SUM(total_tokens), 0), COALESCE(SUM(prompt_tokens), 0), COALESCE(SUM(completion_tokens), 0), COUNT(*) FROM nemotron_usage"
                ).fetchone()
                used_tokens = int(row_global[0] or 0)
                prompt_tokens = int(row_global[1] or 0)
                completion_tokens = int(row_global[2] or 0)
                requests_count = int(row_global[3] or 0)

            row_today = conn.execute(
                "SELECT COALESCE(SUM(total_tokens), 0), COUNT(*) FROM nemotron_usage WHERE created_at LIKE ?",
                (f"{today_prefix}%",),
            ).fetchone()
            today_tokens = int(row_today[0] or 0)
            today_requests = int(row_today[1] or 0)

            breakdown_rows = conn.execute(
                "SELECT endpoint, COALESCE(SUM(total_tokens), 0), COUNT(*) FROM nemotron_usage GROUP BY endpoint"
            ).fetchall()
            breakdown = {
                r[0]: {"tokens": int(r[1] or 0), "requests": int(r[2] or 0)}
                for r in breakdown_rows
            }
        finally:
            conn.close()

    remaining_tokens = max(0, limit_tokens - used_tokens)
    usage_percent = round(min(100.0, (used_tokens / limit_tokens) * 100.0), 1) if limit_tokens > 0 else 0.0
    return {
        "status": "active",
        "provider": "nvidia-nemotron",
        "model": DEFAULT_NEMOTRON_MODEL,
        "workspace_id": ws,
        "used_tokens": used_tokens,
        "limit_tokens": limit_tokens,
        "remaining_tokens": remaining_tokens,
        "usage_percent": usage_percent,
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "requests_count": requests_count,
        "today_tokens": today_tokens,
        "today_requests": today_requests,
        "breakdown": breakdown,
    }


if __name__ == "__main__":
    print(json.dumps(get_nemotron_quota(), ensure_ascii=False, indent=2))

