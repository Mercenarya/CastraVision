"""Small Supabase Data API clients with explicit user/service credential boundaries."""

from __future__ import annotations

import json as json_module
import re
from dataclasses import dataclass
import json as jsonlib
import re
from typing import Any
from uuid import UUID

import httpx
from django.conf import settings

from . import supabase_http


def sanitize_policy_details(value):
    """Keep policy identifiers only; never forward raw database details/content."""
    if isinstance(value, str):
        try:
            value = jsonlib.loads(value)
        except (ValueError, TypeError):
            return {}
    if not isinstance(value, dict):
        return {}
    result = {}
    rule_pattern = re.compile(r"[A-Z][A-Z0-9_]{0,79}\Z")
    def rules(items):
        return list(dict.fromkeys(item for item in items[:50] if isinstance(item, str) and rule_pattern.fullmatch(item))) if isinstance(items, list) else []
    if isinstance(value.get('fieldErrors'), dict):
        result['fieldErrors'] = {
            field: rules(ids) for field, ids in list(value['fieldErrors'].items())[:50]
            if isinstance(field, str) and re.fullmatch(r'[A-Za-z][A-Za-z0-9_.\[\]-]{0,99}', field)
        }
    if 'ruleIds' in value:
        result['ruleIds'] = rules(value['ruleIds'])
    if value.get('severity') in ('block', 'warn'):
        result['severity'] = value['severity']
    if isinstance(value.get('policyVersion'), str) and re.fullmatch(r'[0-9]+(?:\.[0-9]+){1,3}', value['policyVersion']):
        result['policyVersion'] = value['policyVersion']
    return result


class SupabaseAPIError(RuntimeError):
    """A sanitized Data API failure safe to expose to application code."""

    def __init__(self, message, *, code="SUPABASE_UNAVAILABLE", status=502, details=None):
        super().__init__(message)
        self.code = code
        self.status = status
        self.details = sanitize_policy_details(details) if code == 'CONTENT_POLICY_BLOCKED' else []


class MembershipNotFound(SupabaseAPIError):
    pass


def sanitize_policy_details(raw):
    """Allow only bounded rule/field identifiers, never database prose or user content."""
    try:
        value = json_module.loads(raw) if isinstance(raw, str) and len(raw) <= 32768 else raw
    except ValueError:
        value = None
    result = {"fieldErrors": {}, "ruleIds": [], "severity": "block", "policyVersion": "1.0.0"}
    if not isinstance(value, dict):
        return result

    def valid_rule(value):
        return isinstance(value, str) and re.fullmatch(
            r"(?:PLATFORM_ABUSE_[0-9]{3}|BRAND_BANNED_[0-9]{1,2})", value
        )

    fields = value.get("fieldErrors", {})
    if isinstance(fields, dict):
        for field, rules in list(fields.items())[:128]:
            if (
                isinstance(field, str)
                and re.fullmatch(r"[\w.\[\]-]{1,160}", field)
                and isinstance(rules, list)
            ):
                allowed = [x for x in rules[:50] if valid_rule(x)]
                if allowed:
                    result["fieldErrors"][field] = allowed
    ids = value.get("ruleIds", [])
    if isinstance(ids, list):
        result["ruleIds"] = [x for x in ids[:50] if valid_rule(x)]
    if isinstance(value.get("policyVersion"), str) and re.fullmatch(r"[0-9]+(?:\.[0-9]+){1,3}", value["policyVersion"]):
        result["policyVersion"] = value["policyVersion"]
    return result


class MembershipAmbiguous(SupabaseAPIError):
    pass


@dataclass(frozen=True)
class WorkspaceMembership:
    workspace_id: UUID
    role: str


