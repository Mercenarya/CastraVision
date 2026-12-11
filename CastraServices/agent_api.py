"""Agent endpoints for Content Generation & Meta Ads insights across workspace roles."""

import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods, require_POST

from Agents.lang_nemotron_super import run_agent
from Agents.lang_validation import run_validation_agent
from Agents.nemotron_quota import get_nemotron_quota, set_quota_limit

from .permissions import request_auth, require_workspace_roles
from .content_policy import enforce, text_fields
from .supabase_client import SupabaseAPIError, user_client
from .views import error_response


@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager", "member")
def content_gen_agent(request):
    if len(request.body) > 65536:
        return error_response("PAYLOAD_TOO_LARGE", "Payload must be under 64 KB.", 413)

    try:
        body = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return error_response("INVALID_JSON", "Request body must contain valid JSON.", 400)

    if not isinstance(body, dict):
        return error_response("VALIDATION_ERROR", "JSON object is required.", 400)

    message = str(body.get("message") or "").strip()
    if not message or len(message) > 2000:
        return error_response(
            "VALIDATION_ERROR",
            "Vui lòng nhập yêu cầu hợp lệ (1–2000 ký tự).",
            400,
        )

    channel = str(body.get("channel") or "").strip()
    tone = str(body.get("tone") or "").strip()
    campaign_name = str(body.get("campaign_name") or "").strip()
    strategy_title = str(body.get("strategy_title") or "").strip()
    strategy_message = str(body.get("strategy_message") or "").strip()
    strategy_rationale = str(body.get("strategy_rationale") or "").strip()
    structured = bool(body.get("structured", True))

    raw_target_chars = body.get("target_chars") if body.get("target_chars") is not None else body.get("max_chars")
    target_chars = None
    if raw_target_chars is not None and str(raw_target_chars).strip() != "":
        try:
            target_chars = int(raw_target_chars)
        except (TypeError, ValueError):
            return error_response(
                "VALIDATION_ERROR",
                "Số lượng ký tự phải là số nguyên hợp lệ (50–4000).",
                400,
            )
        if not 50 <= target_chars <= 4000:
            return error_response(
                "VALIDATION_ERROR",
                "Số lượng ký tự yêu cầu phải nằm trong khoảng 50 đến 4000 ký tự.",
                400,
            )

    try:
        days_back = int(body.get("days_back") or 7)
    except (TypeError, ValueError):
        days_back = 7
    days_back = max(1, min(days_back, 90))

    auth_ctx = request_auth(request)
    context_hints = []
    if channel:
        context_hints.append(f"Kênh mục tiêu: {channel}")
    if tone:
        context_hints.append(f"Giọng điệu: {tone}")
    if campaign_name:
        context_hints.append(f"Chiến dịch/Doanh nghiệp: {campaign_name}")
    if strategy_title:
        context_hints.append(f"Chiến lược đã duyệt: {strategy_title[:160]}")
    if strategy_message:
        context_hints.append(f"Thông điệp chiến lược: {strategy_message[:300]}")
    if strategy_rationale:
        context_hints.append(f"Cơ sở chiến lược: {strategy_rationale[:500]}")

    full_message = (
        f"{message}\n({'; '.join(context_hints)})" if context_hints else message
    )

    try:
        policy_client = user_client(auth_ctx.access_token)
        enforce(policy_client, auth_ctx.workspace_id, {
            'message': message, 'channel': channel, 'tone': tone,
            'campaign_name': campaign_name, 'strategy_title': strategy_title,
            'strategy_message': strategy_message, 'strategy_rationale': strategy_rationale,
        })
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status, details=exc.details)

    try:
        result = run_agent(
            full_message,
            days_back=days_back,
            target_chars=target_chars,
            structured=structured,
            campaign_name=campaign_name,
        )
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status, details=exc.details)
    except Exception:
        return error_response("AGENT_UNAVAILABLE", "Kh?ng th? k?t n?i AI Agent l?c n?y.", 503)

    try:
        enforce(policy_client, auth_ctx.workspace_id, {
            'reply': str(result.get('reply') or ''),
            **{f'sections.{key}': value for key, value in (result.get('sections') or {}).items() if isinstance(value, str)},
        })
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status, details=exc.details)

    return JsonResponse(
        {
            "status": "success",
            "role": auth_ctx.role,
            "workspace_id": str(auth_ctx.workspace_id),
            "reply": result.get("reply", ""),
            "sections": result.get("sections"),
            "char_count": result.get("char_count", len(result.get("reply", ""))),
            "target_chars": result.get("target_chars"),
            "max_chars": result.get("max_chars"),
            "model": result.get("model"),
            "meta_context": {
                "api_status": result.get("api_status", False),
                "account_id": result.get("account_id"),
                "metrics_count": result.get("metrics_count", 0),
                "ads_count": result.get("ads_count", 0),
                "media_count": result.get("media_count", 0),
            },
        },
        status=200,
    )


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_workspace_roles("admin", "manager", "member")
def nemotron_quota(request):
    """Đọc và điều chỉnh hạn mức Quota cho mô hình Nemotron."""
    auth_ctx = request_auth(request)
    ws_id = str(auth_ctx.workspace_id)
    if request.method == "GET":
        return JsonResponse(get_nemotron_quota(ws_id), status=200)

    if auth_ctx.role not in ("admin", "manager"):
        return error_response(
            "PERMISSION_DENIED",
            "Chỉ Marketing Manager hoặc Team Leader mới có quyền điều chỉnh hạn mức Nemotron.",
            403,
        )
    try:
        body = json.loads(request.body or b"{}")
        limit_tokens = int(body.get("limit_tokens"))
    except (ValueError, TypeError, json.JSONDecodeError):
        return error_response("VALIDATION_ERROR", "limit_tokens phải là số nguyên hợp lệ (>= 1000).", 400)
    return JsonResponse(set_quota_limit(limit_tokens, workspace_id=ws_id), status=200)


