"""Làm sạch, chuẩn hóa dữ liệu từ Docs/ và Agents/ rồi xây dựng VectorDB cục bộ (SQLite + TF-IDF/SVD)."""

from __future__ import annotations

import hashlib
import json
import os
import pickle
import re
import sqlite3
import threading
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.preprocessing import normalize

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
VECTORDB_DIR = BASE_DIR / "vectordb"
DB_PATH = VECTORDB_DIR / "castravision_vectordb.sqlite"
EMBEDDER_PATH = VECTORDB_DIR / "embedder.pkl"
CORPUS_PATH = VECTORDB_DIR / "cleaned_corpus.jsonl"
STATS_PATH = VECTORDB_DIR / "stats.json"

_CACHE_LOCK = threading.Lock()
_CACHED_STATE: dict[str, Any] | None = None

_SKIN_CONCERN_KEYWORDS = {
    "acne": ["acne", "pimple", "blemish", "salicylic", "bha", "zinc", "mụn", "bít tắc"],
    "hydration": ["hyaluronic", "hydrat", "moistur", "ceramide", "b5", "panthenol", "cấp ẩm", "khô", "phục hồi"],
    "brightening": ["niacinamide", "vitamin c", "ascorbic", "papaya", "arbutin", "bright", "dark spot", "thâm", "sáng da"],
    "anti_aging": ["retinol", "peptide", "collagen", "wrinkle", "aging", "lão hóa", "nếp nhăn"],
    "sun_care": ["sunscreen", "spf", "uv", "chống nắng"],
    "cleansing": ["cleanser", "cleansing", "exfoliant", "aha", "enzyme", "tẩy tế bào", "sữa rửa mặt"],
}

_ACTIVE_INGREDIENTS = [
    "Niacinamide",
    "Salicylic Acid",
    "Hyaluronic Acid",
    "Panthenol",
    "Retinol",
    "Vitamin C",
    "Zinc",
    "Ceramide",
    "Peptide",
    "Centella",
    "Papain",
    "Bromelain",
    "Collagen",
    "AHA",
    "BHA",
]


