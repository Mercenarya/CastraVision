import json
import os
import sys

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from Agents.lang_nemotron_super import (
    _fit_exact_char_count,
    _invoke_llm,
    _normalize_target_chars,
    _truncate_word_boundary,
    extract_ads_context,
)
from Agents.vector_store import search_vectordb
from Agents.win_campaign_criteria import (
    get_content_gen_criteria_prompt,
    get_strategy_studio_criteria_prompt,
)


def _clamp_score(value, default: int = 70) -> int:
    try:
        num = int(round(float(value)))
    except (TypeError, ValueError):
        return default
    return max(0, min(100, num))


def _normalize_str_list(value, fallback: list[str]) -> list[str]:
    if isinstance(value, list):
        items = [str(item).strip() for item in value if str(item).strip()]
        if items:
            return items[:5]
    elif isinstance(value, str) and value.strip():
        items = [line.strip("-• ").strip() for line in value.splitlines() if line.strip()]
        if items:
            return items[:5]
    return fallback


def _extract_json_object(raw_text: str) -> dict:
    text = (raw_text or "").strip()
    candidate = text
    if "```" in candidate:
        for part in candidate.split("```"):
            stripped = part.strip()
            if stripped.startswith("json"):
                stripped = stripped[4:].strip()
            if stripped.startswith("{") and "}" in stripped:
                candidate = stripped
                break
    if "{" in candidate and "}" in candidate:
        start = candidate.find("{")
        end = candidate.rfind("}") + 1
        try:
            obj = json.loads(candidate[start:end])
            if isinstance(obj, dict):
                return obj
        except (json.JSONDecodeError, TypeError, ValueError):
            pass
    return {}


def _build_strategy_validation_messages(
    *,
    strategy_objective: str,
    audience: str,
    campaign_name: str,
    strategy_message: str,
    strategy_rationale: str,
    note: str,
    context: dict,
) -> list:
    system_prompt = (
        "Bạn là AI Strategy Validation & Optimization Agent của CastraVision.\n"
        "Nhiệm vụ: Phân tích, chấm điểm và đề xuất phiên bản tối ưu cho Chiến lược Marketing (Strategy Studio) "
        "dựa trên Chiến dịch, Đối tượng mục tiêu, Thông điệp chiến lược và dữ liệu Meta Ads thực tế trong CONTEXT.\n"
        "QUY TẮC BẮT BUỘC:\n"
        "1. Đánh giá khách quan, chỉ dựa trên thông tin đầu vào và dữ liệu thực tế trong CONTEXT (không bịa số liệu).\n"
        "2. Trả về DUY NHẤT một JSON object hợp lệ (không markdown, không giải thích ngoài JSON) theo đúng schema:\n"
        "{\n"
        '  "overall_score": 0-100,\n'
        '  "verdict": "approved_ready" | "good_with_minor_edits" | "needs_revision",\n'
        '  "scores": {\n'
        '    "objective_clarity": 0-100,\n'
        '    "audience_targeting": 0-100,\n'
        '    "message_alignment": 0-100,\n'
        '    "market_fit": 0-100,\n'
        '    "channel_readiness": 0-100\n'
        "  },\n"
        '  "summary": "Nhận xét tổng quan ngắn gọn 1-2 câu bằng tiếng Việt",\n'
        '  "strengths": ["Điểm mạnh 1", "Điểm mạnh 2"],\n'
        '  "weaknesses": ["Điểm yếu / khoảng trống 1", "Điểm yếu / khoảng trống 2"],\n'
        '  "recommendations": ["Đề xuất điều chỉnh cụ thể 1", "Đề xuất điều chỉnh cụ thể 2"],\n'
        '  "suggested_sections": {\n'
        '    "strategy_objective": "Mục tiêu chiến lược rõ ràng, đo lường được (10-120 ký tự)",\n'
        '    "audience": "Mô tả chân dung đối tượng mục tiêu chi tiết (tối đa 2000 ký tự)",\n'
        '    "strategy_message": "Thông điệp cốt lõi đề xuất để dẫn dắt Content Gen",\n'
        '    "strategy_rationale": "Cơ sở lập luận chiến lược bám sát dữ liệu Meta Ads"\n'
        "  }\n"
        "}"
    )

    draft_payload = {
        "campaign_name": campaign_name,
        "strategy_objective": strategy_objective,
        "audience": audience,
        "strategy_message": strategy_message,
        "strategy_rationale": strategy_rationale,
        "review_note": note,
    }

    kb_hits = []
    try:
        kb_hits = search_vectordb(f"{campaign_name} {strategy_objective} {audience}", top_k=3)
    except Exception:
        kb_hits = []
    kb_block = (
        "\n\nKNOWLEDGE BASE (VectorDB):\n"
        + json.dumps(
            [{"source": h["source"], "title": h["title"], "content": h["content"][:450]} for h in kb_hits],
            ensure_ascii=False,
        )
        if kb_hits
        else ""
    )

    user_prompt = (
        f"CHIẾN LƯỢC CẦN PHÂN TÍCH & ĐÁNH GIÁ:\n{json.dumps(draft_payload, ensure_ascii=False, indent=2)}\n\n"
        f"{get_strategy_studio_criteria_prompt()}\n\n"
        f"CONTEXT META ADS:\n{context.get('context', '{}')}{kb_block}"
    )
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": [{"type": "text", "text": user_prompt}]},
    ]


