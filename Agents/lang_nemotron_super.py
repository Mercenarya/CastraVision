import json
import os
import sys
from datetime import date, timedelta

from facebook_business.adobjects.ad import Ad
from facebook_business.adobjects.adaccount import AdAccount
from facebook_business.adobjects.adcreative import AdCreative

try:
    from langchain_nvidia_ai_endpoints import ChatNVIDIA
except ImportError:
    ChatNVIDIA = None

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from Datasources.facebookAgent.meta_request import (
    AD_ACCOUNT_ID,
    fetch_raw_insights,
    init_facebook_api,
    normalize_insights,
)
from Datasources.facebookAgent.meta_status import check_facebook_api_status
from Agents.nemotron_quota import record_nemotron_usage
from Agents.vector_store import search_vectordb
from Agents.win_campaign_criteria import get_content_gen_criteria_prompt


def _extract_creative_details(creative_data: dict) -> dict:
    """Chuẩn hóa nội dung (text) và file phương tiện (ảnh/video) từ AdCreative của Meta."""
    story_spec = creative_data.get("object_story_spec") or {}
    link_data = story_spec.get("link_data") or {}
    video_data = story_spec.get("video_data") or {}

    title = (
        creative_data.get("title")
        or link_data.get("name")
        or video_data.get("title")
        or creative_data.get("name")
        or ""
    )
    body = (
        creative_data.get("body")
        or link_data.get("message")
        or video_data.get("link_description")
        or ""
    )
    video_id = creative_data.get("video_id") or video_data.get("video_id")
    image_url = (
        creative_data.get("image_url")
        or video_data.get("image_url")
        or creative_data.get("thumbnail_url")
        or ""
    )
    thumbnail_url = creative_data.get("thumbnail_url") or image_url

    media_type = "video" if video_id else ("image" if image_url else "none")
    media_url = (
        f"https://www.facebook.com/video.php?v={video_id}" if video_id else image_url
    )

    return {
        "creative_id": creative_data.get("id"),
        "title": title,
        "body": body,
        "media_type": media_type,
        "image_url": image_url,
        "thumbnail_url": thumbnail_url,
        "video_id": video_id,
        "media_url": media_url,
    }


def _load_synced_meta_store(context_stats: dict) -> None:
    """Nạp dữ liệu Meta Ads đã đồng bộ tại config/meta_campaigns_store.json khi live token hết hạn."""
    store_path = os.path.join(PROJECT_ROOT, "config", "meta_campaigns_store.json")
    if not os.path.exists(store_path):
        return
    try:
        with open(store_path, "r", encoding="utf-8") as f:
            campaigns = json.load(f)
        if not isinstance(campaigns, list):
            return
        for camp in campaigns:
            for adset in camp.get("adsets", []):
                for ad in adset.get("ads", []):
                    context_stats["metrics"].append(
                        {
                            "campaign_id": camp.get("campaign_id"),
                            "campaign_name": camp.get("campaign_name"),
                            "adset_id": adset.get("adset_id"),
                            "adset_name": adset.get("adset_name"),
                            "ad_id": ad.get("ad_id"),
                            "ad_name": ad.get("ad_name"),
                            "impressions": ad.get("impressions", 0),
                            "clicks": ad.get("clicks", 0),
                            "spend": ad.get("spend", 0),
                            "reach": ad.get("reach", 0),
                            "ctr": ad.get("ctr", 0),
                            "cpc": ad.get("cpc", 0),
                            "cpm": ad.get("cpm", 0),
                            "conversions": ad.get("conversions", 0),
                            "revenue": ad.get("revenue", 0),
                            "cpa": ad.get("cpa"),
                            "roas": ad.get("roas"),
                        }
                    )
                    context_stats["ads_content"].append(
                        {
                            "ad_id": ad.get("ad_id"),
                            "ad_name": ad.get("ad_name"),
                            "status": ad.get("status"),
                            "campaign_id": camp.get("campaign_id"),
                            "adset_id": adset.get("adset_id"),
                            "creative_id": ad.get("creative_id"),
                            "title": ad.get("title") or ad.get("product_name") or "",
                            "body": ad.get("body") or "",
                            "media_type": ad.get("media_type", "image"),
                            "image_url": ad.get("image_url", ""),
                            "thumbnail_url": ad.get("thumbnail_url") or ad.get("image_url", ""),
                            "video_id": ad.get("video_id"),
                            "media_url": ad.get("video_url") or ad.get("image_url", ""),
                        }
                    )
                    media_url = ad.get("video_url") or ad.get("image_url")
                    if media_url:
                        context_stats["media_files"].append(
                            {
                                "ad_id": ad.get("ad_id"),
                                "ad_name": ad.get("ad_name"),
                                "media_type": ad.get("media_type", "image"),
                                "media_url": media_url,
                                "thumbnail_url": ad.get("thumbnail_url") or ad.get("image_url"),
                                "video_id": ad.get("video_id"),
                            }
                        )
    except Exception as exc:
        context_stats["store_fallback_error"] = str(exc)


