"""Competitor Intelligence & Insights API powered by VectorDB (3 collections + Time-Decay) and Nemotron Multi-Agent."""

from __future__ import annotations

import json
import logging
import re
from typing import Any

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from Agents.competitor_vectordb import (
    VALID_COLLECTIONS,
    auto_tag_metadata_heuristic,
    get_competitor_vectordb_stats,
    ingest_competitor_record,
    search_competitor_vectordb,
)
from Agents.lang_nemotron_super import run_agent

from .account_api import _json_body
from .permissions import request_auth, require_workspace_roles
from .supabase_client import SupabaseAPIError, user_client
from .views import error_response

logger = logging.getLogger("competitor_ai_api")


def _extract_json(text: str) -> dict[str, Any] | None:
    if not text:
        return None
    match = re.search(r"\{[\s\S]*\}", text.strip())
    if not match:
        return None
    try:
        parsed = json.loads(match.group(0))
        return parsed if isinstance(parsed, dict) else None
    except ValueError:
        return None


def _agent1_enrich_metadata(content: str, *, collection: str, brand: str) -> dict[str, Any]:
    """Agent 1 (Nemotron Nano / Heuristic): Tự động gắn nhãn sentiment, hook_type, tags."""
    heuristic = auto_tag_metadata_heuristic(content, collection=collection, brand=brand)
    try:
        prompt = (
            "Bạn là Agent 1 làm sạch và gắn nhãn Metadata cho dữ liệu phân tích đối thủ. "
            "Hãy trả về DUY NHẤT JSON object với các key: "
            "sentiment ('positive' | 'negative' | 'neutral' | 'pain_point'), "
            "hook_type ('Cảnh báo' | 'Review thực tế' | 'So sánh thành phần' | 'Giải pháp nhanh'), "
            "tags (mảng 3-6 từ khóa ngắn).\n"
            f"Thương hiệu: {brand}\nCollection: {collection}\nNội dung: {content[:1200]}"
        )
        res = run_agent(prompt, days_back=7, structured=False)
        parsed = _extract_json(str((res or {}).get("reply") or ""))
        if parsed:
            return {
                "sentiment": parsed.get("sentiment") or heuristic["sentiment"],
                "hook_type": parsed.get("hook_type") or heuristic["hook_type"],
                "tags": parsed.get("tags") if isinstance(parsed.get("tags"), list) else heuristic["tags"],
                "provider": "nemotron",
            }
    except Exception:
        pass
    return {**heuristic, "provider": "heuristic"}


def _agent3_synthesize(query: str, hits: list[dict[str, Any]]) -> dict[str, Any]:
    """Agent 3 (Nemotron Super/Ultra): Đối chiếu chéo Quảng cáo đối thủ vs Nỗi đau khách hàng vs Xu hướng."""
    ads_hits = [h for h in hits if h["collection"] == "competitor_ads"]
    voc_hits = [h for h in hits if h["collection"] == "voice_of_customer"]
    trend_hits = [h for h in hits if h["collection"] == "market_trends"]

    pain_points = [
        f"[{h['brand']}] {h['content'][:160]}"
        for h in voc_hits
        if h.get("sentiment") in {"pain_point", "negative"}
    ][:4]
    if not pain_points:
        pain_points = [f"[{h['brand']}] {h['content'][:160]}" for h in voc_hits[:3]]

    top_ads = [
        f"[{h['brand']} · {h['hook_type']} · {h['ad_duration_days']}d] {h['content'][:150]}"
        for h in ads_hits[:4]
    ]
    fallback = {
        "provider": "vectordb_synthesis",
        "summary": (
            f"Đã truy xuất {len(hits)} mẫu dữ liệu (Time-Decay): "
            f"{len(ads_hits)} mẫu quảng cáo đối thủ, {len(voc_hits)} phản hồi khách hàng, {len(trend_hits)} xu hướng thị trường."
        ),
        "competitor_highlights": top_ads or ["Chưa có mẫu quảng cáo đối thủ khớp bộ lọc."],
        "customer_pain_points": pain_points or ["Chưa ghi nhận nỗi đau khách hàng cụ thể trong tập lọc."],
        "market_gaps": [
            "Đối chiếu thông điệp quảng cáo đối thủ với các phản hồi 'pain_point' để khai thác góc tiếp cận chưa được giải quyết.",
            "Ưu tiên các hook dạng 'Review thực tế' và 'So sánh thành phần' cho nhóm khách hàng đang cân nhắc.",
        ],
        "recommended_angles": [
            f"Tập trung giải quyết trực diện nỗi đau từ Voice of Customer cho truy vấn: {query or 'Thị trường hiện tại'}",
            "Thử nghiệm 2–3 biến thể Hook 3s đầu dựa trên mẫu quảng cáo chạy lâu ngày (ad_duration_days cao).",
        ],
    }

    if not hits:
        return fallback

    context_lines = "\n".join(
        f"- [{h['collection']} | {h['brand']} | {h['date']} | score={h['score']} | sentiment={h['sentiment']} | hook={h['hook_type']}]: {h['content'][:280]}"
        for h in hits[:20]
    )
    prompt = (
        "Bạn là Agent 3 — Chuyên gia tổng hợp & Đề xuất chiến lược Competitor Intelligence (Nemotron). "
        "Hãy đối chiếu chéo dữ liệu Quảng cáo đối thủ (competitor_ads), Phản hồi khách hàng (voice_of_customer) và Xu hướng (market_trends) dưới đây, "
        "trả về DUY NHẤT một JSON object tiếng Việt với 5 key: "
        "summary (string), competitor_highlights (array string 2-4 mục), customer_pain_points (array string 2-4 mục), "
        "market_gaps (array string 2-3 mục), recommended_angles (array string 2-4 mục).\n"
        f"Câu hỏi phân tích: {query or 'Tổng hợp đối thủ và cơ hội thị trường'}\n"
        f"Dữ liệu VectorDB (đã lọc & xếp hạng Time-Decay):\n{context_lines}"
    )
    try:
        res = run_agent(prompt, days_back=7, structured=False)
        parsed = _extract_json(str((res or {}).get("reply") or ""))
        if parsed and parsed.get("summary"):
            return {
                "provider": "nemotron",
                "model": (res or {}).get("model"),
                "summary": str(parsed.get("summary") or fallback["summary"]),
                "competitor_highlights": list(parsed.get("competitor_highlights") or fallback["competitor_highlights"])[:5],
                "customer_pain_points": list(parsed.get("customer_pain_points") or fallback["customer_pain_points"])[:5],
                "market_gaps": list(parsed.get("market_gaps") or fallback["market_gaps"])[:4],
                "recommended_angles": list(parsed.get("recommended_angles") or fallback["recommended_angles"])[:5],
            }
    except Exception as exc:
        logger.warning("Nemotron Agent 3 synthesis fallback: %s", exc)
    return fallback


