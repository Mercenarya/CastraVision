"""Fail closed for the legacy Meta connector without per-workspace account binding."""

from functools import wraps

from django.http import JsonResponse


def require_scoped_connector(view):
    """Quarantine the shared account and fabricated fallback.

    A client flag or environment switch cannot enable this connector. Replace
    this guard only with verified tenant account binding and scoped operations.
    Workspace authentication/role checks execute before reaching this wrapper.
    """

    @wraps(view)
    def blocked(request, *args, **kwargs):
        return JsonResponse(
            {
                "is_live": False,
                "source_mode": "unconfigured",
                "error": {
                    "code": "META_WORKSPACE_CONNECTION_REQUIRED",
                    "message": (
                        "Chưa có kết nối Meta Ads được xác minh riêng cho doanh nghiệp này. "
                        "Đồng bộ và thao tác quảng cáo đang tạm khóa; "
                        "không dùng dữ liệu mẫu thay cho dữ liệu Meta thật."
                    ),
                },
            },
            status=503,
        )

    return blocked