def _clean_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and np.isnan(value):
        return ""
    text = str(value)
    text = re.sub(r"</?s>|\[/?INST\]|<<SYS>>|<</SYS>>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    if text.lower() in {"nan", "none", "null", "n/a"}:
        return ""
    return text


def _detect_skin_concern(text: str) -> str:
    lower = text.lower()
    matched = [k for k, words in _SKIN_CONCERN_KEYWORDS.items() if any(w in lower for w in words)]
    return ",".join(matched) if matched else "general_skincare"


def _detect_ingredients(text: str) -> str:
    lower = text.lower()
    found = [ing for ing in _ACTIVE_INGREDIENTS if ing.lower() in lower]
    return ",".join(found)


def _make_record(
    *,
    source: str,
    domain: str,
    title: str,
    content: str,
    skin_concern: str = "",
    active_ingredient: str = "",
    funnel_stage: str = "all",
    content_type: str = "knowledge",
    platform: str = "meta",
    source_credibility: str = "high",
    extra: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    clean_title = _clean_text(title)[:220]
    clean_content = _clean_text(content)[:2400]
    if len(clean_content) < 25:
        return None
    digest = hashlib.sha256(f"{source}:{clean_title}:{clean_content}".encode("utf-8")).hexdigest()[:24]
    combined = f"{clean_title} {clean_content}"
    metadata = {
        "source": source,
        "domain": domain,
        "skin_concern": skin_concern or _detect_skin_concern(combined),
        "active_ingredient": active_ingredient or _detect_ingredients(combined),
        "funnel_stage": funnel_stage,
        "content_type": content_type,
        "platform": platform,
        "source_credibility": source_credibility,
    }
    if extra:
        metadata.update(extra)
    return {
        "id": digest,
        "source": source,
        "domain": domain,
        "title": clean_title or source,
        "content": clean_content,
        "metadata": metadata,
    }


def _extract_docx_records() -> list[dict[str, Any]]:
    docx_files = list((ROOT_DIR / "Docs").rglob("*CAMPAIGN*WIN*.docx"))
    if not docx_files:
        return []
    with zipfile.ZipFile(docx_files[0]) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    paragraphs = []
    for p in root.findall(".//w:p", ns):
        txt = _clean_text("".join(t.text for t in p.findall(".//w:t", ns) if t.text))
        if txt:
            paragraphs.append(txt)

    records: list[dict[str, Any]] = []
    section = "Tổng quan Win Campaign"
    buffer: list[str] = []
    for line in paragraphs:
        if re.match(r"^(I|II|III)\s*[–-]|^[1-6]\.\s+Yếu tố|^[1-4]\.\s+", line):
            if buffer:
                rec = _make_record(
                    source="win_campaign_docs",
                    domain="win_criteria",
                    title=section,
                    content=" ".join(buffer),
                    content_type="win_criteria_guideline",
                    platform="meta",
                    source_credibility="verified_internal_doc",
                )
                if rec:
                    records.append(rec)
                buffer = []
            section = line[:160]
        buffer.append(line)
        if sum(len(x) for x in buffer) >= 900:
            rec = _make_record(
                source="win_campaign_docs",
                domain="win_criteria",
                title=section,
                content=" ".join(buffer),
                content_type="win_criteria_guideline",
                platform="meta",
                source_credibility="verified_internal_doc",
            )
            if rec:
                records.append(rec)
            buffer = []
    if buffer:
        rec = _make_record(
            source="win_campaign_docs",
            domain="win_criteria",
            title=section,
            content=" ".join(buffer),
            content_type="win_criteria_guideline",
            platform="meta",
            source_credibility="verified_internal_doc",
        )
        if rec:
            records.append(rec)
    return records


def _extract_analytics_records() -> list[dict[str, Any]]:
    path = BASE_DIR / "Analytics/global-ads-performance/global_ads_performance_dataset.parquet"
    if not path.exists():
        return []
    df = pd.read_parquet(path).dropna(subset=["platform", "industry", "ROAS", "CTR", "CPA"])
    records: list[dict[str, Any]] = []
    grouped = (
        df.groupby(["platform", "industry", "campaign_type"], as_index=False)
        .agg(
            campaigns=("ROAS", "count"),
            avg_ctr=("CTR", "mean"),
            avg_cpc=("CPC", "mean"),
            avg_cpa=("CPA", "mean"),
            avg_roas=("ROAS", "mean"),
            total_spend=("ad_spend", "sum"),
            total_conversions=("conversions", "sum"),
        )
        .sort_values("avg_roas", ascending=False)
    )
    for _, row in grouped.iterrows():
        content = (
            f"Analytics Benchmark | Platform: {row['platform']} | Industry: {row['industry']} | "
            f"Campaign Type: {row['campaign_type']} | Samples: {int(row['campaigns'])} | "
            f"Avg CTR: {row['avg_ctr']*100:.2f}% | Avg CPC: ${row['avg_cpc']:.2f} | "
            f"Avg CPA: ${row['avg_cpa']:.2f} | Avg ROAS: {row['avg_roas']:.2f}x | "
            f"Total Conversions: {int(row['total_conversions'])}"
        )
        rec = _make_record(
            source="analytics_global_ads",
            domain="analytics",
            title=f"{row['platform']} - {row['industry']} ({row['campaign_type']})",
            content=content,
            funnel_stage="conversion" if row["avg_roas"] >= 2.5 else "testing",
            content_type="performance_benchmark",
            platform=str(row["platform"]).lower(),
            source_credibility="dataset_analytics",
        )
        if rec:
            records.append(rec)

    top_wins = df[df["ROAS"] >= 5.0].sort_values("ROAS", ascending=False).head(40)
    for _, row in top_wins.iterrows():
        content = (
            f"Winning Campaign Pattern ({row['country']}): {row['platform']} {row['campaign_type']} "
            f"for {row['industry']} achieved ROAS {row['ROAS']:.2f}x, CTR {row['CTR']*100:.2f}%, "
            f"CPA ${row['CPA']:.2f}, Spend ${row['ad_spend']:.2f}, Conversions {int(row['conversions'])}."
        )
        rec = _make_record(
            source="analytics_global_ads",
            domain="analytics",
            title=f"Win Pattern: {row['platform']} {row['industry']} ({row['ROAS']:.2f}x ROAS)",
            content=content,
            funnel_stage="scale",
            content_type="winning_campaign_metric",
            platform=str(row["platform"]).lower(),
            source_credibility="dataset_analytics",
        )
        if rec:
            records.append(rec)
    return records


def _extract_beauty_records() -> list[dict[str, Any]]:
    csv_path = BASE_DIR / "Products/Beauty/beauty_data.csv"
    if not csv_path.exists():
        return []
    df = pd.read_csv(csv_path, low_memory=False)
    df = df.dropna(subset=["name"])
    records: list[dict[str, Any]] = []
    for _, row in df.iterrows():
        brand = _clean_text(row.get("brand"))
        name = _clean_text(row.get("name"))
        category = _clean_text(row.get("category"))
        subcat = _clean_text(row.get("subcategory"))
        benefits = _clean_text(row.get("benefits"))
        ingredients = _clean_text(row.get("ingredients_simple") or row.get("ingredients_raw"))
        if ingredients:
            ingredients = ", ".join([x.strip() for x in ingredients.split("|")[:12] if x.strip()])
        flags = []
        if row.get("contains_fragrance") is False:
            flags.append("không hương liệu")
        if row.get("contains_parabens") is False:
            flags.append("không paraben")
        if row.get("contains_sulfates") is False:
            flags.append("không sulfate")
        if row.get("contains_drying_alcohol") is False:
            flags.append("không cồn khô")

        parts = [f"Sản phẩm skincare/beauty: {brand} - {name}."]
        if category or subcat:
            parts.append(f"Phân loại: {category}/{subcat}.")
        if benefits:
            parts.append(f"Công dụng: {benefits[:400]}.")
        if ingredients:
            parts.append(f"Hoạt chất chính: {ingredients[:450]}.")
        if flags:
            parts.append(f"Đặc tính an toàn: {', '.join(flags)}.")

        rec = _make_record(
            source="products_beauty",
            domain="products",
            title=f"{brand} {name}".strip(),
            content=" ".join(parts),
            funnel_stage="consideration",
            content_type="product_ingredient_profile",
            platform="meta",
            source_credibility="beauty_catalog_dataset",
        )
        if rec:
            records.append(rec)
    return records


def _extract_kbeauty_records() -> list[dict[str, Any]]:
    kb_dir = BASE_DIR / "Products/Kbeautyai"
    if not kb_dir.exists():
        return []
    records: list[dict[str, Any]] = []

    answer_packs_path = kb_dir / "answer-packs.json"
    if answer_packs_path.exists():
        ap = json.loads(answer_packs_path.read_text(encoding="utf-8"))
        for pack in ap.get("all_answer_packs", []):
            query = _clean_text(pack.get("canonical_query"))
            direct = _clean_text(pack.get("direct_answer"))
            group = _clean_text(pack.get("group"))
            intent = _clean_text(pack.get("intent"))
            variants = ", ".join([_clean_text(v) for v in (pack.get("query_variants") or [])[:4] if _clean_text(v)])
            content = f"K-Beauty Insight ({group}/{intent}): {query}. {direct}"
            if variants:
                content += f" Từ khóa liên quan: {variants}."
            rec = _make_record(
                source="products_kbeauty",
                domain="products",
                title=query or group,
                content=content,
                funnel_stage="awareness" if intent in ("how-to", "guide") else "consideration",
                content_type="kbeauty_answer_pack",
                platform="meta",
                source_credibility="kbeauty_citation_dataset",
            )
            if rec:
                records.append(rec)

    claims_path = kb_dir / "ai-commerce-claim-index.json"
    if claims_path.exists():
        ci = json.loads(claims_path.read_text(encoding="utf-8"))
        for item in ci.get("brand_claims", []):
            name = _clean_text(item.get("name_en"))
            rank = item.get("ai_exposure_rank")
            score = item.get("ai_exposure_score")
            state = _clean_text(item.get("claim_state"))
            content = f"K-Beauty Brand Benchmark: {name} (AI Exposure Rank #{rank}, Score {score}, Status: {state})."
            rec = _make_record(
                source="products_kbeauty",
                domain="products",
                title=f"Brand: {name}",
                content=content,
                content_type="brand_benchmark",
                platform="meta",
                source_credibility="kbeauty_citation_dataset",
            )
            if rec:
                records.append(rec)
    return records


def _extract_strategy_records() -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []

    # 1. Performance Marketing Playbooks
    perf_path = BASE_DIR / "Strategy/Performance-marketing/data/train-00000-of-00001.parquet"
    if perf_path.exists():
        df = pd.read_parquet(perf_path)
        for idx, row in df.iterrows():
            inp = _clean_text(row.get("input"))
            out = _clean_text(row.get("output"))
            rec = _make_record(
                source="strategy_performance_marketing",
                domain="strategy",
                title=f"Performance Marketing Playbook #{idx + 1}: {inp[:90]}",
                content=f"Scenario: {inp} | Recommendation: {out}",
                funnel_stage="scale",
                content_type="strategy_playbook",
                platform="meta,google,tiktok",
                source_credibility="performance_marketing_dataset",
            )
            if rec:
                records.append(rec)

    # 2. Marketing Social Media Dataset
    sm_path = BASE_DIR / "Strategy/marketing_social_media_set/marketing_social_media_dataset_v2.json"
    if sm_path.exists():
        items = json.loads(sm_path.read_text(encoding="utf-8"))
        if isinstance(items, list):
            for idx, item in enumerate(items):
                inst = _clean_text(item.get("instruction"))
                inp = _clean_text(item.get("input"))
                resp = _clean_text(item.get("response"))
                rec = _make_record(
                    source="strategy_social_media",
                    domain="strategy",
                    title=inst[:120] or f"Social Campaign #{idx + 1}",
                    content=f"Goal: {inst} | Context: {inp} | Action Plan: {resp}",
                    funnel_stage="testing",
                    content_type="campaign_scenario",
                    platform="meta,tiktok,instagram",
                    source_credibility="social_media_campaigns_dataset",
                )
                if rec:
                    records.append(rec)

    # 3. Ad Copy Generation Dataset (làm sạch token [INST]/<<SYS>>)
    for split_name in ("train-00000-of-00001-d82840aacfecce9b.parquet", "test-00000-of-00001-4fa17e6057d2cea3.parquet"):
        copy_path = BASE_DIR / "Strategy/ad-copy-gen/data" / split_name
        if not copy_path.exists():
            continue
        df = pd.read_parquet(copy_path)
        for _, row in df.iterrows():
            raw = _clean_text(row.get("content"))
            m_prod = re.search(r"Product:\s*(.*?)(?:Description:|$)", raw, re.IGNORECASE)
            m_desc = re.search(r"Description:\s*(.*?)(?:Ad:|$)", raw, re.IGNORECASE)
            m_ad = re.search(r"Ad:\s*(.*)$", raw, re.IGNORECASE)
            product = _clean_text(m_prod.group(1)) if m_prod else "Product Ad"
            desc = _clean_text(m_desc.group(1)) if m_desc else ""
            ad_copy = _clean_text(m_ad.group(1)) if m_ad else raw
            rec = _make_record(
                source="creative_ad_copy",
                domain="creative",
                title=f"Ad Copy Example: {product}",
                content=f"Product: {product} | Description: {desc} | Winning Ad Copy: {ad_copy}",
                funnel_stage="conversion",
                content_type="ad_copy_template",
                platform="meta",
                source_credibility="ad_copy_gen_dataset",
            )
            if rec:
                records.append(rec)
    return records


def build_clean_records() -> list[dict[str, Any]]:
    raw_records = [
        *_extract_docx_records(),
        *_extract_analytics_records(),
        *_extract_beauty_records(),
        *_extract_kbeauty_records(),
        *_extract_strategy_records(),
    ]
    deduped: dict[str, dict[str, Any]] = {}
    for rec in raw_records:
        deduped[rec["id"]] = rec
    return list(deduped.values())


def build_vectordb(*, force: bool = True) -> dict[str, Any]:
    global _CACHED_STATE
    if not force and DB_PATH.exists() and EMBEDDER_PATH.exists() and STATS_PATH.exists():
        return json.loads(STATS_PATH.read_text(encoding="utf-8"))

    records = build_clean_records()
    if not records:
        raise RuntimeError("Không tìm thấy dữ liệu hợp lệ để xây dựng VectorDB.")

    VECTORDB_DIR.mkdir(parents=True, exist_ok=True)
    texts = [f"{r['title']}\n{r['content']}" for r in records]

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=24000,
        min_df=1,
        sublinear_tf=True,
    )
    tfidf_matrix = vectorizer.fit_transform(texts)
    n_components = min(256, max(16, min(tfidf_matrix.shape) - 1))
    svd = TruncatedSVD(n_components=n_components, random_state=42)
    dense_embeddings = normalize(svd.fit_transform(tfidf_matrix), norm="l2").astype(np.float32)

    with open(EMBEDDER_PATH, "wb") as f:
        pickle.dump({"vectorizer": vectorizer, "svd": svd}, f)

    with open(CORPUS_PATH, "w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    tmp_db = VECTORDB_DIR / "castravision_vectordb.tmp.sqlite"
    if tmp_db.exists():
        tmp_db.unlink()

    conn = sqlite3.connect(str(tmp_db))
    try:
        conn.execute(
            """
            CREATE TABLE documents (
                id TEXT PRIMARY KEY,
                source TEXT NOT NULL,
                domain TEXT NOT NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                metadata_json TEXT NOT NULL,
                embedding BLOB NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute("CREATE INDEX idx_documents_source ON documents(source)")
        conn.execute("CREATE INDEX idx_documents_domain ON documents(domain)")
        now_iso = datetime.now(timezone.utc).isoformat()
        conn.executemany(
            "INSERT INTO documents (id, source, domain, title, content, metadata_json, embedding, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [
                (
                    rec["id"],
                    rec["source"],
                    rec["domain"],
                    rec["title"],
                    rec["content"],
                    json.dumps(rec["metadata"], ensure_ascii=False),
                    dense_embeddings[idx].tobytes(),
                    now_iso,
                )
                for idx, rec in enumerate(records)
            ],
        )
        conn.commit()
    finally:
        conn.close()

    if DB_PATH.exists():
        DB_PATH.unlink()
    tmp_db.replace(DB_PATH)

    by_source: dict[str, int] = {}
    by_domain: dict[str, int] = {}
    for rec in records:
        by_source[rec["source"]] = by_source.get(rec["source"], 0) + 1
        by_domain[rec["domain"]] = by_domain.get(rec["domain"], 0) + 1

    stats = {
        "total_documents": len(records),
        "embedding_dim": int(dense_embeddings.shape[1]),
        "by_source": by_source,
        "by_domain": by_domain,
        "built_at": datetime.now(timezone.utc).isoformat(),
        "db_path": str(DB_PATH),
    }
    STATS_PATH.write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")

    with _CACHE_LOCK:
        _CACHED_STATE = None
    return stats


def _load_vectordb_state() -> dict[str, Any] | None:
    global _CACHED_STATE
    with _CACHE_LOCK:
        if _CACHED_STATE is not None:
            return _CACHED_STATE
        if not DB_PATH.exists() or not EMBEDDER_PATH.exists():
            return None
        with open(EMBEDDER_PATH, "rb") as f:
            models = pickle.load(f)
        conn = sqlite3.connect(str(DB_PATH))
        try:
            rows = conn.execute(
                "SELECT id, source, domain, title, content, metadata_json, embedding FROM documents"
            ).fetchall()
        finally:
            conn.close()
        if not rows:
            return None
        embeddings = np.vstack([np.frombuffer(r[6], dtype=np.float32) for r in rows])
        docs = [
            {
                "id": r[0],
                "source": r[1],
                "domain": r[2],
                "title": r[3],
                "content": r[4],
                "metadata": json.loads(r[5]),
            }
            for r in rows
        ]
        _CACHED_STATE = {
            "vectorizer": models["vectorizer"],
            "svd": models["svd"],
            "embeddings": embeddings,
            "docs": docs,
        }
        return _CACHED_STATE


def search_vectordb(
    query: str,
    *,
    top_k: int = 5,
    domains: list[str] | None = None,
    sources: list[str] | None = None,
) -> list[dict[str, Any]]:
    clean_query = _clean_text(query)
    if not clean_query:
        return []
    state = _load_vectordb_state()
    if not state:
        return []

    q_vec = state["svd"].transform(state["vectorizer"].transform([clean_query]))
    q_vec = normalize(q_vec, norm="l2").astype(np.float32)[0]
    scores = state["embeddings"] @ q_vec

    allowed_domains = set(domains) if domains else None
    allowed_sources = set(sources) if sources else None

    candidates: list[tuple[float, dict[str, Any]]] = []
    for idx, doc in enumerate(state["docs"]):
        if allowed_domains and doc["domain"] not in allowed_domains:
            continue
        if allowed_sources and doc["source"] not in allowed_sources:
            continue
        candidates.append((float(scores[idx]), doc))

    candidates.sort(key=lambda pair: pair[0], reverse=True)
    results: list[dict[str, Any]] = []
    for score, doc in candidates[: max(1, min(top_k, 20))]:
        results.append(
            {
                "id": doc["id"],
                "source": doc["source"],
                "domain": doc["domain"],
                "title": doc["title"],
                "content": doc["content"],
                "metadata": doc["metadata"],
                "score": round(score, 4),
            }
        )
    return results


if __name__ == "__main__":
    result = build_vectordb(force=True)
    print(json.dumps(result, ensure_ascii=False, indent=2))