@csrf_exempt
@require_POST
@require_workspace_roles("admin", "manager", "member")
def content_validation_agent(request):
    """Phân tích, chấm điểm và đề xuất cải thiện nội dung cho Employee, Leader và Manager."""
    if len(request.body) > 65536:
        return error_response("PAYLOAD_TOO_LARGE", "Payload must be under 64 KB.", 413)

    try:
        body = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return error_response("INVALID_JSON", "Request body must contain valid JSON.", 400)

    if not isinstance(body, dict):
        return error_response("VALIDATION_ERROR", "JSON object is required.", 400)

    mode = str(body.get("mode") or "content").strip().lower()
    if mode not in ("content", "strategy"):
        mode = "content"

    proposal_title = str(body.get("proposal_title") or body.get("title") or "").strip()
    hook = str(body.get("hook") or "").strip()
    headline = str(body.get("headline") or "").strip()
    body_copy = str(body.get("body") or "").strip()
    cta = str(body.get("cta") or "").strip()
    strategy_objective = str(body.get("strategy_objective") or proposal_title or "").strip()
    audience = str(body.get("audience") or "").strip()

    channel = str(body.get("channel") or "Meta").strip()
    campaign_name = str(body.get("campaign_name") or "").strip()
    strategy_title = str(body.get("strategy_title") or "").strip()
    strategy_message = str(body.get("strategy_message") or "").strip()
    strategy_rationale = str(body.get("strategy_rationale") or "").strip()

    if mode == "strategy":
        if not any([strategy_objective, audience, strategy_title, strategy_message, strategy_rationale]):
            return error_response(
                "VALIDATION_ERROR",
                "Vui lòng nhập Mục tiêu chiến lược hoặc Đối tượng mục tiêu để AI phân tích.",
                400,
            )
        if len(strategy_objective) > 200 or len(audience) > 2000:
            return error_response(
                "VALIDATION_ERROR",
                "Độ dài mục tiêu hoặc đối tượng vượt quá giới hạn cho phép.",
                400,
            )
    else:
        if not any([proposal_title, hook, headline, body_copy, cta]):
            return error_response(
                "VALIDATION_ERROR",
                "Vui lòng nhập ít nhất một phần nội dung (Hook, Headline, Body hoặc CTA) để AI phân tích.",
                400,
            )
        if len(body_copy) > 4000 or len(hook) > 500 or len(headline) > 120 or len(cta) > 120 or len(proposal_title) > 200:
            return error_response(
                "VALIDATION_ERROR",
                "Độ dài nội dung vượt quá giới hạn cho phép.",
                400,
            )

    try:
        days_back = int(body.get("days_back") or 7)
    except (TypeError, ValueError):
        days_back = 7
    days_back = max(1, min(days_back, 90))

    auth_ctx = request_auth(request)

    try:
        enforce(user_client(auth_ctx.access_token), auth_ctx.workspace_id, {
            'proposal_title': proposal_title, 'hook': hook, 'headline': headline,
            'body': body_copy, 'cta': cta, 'strategy_objective': strategy_objective,
            'audience': audience, 'channel': channel, 'campaign_name': campaign_name,
            'strategy_title': strategy_title, 'strategy_message': strategy_message,
            'strategy_rationale': strategy_rationale,
        })
    except SupabaseAPIError as exc:
        return error_response(exc.code, str(exc), exc.status, details=exc.details)

    try:
        result = run_validation_agent(
            mode=mode,
            proposal_title=proposal_title[:120],
            hook=hook[:500],
            headline=headline[:60],
            body=body_copy[:4000],
            cta=cta[:80],
            channel=channel,
            campaign_name=campaign_name,
            strategy_title=strategy_title[:160],
            strategy_objective=strategy_objective[:120],
            audience=audience[:2000],
            strategy_message=strategy_message[:300],
            strategy_rationale=strategy_rationale[:500],
            days_back=days_back,
        )
    except Exception as exc:
        return error_response(
            "AGENT_UNAVAILABLE",
            f"Không thể kết nối AI Validation Agent lúc này: {exc}",
            503,
        )

    rewrite = result.get('improved_sections') or result.get('suggested_sections')
    if rewrite:
        try:
            enforce(user_client(auth_ctx.access_token), auth_ctx.workspace_id, text_fields({'improved_sections':rewrite}))
        except SupabaseAPIError as exc:
            return error_response(exc.code, str(exc), exc.status, details=exc.details)
        except ValueError:
            return error_response('AGENT_UNAVAILABLE', 'Kết quả AI vượt giới hạn kiểm tra.', 503)

    verdict = result.get("verdict", "needs_revision")
    verdict_labels = {
        "ready": "Đạt chuẩn sẵn sàng gửi duyệt",
        "approved": "Đạt chuẩn sẵn sàng gửi duyệt",
        "approved_ready": "Đạt chuẩn sẵn sàng gửi duyệt",
        "approved_ready": "Đạt chuẩn sẵn sàng gửi duyệt",
        "needs_minor_edit": "Cần chỉnh sửa nhẹ",
        "needs_revision": "Cần chỉnh sửa",
        "needs_rewrite": "Cần viết lại đáng kể",
    }
    normalized_verdict = "ready" if verdict in {"ready", "approved", "approved_ready"} else verdict
    raw_scores = result.get("criteria_scores") or result.get("scores") or {}
    if mode == "strategy":
        criteria_scores = {
            "objective_clarity": raw_scores.get("objective_clarity", 74),
            "audience_targeting": raw_scores.get("audience_targeting", 75),
            "message_alignment": raw_scores.get("message_alignment", 72),
            "market_fit": raw_scores.get("market_fit", 72),
            "channel_readiness": raw_scores.get("channel_readiness", 74),
        }
    else:
        criteria_scores = {
            "hook_strength": raw_scores.get("hook_strength", raw_scores.get("hook", 72)),
            "strategy_alignment": raw_scores.get("strategy_alignment", raw_scores.get("strategy_fit", 75)),
            "clarity_persuasion": raw_scores.get("clarity_persuasion", raw_scores.get("body", 74)),
            "cta_effectiveness": raw_scores.get("cta_effectiveness", raw_scores.get("cta", 72)),
            "channel_fit": raw_scores.get("channel_fit", raw_scores.get("headline", 76)),
        }
    normalized_verdict = "ready" if verdict in ("approved", "approved_ready") else verdict

    return JsonResponse(
        {
            "status": "success",
            "mode": mode,
            "role": auth_ctx.role,
            "workspace_id": str(auth_ctx.workspace_id),
            "overall_score": result.get("overall_score", 0),
            "verdict": normalized_verdict,
            "verdict_label": result.get("verdict_label") or verdict_labels.get(verdict, "Cần chỉnh sửa"),
            "criteria_scores": criteria_scores,
            "summary": result.get("summary", ""),
            "strengths": result.get("strengths", []),
            "issues": result.get("issues") or result.get("weaknesses", []),
            "suggestions": result.get("suggestions") or result.get("recommendations", []),
            "improved_sections": result.get("improved_sections") or result.get("suggested_sections", {}),
            "model": result.get("model"),
            "meta_context": {
                "api_status": result.get("api_status", False),
                "account_id": result.get("account_id"),
                "metrics_count": result.get("metrics_count", 0),
                "ads_count": result.get("ads_count", 0),
                "media_count": result.get("media_count", 0),
            },
        },
        status=200,
    )


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_workspace_roles("admin", "manager", "member")
def nemotron_quota(request):
    """Đọc và điều chỉnh hạn mức Quota cho mô hình Nemotron."""
    auth_ctx = request_auth(request)
    ws_id = str(auth_ctx.workspace_id)
    if request.method == "GET":
        return JsonResponse(get_nemotron_quota(ws_id), status=200)

    if auth_ctx.role not in ("admin", "manager"):
        return error_response(
            "PERMISSION_DENIED",
            "Chỉ Marketing Manager hoặc Team Leader mới có quyền điều chỉnh hạn mức Nemotron.",
            403,
        )
    try:
        body = json.loads(request.body or b"{}")
        limit_tokens = int(body.get("limit_tokens"))
    except (ValueError, TypeError, json.JSONDecodeError):
        return error_response("VALIDATION_ERROR", "limit_tokens phải là số nguyên hợp lệ (>= 1000).", 400)
    return JsonResponse(set_quota_limit(limit_tokens, workspace_id=ws_id), status=200)