class SupabaseDataClient:
    def __init__(self, access_token: str, *, api_key: str) -> None:
        if not settings.SUPABASE_URL or not api_key or not access_token:
            raise SupabaseAPIError("Supabase client configuration is incomplete.")
        self._base_url = settings.SUPABASE_URL.rstrip("/")
        self._headers = {
            "apikey": api_key,
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        }

    def request(
        self,
        method: str,
        resource: str,
        *,
        params: dict[str, str] | None = None,
        json: Any = None,
        prefer: str | None = None,
    ) -> Any:
        headers = dict(self._headers)
        if prefer:
            headers["Prefer"] = prefer
        try:
            response = supabase_http.request(
                method,
                f"{self._base_url}/rest/v1/{resource.lstrip('/')}",
                headers=headers,
                params=params,
                json=json,
                timeout=settings.SUPABASE_HTTP_TIMEOUT_SECONDS,
            )
            if response.is_error:
                try:
                    database_error = response.json()
                except ValueError:
                    database_error = {}
                if (
                    isinstance(database_error, dict)
                    and database_error.get("message") == "CONTENT_POLICY_BLOCKED"
                ):
                    raise SupabaseAPIError(
                        "Content violates the configured policy.",
                        code="CONTENT_POLICY_BLOCKED",
                        status=422,
                        details=sanitize_policy_details(database_error.get("details")),
                    )
                safe_codes = {
                    "MEDIA_NOT_ALLOWED": 409,
                    "MEDIA_STATE_CONFLICT": 409,
                    "MEDIA_HASH_MISMATCH": 409,
                    "MEDIA_QUEUE_LIMIT": 429,
                    "MEDIA_LIMIT": 413,
                    "CONTENT_POLICY_BLOCKED": 422,
                    "AUTH_REQUIRED": 401,
                    "WORKSPACE_INACTIVE": 403,
                    "PERMISSION_DENIED": 403,
                    "PASSWORD_SETUP_REQUIRED": 403,
                    "VALIDATION_ERROR": 400,
                    "REQUEST_CLOSED": 409,
                    "ALREADY_MEMBER": 409,
                    "INVITATION_CONFLICT": 409,
                    "INVITATION_EXPIRED": 410,
                    "INVITATION_REVOKED": 410,
                    "RATE_LIMITED": 429,
                    "NOT_FOUND": 404,
                    "REQUEST_CONFLICT": 409,
                    "STALE_VERSION": 409,
                    "INVALID_TRANSITION": 409,
                    "SELF_APPROVAL_FORBIDDEN": 403,
                    "BUDGET_ESCALATION_REQUIRED": 403,
                    "BUDGET_ENVELOPE_MISMATCH": 400,
                    "REASON_REQUIRED": 400,
                    "STALE_BASELINE": 409,
                }
                try:
                    safe_code = response.json().get("message")
                except (ValueError, AttributeError):
                    safe_code = None
                if safe_code in safe_codes:
                    raise SupabaseAPIError(
                        "Nội dung không phù hợp với chính sách. Hãy chỉnh sửa các trường được đánh dấu." if safe_code == 'CONTENT_POLICY_BLOCKED' else "Membership request rejected.",
                        code=safe_code, status=safe_codes[safe_code],
                        details=response.json().get('details') if safe_code == 'CONTENT_POLICY_BLOCKED' else None,
                    )
            response.raise_for_status()
            return response.json() if response.content else None
        except (httpx.HTTPError, ValueError) as exc:
            raise SupabaseAPIError("Supabase Data API request failed.") from exc

    def rpc(self, name, params=None):
        platform_rpcs = {
            "platform_directory",
            "platform_company",
            "platform_create",
            "platform_update",
            "platform_notifications",
            "platform_workspace_access",
            "platform_invitation_action",
            "platform_record_delivery",
            "platform_my_manager_invitations",
            "platform_accept_manager_invitation",
            "platform_my_workspace_states",
            "platform_issue_manager_invitation",
        }
        if (
            name not in platform_rpcs
            and name != "leader_workflow"
            and name != "employee_tasks"
            and name != "assess_content_policy"
            and name != "save_business_profile"
            and name != "media_asset_command"
            and name != "media_commit_import"
            and name != "media_commit_sandbox_import"
            and (not name.startswith("membership_") or not name.replace("_", "").isalnum())
        ):
            raise SupabaseAPIError("Unsupported product RPC.")
        return self.request("POST", "rpc/" + name, json=params or {})

    def single_workspace_membership(self, user_id: UUID) -> WorkspaceMembership:
        rows = self.workspace_memberships(user_id)
        if not rows:
            raise MembershipNotFound("No workspace membership exists for this user.")
        if len(rows) != 1:
            raise MembershipAmbiguous("Select an active workspace.")
        return WorkspaceMembership(UUID(rows[0]["workspace_id"]), rows[0]["role"])

    def workspace_memberships(self, user_id: UUID) -> list[dict]:
        rows = self.request(
            "GET",
            "workspace_members",
            params={
                "select": "workspace_id,role,workspaces(id,name)",
                "user_id": f"eq.{user_id}",
            },
        )
        if not isinstance(rows, list):
            raise SupabaseAPIError("Workspace membership response is invalid.")
        result = []
        for row in rows:
            try:
                workspace_id = UUID(str(row["workspace_id"]))
                role = str(row["role"])
            except (KeyError, TypeError, ValueError) as exc:
                raise SupabaseAPIError("Workspace membership response is invalid.") from exc
            if role not in {"admin", "manager", "member"}:
                raise SupabaseAPIError("Workspace membership role is invalid.")
            result.append(
                {
                    "workspace_id": str(workspace_id),
                    "role": role,
                    "workspace_name": (row.get("workspaces") or {}).get("name", "Workspace"),
                }
            )
        return result

    def workspace_membership(self, user_id: UUID, workspace_id: UUID) -> WorkspaceMembership:
        rows = self.workspace_memberships(user_id)
        for row in rows:
            if UUID(row["workspace_id"]) == workspace_id:
                return WorkspaceMembership(workspace_id, row["role"])
        raise MembershipNotFound("This identity has no membership in the selected Workspace.")


def user_client(access_token: str) -> SupabaseDataClient:
    return SupabaseDataClient(
        access_token,
        api_key=settings.SUPABASE_PUBLISHABLE_KEY,
    )


def service_client() -> SupabaseDataClient:
    """Return a backend-only client. Never import this helper in browser code."""

    return SupabaseDataClient(
        settings.SUPABASE_SERVICE_ROLE_KEY,
        api_key=settings.SUPABASE_SERVICE_ROLE_KEY,
    )