def _parse_strategy_validation_response(
    raw_text: str,
    *,
    strategy_objective: str,
    audience: str,
    campaign_name: str,
    strategy_message: str,
    strategy_rationale: str,
) -> dict:
    obj = _extract_json_object(raw_text)
    raw_scores = obj.get("scores") if isinstance(obj.get("scores"), dict) else {}

    scores = {
        "objective_clarity": _clamp_score(raw_scores.get("objective_clarity"), 74 if len(strategy_objective) >= 10 else 45),
        "audience_targeting": _clamp_score(raw_scores.get("audience_targeting"), 75 if len(audience) >= 15 else 45),
        "message_alignment": _clamp_score(raw_scores.get("message_alignment"), 72),
        "market_fit": _clamp_score(raw_scores.get("market_fit"), 72),
        "channel_readiness": _clamp_score(raw_scores.get("channel_readiness"), 74),
    }
    computed_overall = round(sum(scores.values()) / len(scores))
    overall_score = _clamp_score(obj.get("overall_score"), computed_overall)

    verdict = str(obj.get("verdict") or "").strip().lower()
    if verdict not in {"approved_ready", "good_with_minor_edits", "needs_revision"}:
        if overall_score >= 82:
            verdict = "approved_ready"
        elif overall_score >= 65:
            verdict = "good_with_minor_edits"
        else:
            verdict = "needs_revision"

    raw_suggested = obj.get("suggested_sections") if isinstance(obj.get("suggested_sections"), dict) else {}
    sug_objective = _truncate_word_boundary(
        str(
            raw_suggested.get("strategy_objective")
            or strategy_objective
            or (f"Tăng trưởng chuyển đổi chiến dịch {campaign_name}" if campaign_name else "Tối ưu hiệu quả chiến dịch đa kênh")
        ),
        120,
    )
    if len(sug_objective) < 3:
        sug_objective = "Tối ưu mục tiêu chiến dịch"

    sug_audience = str(
        raw_suggested.get("audience")
        or audience
        or "Khách hàng mục tiêu độ tuổi 22-40 quan tâm sản phẩm chủ lực, từng tương tác quảng cáo."
    ).strip()[:2000]
    sug_message = str(raw_suggested.get("strategy_message") or strategy_message or sug_objective).strip()[:1000]
    sug_rationale = str(raw_suggested.get("strategy_rationale") or strategy_rationale or "").strip()[:2000]

    return {
        "overall_score": overall_score,
        "verdict": verdict,
        "scores": scores,
        "summary": str(obj.get("summary") or "").strip()
        or "Chiến lược đã được đánh giá theo mục tiêu, đối tượng mục tiêu, thông điệp và mức độ phù hợp dữ liệu Meta Ads.",
        "strengths": _normalize_str_list(
            obj.get("strengths"),
            ["Mục tiêu chiến lược có định hướng rõ cho giai đoạn triển khai Content Gen."],
        ),
        "weaknesses": _normalize_str_list(
            obj.get("weaknesses"),
            ["Cần cụ thể hóa KPI mục tiêu và chân dung hành vi khách hàng."],
        ),
        "recommendations": _normalize_str_list(
            obj.get("recommendations"),
            ["Bổ sung insight đối tượng và thông điệp định hướng rõ ràng hơn cho Content Gen."],
        ),
        "suggested_sections": {
            "strategy_objective": sug_objective,
            "audience": sug_audience,
            "strategy_message": sug_message,
            "strategy_rationale": sug_rationale,
        },
        "suggested_body_char_count": len(sug_audience),
    }


