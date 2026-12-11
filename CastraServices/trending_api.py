from __future__ import annotations

import json
import logging
import re
from typing import Any

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from Agents.lang_nemotron_super import run_agent
from Agents.vector_store import search_vectordb
from Agents.win_campaign_criteria import get_keyword_strategy_criteria_prompt
from Utils.trending_view import search_trending_keywords

from .permissions import require_workspace_roles
from .ttl_cache import cache_get, cache_set

logger = logging.getLogger("trending_api")
TRENDS_CACHE_TTL_SECONDS = 900


def _parse_int(value, *, default: int, minimum: int, maximum: int, name: str) -> int:
    if value is None or value == "":
        return default
    try:
        parsed = int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{name} phải là số nguyên.") from exc
    if parsed < minimum or parsed > maximum:
        raise ValueError(f"{name} phải nằm trong khoảng từ {minimum} đến {maximum}.")
    return parsed


def _build_fallback_recommendation(result: dict[str, Any], campaign_name: str) -> dict[str, Any]:
    top_items = result.get("top") or []
    rising_items = result.get("rising") or []
    keywords = result.get("keywords") or []
    months = result.get("months", 12)
    camp_label = campaign_name or (", ".join(keywords) if keywords else "Chiến dịch")

    top_queries = [item["query"] for item in top_items[:3] if item.get("query")]
    rising_queries = [item["query"] for item in rising_items[:3] if item.get("query")]

    if rising_queries:
        hook_angles = [f"Hook 3s đầu khai thác xu hướng tăng trưởng: \"{q}\"" for q in rising_queries]
    else:
        hook_angles = ["Tập trung vào lợi ích nổi bật nhất trong 3 giây đầu video."]

    if top_queries:
        retargeting_angles = [f"Nội dung giải đáp/so sánh cho từ khóa phổ biến: \"{q}\"" for q in top_queries]
    else:
        retargeting_angles = ["Bổ sung bằng chứng thực tế (review, bảng so sánh) cho tệp Retargeting."]

    objective_text = f"Tăng chuyển đổi {camp_label} qua từ khóa xu hướng ({months}T)"[:120]
    audience_parts = [
        f"Người dùng quan tâm {', '.join(keywords)}" if keywords else "Khách hàng mục tiêu theo xu hướng",
    ]
    if rising_queries:
        audience_parts.append(f"Nhóm tìm kiếm mới nổi: {', '.join(rising_queries)}")
    if top_queries:
        audience_parts.append(f"Nhóm đang so sánh/cân nhắc: {', '.join(top_queries)}")

    evaluation = (
        f"Trong {months} tháng qua tại {result.get('geo', 'VN')}, ghi nhận {len(top_items)} từ khóa Top "
        f"và {len(rising_items)} từ khóa Rising liên quan đến {', '.join(keywords)}. "
        "Áp dụng 6 yếu tố Win Campaign: dùng nhóm Rising làm Hook 3s đầu cho giai đoạn Test ABO (tệp Broad, ngân sách >= 3–5x CPA, Frequency < 2.5–3.0), "
        "dùng nhóm Top cho Retargeting & tối ưu chốt đơn (phản hồi 1–3 phút / Landing Page), mục tiêu CTR > 1.5%, Hook Rate > 25% và ROAS > 2.5."
    )

    return {
        "provider": "fallback",
        "win_criteria_applied": True,
        "evaluation": evaluation,
        "recommended_objective": objective_text,
        "recommended_audience": " | ".join(audience_parts)[:2000],
        "hook_angles": hook_angles,
        "retargeting_angles": retargeting_angles,
    }


def _extract_json_block(text: str) -> dict[str, Any] | None:
    if not text:
        return None
    cleaned = text.strip()
    match = re.search(r"\{[\s\S]*\}", cleaned)
    if not match:
        return None
    try:
        parsed = json.loads(match.group(0))
        return parsed if isinstance(parsed, dict) else None
    except ValueError:
        return None


