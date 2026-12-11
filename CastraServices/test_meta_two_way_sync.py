import json
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import UUID, uuid4

from django.test import SimpleTestCase

from CastraServices.authentication import RequestAuthContext
from CastraServices.meta_client import (
    MetaAdsClient,
    MetaRateLimitError,
    MetaTokenExpiredError,
    MetaValidationError,
    sanitize_targeting,
)
from CastraServices.meta_sync_service import MetaSyncService


def _mock_response(status_code=200, payload=None, headers=None):
    resp = MagicMock()
    resp.status_code = status_code
    resp.ok = 200 <= status_code < 300
    resp.headers = headers or {}
    resp.json.return_value = payload or {}
    resp.content = json.dumps(payload or {}).encode("utf-8")
    return resp


class MetaClientV26Tests(SimpleTestCase):
    def test_strips_deprecated_v26_params_and_story_placement(self):
        cleaned = sanitize_targeting(
            {"geo_locations": {"countries": ["VN"]}, "messenger_positions": ["story", "sponsored_messages"]}
        )
        self.assertEqual(cleaned["messenger_positions"], ["sponsored_messages"])

        session = MagicMock()
        session.request.return_value = _mock_response(200, {"data": []})
        client = MetaAdsClient(access_token="tok", ad_account_id="12345", graph_version="v26.0", session=session)
        client._request(
            "GET",
            "act_12345/campaigns",
            params={"fields": "id,name", "date_format": "U", "pretty": "1", "debug": "all", "ids": "1,2"},
        )
        called_kwargs = session.request.call_args.kwargs
        self.assertEqual(called_kwargs["url"], "https://graph.facebook.com/v26.0/act_12345/campaigns")
        self.assertNotIn("date_format", called_kwargs["params"])
        self.assertNotIn("pretty", called_kwargs["params"])
        self.assertNotIn("debug", called_kwargs["params"])
        self.assertNotIn("ids", called_kwargs["params"])

    def test_rate_limit_backoff_retries_and_raises_on_exhaustion(self):
        session = MagicMock()
        session.request.side_effect = [
            _mock_response(400, {"error": {"code": 17, "message": "User request limit reached"}}),
            _mock_response(400, {"error": {"code": 80004, "message": "Too many calls"}}, headers={"x-ad-account-usage": '{"acc_id_util_pct": 92}'}),
            _mock_response(200, {"id": "camp_999"}),
        ]
        sleeps = []
        client = MetaAdsClient(
            access_token="tok",
            ad_account_id="act_123",
            session=session,
            max_retries=3,
            sleep_fn=sleeps.append,
        )
        res = client.create_campaign(name="Test Camp")
        self.assertEqual(res["id"], "camp_999")
        self.assertEqual(len(sleeps), 3)

        session.request.side_effect = [
            _mock_response(429, {"error": {"code": 17, "message": "Rate limit"}}),
            _mock_response(429, {"error": {"code": 17, "message": "Rate limit"}}),
        ]
        client2 = MetaAdsClient(access_token="tok", ad_account_id="act_123", session=session, max_retries=2, sleep_fn=lambda _: None)
        with self.assertRaises(MetaRateLimitError):
            client2.list_campaigns()

    def test_token_expired_code_190_raises_meta_token_expired(self):
        session = MagicMock()
        session.request.return_value = _mock_response(400, {"error": {"code": 190, "message": "Session has expired"}})
        client = MetaAdsClient(access_token="expired", ad_account_id="act_123", session=session)
        with self.assertRaises(MetaTokenExpiredError):
            client.list_campaigns()