def extract_ads_context(days_back: int = 7) -> dict:
    """
    Lấy chỉ số hiệu suất, nội dung quảng cáo và file phương tiện (ảnh/video)
    từ Meta Ads Manager thông qua Datasources/facebookAgent/.
    """
    end_date = date.today()
    start_date = end_date - timedelta(days=days_back)

    context_stats = {
        "api_status": False,
        "account_id": AD_ACCOUNT_ID,
        "date_range": f"{start_date.strftime('%Y-%m-%d')} to {end_date.strftime('%Y-%m-%d')}",
        "currency": "VND",
        "metrics": [],
        "ads_content": [],
        "media_files": [],
        "context": "",
    }

    try:
        context_stats["api_status"] = check_facebook_api_status()
        if not context_stats["api_status"]:
            context_stats["error"] = "Meta Access Token không hợp lệ hoặc đã hết hạn."
            _load_synced_meta_store(context_stats)
        else:
            init_facebook_api()

            # 1. Lấy các chỉ số hiệu suất từ Meta Insights API qua meta_request.py
            raw_insights = fetch_raw_insights(days_back=days_back)
            df_insights = normalize_insights(raw_insights) if raw_insights else None
            if df_insights is not None and not df_insights.empty:
                context_stats["metrics"] = df_insights.to_dict(orient="records")

            # 2. Lấy nội dung & file phương tiện (ảnh, video) trực tiếp từ Meta Ads Manager
            account = AdAccount(AD_ACCOUNT_ID)
            ads_cursor = account.get_ads(
                fields=[
                    Ad.Field.id,
                    Ad.Field.name,
                    Ad.Field.status,
                    Ad.Field.campaign_id,
                    Ad.Field.adset_id,
                    Ad.Field.creative,
                ],
                params={"limit": 50},
            )

            creative_fields = [
                AdCreative.Field.id,
                AdCreative.Field.name,
                AdCreative.Field.title,
                AdCreative.Field.body,
                AdCreative.Field.image_url,
                AdCreative.Field.thumbnail_url,
                AdCreative.Field.video_id,
                AdCreative.Field.object_story_spec,
            ]

            for ad in ads_cursor:
                ad_id = ad.get("id")
                ad_name = ad.get("name")
                creative_ref = ad.get("creative") or {}
                creative_id = creative_ref.get("id")
                creative_info = {}

                if creative_id:
                    creative = AdCreative(creative_id)
                    creative.api_get(fields=creative_fields)
                    creative_info = _extract_creative_details(dict(creative))

                ad_entry = {
                    "ad_id": ad_id,
                    "ad_name": ad_name,
                    "status": ad.get("status"),
                    "campaign_id": ad.get("campaign_id"),
                    "adset_id": ad.get("adset_id"),
                    **creative_info,
                }
                context_stats["ads_content"].append(ad_entry)

                if creative_info.get("media_url") or creative_info.get("image_url"):
                    context_stats["media_files"].append(
                        {
                            "ad_id": ad_id,
                            "ad_name": ad_name,
                            "media_type": creative_info.get("media_type"),
                            "media_url": creative_info.get("media_url"),
                            "thumbnail_url": creative_info.get("thumbnail_url"),
                            "video_id": creative_info.get("video_id"),
                        }
                    )

    except Exception as exc:
        context_stats["error"] = str(exc)
        if not context_stats["ads_content"]:
            _load_synced_meta_store(context_stats)

    # Tổng hợp context ngắn gọn phục vụ prompt cho Agent
    summary_payload = {
        "account_id": context_stats["account_id"],
        "date_range": context_stats["date_range"],
        "currency": context_stats["currency"],
        "metrics_count": len(context_stats["metrics"]),
        "metrics": context_stats["metrics"][:15],
        "ads_content": context_stats["ads_content"][:15],
        "media_files": context_stats["media_files"][:15],
    }
    context_stats["context"] = json.dumps(summary_payload, ensure_ascii=False, indent=2)
    return context_stats