def _evaluate_trending_strategy(result: dict[str, Any], *, campaign_name: str = "") -> dict[str, Any]:
    """Dùng AI Agent đánh giá kết quả Top/Rising và đề xuất Strategy cho chiến dịch được chọn."""
    fallback = _build_fallback_recommendation(result, campaign_name)
    top_summary = ", ".join(f"{i['query']} ({i['value']})" for i in (result.get("top") or [])[:5]) or "Không có"
    rising_summary = ", ".join(f"{i['query']} (+{i['value']}%)" for i in (result.get("rising") or [])[:5]) or "Không có"
    camp_label = campaign_name or "Chưa chọn tên chiến dịch cụ thể"
    kw_list = result.get("keywords") or []

    vectordb_hits = []
    try:
        vectordb_hits = search_vectordb(f"{camp_label} {' '.join(kw_list)}", top_k=3)
    except Exception:
        vectordb_hits = []
    vectordb_block = (
        "\n- Ngữ cảnh tham chiếu từ VectorDB:\n"
        + "\n".join(f"  * [{h['source']}] {h['title']}: {h['content'][:240]}" for h in vectordb_hits)
        if vectordb_hits
        else ""
    )

    prompt = (
        "Bạn là chuyên gia hoạch định chiến lược Marketing. Hãy phân tích dữ liệu Google Trends sau và trả về DUY NHẤT một JSON object "
        "với các key: evaluation (string), recommended_objective (string <= 110 ký tự), recommended_audience (string <= 600 ký tự), "
        "hook_angles (array string 2-3 mục), retargeting_angles (array string 2-3 mục).\n"
        f"{get_keyword_strategy_criteria_prompt()}\n"
        f"- Chiến dịch được chọn: {camp_label}\n"
        f"- Từ khóa gốc: {', '.join(kw_list)}\n"
        f"- Khoảng thời gian: {result.get('months', 12)} tháng ({result.get('geo', 'VN')})\n"
        f"- Từ khóa TOP (phổ biến): {top_summary}\n"
        f"- Từ khóa RISING (tăng trưởng mạnh): {rising_summary}"
        f"{vectordb_block}\n"
        "Trả lời bằng tiếng Việt ngắn gọn, thực tế, bám sát 6 yếu tố Win Campaign (không thêm markdown ngoài JSON)."
    )

    try:
        agent_res = run_agent(
            prompt,
            days_back=7,
            structured=False,
            campaign_name=campaign_name,
        )
        reply = str((agent_res or {}).get("reply") or "")
        parsed = _extract_json_block(reply)
        if not parsed:
            return fallback

        evaluation = str(parsed.get("evaluation") or "").strip() or fallback["evaluation"]
        rec_obj = str(parsed.get("recommended_objective") or "").strip()[:120] or fallback["recommended_objective"]
        rec_aud = str(parsed.get("recommended_audience") or "").strip()[:2000] or fallback["recommended_audience"]
        hooks = [str(x).strip() for x in (parsed.get("hook_angles") or []) if str(x).strip()][:3] or fallback["hook_angles"]
        retarg = [str(x).strip() for x in (parsed.get("retargeting_angles") or []) if str(x).strip()][:3] or fallback["retargeting_angles"]

        return {
            "provider": "ai",
            "model": (agent_res or {}).get("model"),
            "win_criteria_applied": True,
            "vectordb_sources": [
                {"source": h["source"], "title": h["title"], "score": h["score"]}
                for h in vectordb_hits
            ],
            "evaluation": evaluation,
            "recommended_objective": rec_obj,
            "recommended_audience": rec_aud,
            "hook_angles": hooks,
            "retargeting_angles": retarg,
        }
    except Exception as exc:
        logger.warning("AI trending evaluation fallback triggered: %s", exc)
        return fallback


@csrf_exempt
@require_http_methods(["POST"])
@require_workspace_roles("admin", "manager", "member")
def trending_keywords_search(request):
    """Tìm kiếm từ khóa xu hướng (top & rising) và tự động đánh giá/đề xuất Strategy bằng AI."""
    try:
        body = json.loads((request.body or b"{}").decode("utf-8"))
    except ValueError:
        return JsonResponse(
            {"error": {"code": "INVALID_JSON", "message": "Dữ liệu JSON không hợp lệ."}},
            status=400,
        )
    if not isinstance(body, dict):
        return JsonResponse(
            {"error": {"code": "VALIDATION_ERROR", "message": "Cần truyền JSON object."}},
            status=400,
        )

    keywords = body.get("keywords")
    geo = str(body.get("geo") or "VN").strip() or "VN"
    campaign_name = str(body.get("campaign_name") or "").strip()[:160]
    auto_ai = bool(body.get("auto_ai", True))
    force_refresh = bool(body.get("refresh", False))

    try:
        months = _parse_int(body.get("months"), default=12, minimum=1, maximum=12, name="Số tháng")
        head = _parse_int(body.get("head"), default=10, minimum=1, maximum=10, name="Số lượng Head")
    except ValueError as exc:
        return JsonResponse(
            {"error": {"code": "VALIDATION_ERROR", "message": str(exc)}},
            status=400,
        )

    normalized_kw = (
        ",".join(str(k).strip().lower() for k in keywords if str(k).strip())
        if isinstance(keywords, list)
        else str(keywords or "").strip().lower()
    )
    cache_key = f"trends:{geo}:{months}:{head}:{auto_ai}:{campaign_name.lower()}:{normalized_kw}"
    if not force_refresh:
        hit, cached_payload, _ = cache_get(cache_key)
        if hit and isinstance(cached_payload, dict):
            return JsonResponse({**cached_payload, "cached": True, "stale_fallback": False})

    try:
        result = search_trending_keywords(
            keywords,
            months=months,
            head=head,
            geo=geo,
        )
    except ValueError as exc:
        return JsonResponse(
            {"error": {"code": "VALIDATION_ERROR", "message": str(exc)}},
            status=400,
        )
    except Exception as exc:
        logger.warning("Google Trends query failed: %s", exc)
        hit, stale_payload, _ = cache_get(cache_key, allow_stale=True)
        if hit and isinstance(stale_payload, dict):
            return JsonResponse({**stale_payload, "cached": True, "stale_fallback": True})
        return JsonResponse(
            {
                "error": {
                    "code": "TRENDS_UPSTREAM_UNAVAILABLE",
                    "message": "Không thể truy vấn Google Trends lúc này (có thể bị giới hạn tần suất). Vui lòng thử lại sau.",
                }
            },
            status=503,
        )

    ai_recommendation = (
        _evaluate_trending_strategy(result, campaign_name=campaign_name)
        if auto_ai
        else None
    )

    payload = {
        "status": "success",
        "campaign_name": campaign_name,
        **result,
        "ai_recommendation": ai_recommendation,
    }
    cache_set(cache_key, payload, ttl_seconds=TRENDS_CACHE_TTL_SECONDS)
    return JsonResponse({**payload, "cached": False, "stale_fallback": False})