class MetaSyncServiceTests(SimpleTestCase):
    def test_leader_can_read_archived_meta_items_without_attempting_forbidden_cache_writes(self):
        from unittest.mock import Mock
        context = RequestAuthContext(UUID(int=1), UUID(int=2), 'manager', 'jwt')
        meta, db = Mock(), Mock()
        meta.ad_account_id = 'act_fixture'
        meta.batch_request.return_value = [
            {'body':{'data':[]}},
            {'body':{'data':[{'id':'archived-set','name':'Old set','status':'ARCHIVED'}]}},
            {'body':{'data':[{'id':'deleted-ad','name':'Old ad','status':'DELETED'}]}},
            {'body':{'data':[]}},
        ]
        result = MetaSyncService(context=context, meta_client=meta, supabase=db).pull_sync()
        self.assertEqual(result['adsets'][0]['status'], 'ARCHIVED')
        self.assertEqual(result['ads'][0]['status'], 'DELETED')
        self.assertFalse(any(call.args[1] in ('meta_ad_sets','meta_ads') for call in db.request.call_args_list))

    def _make_service(self):
        ctx = RequestAuthContext(user_id=uuid4(), workspace_id=uuid4(), role="admin", access_token="jwt")
        meta = MagicMock(spec=MetaAdsClient)
        meta.ad_account_id = "act_123"
        meta.graph_version = "v26.0"
        db = MagicMock()
        return MetaSyncService(context=ctx, meta_client=meta, supabase=db), meta, db

    def test_create_campaign_defaults_to_paused_and_marks_sync_failed_on_error(self):
        ctx = RequestAuthContext(user_id=uuid4(), workspace_id=uuid4(), role="admin", access_token="jwt")
        meta = MagicMock(spec=MetaAdsClient)
        meta.ad_account_id = "act_123"
        meta.graph_version = "v26.0"
        db = MagicMock()
        svc = MetaSyncService(context=ctx, meta_client=meta, supabase=db)
        meta.create_campaign.return_value = {"id": "meta_c_1"}
        res = svc.create_campaign({"name": "Campaign A", "campaign_id": "local-1", "status": "ACTIVE"})
        self.assertEqual(res["status"], "PAUSED")
        self.assertEqual(res["meta_campaign_id"], "meta_c_1")
        meta.create_campaign.assert_called_once()
        self.assertEqual(meta.create_campaign.call_args.kwargs["status"], "PAUSED")

        # Validation error marks SYNC_FAILED
        meta.create_campaign.side_effect = MetaValidationError("Invalid objective")
        with self.assertRaises(MetaValidationError):
            svc.create_campaign({"name": "Campaign B", "campaign_id": "local-2"})
        patch_calls = [c for c in db.request.call_args_list if c.args[0] == "PATCH" and c.args[1] == "campaigns"]
        self.assertTrue(any(c.kwargs["json"].get("sync_status") == "SYNC_FAILED" for c in patch_calls))

    def test_update_pushes_to_meta_first_and_delete_soft_deletes(self):
        ctx = RequestAuthContext(user_id=uuid4(), workspace_id=uuid4(), role="admin", access_token="jwt")
        meta = MagicMock(spec=MetaAdsClient)
        meta.ad_account_id = "act_123"
        meta.graph_version = "v26.0"
        db = MagicMock()
        svc = MetaSyncService(context=ctx, meta_client=meta, supabase=db)
        meta.update_campaign.side_effect = MetaValidationError("Invalid budget")
        with self.assertRaises(MetaValidationError):
            svc.update_campaign("meta_c_1", {"daily_budget": 100})
        # Should NOT have written sync_status=SYNCED
        synced_patches = [
            c for c in db.request.call_args_list
            if c.args[0] == "PATCH" and c.kwargs["json"].get("sync_status") == "SYNCED"
        ]
        self.assertEqual(synced_patches, [])

        meta.delete_campaign.return_value = {"success": True}
        del_res = svc.delete_campaign("meta_c_1")
        self.assertEqual(del_res["sync_status"], "DELETED")
        del_patch = [c for c in db.request.call_args_list if c.args[0] == "PATCH" and c.kwargs["json"].get("sync_status") == "DELETED"]
        self.assertTrue(del_patch)

    def test_publish_approved_content_requires_approved_status(self):
        ctx = RequestAuthContext(user_id=uuid4(), workspace_id=uuid4(), role="admin", access_token="jwt")
        meta = MagicMock(spec=MetaAdsClient)
        meta.ad_account_id = "act_123"
        meta.graph_version = "v26.0"
        db = MagicMock()
        svc = MetaSyncService(context=ctx, meta_client=meta, supabase=db)
        db.request.return_value = [{"id": "c1", "headline": "H", "description": "B", "cta": "Mua", "status": "draft"}]
        with self.assertRaises(Exception) as ctx_err:
            svc.publish_approved_content(ad_content_id="c1", adset_id="as_1", page_id="pg_1")
        self.assertEqual(getattr(ctx_err.exception, "code", None), "CONTENT_NOT_APPROVED")

        db.request.side_effect = [
            [{"id": "c1", "headline": "Serum B5", "description": "Body copy", "cta": "Mua", "status": "approved"}],
            [],  # meta_ad_creatives upsert
            [],  # meta_sync_logs
            [],  # meta_ads upsert
            [],  # meta_sync_logs
            [],  # ad_contents patch
            [],  # meta_sync_logs
        ]
        meta.create_ad_creative.return_value = {"id": "cr_1"}
        meta.create_ad.return_value = {"id": "ad_1"}
        pub = svc.publish_approved_content(ad_content_id="c1", adset_id="as_1", page_id="pg_1")
        self.assertEqual(pub["meta_creative_id"], "cr_1")
        self.assertEqual(pub["meta_ad_id"], "ad_1")
        self.assertEqual(pub["status"], "PAUSED")

    def test_pull_sync_uses_batch_request(self):
        ctx = RequestAuthContext(user_id=uuid4(), workspace_id=uuid4(), role="admin", access_token="jwt")
        meta = MagicMock(spec=MetaAdsClient)
        meta.ad_account_id = "act_123"
        meta.graph_version = "v26.0"
        db = MagicMock()
        svc = MetaSyncService(context=ctx, meta_client=meta, supabase=db)
        meta.batch_request.return_value = [
            {"code": 200, "body": json.dumps({"data": [{"id": "c1", "name": "Camp 1", "status": "ACTIVE"}]})},
            {"code": 200, "body": json.dumps({"data": [{"id": "as1", "name": "AdSet 1", "campaign_id": "c1", "status": "PAUSED"}]})},
            {"code": 200, "body": json.dumps({"data": [{"id": "ad1", "name": "Ad 1", "adset_id": "as1", "status": "PAUSED", "creative": {"id": "cr1"}}]})},
            {"code": 200, "body": json.dumps({"data": [{"campaign_id": "c1", "spend": "1000"}]})},
        ]
        res = svc.pull_sync(days_back=7)
        self.assertEqual(res["campaigns_count"], 1)
        self.assertEqual(res["adsets_count"], 1)
        self.assertEqual(res["ads_count"], 1)
        self.assertEqual(res["insights_count"], 1)
        self.assertEqual(len(res["campaigns"][0]["adsets"]), 1)
        self.assertEqual(len(res["adsets"][0]["ads"]), 1)
        meta.batch_request.assert_called_once()