def _build_validation_messages(
    *,
    proposal_title: str,
    hook: str,
    headline: str,
    body: str,
    cta: str,
    channel: str,
    campaign_name: str,
    strategy_title: str,
    strategy_message: str,
    strategy_rationale: str,
    note: str,
    context: dict,
    target_chars: int | None = None,
) -> list:
    limit = _normalize_target_chars(target_chars)
    body_length_rule = (
        f"Trường 'suggested_sections.body' PHẢI có ĐÚNG {limit} ký tự (tính cả khoảng trắng và dấu câu)."
        if limit is not None
        else "Trường 'suggested_sections.body' súc tích, thuyết phục (150-600 ký tự) và không lặp hook/headline/cta."
    )

    system_prompt = (
        "Bạn là AI Content Validation & Optimization Agent của CastraVision.\n"
        "Nhiệm vụ: Phân tích, chấm điểm và đề xuất phiên bản cải thiện cho nội dung quảng cáo dựa trên chiến dịch, "
        "chiến lược đã duyệt (Approved Strategy) và dữ liệu hiệu suất Meta Ads thực tế trong CONTEXT.\n"
        "QUY TẮC BẮT BUỘC:\n"
        "1. Đánh giá khách quan, chỉ dựa trên nội dung đầu vào và dữ liệu thực tế trong CONTEXT (không bịa số liệu).\n"
        "2. Trả về DUY NHẤT một JSON object hợp lệ (không markdown, không giải thích ngoài JSON) theo đúng schema:\n"
        "{\n"
        '  "overall_score": 0-100,\n'
        '  "verdict": "approved_ready" | "good_with_minor_edits" | "needs_revision",\n'
        '  "scores": {\n'
        '    "hook": 0-100,\n'
        '    "headline": 0-100,\n'
        '    "body": 0-100,\n'
        '    "cta": 0-100,\n'
        '    "strategy_fit": 0-100\n'
        "  },\n"
        '  "summary": "Nhận xét tổng quan ngắn gọn 1-2 câu bằng tiếng Việt",\n'
        '  "strengths": ["Điểm mạnh 1", "Điểm mạnh 2"],\n'
        '  "weaknesses": ["Điểm yếu / rủi ro 1", "Điểm yếu / rủi ro 2"],\n'
        '  "recommendations": ["Đề xuất chỉnh sửa cụ thể 1", "Đề xuất chỉnh sửa cụ thể 2"],\n'
        '  "suggested_sections": {\n'
        '    "proposal_title": "Tên đề xuất tối đa 120 ký tự",\n'
        '    "hook": "Hook 0-3s thu hút (15-500 ký tự), không lặp trong body",\n'
        '    "headline": "Tiêu đề chính tối đa 60 ký tự",\n'
        f'    "body": "Body copy đã tối ưu. {body_length_rule}",\n'
        '    "cta": "Call to action ngắn gọn tối đa 80 ký tự"\n'
        "  }\n"
        "}"
    )

    draft_payload = {
        "channel": channel or "Meta",
        "campaign_name": campaign_name,
        "approved_strategy": {
            "title": strategy_title,
            "message": strategy_message,
            "rationale": strategy_rationale,
        },
        "content_draft": {
            "proposal_title": proposal_title,
            "hook": hook,
            "headline": headline,
            "body": body,
            "cta": cta,
        },
        "review_note": note,
        "target_body_chars": limit,
    }

    kb_hits = []
    try:
        kb_hits = search_vectordb(f"{campaign_name} {proposal_title} {hook} {headline}", top_k=3)
    except Exception:
        kb_hits = []
    kb_block = (
        "\n\nKNOWLEDGE BASE (VectorDB):\n"
        + json.dumps(
            [{"source": h["source"], "title": h["title"], "content": h["content"][:450]} for h in kb_hits],
            ensure_ascii=False,
        )
        if kb_hits
        else ""
    )

    user_prompt = (
        f"NỘI DUNG CẦN PHÂN TÍCH & ĐÁNH GIÁ:\n{json.dumps(draft_payload, ensure_ascii=False, indent=2)}\n\n"
        f"{get_content_gen_criteria_prompt()}\n\n"
        f"CONTEXT META ADS:\n{context.get('context', '{}')}{kb_block}"
    )
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": [{"type": "text", "text": user_prompt}]},
    ]


