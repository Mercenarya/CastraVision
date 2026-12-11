"""JWT-scoped access to the database's single authoritative policy evaluator."""

import json
import re
from functools import wraps

from .supabase_client import SupabaseAPIError, sanitize_policy_details, user_client


def text_fields(value, prefix=''):
    """Flatten bounded JSON text without mistaking numeric targeting for prose."""
    fields = {}
    def visit(item, path, depth):
        if depth > 12 or len(path) > 160 or len(fields) > 128:
            raise ValueError('Content is too complex.')
        if isinstance(item, str):
            fields[path] = item
        elif isinstance(item, dict):
            for key, child in item.items():
                if not isinstance(key, str) or not re.fullmatch(r'[A-Za-z0-9_-]+', key):
                    raise ValueError('Invalid content field.')
                visit(child, f'{path}.{key}' if path else key, depth+1)
        elif isinstance(item, list):
            for index, child in enumerate(item):
                visit(child, f'{path}[{index}]', depth+1)
    visit(value, prefix, 0)
    if len(fields) > 128:
        raise ValueError('Content is too complex.')
    return fields


def assess(client, workspace_id, fields, context="content"):
    result = client.rpc(
        "assess_content_policy",
        {
            "p_workspace_id": str(workspace_id) if workspace_id else None,
            "p_fields": fields,
            "p_context": context,
        },
    )
    if not isinstance(result, dict) or result.get("decision") not in {"allow", "warn", "block"}:
        raise SupabaseAPIError("Content policy service is unavailable.")
    return result


def guard_meta_text(view):
    """Applied inside role authorization, before handlers touch store or Meta SDK."""

    @wraps(view)
    def guarded(request, *args, **kwargs):
        from .permissions import request_auth
        from .views import error_response

        if request.method not in {"POST", "PUT"}:
            return view(request, *args, **kwargs)
        try:
            if len(request.body) > 65536:
                return error_response("PAYLOAD_TOO_LARGE", "Payload too large.", 413)
            data = json.loads(request.body or b"{}")
            if not isinstance(data, dict):
                raise ValueError
            context = request_auth(request)
            # PUT/POST must not bypass the DELETE route's Manager-only rule.
            if context.role != 'admin' and (
                str(data.get('status') or '').upper() in ('DELETED', 'ARCHIVED')
                or str(data.get('sync_status') or '').upper() == 'DELETED'
                or data.get('deleted_at') is not None
            ):
                return error_response('PERMISSION_DENIED', 'Chỉ Marketing Manager được xóa hoặc lưu trữ quảng cáo.', 403)

            def external_media(value):
                if isinstance(value, dict):
                    return any(
                        (
                            key
                            in {
                                "image_url",
                                "video_url",
                                "imageUrl",
                                "videoUrl",
                                "embed_html",
                                "creative_url",
                                "mediaUrl",
                            }
                            and item not in (None, "")
                        )
                        or external_media(item)
                        for key, item in value.items()
                    )
                return isinstance(value, list) and any(external_media(item) for item in value)

            if external_media(data):
                return error_response(
                    "MEDIA_NOT_ALLOWED", "External media URLs have not been scanned.", 409
                )
            values = {
                key: data[key]
                for key in (
                    "name",
                    "product_name",
                    "targeting",
                    "body",
                    "message",
                    "headline",
                    "description",
                    "creative_type",
                    "title",
                    "object_story_spec",
                    "asset_feed_spec",
                )
                if key in data
            }
            fields = text_fields(values)
            enforce(user_client(context.access_token), context.workspace_id, fields)
        except (ValueError, UnicodeDecodeError):
            return error_response("VALIDATION_ERROR", "Invalid content.", 400)
        except SupabaseAPIError as exc:
            return error_response(exc.code, str(exc), exc.status, details=exc.details)
        return view(request, *args, **kwargs)

    return guarded


def enforce(client, workspace_id, fields, context="content"):
    result = assess(client, workspace_id, fields, context)
    if result["decision"] == "block":
        errors = {}
        ids = []
        for finding in result.get("findings", []):
            if finding.get("severity") == "block":
                errors.setdefault(finding.get("field", "content"), []).append(finding.get("ruleId"))
                ids.append(finding.get("ruleId"))
        raise SupabaseAPIError(
            "Content violates the configured policy.",
            code="CONTENT_POLICY_BLOCKED",
            status=422,
            details=sanitize_policy_details({"fieldErrors": errors, "ruleIds": ids}),
        )
    return result