class MetaRBACTests(SimpleTestCase):
    @patch("CastraServices.permissions.authenticate_request")
    def test_rbac_matrix_on_meta_endpoints(self, auth):
        # Employee (member) cannot POST/PUT/DELETE
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "member", "jwt")
        self.assertEqual(self.client.post("/api/marketing/meta-hierarchy/campaign/", {}, content_type="application/json").status_code, 403)
        self.assertEqual(self.client.delete("/api/marketing/meta-hierarchy/campaign/123/").status_code, 403)

        # Leader (manager) cannot DELETE
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "jwt")
        self.assertEqual(self.client.delete("/api/marketing/meta-hierarchy/campaign/123/").status_code, 403)
        self.assertEqual(self.client.delete("/api/marketing/meta-hierarchy/adset/123/").status_code, 403)
        self.assertEqual(self.client.delete("/api/marketing/meta-hierarchy/ad/123/").status_code, 403)

    @patch("CastraServices.env_settings_api.service_client")
    @patch("CastraServices.meta_ads_api.MetaAdsClient.batch_request")
    @patch("CastraServices.permissions.authenticate_request")
    def test_employee_reads_meta_hierarchy_using_manager_configured_credentials(
        self, auth, mock_batch, mock_service_client
    ):
        from CastraServices.env_settings_api import encrypt_settings_payload

        ws_id = UUID(int=2)
        auth.return_value = RequestAuthContext(UUID(int=9), ws_id, "member", "emp-jwt")
        enc = encrypt_settings_payload(
            {"FB_ACCESS_TOKEN": "EAAB-manager-token", "FB_AD_ACCOUNT_ID": "1459980572331391"}
        )
        srv = MagicMock()
        srv.request.return_value = [{"workspace_id": str(ws_id), "encrypted_payload": enc}]
        mock_service_client.return_value = srv
        mock_batch.return_value = [
            {"code": 200, "body": json.dumps({"data": [{"id": "c1", "name": "Live Camp", "status": "ACTIVE"}]})},
            {"code": 200, "body": json.dumps({"data": []})},
            {"code": 200, "body": json.dumps({"data": []})},
            {"code": 200, "body": json.dumps({"data": []})},
        ]
        with self.settings(SUPABASE_SERVICE_ROLE_KEY="srv-role-key"), patch(
            "CastraServices.meta_sync_service.user_client"
        ) as mock_user_client:
            resp = self.client.get("/api/marketing/meta-hierarchy/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["is_live"])
        self.assertEqual(data["account_id"], "act_1459980572331391")
        self.assertEqual(data["campaigns"][0]["name"], "Live Camp")
        # Employee must not write to meta_ad_accounts / meta_ad_sets / meta_ads
        written_tables = [c.args[1] for c in mock_user_client.return_value.request.call_args_list if c.args[0] == "POST"]
        self.assertNotIn("meta_ad_accounts", written_tables)
        self.assertNotIn("meta_ad_sets", written_tables)
        self.assertNotIn("meta_ads", written_tables)

    def test_sync_logs_redact_secrets_and_zero_denominator_returns_none(self):
        from CastraServices.meta_sync_service import _redact_payload

        redacted = _redact_payload({"access_token": "EAAB-secret", "nested": {"app_secret": "s1", "name": "ok"}})
        self.assertEqual(redacted["access_token"], "***REDACTED***")
        self.assertEqual(redacted["nested"]["app_secret"], "***REDACTED***")
        self.assertEqual(redacted["nested"]["name"], "ok")

        ctx = RequestAuthContext(user_id=uuid4(), workspace_id=uuid4(), role="admin", access_token="jwt")
        meta = MagicMock(spec=MetaAdsClient)
        meta.ad_account_id = "act_123"
        meta.graph_version = "v26.0"
        db = MagicMock()
        svc = MetaSyncService(context=ctx, meta_client=meta, supabase=db)
        meta.batch_request.return_value = [
            {"code": 200, "body": json.dumps({"data": [{"id": "c1", "name": "Zero Camp", "status": "PAUSED"}]})},
            {"code": 200, "body": json.dumps({"data": []})},
            {"code": 200, "body": json.dumps({"data": [{"id": "ad1", "name": "Zero Ad", "adset_id": "as1", "campaign_id": "c1", "status": "PAUSED"}]})},
            {"code": 200, "body": json.dumps({"data": [{"campaign_id": "c1", "ad_id": "ad1", "spend": "0", "impressions": "0", "clicks": "0"}]})},
        ]
        res = svc.pull_sync(days_back=7)
        self.assertIsNone(res["campaigns"][0]["avg_roas"])
        self.assertIsNone(res["campaigns"][0]["avg_cpa"])
        self.assertIsNone(res["ads"][0]["ctr"])
        self.assertIsNone(res["ads"][0]["roas"])

    def test_anonymous_request_rejected_with_401(self):
        self.assertEqual(self.client.get("/api/marketing/meta-hierarchy/").status_code, 401)
        self.assertEqual(self.client.get("/api/marketing/meta-hierarchy/sync-logs/").status_code, 401)

    def test_request_exception_maps_to_503_meta_api_error(self):
        import requests as req_lib
        from CastraServices.meta_client import MetaAPIError

        sess = MagicMock()
        sess.request.side_effect = req_lib.ConnectionError("upstream unreachable")
        sess.post.side_effect = req_lib.Timeout("batch timeout")
        client = MetaAdsClient(
            access_token="EAAB-test",
            ad_account_id="act_123",
            session=sess,
            max_retries=1,
            sleep_fn=lambda _: None,
        )
        with self.assertRaises(MetaAPIError) as cm_req:
            client._request("GET", "act_123/campaigns")
        self.assertEqual(cm_req.exception.status, 503)
        self.assertEqual(cm_req.exception.code, "META_UPSTREAM_UNAVAILABLE")

        with self.assertRaises(MetaAPIError) as cm_batch:
            client.batch_request([{"method": "GET", "relative_url": "act_123/campaigns"}])
        self.assertEqual(cm_batch.exception.status, 503)
        self.assertEqual(cm_batch.exception.code, "META_UPSTREAM_UNAVAILABLE")