def _parse_validation_response(
    raw_text: str,
    *,
    proposal_title: str,
    hook: str,
    headline: str,
    body: str,
    cta: str,
    campaign_name: str,
    target_chars: int | None = None,
) -> dict:
    obj = _extract_json_object(raw_text)
    raw_scores = obj.get("scores") if isinstance(obj.get("scores"), dict) else {}

    scores = {
        "hook": _clamp_score(raw_scores.get("hook"), 72 if len(hook) >= 10 else 45),
        "headline": _clamp_score(raw_scores.get("headline"), 75 if headline else 40),
        "body": _clamp_score(raw_scores.get("body"), 74 if len(body) >= 30 else 45),
        "cta": _clamp_score(raw_scores.get("cta"), 75 if cta else 40),
        "strategy_fit": _clamp_score(raw_scores.get("strategy_fit"), 70),
    }
    computed_overall = round(sum(scores.values()) / len(scores))
    overall_score = _clamp_score(obj.get("overall_score"), computed_overall)

    verdict = str(obj.get("verdict") or "").strip().lower()
    if verdict not in {"approved_ready", "good_with_minor_edits", "needs_revision"}:
        if overall_score >= 82:
            verdict = "approved_ready"
        elif overall_score >= 65:
            verdict = "good_with_minor_edits"
        else:
            verdict = "needs_revision"

    raw_suggested = obj.get("suggested_sections") if isinstance(obj.get("suggested_sections"), dict) else {}

    sug_hook = _truncate_word_boundary(
        str(raw_suggested.get("hook") or hook or "Khám phá giải pháp nổi bật ngay hôm nay!"),
        500,
    )
    if len(sug_hook) < 10:
        sug_hook = "Khám phá giải pháp nổi bật ngay hôm nay!"

    sug_headline = _truncate_word_boundary(
        str(raw_suggested.get("headline") or headline or sug_hook),
        60,
    )
    sug_cta = _truncate_word_boundary(
        str(raw_suggested.get("cta") or cta or "Tìm hiểu thêm ngay"),
        80,
    )
    sug_title = _truncate_word_boundary(
        str(
            raw_suggested.get("proposal_title")
            or proposal_title
            or (f"{campaign_name} — {sug_headline}" if campaign_name else sug_headline)
        ),
        120,
    )
    if len(sug_title) < 3:
        sug_title = "Đề xuất nội dung tối ưu AI"

    raw_sug_body = str(raw_suggested.get("body") or body or sug_hook).strip()
    sug_body = (
        _fit_exact_char_count(raw_sug_body, target_chars)
        if target_chars is not None
        else raw_sug_body[:4000]
    )

    return {
        "overall_score": overall_score,
        "verdict": verdict,
        "scores": scores,
        "summary": str(obj.get("summary") or "").strip()
        or "Nội dung đã được phân tích theo cấu trúc Hook, Headline, Body copy, CTA và mức độ bám sát chiến lược.",
        "strengths": _normalize_str_list(
            obj.get("strengths"),
            ["Thông điệp rõ ràng, có cấu trúc đầy đủ các phần cơ bản."],
        ),
        "weaknesses": _normalize_str_list(
            obj.get("weaknesses"),
            ["Cần tăng tính cụ thể ở Hook 0–3s và làm nổi bật lợi ích khác biệt."],
        ),
        "recommendations": _normalize_str_list(
            obj.get("recommendations"),
            ["Tinh chỉnh Headline dưới 60 ký tự và bổ sung CTA trực diện hơn."],
        ),
        "suggested_sections": {
            "proposal_title": sug_title,
            "hook": sug_hook,
            "headline": sug_headline,
            "body": sug_body,
            "cta": sug_cta,
        },
        "suggested_body_char_count": len(sug_body),
    }


