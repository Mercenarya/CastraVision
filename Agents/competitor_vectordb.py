"""VectorDB chuyên biệt cho Competitor Intelligence & Insights (competitor_ads, voice_of_customer, market_trends) với Metadata Filtering và Time-Decay Scoring."""

from __future__ import annotations

import hashlib
import json
import math
import re
import sqlite3
import threading
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

BASE_DIR = Path(__file__).resolve().parent
COMPETITOR_DB_PATH = BASE_DIR / "vectordb" / "competitor_intelligence.sqlite"
_LOCK = threading.RLock()

VALID_COLLECTIONS = ("competitor_ads", "voice_of_customer", "market_trends")
VALID_SOURCES = (
    "meta_ads",
    "tiktok_ads",
    "shopee_review",
    "lazada_review",
    "google_trends",
    "market_report",
    "manual_research",
)
VALID_SENTIMENTS = ("positive", "negative", "neutral", "pain_point")


def _connect() -> sqlite3.Connection:
    COMPETITOR_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(COMPETITOR_DB_PATH), timeout=10)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS competitor_vectors (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL,
            collection TEXT NOT NULL,
            brand TEXT NOT NULL,
            source TEXT NOT NULL,
            category TEXT NOT NULL,
            observed_date TEXT NOT NULL,
            sentiment TEXT NOT NULL,
            ad_duration_days INTEGER NOT NULL DEFAULT 0,
            hook_type TEXT NOT NULL DEFAULT '',
            tags_json TEXT NOT NULL DEFAULT '[]',
            content TEXT NOT NULL,
            content_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_comp_vec_ws ON competitor_vectors (workspace_id, collection, brand)"
    )
    return conn


def clean_raw_text(text: Any) -> str:
    raw = str(text or "")
    raw = re.sub(r"<[^>]+>", " ", raw)
    raw = re.sub(r"\s+", " ", raw).strip()
    return raw


def chunk_document(text: str, *, collection: str, max_words: int = 420, overlap_words: int = 42) -> list[str]:
    """Chiến lược phân mảnh: ad copy & review ngắn giữ nguyên 1 vector; báo cáo dài chia 500-800 token (~420 từ) + overlap 10%."""
    cleaned = clean_raw_text(text)
    if not cleaned:
        return []
    if collection in {"competitor_ads", "voice_of_customer"}:
        return [cleaned[:3000]]
    words = cleaned.split()
    if len(words) <= max_words:
        return [cleaned]
    chunks: list[str] = []
    step = max(50, max_words - overlap_words)
    for idx in range(0, len(words), step):
        chunk = " ".join(words[idx : idx + max_words]).strip()
        if chunk:
            chunks.append(chunk)
        if idx + max_words >= len(words):
            break
    return chunks


def auto_tag_metadata_heuristic(
    content: str,
    *,
    collection: str = "competitor_ads",
    brand: str = "",
) -> dict[str, Any]:
    """Agent 1 fallback: Tự động trích xuất sentiment, hook_type, tags theo ngữ cảnh tiếng Việt/Anh."""
    lower = content.lower()
    if any(w in lower for w in ("đau", "kích ứng", "nóng rát", "khô", "mụn", "không hiệu quả", "chậm", "đắt", "thất vọng", "bị", "lỗi", "tệ", "xấu", "nỗi đau")):
        sentiment = "pain_point"
    elif any(w in lower for w in ("tệ", "kém", "chê", "bad", "poor", "worst")):
        sentiment = "negative"
    elif any(w in lower for w in ("tốt", "hiệu quả", "mịn", "sáng", "thích", "ưng", "love", "great", "best", "nhanh")):
        sentiment = "positive"
    else:
        sentiment = "neutral"

    if any(w in lower for w in ("cảnh báo", "đừng", "sai lầm", "tránh", "nguy cơ", "warning")):
        hook_type = "Cảnh báo"
    elif any(w in lower for w in ("so sánh", "hơn", "vs", "khác biệt", "bảng thành phần", "compare")):
        hook_type = "So sánh thành phần"
    elif any(w in lower for w in ("review", "trải nghiệm", "khách hàng", "đánh giá", "feedback", "sao")):
        hook_type = "Review thực tế"
    else:
        hook_type = "Giải pháp nhanh"

    keywords = [
        kw
        for kw in (
            "niacinamide", "retinol", "vitamin c", "bha", "aha", "hyaluronic", "collagen",
            "mụn", "thâm", "nám", "dưỡng ẩm", "chống nắng", "sáng da", "lão hóa",
            "giá", "ưu đãi", "freeship", "combo", "tăng trưởng", "xu hướng",
        )
        if kw in lower
    ]
    if brand and brand.lower() not in keywords:
        keywords.insert(0, brand.lower())
    return {
        "sentiment": sentiment,
        "hook_type": hook_type,
        "tags": keywords[:8],
        "collection": collection if collection in VALID_COLLECTIONS else "competitor_ads",
    }