SYSTEM_INSTRUCTION = (
    "Bạn là trợ lý phân tích dữ liệu và sáng tạo nội dung Meta Ads của CastraVision.\n"
    "QUY TẮC BẮT BUỘC:\n"
    "1. CHỈ trả lời các yêu cầu liên quan đến Marketing, Meta Ads, sáng tạo nội dung quảng cáo, chỉ số quảng cáo và media quảng cáo.\n"
    "   Nếu yêu cầu KHÔNG liên quan, hãy từ chối ngắn gọn trong 1 câu: "
    "'Tôi chỉ hỗ trợ các yêu cầu liên quan đến dữ liệu và chiến dịch Meta Ads.'\n"
    "2. Thực hiện ĐÚNG trọng tâm yêu cầu của người dùng, chỉ sử dụng dữ liệu thực tế có trong CONTEXT (không tự bịa số liệu).\n"
    "3. RÚT NGẮN CÂU TRẢ LỜI 50%: Trả lời cực kỳ súc tích, bỏ qua lời chào và giải thích dài dòng, "
    "ưu tiên gạch đầu dòng ngắn kèm số liệu/nội dung chính (tối đa khoảng 3–6 ý, dưới 120 từ)."
)


def _normalize_target_chars(target_chars: int | None) -> int | None:
    if target_chars is None:
        return None
    value = int(target_chars)
    if value < 50:
        return 50
    if value > 4000:
        return 4000
    return value


def _fit_exact_char_count(text: str, target_chars: int | None) -> str:
    """Đảm bảo độ dài kết quả khớp chính xác tuyệt đối với target_chars."""
    cleaned = " ".join((text or "").replace("\r\n", "\n").split("\n")).strip()
    if target_chars is None:
        return (text or "").strip()

    if len(cleaned) == target_chars:
        return cleaned

    if len(cleaned) > target_chars:
        if target_chars <= 3:
            return cleaned[:target_chars]
        cut = cleaned[:target_chars]
        if len(cleaned) > target_chars and cleaned[target_chars] != " " and " " in cut:
            word_cut = cut.rsplit(" ", 1)[0].rstrip(" ,;:-")
            if len(word_cut) >= int(target_chars * 0.8):
                pad_needed = target_chars - len(word_cut)
                filler = " Tìm hiểu thêm ngay!"
                if pad_needed == 1:
                    return word_cut + "."
                if pad_needed <= len(filler):
                    return (word_cut + filler[:pad_needed]).ljust(target_chars, ".")
        return cut

    # Nếu ngắn hơn target_chars, bổ sung câu CTA tự nhiên rồi cắt đúng độ dài
    cta_addons = [
        " Liên hệ ngay hôm nay để nhận tư vấn và ưu đãi tốt nhất.",
        " Inbox ngay để được chuyên viên hỗ trợ chi tiết và báo giá nhanh.",
        " Khám phá ngay giải pháp phù hợp cho chiến dịch của bạn.",
    ]
    expanded = cleaned
    idx = 0
    while len(expanded) < target_chars:
        addon = cta_addons[idx % len(cta_addons)]
        expanded = f"{expanded}{addon}" if expanded else addon.strip()
        idx += 1
    return expanded[:target_chars]


def _truncate_word_boundary(text: str, max_len: int) -> str:
    cleaned = " ".join((text or "").replace("\r\n", "\n").split()).strip()
    if len(cleaned) <= max_len:
        return cleaned
    cut = cleaned[:max_len]
    if " " in cut:
        word_cut = cut.rsplit(" ", 1)[0].rstrip(" ,;:-")
        if len(word_cut) >= int(max_len * 0.5):
            return word_cut
    return cut