def run_validation_agent(
    *,
    mode: str = "content",
    proposal_title: str = "",
    hook: str = "",
    headline: str = "",
    body: str = "",
    cta: str = "",
    channel: str = "Meta",
    campaign_name: str = "",
    strategy_title: str = "",
    strategy_objective: str = "",
    audience: str = "",
    strategy_message: str = "",
    strategy_rationale: str = "",
    note: str = "",
    context: dict | None = None,
    days_back: int = 7,
    target_chars: int | None = None,
) -> dict:
    """Phân tích, chấm điểm và đề xuất cải thiện cho cả Strategy và Content Gen (3 role)."""
    ads_context = context if context is not None else extract_ads_context(days_back=days_back)
    normalized_mode = "strategy" if str(mode or "").strip().lower() == "strategy" else "content"

    if normalized_mode == "strategy":
        objective_text = (strategy_objective or proposal_title or strategy_title or "").strip()
        messages = _build_strategy_validation_messages(
            strategy_objective=objective_text,
            audience=audience,
            campaign_name=campaign_name,
            strategy_message=strategy_message,
            strategy_rationale=strategy_rationale,
            note=note,
            context=ads_context,
        )
        raw_reply = _invoke_llm(messages, max_tokens=1536).strip()
        parsed = _parse_strategy_validation_response(
            raw_reply,
            strategy_objective=objective_text,
            audience=audience,
            campaign_name=campaign_name,
            strategy_message=strategy_message,
            strategy_rationale=strategy_rationale,
        )
        return {
            **parsed,
            "mode": "strategy",
            "target_chars": None,
            "model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "api_status": ads_context.get("api_status", False),
            "account_id": ads_context.get("account_id"),
            "metrics_count": len(ads_context.get("metrics", [])),
            "ads_count": len(ads_context.get("ads_content", [])),
            "media_count": len(ads_context.get("media_files", [])),
            "error": ads_context.get("error"),
        }

    limit = _normalize_target_chars(target_chars)

    messages = _build_validation_messages(
        proposal_title=proposal_title,
        hook=hook,
        headline=headline,
        body=body,
        cta=cta,
        channel=channel,
        campaign_name=campaign_name,
        strategy_title=strategy_title,
        strategy_message=strategy_message,
        strategy_rationale=strategy_rationale,
        note=note,
        context=ads_context,
        target_chars=limit,
    )
    raw_reply = _invoke_llm(messages, max_tokens=max_tokens if (max_tokens := max(768, min(2560, (limit or 500) * 2 + 500))) else 1024).strip()
    parsed = _parse_validation_response(
        raw_reply,
        proposal_title=proposal_title,
        hook=hook,
        headline=headline,
        body=body,
        cta=cta,
        campaign_name=campaign_name,
        target_chars=limit,
    )

    return {
        **parsed,
        "mode": "content",
        "target_chars": limit,
        "model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "api_status": ads_context.get("api_status", False),
        "account_id": ads_context.get("account_id"),
        "metrics_count": len(ads_context.get("metrics", [])),
        "ads_count": len(ads_context.get("ads_content", [])),
        "media_count": len(ads_context.get("media_files", [])),
        "error": ads_context.get("error"),
    }


def main():
    context_ads = extract_ads_context()
    hook = input("Hook (0-3s): ").strip()
    headline = input("Headline: ").strip()
    body = input("Body copy: ").strip()
    cta = input("Call to action: ").strip()
    result = run_validation_agent(
        hook=hook,
        headline=headline,
        body=body,
        cta=cta,
        context=context_ads,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
