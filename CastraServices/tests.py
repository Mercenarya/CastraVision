import json
from unittest.mock import patch
from uuid import UUID

from django.test import TestCase, override_settings
from django.urls import reverse

from .authentication import RequestAuthContext
from .models import KnowledgeChunk
from .rag import ingest_document, search_knowledge

VALID_PROFILE = {
    "business_name": "Castra Coffee",
    "industry": "F&B",
    "business_size": "Small",
    "product_service": "Cà phê rang xay giao tận nơi",
    "target_audience": "Nhân viên văn phòng 22-35 tuổi tại TP.HCM",
    "campaign_goal": "Tăng đơn hàng trực tuyến",
    "budget": 30_000_000,
    "currency": "VND",
    "preferred_channels": ["Meta", "TikTok"],
    "historical_data": [
        {"channel": "Meta", "period": "2026-Q3", "ctr": 1.8, "cpa": 85000, "roas": 2.4}
    ],
}


@override_settings(OPENAI_API_KEY="", EMBEDDING_PROVIDER="local")
class StrategyApiTests(TestCase):
    def setUp(self):
        nvidia_key = patch('CastraServices.strategy._get_nvidia_api_key', return_value='')
        nvidia_key.start()
        self.addCleanup(nvidia_key.stop)
        vector_search = patch('CastraServices.strategy.search_vectordb', return_value=[])
        vector_search.start()
        self.addCleanup(vector_search.stop)
        policy = patch('CastraServices.supabase_client.SupabaseDataClient.rpc', return_value={'decision':'allow','findings':[]})
        policy.start()
        self.addCleanup(policy.stop)
        authentication = patch(
            "CastraServices.permissions.authenticate_request",
            return_value=RequestAuthContext(
                user_id=UUID(int=1),
                workspace_id=UUID(int=2),
                role="admin",
                access_token="fixture-token",
            ),
        )
        authentication.start()
        self.addCleanup(authentication.stop)

    def test_health_endpoint(self):
        response = self.client.get(reverse("castra_services:health"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")

    def test_rejects_invalid_profile(self):
        response = self.client.post(
            reverse("castra_services:strategy-generate"),
            data=json.dumps({"business_name": "X"}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["error"]["code"], "VALIDATION_ERROR")

    def test_requires_business_size_from_fr01_contract(self):
        profile = {key: value for key, value in VALID_PROFILE.items() if key != "business_size"}
        response = self.client.post(
            reverse("castra_services:strategy-generate"),
            data=json.dumps(profile),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        detail_locations = [item["loc"] for item in response.json()["error"]["details"]]
        self.assertIn(["business_size"], detail_locations)

    def test_returns_structured_strategy_and_fallback_notice(self):
        response = self.client.post(
            reverse("castra_services:strategy-generate"),
            data=json.dumps(VALID_PROFILE),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["provider"], "deterministic-fallback")
        self.assertEqual(payload["strategy"]["recommended_channel"], "Meta")
        self.assertEqual(
            sum(item["percentage"] for item in payload["strategy"]["budget_allocation"]),
            100,
        )
        self.assertTrue(payload["warning"])


@override_settings(OPENAI_API_KEY="", EMBEDDING_PROVIDER="local", RAG_TOP_K=3)
class RagPipelineTests(TestCase):
    def test_ingestion_is_idempotent_and_retrieval_returns_top_k(self):
        first_count = ingest_document(
            source="google_ads",
            external_id="search-intent",
            title="Search intent",
            content="Google Search tiếp cận khách hàng đang tìm kiếm dịch vụ với ý định mua cao.",
        )
        second_count = ingest_document(
            source="google_ads",
            external_id="search-intent",
            title="Search intent",
            content="Google Search tiếp cận khách hàng đang tìm kiếm dịch vụ với ý định mua cao.",
        )
        self.assertEqual(first_count, 1)
        self.assertEqual(second_count, 1)
        self.assertEqual(KnowledgeChunk.objects.count(), 1)

        results = search_knowledge("khách hàng tìm kiếm dịch vụ", top_k=1)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0].source, "google_ads")
        self.assertGreater(results[0].score, 0)


@override_settings(
    SUPABASE_URL="http://127.0.0.1:58321",
    SUPABASE_PUBLISHABLE_KEY="fixture-public",
    SUPABASE_SERVICE_ROLE_KEY="fixture-server",
)
class SprintOneAccountFlowTests(TestCase):
    def setUp(self):
        self.profile = []
        self.campaigns = []
        authentication = patch(
            "CastraServices.permissions.authenticate_request",
            return_value=RequestAuthContext(
                user_id=UUID(int=1),
                workspace_id=UUID(int=2),
                role="admin",
                access_token="fixture-token",
            ),
        )
        transport = patch(
            "CastraServices.supabase_client.SupabaseDataClient.request",
            side_effect=self.supabase_request,
        )
        authentication.start()
        transport.start()
        self.addCleanup(authentication.stop)
        self.addCleanup(transport.stop)

    def supabase_request(self, method, resource, **kwargs):
        if resource == "rpc/save_business_profile":
            self.profile = [{**kwargs["json"]["p_profile"], "workspace_id": kwargs["json"]["p_workspace_id"]}]
            return {"ok": True}
        if resource == "rpc/media_asset_command":
            return {"id": str(UUID(int=8)), "filename": "metrics.csv"}
        if resource == "rpc/leader_workflow" or resource == "rpc/media_commit_import":
            body = kwargs["json"]
            self.assertEqual(body["p_workspace_id"], str(UUID(int=2)))
            if resource == "rpc/media_commit_import":
                self.assertEqual(body["p_actor_id"], str(UUID(int=1)))
            else:
                self.assertEqual(body["p_command"], "import")
            self.campaigns.extend(body["p_data"]["rows"])
            return {"batchId": body["p_data"]["batchId"], "rowCount": len(body["p_data"]["rows"])}
        if resource == "workspaces":
            return [{"id": str(UUID(int=2)), "name": "Studio"}]
        if resource == "business_profiles":
            if method == "POST":
                self.profile = [kwargs["json"]]
            return self.profile
        if resource == "campaign_performance":
            if method == "POST":
                self.campaigns.extend(kwargs["json"])
            return self.campaigns
        raise AssertionError(resource)

    def test_registration_profile_and_login(self):
        register = self.client.post(
            reverse("castra_services:register"),
            data=json.dumps({"email": "owner@example.com", "password": "fixture-only"}),
            content_type="application/json",
        )
        self.assertEqual(register.status_code, 410)
        duplicate = self.client.post(
            reverse("castra_services:register"),
            data=json.dumps({"email": "OWNER@example.com", "password": "fixture-only"}),
            content_type="application/json",
        )
        self.assertEqual(duplicate.status_code, 410)
        missing_size = self.client.put(
            reverse("castra_services:business-profile"),
            data=json.dumps(
                {
                    "business_name": "Studio",
                    "industry": "Fashion",
                    "target_customers": "Gen Z",
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(missing_size.status_code, 400)
        saved = self.client.put(
            reverse("castra_services:business-profile"),
            data=json.dumps(
                {
                    "business_name": "Studio",
                    "industry": "Fashion",
                    "business_size": "Small",
                    "target_customers": "Gen Z",
                    "preferred_channels": ["Meta"],
                    "monthly_budget": 1000000,
                }
            ),
            content_type="application/json",
        )
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(
            self.client.get(reverse("castra_services:business-profile")).json()["profile"][
                "industry"
            ],
            "Fashion",
        )
        login = self.client.post(
            reverse("castra_services:login"),
            data=json.dumps({"email": "owner@example.com", "password": "fixture-only"}),
            content_type="application/json",
        )
        self.assertEqual(login.status_code, 410)

    @patch("CastraServices.media_storage.QuarantineStorage.download")
    def test_import_preview_validation_and_commit(self, download):
        self.client.post(
            reverse("castra_services:register"),
            data=json.dumps(
                {
                    "email": "importer@example.com",
                    "password": "fixture-only",
                }
            ),
            content_type="application/json",
        )
        data = (
            b"channel,period,spend,clicks,impressions,conversions,revenue\n"
            b"Meta,2026-09,1000,40,2000,3,2500\n"
        )
        download.return_value = data
        endpoint = reverse("castra_services:campaign-import-upload")
        preview = self.client.post(
            endpoint,
            {"asset_id": str(UUID(int=8)), "campaign_id": str(UUID(int=3))},
        )
        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview.json()["row_count"], 1)
        committed = self.client.post(
            endpoint,
            {
                "asset_id": str(UUID(int=8)),
                "mode": "commit",
                "campaign_id": str(UUID(int=3)),
            },
        )
        self.assertEqual(committed.status_code, 201)
        history = self.client.get(reverse("castra_services:campaign-imports")).json()
        self.assertEqual(history["imports"][0]["row_count"], 1)
        self.assertEqual(history["latest_rows"][0]["channel"], "Meta")
        bad = b"channel,period,spend,clicks,impressions,conversions\nMeta,2026-09,-10,40,2000,3\n"
        download.return_value = bad
        invalid = self.client.post(
            endpoint,
            {"asset_id": str(UUID(int=8)), "campaign_id": str(UUID(int=3))},
        )
        self.assertEqual(invalid.json()["error_count"], 1)