def ingest_competitor_record(
    *,
    workspace_id: str,
    collection: str,
    brand: str,
    content: str,
    source: str = "manual_research",
    category: str = "skincare",
    observed_date: str = "",
    sentiment: str = "",
    ad_duration_days: int = 0,
    hook_type: str = "",
    tags: list[str] | None = None,
) -> list[dict[str, Any]]:
    col = collection if collection in VALID_COLLECTIONS else "competitor_ads"
    src = source if source in VALID_SOURCES else "manual_research"
    brand_clean = clean_raw_text(brand)[:120] or "Unknown Brand"
    cat_clean = clean_raw_text(category)[:80] or "general"
    obs_date = observed_date.strip()[:10] if observed_date else date.today().isoformat()

    auto_meta = auto_tag_metadata_heuristic(content, collection=col, brand=brand_clean)
    final_sentiment = sentiment if sentiment in VALID_SENTIMENTS else auto_meta["sentiment"]
    final_hook = clean_raw_text(hook_type)[:80] or auto_meta["hook_type"]
    final_tags = [clean_raw_text(t) for t in (tags or auto_meta["tags"]) if clean_raw_text(t)][:10]

    chunks = chunk_document(content, collection=col)
    if not chunks:
        return []

    now_iso = datetime.now(timezone.utc).isoformat()
    inserted: list[dict[str, Any]] = []
    with _LOCK:
        conn = _connect()
        try:
            for chunk_text in chunks:
                content_hash = hashlib.sha256(
                    f"{workspace_id}:{col}:{brand_clean}:{chunk_text}".encode("utf-8")
                ).hexdigest()
                existing = conn.execute(
                    "SELECT id FROM competitor_vectors WHERE content_hash = ? LIMIT 1",
                    (content_hash,),
                ).fetchone()
                if existing:
                    continue
                rec_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO competitor_vectors (
                        id, workspace_id, collection, brand, source, category,
                        observed_date, sentiment, ad_duration_days, hook_type,
                        tags_json, content, content_hash, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        rec_id,
                        str(workspace_id),
                        col,
                        brand_clean,
                        src,
                        cat_clean,
                        obs_date,
                        final_sentiment,
                        max(0, int(ad_duration_days or 0)),
                        final_hook,
                        json.dumps(final_tags, ensure_ascii=False),
                        chunk_text,
                        content_hash,
                        now_iso,
                    ),
                )
                inserted.append(
                    {
                        "id": rec_id,
                        "collection": col,
                        "brand": brand_clean,
                        "source": src,
                        "category": cat_clean,
                        "date": obs_date,
                        "sentiment": final_sentiment,
                        "ad_duration_days": max(0, int(ad_duration_days or 0)),
                        "hook_type": final_hook,
                        "tags": final_tags,
                        "content": chunk_text,
                    }
                )
            conn.commit()
        finally:
            conn.close()
    return inserted