def _parse_structured_sections(
    raw_text: str,
    target_chars: int | None = None,
    campaign_name: str = "",
) -> dict:
    """Tách kết quả AI Agent thành 5 phần chuẩn cho Content Gen: proposal_title, hook, headline, body, cta."""
    text = (raw_text or "").strip()
    parsed: dict = {}

    # 1. Thử parse JSON trực tiếp hoặc trích block JSON từ markdown
    json_candidate = text
    if "```" in json_candidate:
        parts = json_candidate.split("```")
        for part in parts:
            stripped = part.strip()
            if stripped.startswith("json"):
                stripped = stripped[4:].strip()
            if stripped.startswith("{") and "}" in stripped:
                json_candidate = stripped
                break
    if "{" in json_candidate and "}" in json_candidate:
        start = json_candidate.find("{")
        end = json_candidate.rfind("}") + 1
        try:
            obj = json.loads(json_candidate[start:end])
            if isinstance(obj, dict):
                parsed = {str(k).lower().strip(): str(v or "").strip() for k, v in obj.items()}
        except (json.JSONDecodeError, TypeError, ValueError):
            parsed = {}

    # 2. Fallback tách theo dòng nếu LLM không trả JSON hợp lệ
    if not parsed:
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        parsed = {
            "proposal_title": f"{campaign_name} - Đề xuất nội dung".strip(" -") if campaign_name else (lines[0] if lines else "Đề xuất nội dung AI"),
            "hook": lines[0] if lines else text,
            "headline": lines[1] if len(lines) > 1 else (lines[0] if lines else ""),
            "body": "\n".join(lines[1:-1]) if len(lines) > 2 else text,
            "cta": lines[-1] if len(lines) > 1 else "Tìm hiểu thêm ngay",
        }

    hook_raw = parsed.get("hook") or parsed.get("hook_0_3s") or ""
    headline_raw = parsed.get("headline") or ""
    body_raw = parsed.get("body") or parsed.get("body_copy") or text
    cta_raw = parsed.get("cta") or parsed.get("call_to_action") or ""
    title_raw = parsed.get("proposal_title") or parsed.get("title") or ""

    hook = _truncate_word_boundary(hook_raw, 500)
    if len(hook) < 10:
        fallback_hook = _truncate_word_boundary(body_raw, 120)
        hook = fallback_hook if len(fallback_hook) >= 10 else "Khám phá giải pháp nổi bật ngay hôm nay!"

    headline = _truncate_word_boundary(headline_raw or hook, 60)
    cta = _truncate_word_boundary(cta_raw or "Tìm hiểu thêm ngay", 80)
    proposal_title = _truncate_word_boundary(
        title_raw or (f"{campaign_name} — {headline}" if campaign_name else headline),
        120,
    )
    if len(proposal_title) < 3:
        proposal_title = "Đề xuất nội dung AI"

    body = _fit_exact_char_count(body_raw, target_chars) if target_chars is not None else (body_raw or "").strip()
    if not body:
        body = hook

    return {
        "proposal_title": proposal_title,
        "hook": hook,
        "headline": headline,
        "body": body,
        "cta": cta,
    }


def _build_agent_messages(
    message: str,
    context: dict,
    target_chars: int | None = None,
    structured: bool = False,
) -> list:
    limit = _normalize_target_chars(target_chars)
    if structured:
        body_rule = (
            f"Trường 'body' PHẢI có ĐÚNG {limit} ký tự (tính cả khoảng trắng và dấu câu). "
            if limit is not None
            else "Trường 'body' súc tích, thuyết phục (khoảng 150-600 ký tự). "
        )
        system_prompt = (
            "Bạn là trợ lý sáng tạo nội dung và phân tích Meta Ads của CastraVision.\n"
            "QUY TẮC BẮT BUỘC:\n"
            "1. CHỈ trả lời các yêu cầu liên quan đến Marketing, Meta Ads, sáng tạo nội dung quảng cáo, chỉ số quảng cáo và media quảng cáo.\n"
            "2. Sử dụng dữ liệu thực tế từ CONTEXT (không bịa số liệu).\n"
            "3. Trả về DUY NHẤT một JSON object hợp lệ (không markdown, không giải thích) gồm đúng 5 khóa:\n"
            '   {"proposal_title": "...", "hook": "...", "headline": "...", "body": "...", "cta": "..."}\n'
            "   - proposal_title: Tên đề xuất ngắn gọn (10-120 ký tự).\n"
            "   - hook: Câu mở đầu thu hút 0-3s đầu (15-500 ký tự), KHÔNG lặp lại trong body.\n"
            "   - headline: Tiêu đề chính súc tích (tối đa 60 ký tự).\n"
            f"   - body: Phần thân nội dung quảng cáo (KHÔNG lặp hook/headline/cta). {body_rule}\n"
            "   - cta: Lời kêu gọi hành động ngắn gọn (tối đa 80 ký tự)."
        )
        length_rule = f"\nYÊU CẦU ĐỘ DÀI BODY: {limit} ký tự." if limit is not None else ""
    elif limit is not None:
        length_rule = (
            f"\nYÊU CẦU ĐỘ DÀI CHÍNH XÁC: Toàn bộ nội dung content trả về PHẢI CÓ ĐÚNG {limit} KÝ TỰ "
            "(tính cả khoảng trắng và dấu câu, không ngắn hơn và không dài hơn). "
            "Chỉ xuất ra đúng đoạn content hoàn chỉnh, không thêm tiêu đề thừa, không giải thích hay đếm ký tự."
        )
        system_prompt = (
            "Bạn là trợ lý sáng tạo nội dung và phân tích Meta Ads của CastraVision.\n"
            "QUY TẮC BẮT BUỘC:\n"
            "1. CHỈ trả lời các yêu cầu liên quan đến Marketing, Meta Ads, sáng tạo nội dung quảng cáo, chỉ số quảng cáo và media quảng cáo.\n"
            "   Nếu yêu cầu KHÔNG liên quan, hãy từ chối ngắn gọn: "
            "'Tôi chỉ hỗ trợ các yêu cầu liên quan đến dữ liệu và chiến dịch Meta Ads.'\n"
            "2. Thực hiện ĐÚNG trọng tâm yêu cầu, sử dụng dữ liệu thực tế từ CONTEXT (không bịa số liệu).\n"
            f"3. TUÂN THỦ TUYỆT ĐỐI ĐỘ DÀI: Nội dung trả về phải đạt ĐÚNG {limit} ký tự."
        )
    else:
        length_rule = ""
        system_prompt = SYSTEM_INSTRUCTION

    kb_hits = []
    try:
        kb_hits = search_vectordb(message, top_k=4)
    except Exception:
        kb_hits = []
    kb_block = (
        "\n\nKNOWLEDGE BASE (VectorDB):\n"
        + json.dumps(
            [{"source": h["source"], "title": h["title"], "content": h["content"][:500], "score": h["score"]} for h in kb_hits],
            ensure_ascii=False,
        )
        if kb_hits
        else ""
    )

    user_prompt = (
        f"YÊU CẦU NGƯỜI DÙNG:\n{message}{length_rule}\n\n"
        f"{get_content_gen_criteria_prompt()}\n\n"
        f"CONTEXT META ADS:\n{context.get('context', '{}')}{kb_block}"
    )
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": [{"type": "text", "text": user_prompt}]},
    ]


