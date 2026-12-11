import json
from unittest.mock import patch
from uuid import UUID

import httpx
from django.test import SimpleTestCase, override_settings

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
    def test_meta_name_blocked_before_store_or_external_effects(self, auth, client, service):
        from django.http import JsonResponse
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "fixture")
        client.return_value.rpc.return_value = {
            "decision": "block",
            "findings": [{"field": "name", "ruleId": "PLATFORM_ABUSE_003", "severity": "block"}],
            "policyVersion": "1.0.0",
        }
        service.return_value = (None, {}, JsonResponse({}, status=503))
        response = self.client.post(
            "/api/marketing/meta-hierarchy/campaign/",
            {"name": "fuck you"},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 422)
        service.assert_not_called()

    @patch("CastraServices.agent_api.run_validation_agent")
    @patch("CastraServices.permissions.authenticate_request")
    def test_validation_input_is_blocked_before_ai_for_every_workspace_role(self, auth, provider):
        with patch("CastraServices.supabase_client.SupabaseDataClient.rpc") as rpc:
            rpc.return_value = {"decision": "block", "findings": [{"field": "body", "ruleId": "PLATFORM_ABUSE_003", "severity": "block"}]}
            for role in ("member", "manager", "admin"):
                auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), role, "fixture")
                response = self.client.post('/api/agent/content-validation/', {"body": "fuck you"}, content_type='application/json')
                self.assertEqual(response.status_code, 422)
            provider.assert_not_called()

    @patch("CastraServices.agent_api.run_agent")
    @patch("CastraServices.permissions.authenticate_request")
    def test_generation_fails_closed_when_policy_unavailable(self, auth, provider):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'member', 'fixture')
        with patch('CastraServices.supabase_client.SupabaseDataClient.rpc', side_effect=SupabaseAPIError('Unavailable')):
            response = self.client.post('/api/agent/content-gen/', {"message": "Write a shoe ad"}, content_type='application/json')
        self.assertEqual(response.status_code, 502)
        provider.assert_not_called()

    @patch("CastraServices.agent_api.run_agent")
    @patch("CastraServices.permissions.authenticate_request")
    def test_generated_output_is_checked_before_returning_to_user(self, auth, provider):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'member', 'fixture')
        provider.return_value = {'reply': 'fuck you'}
        with patch('CastraServices.supabase_client.SupabaseDataClient.rpc') as rpc:
            rpc.side_effect = [{'decision':'allow','findings':[]}, {'decision':'block','findings':[{'field':'reply','ruleId':'PLATFORM_ABUSE_003','severity':'block'}]}]
            response = self.client.post('/api/agent/content-gen/', {"message":"Write a shoe ad"}, content_type='application/json')
        self.assertEqual(response.status_code, 422)
        self.assertNotIn('fuck you', response.content.decode())

    @patch('CastraServices.meta_ads_api._build_sync_service')
    @patch('CastraServices.permissions.authenticate_request')
    def test_valid_nested_meta_targeting_is_assessed_without_rejecting_its_shape(self, auth, service):
        from django.http import JsonResponse
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'manager', 'fixture')
        service.return_value = (None, {}, JsonResponse({'is_live':False}, status=503))
        with patch('CastraServices.supabase_client.SupabaseDataClient.rpc') as rpc:
            rpc.return_value = {'decision':'allow','findings':[]}
            response = self.client.post('/api/marketing/meta-hierarchy/adset/', {'name':'Eco', 'targeting':{'geo_locations':{'countries':['VN']},'age_min':22}}, content_type='application/json')
        self.assertEqual(response.status_code, 503)
        self.assertEqual(rpc.call_args.args[0], 'assess_content_policy')
        self.assertEqual(rpc.call_args.args[1]['p_fields']['targeting.geo_locations.countries[0]'], 'VN')
        service.assert_called_once()

    @patch('CastraServices.meta_ads_api._build_sync_service')
    @patch('CastraServices.permissions.authenticate_request')
    def test_nested_meta_text_is_blocked_before_external_effects(self, auth, service):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'admin', 'fixture')
        with patch('CastraServices.supabase_client.SupabaseDataClient.rpc') as rpc:
            rpc.return_value = {'decision':'block','findings':[{'field':'object_story_spec.link_data.message','ruleId':'PLATFORM_ABUSE_003','severity':'block'}]}
            response = self.client.post('/api/marketing/meta-hierarchy/creative/', {'name':'Eco','object_story_spec':{'link_data':{'message':'fuck you'}}}, content_type='application/json')
        self.assertEqual(response.status_code, 422)
        self.assertEqual(rpc.call_args.args[1]['p_fields']['object_story_spec.link_data.message'], 'fuck you')
        service.assert_not_called()

    @patch('CastraServices.meta_ads_api._build_sync_service')
    @patch('CastraServices.permissions.authenticate_request')
    def test_leader_cannot_bypass_delete_permissions_with_update_payload(self, auth, service):
        from django.http import JsonResponse
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'manager', 'fixture')
        service.return_value = (None, {}, JsonResponse({}, status=503))
        with patch('CastraServices.supabase_client.SupabaseDataClient.rpc', return_value={'decision':'allow','findings':[]}):
            for entity in ('campaign','adset','ad'):
                for data in ({'status':'DELETED'},{'status':'archived'},{'sync_status':'DELETED'},{'deleted_at':'2026-12-10T00:00:00Z'}):
                    response = self.client.put(f'/api/marketing/meta-hierarchy/{entity}/123/', data, content_type='application/json')
                    self.assertEqual(response.status_code, 403, (entity, data))
        service.assert_not_called()

    @patch('CastraServices.permissions.authenticate_request')
    @patch('CastraServices.workspace_api.user_client')
    def test_blocked_business_profile_is_one_atomic_rpc_and_preserves_details(self, factory, auth):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'admin', 'fixture')
        factory.return_value.rpc.side_effect = SupabaseAPIError('Content rejected', code='CONTENT_POLICY_BLOCKED', status=422, details=DETAILS)
        response = self.client.put('/api/business-profile/', {'business_name':'Safe name','industry':'Retail','business_size':'Small','target_customers':'fuck you','preferred_channels':['Meta']}, content_type='application/json')
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()['error']['details'], DETAILS)
        self.assertEqual(factory.return_value.rpc.call_args.args[0], 'save_business_profile')
        factory.return_value.request.assert_not_called()

    @patch('CastraServices.views.generate_strategy')
    @patch('CastraServices.permissions.authenticate_request')
    def test_strategy_endpoint_checks_input_before_calling_ai(self, auth, provider):
        from .tests import VALID_PROFILE
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'admin', 'fixture')
        provider.return_value.model_dump.return_value = {'strategy':{}}
        with patch('CastraServices.supabase_client.SupabaseDataClient.rpc', return_value={'decision':'block','findings':[{'field':'campaign_goal','ruleId':'PLATFORM_ABUSE_003','severity':'block'}]}):
            response = self.client.post('/api/strategies/generate/', {**VALID_PROFILE,'campaign_goal':'fuck you'}, content_type='application/json')
        self.assertEqual(response.status_code, 422)
        provider.assert_not_called()

    @patch('CastraServices.leader_workflow_api.generate_strategy')
    @patch('CastraServices.leader_workflow_api._read_profile')
    @patch('CastraServices.leader_workflow_api.user_client')
    @patch('CastraServices.permissions.authenticate_request')
    def test_strategy_studio_checks_input_before_calling_ai(self, auth, factory, profile, provider):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'manager', 'fixture')
        profile.return_value = {'business_name':'Eco','industry':'Retail','business_size':'Small','product_service':'Shoes','target_customers':'Adults','primary_goal':'Growth'}
        provider.return_value.model_dump.return_value = {'strategy':{}}
        def rpc(name, data):
            if name=='assess_content_policy': return {'decision':'block','findings':[{'field':'objective','ruleId':'PLATFORM_ABUSE_003','severity':'block'}]}
            return {'id':str(UUID(int=3)),'budget':1000,'currency':'VND','channels':['Meta']}
        factory.return_value.rpc.side_effect = rpc
        factory.return_value.request.return_value = []
        response = self.client.post('/api/leader/generate/', {'campaignId':str(UUID(int=3)),'requestId':str(UUID(int=4)),'objective':'fuck you','audience':'Adults'},content_type='application/json')
        self.assertEqual(response.status_code, 422)
        provider.assert_not_called()

    @patch('CastraServices.agent_api.run_validation_agent')
    @patch('CastraServices.permissions.authenticate_request')
    def test_validation_rewrite_is_checked_before_returning_to_user(self, auth, provider):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'member', 'fixture')
        provider.return_value = {'improved_sections':{'body':'fuck you'}}
        with patch('CastraServices.supabase_client.SupabaseDataClient.rpc') as rpc:
            rpc.side_effect = [{'decision':'allow','findings':[]},{'decision':'block','findings':[{'field':'improved_sections.body','ruleId':'PLATFORM_ABUSE_003','severity':'block'}]}]
            response = self.client.post('/api/agent/content-validation/', {'body':'Comfortable shoes for work.'},content_type='application/json')
        self.assertEqual(response.status_code, 422)
        self.assertNotIn('fuck you',response.content.decode())