def _time_decay_weight(observed_date_str: str, half_life_days: float = 45.0) -> float:
    """Time-Decay Scoring: ưu tiên dữ liệu mới hơn, tránh nhận định dựa trên xu hướng cũ."""
    try:
        obs = date.fromisoformat(observed_date_str[:10])
        age_days = max(0, (date.today() - obs).days)
    except ValueError:
        age_days = 60
    return math.exp(-math.log(2) * age_days / max(1.0, half_life_days))


def search_competitor_vectordb(
    *,
    workspace_id: str,
    query: str,
    collection: str = "",
    brand: str = "",
    source: str = "",
    sentiment: str = "",
    top_k: int = 20,
) -> list[dict[str, Any]]:
    """Agent 2: Hybrid Search (Metadata Filtering + Vector Similarity + Time-Decay Reranking)."""
    clauses = ["workspace_id = ?"]
    params: list[Any] = [str(workspace_id)]
    if collection and collection in VALID_COLLECTIONS:
        clauses.append("collection = ?")
        params.append(collection)
    if brand.strip():
        clauses.append("LOWER(brand) LIKE ?")
        params.append(f"%{brand.strip().lower()}%")
    if source and source in VALID_SOURCES:
        clauses.append("source = ?")
        params.append(source)
    if sentiment and sentiment in VALID_SENTIMENTS:
        clauses.append("sentiment = ?")
        params.append(sentiment)

    sql = (
        "SELECT id, collection, brand, source, category, observed_date, sentiment, "
        "ad_duration_days, hook_type, tags_json, content, created_at "
        f"FROM competitor_vectors WHERE {' AND '.join(clauses)} ORDER BY observed_date DESC LIMIT 500"
    )
    with _LOCK:
        conn = _connect()
        try:
            rows = conn.execute(sql, params).fetchall()
        finally:
            conn.close()

    if not rows:
        return []

    docs = [r[10] for r in rows]
    clean_q = clean_raw_text(query)
    if clean_q:
        try:
            vec = TfidfVectorizer(ngram_range=(1, 2), max_features=4096)
            matrix = vec.fit_transform(docs + [clean_q])
            sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()
        except Exception:
            sims = np.ones(len(docs)) * 0.25
    else:
        sims = np.ones(len(docs)) * 0.5

    ranked: list[dict[str, Any]] = []
    for idx, r in enumerate(rows):
        sim_score = float(sims[idx])
        decay = _time_decay_weight(r[5])
        duration_boost = 1.0 + min(0.25, (r[7] or 0) / 180.0)
        final_score = round((0.65 * sim_score + 0.35 * decay) * duration_boost, 4)
        ranked.append(
            {
                "id": r[0],
                "collection": r[1],
                "brand": r[2],
                "source": r[3],
                "category": r[4],
                "date": r[5],
                "sentiment": r[6],
                "ad_duration_days": r[7],
                "hook_type": r[8],
                "tags": json.loads(r[9] or "[]"),
                "content": r[10],
                "similarity": round(sim_score, 4),
                "time_decay": round(decay, 4),
                "score": final_score,
            }
        )
    ranked.sort(key=lambda item: item["score"], reverse=True)
    return ranked[: max(1, min(top_k, 50))]


def get_competitor_vectordb_stats(workspace_id: str) -> dict[str, Any]:
    with _LOCK:
        conn = _connect()
        try:
            rows = conn.execute(
                "SELECT collection, COUNT(*) FROM competitor_vectors WHERE workspace_id = ? GROUP BY collection",
                (str(workspace_id),),
            ).fetchall()
            brands = conn.execute(
                "SELECT DISTINCT brand FROM competitor_vectors WHERE workspace_id = ? ORDER BY brand ASC LIMIT 50",
                (str(workspace_id),),
            ).fetchall()
        finally:
            conn.close()

    by_collection = {col: 0 for col in VALID_COLLECTIONS}
    for col, cnt in rows:
        by_collection[col] = int(cnt)
    return {
        "total_vectors": sum(by_collection.values()),
        "collections": by_collection,
        "brands": [b[0] for b in brands],
    }