def _get_nvidia_api_key() -> str:
    return os.getenv(
        "NVIDIA_API_KEY",
        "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",
    )


def _get_nvidia_client(max_tokens: int = 1024):
    if ChatNVIDIA is None:
        return None
    client = ChatNVIDIA(
        base_url="https://integrate.api.nvidia.com/v1",
        model="nvidia/nemotron-3.5-super-vl-120b-a12b",
        api_key=_get_nvidia_api_key(),
        temperature=0.4,
        top_p=0.9,
        max_completion_tokens=max_tokens,
        seed=42,
    )
    return client.bind(**{"chat_template_kwargs": {"enable_thinking": False}, "parallel_tool_calls": True})


def _get_openai_fallback_client():
    from openai import OpenAI

    return OpenAI(
        base_url="https://integrate.api.nvidia.com/v1",
        api_key=_get_nvidia_api_key(),
    )


def _invoke_llm(messages: list, max_tokens: int, *, endpoint: str = "nemotron_agent") -> str:
    prompt_text = json.dumps(messages, ensure_ascii=False)
    client = _get_nvidia_client(max_tokens=max_tokens)
    if client is not None:
        response = client.invoke(messages)
        output_text = response.content if isinstance(response.content, str) else str(response.content)
        usage_meta = getattr(response, "usage_metadata", None) or (getattr(response, "response_metadata", {}) or {}).get("token_usage") or {}
        try:
            record_nemotron_usage(
                prompt_text=prompt_text,
                completion_text=output_text,
                prompt_tokens=usage_meta.get("input_tokens") or usage_meta.get("prompt_tokens"),
                completion_tokens=usage_meta.get("output_tokens") or usage_meta.get("completion_tokens"),
                endpoint=endpoint,
            )
        except Exception:
            pass
        return output_text

    openai_client = _get_openai_fallback_client()
    completion = openai_client.chat.completions.create(
        model="nvidia/nemotron-3.5-super-vl-120b-a12b",
        messages=messages,
        temperature=0.4,
        top_p=0.9,
        max_tokens=max_tokens,
        seed=42,
        extra_body={"chat_template_kwargs": {"enable_thinking": False}},
    )
    output_text = (completion.choices[0].message.content or "") if completion.choices else ""
    usage = getattr(completion, "usage", None)
    try:
        record_nemotron_usage(
            prompt_text=prompt_text,
            completion_text=output_text,
            prompt_tokens=getattr(usage, "prompt_tokens", None) if usage else None,
            completion_tokens=getattr(usage, "completion_tokens", None) if usage else None,
            endpoint=endpoint,
        )
    except Exception:
        pass
    return output_text