@csrf_exempt
@require_http_methods(["GET"])
@require_workspace_roles("admin", "manager", "member")
def competitor_vectordb_stats(request):
    context = request_auth(request)
    stats = get_competitor_vectordb_stats(str(context.workspace_id))
    return JsonResponse({"status": "success", **stats}, status=200)


@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager")
def competitor_vectordb_ingest(request):
    context = request_auth(request)
    data, failure = _json_body(request)
    if failure:
        return failure

    if data.get("sync_from_workspace") is True:
        synced = 0
        try:
            rows = user_client(context.access_token).request(
                "GET",
                "competitor_insights",
                params={
                    "workspace_id": f"eq.{context.workspace_id}",
                    "select": "id,keyword,summary,created_at",
                    "order": "created_at.desc",
                    "limit": "50",
                },
            )
            for row in rows or []:
                kw = str(row.get("keyword") or "").strip()
                raw_summary = row.get("summary")
                if not kw or not raw_summary:
                    continue
                summary_text = raw_summary if isinstance(raw_summary, str) else json.dumps(raw_summary, ensure_ascii=False)
                inserted = ingest_competitor_record(
                    workspace_id=str(context.workspace_id),
                    collection="competitor_ads",
                    brand=kw,
                    content=summary_text,
                    source="manual_research",
                    observed_date=str(row.get("created_at") or "")[:10],
                )
                synced += len(inserted)
        except SupabaseAPIError as exc:
            return error_response(exc.code, str(exc), exc.status)
        stats = get_competitor_vectordb_stats(str(context.workspace_id))
        return JsonResponse({"status": "success", "synced_chunks": synced, **stats}, status=200)

    brand = str(data.get("brand") or "").strip()
    content = str(data.get("content") or "").strip()
    collection = str(data.get("collection") or "competitor_ads").strip()
    source = str(data.get("source") or "manual_research").strip()
    category = str(data.get("category") or "skincare").strip()
    observed_date = str(data.get("date") or "").strip()
    ad_duration_days = int(data.get("ad_duration_days") or 0)
    use_ai_tagger = bool(data.get("auto_tag", True))

    if not brand or not content:
        return error_response("VALIDATION_ERROR", "Vui lòng nhập tên thương hiệu đối thủ và nội dung cần nạp.", 400)
    if collection not in VALID_COLLECTIONS:
        return error_response("VALIDATION_ERROR", "Collection phải thuộc competitor_ads, voice_of_customer hoặc market_trends.", 400)

    tagged = (
        _agent1_enrich_metadata(content, collection=collection, brand=brand)
        if use_ai_tagger
        else auto_tag_metadata_heuristic(content, collection=collection, brand=brand)
    )
    inserted = ingest_competitor_record(
        workspace_id=str(context.workspace_id),
        collection=collection,
        brand=brand,
        content=content,
        source=source,
        category=category,
        observed_date=observed_date,
        sentiment=str(data.get("sentiment") or tagged["sentiment"]),
        ad_duration_days=ad_duration_days,
        hook_type=str(data.get("hook_type") or tagged["hook_type"]),
        tags=data.get("tags") if isinstance(data.get("tags"), list) else tagged["tags"],
    )
    stats = get_competitor_vectordb_stats(str(context.workspace_id))
    return JsonResponse(
        {
            "status": "success",
            "inserted_count": len(inserted),
            "items": inserted,
            "agent1_tagging": tagged,
            **stats,
        },
        status=201,
    )


@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager", "member")
def competitor_vectordb_analyze(request):
    context = request_auth(request)
    data, failure = _json_body(request)
    if failure:
        return failure

    query = str(data.get("query") or "").strip()
    collection = str(data.get("collection") or "").strip()
    brand = str(data.get("brand") or "").strip()
    sentiment = str(data.get("sentiment") or "").strip()
    top_k = max(5, min(int(data.get("top_k") or 20), 50))

    hits = search_competitor_vectordb(
        workspace_id=str(context.workspace_id),
        query=query,
        collection=collection,
        brand=brand,
        sentiment=sentiment,
        top_k=top_k,
    )
    synthesis = _agent3_synthesize(query, hits)
    stats = get_competitor_vectordb_stats(str(context.workspace_id))
    return JsonResponse(
        {
            "status": "success",
            "query": query,
            "hits": hits,
            "synthesis": synthesis,
            **stats,
        },
        status=200,
    )

