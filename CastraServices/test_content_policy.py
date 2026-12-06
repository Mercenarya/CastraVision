import json
from unittest.mock import patch
from uuid import UUID

import httpx
from django.test import RequestFactory, SimpleTestCase, override_settings

from .authentication import RequestAuthContext
from .supabase_client import SupabaseAPIError, SupabaseDataClient

DETAILS = {
    "fieldErrors": {"body": ["PLATFORM_ABUSE_003"]},
    "ruleIds": ["PLATFORM_ABUSE_003"],
    "severity": "block",
    "policyVersion": "1.0.0",
}


@override_settings(SUPABASE_URL="http://127.0.0.1:56321", SUPABASE_PUBLISHABLE_KEY="fixture")
class ContentPolicyTransportTests(SimpleTestCase):
    def test_import_rejects_unsupported_text_columns_without_echoing_values(self):
        from .campaign_api import _normalise_rows

        row = {
            "channel": "Meta",
            "period": "2026-12-01",
            "spend": 10,
            "clicks": 1,
            "impressions": 10,
            "conversions": 1,
            "private_notes": "sensitive fixture",
        }
        with self.assertRaises(ValueError) as caught:
            _normalise_rows([row])
        self.assertNotIn("sensitive fixture", str(caught.exception))

    def test_mixed_import_reports_only_row_column_and_sanitized_reason(self):
        from .campaign_api import _normalise_rows

        valid = {
            "channel": "Meta",
            "period": "2026-12-01",
            "spend": 10,
            "clicks": 1,
            "impressions": 10,
            "conversions": 1,
        }
        _, errors = _normalise_rows([valid, {**valid, "spend": "private fixture value"}])
        self.assertEqual(errors[0]["row"], 3)
        self.assertEqual(errors[0]["column"], "spend")
        self.assertNotIn("private fixture value", str(errors))

    @patch("CastraServices.supabase_client.supabase_http.request")
    def test_database_rejection_preserves_only_sanitized_field_metadata(self, request):
        request.return_value = httpx.Response(
            400,
            json={
                "message": "CONTENT_POLICY_BLOCKED",
                "details": json.dumps({**DETAILS, "secret": "must-never-escape"}),
            },
            request=httpx.Request("POST", "http://127.0.0.1"),
        )
        with self.assertRaises(SupabaseAPIError) as caught:
            SupabaseDataClient("fixture", api_key="fixture").rpc("leader_workflow", {})
        self.assertEqual(caught.exception.code, "CONTENT_POLICY_BLOCKED")
        self.assertEqual(caught.exception.status, 422)
        self.assertEqual(caught.exception.details, DETAILS)
        self.assertNotIn("must-never-escape", str(caught.exception))

    @patch("CastraServices.permissions.authenticate_request")
    @patch("CastraServices.leader_workflow_api.user_client")
    def test_direct_api_rejection_retains_contract_for_all_workspace_roles(self, client, auth):
        for role in ("member", "manager", "admin"):
            auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), role, "fixture")
            client.return_value.rpc.side_effect = SupabaseAPIError(
                "Content rejected.", code="CONTENT_POLICY_BLOCKED", status=422, details=DETAILS
            )
            response = self.client.post(
                "/api/leader/submit/",
                {"payload": {"body": "fixture"}},
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 422)
            self.assertEqual(response.json()["error"]["details"], DETAILS)

    @patch("CastraServices.agent_api.run_agent")
    @patch("CastraServices.agent_api.user_client")
    @patch("CastraServices.permissions.authenticate_request")
    def test_blocked_generator_prompt_does_not_call_provider(self, auth, client, provider):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "member", "fixture")
        client.return_value.rpc.return_value = {
            "decision": "block",
            "findings": [{"field": "message", "ruleId": "PLATFORM_ABUSE_003", "severity": "block"}],
            "policyVersion": "1.0.0",
        }
        response = self.client.post(
            "/api/agent/content-gen/", {"message": "fuck you"}, content_type="application/json"
        )
        self.assertEqual(response.status_code, 422)
        provider.assert_not_called()

    @patch("CastraServices.meta_ads_api._build_sync_service")
    @patch("CastraServices.content_policy.user_client")
    @patch("CastraServices.permissions.authenticate_request")
    def test_meta_name_blocked_before_store_or_external_effects(self, auth, client, store):
        from .content_policy import guard_meta_text

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "fixture")
        client.return_value.rpc.return_value = {
            "decision": "block",
            "findings": [{"field": "name", "ruleId": "PLATFORM_ABUSE_003", "severity": "block"}],
            "policyVersion": "1.0.0",
        }
        request = RequestFactory().post(
            "/api/marketing/meta-hierarchy/campaign/",
            {"name": "fuck you"},
            content_type="application/json",
        )
        request.castra_auth = auth.return_value
        response = guard_meta_text(lambda request: store())(request)
        self.assertEqual(response.status_code, 422)
        store.assert_not_called()