def run_agent(
    message: str,
    context: dict | None = None,
    days_back: int = 7,
    max_chars: int | None = None,
    target_chars: int | None = None,
    structured: bool = False,
    campaign_name: str = "",
) -> dict:
    """Thực thi Agent và trả về kết quả dạng dict phục vụ API Backend (Content Gen / Roles)."""
    ads_context = context if context is not None else extract_ads_context(days_back=days_back)
    requested_chars = target_chars if target_chars is not None else max_chars
    limit = _normalize_target_chars(requested_chars)
    max_tokens = max(512 if structured else 256, min(2560, (limit or 500) * 2 + 300)) if (limit is not None or structured) else 1024
    messages = _build_agent_messages(message, ads_context, target_chars=limit, structured=structured)
    reply = _invoke_llm(messages, max_tokens=max_tokens).strip()

    if structured:
        sections = _parse_structured_sections(reply, target_chars=limit, campaign_name=campaign_name)
        final_reply = sections["body"]
        return {
            "reply": final_reply,
            "sections": sections,
            "char_count": len(final_reply),
            "target_chars": limit,
            "max_chars": limit,
            "model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "api_status": ads_context.get("api_status", False),
            "account_id": ads_context.get("account_id"),
            "metrics_count": len(ads_context.get("metrics", [])),
            "ads_count": len(ads_context.get("ads_content", [])),
            "media_count": len(ads_context.get("media_files", [])),
            "error": ads_context.get("error"),
        }

    # Nếu chưa đạt gần đúng độ dài yêu cầu, thực hiện 1 vòng tinh chỉnh để LLM tự viết lại sát độ dài
    if limit is not None and abs(len(reply) - limit) > max(10, int(limit * 0.08)):
        refine_messages = [
            *messages,
            {"role": "assistant", "content": reply},
            {
                "role": "user",
                "content": (
                    f"Bản nháp trên đang có {len(reply)} ký tự. "
                    f"Hãy viết lại để có ĐÚNG {limit} ký tự (tính cả khoảng trắng và dấu câu). "
                    "Chỉ xuất ra nội dung cuối cùng."
                ),
            },
        ]
        reply = _invoke_llm(refine_messages, max_tokens=max_tokens).strip()

    final_reply = _fit_exact_char_count(reply, limit)
    return {
        "reply": final_reply,
        "char_count": len(final_reply),
        "target_chars": limit,
        "max_chars": limit,
        "model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "api_status": ads_context.get("api_status", False),
        "account_id": ads_context.get("account_id"),
        "metrics_count": len(ads_context.get("metrics", [])),
        "ads_count": len(ads_context.get("ads_content", [])),
        "media_count": len(ads_context.get("media_files", [])),
        "error": ads_context.get("error"),
    }


def setup_module(message: str, context: dict, max_chars: int | None = None, target_chars: int | None = None):
    requested_chars = target_chars if target_chars is not None else max_chars
    limit = _normalize_target_chars(requested_chars)
    if limit is not None:
        result = run_agent(message, context=context, target_chars=limit)
        print(result["reply"], end="")
        return

    messages = _build_agent_messages(message, context, target_chars=None)
    client = _get_nvidia_client(max_tokens=1024)
    if client is not None:
        for chunk in client.stream(messages):
            if chunk.content:
                print(chunk.content, end="")
        return

    openai_client = _get_openai_fallback_client()
    completion = openai_client.chat.completions.create(
        model="nvidia/nemotron-3.5-super-vl-120b-a12b",
        messages=messages,
        temperature=0.4,
        top_p=0.9,
        max_tokens=1024,
        seed=42,
        extra_body={"chat_template_kwargs": {"enable_thinking": False}},
        stream=True,
    )
    for chunk in completion:
        if chunk.choices and chunk.choices[0].delta.content is not None:
            print(chunk.choices[0].delta.content, end="")


setup_modules = setup_module


def main():
    context_ads = extract_ads_context()
    while True:
        message = input("Enter your message: ")
        if message.lower().strip() == "exit":
            break
        raw_limit = input("Max characters (Enter to skip): ").strip()
        max_chars = int(raw_limit) if raw_limit.isdigit() else None
        setup_module(message, context_ads, max_chars=max_chars)
        print()


if __name__ == "__main__":
    main()

      