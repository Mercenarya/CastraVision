import json
from datetime import date
from unittest.mock import patch
from uuid import UUID

from django.test import SimpleTestCase, override_settings

from .authentication import RequestAuthContext
from .competitor_research import decode_research, validate_research


def profile():
    return {
        "schemaVersion": 1,
        "observedOn": date.today().isoformat(),
        "website": "https://ananas.vn/",
        "market": "Vietnam",
        "positioning": "Public footwear listing",
        "products": [
            {
                "name": "Sample",
                "price": 580000,
                "currency": "VND",
                "sourceUrl": "https://ananas.vn/product-list/",
                "priceNote": "Observed price",
            }
        ],
        "findings": [
            {
                "topic": "Collection",
                "detail": "Canvas shoes listed.",
                "sourceUrl": "https://ananas.vn/",
                "basis": "observed_listing",
            }
        ],
        "opportunities": [],
    }


class ResearchValidationTests(SimpleTestCase):
    def test_roundtrip_and_legacy_not_presented_as_verified(self):
        value = validate_research(profile())
        self.assertEqual(decode_research(json.dumps(value)), value)
        for legacy in (None, "AI summary without sources", "{}", "[]"):
            self.assertIsNone(decode_research(legacy))

    def test_rejects_unsafe_sources_dates_and_invented_metrics(self):
        for url in (
            "http://example.com",
            "javascript:alert(1)",
            "https://localhost/",
            "https://127.0.0.1/",
            "https://10.0.0.1/",
            "https://user:pass@example.com/",
            "https://example.com:8080/",
        ):
            value = profile()
            value["findings"][0]["sourceUrl"] = url
            with self.subTest(url=url), self.assertRaises(ValueError):
                validate_research(value)
        for change in ({"observedOn": "2999-01-01"}, {"marketShare": 12}, {"findings": []}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_research({**profile(), **change})
        for price in (True, float("nan"), -1, float("inf")):
            value = profile()
            value["products"][0]["price"] = price
            with self.subTest(price=str(price)), self.assertRaises(ValueError):
                validate_research(value)


@override_settings(SUPABASE_URL="http://127.0.0.1:58321", SUPABASE_PUBLISHABLE_KEY="fixture")
class ResearchApiTests(SimpleTestCase):
    def setUp(self):
        self.context = RequestAuthContext(UUID(int=1), UUID(int=2), "admin", "fixture")

    @patch("CastraServices.manager_tools_api.require_tools_ready")
    @patch("CastraServices.manager_tools_api.user_client")
    @patch("CastraServices.permissions.authenticate_request")
    def test_create_and_readback_has_sourced_data_authoritative_actor(self, auth, factory, ready):
        auth.return_value = self.context
        stored = {
            "id": str(UUID(int=3)),
            "keyword": "Ananas",
            "created_at": "2026-11-30",
            "summary": json.dumps(profile()),
        }
        factory.return_value.request.side_effect = [[], None, [stored]]
        response = self.client.post(
            "/api/manager/competitors/",
            {"keyword": "Ananas", "research": profile()},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        payload = factory.return_value.request.call_args_list[1].kwargs["json"]
        self.assertEqual(payload["workspace_id"], str(UUID(int=2)))
        self.assertEqual(payload["created_by"], str(UUID(int=1)))
        self.assertEqual(response.json()["items"][0]["research"], validate_research(profile()))
        self.assertNotIn("summary", response.json()["items"][0])

    @patch("CastraServices.manager_tools_api.require_tools_ready")
    @patch("CastraServices.manager_tools_api.user_client")
    @patch("CastraServices.permissions.authenticate_request")
    def test_update_is_scoped_and_missing_or_other_tenant_returns_404(self, auth, factory, ready):
        auth.return_value = self.context
        factory.return_value.request.return_value = []
        response = self.client.patch(
            "/api/manager/competitors/",
            {"id": str(UUID(int=3)), "research": profile()},
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 404)
        call = factory.return_value.request.call_args
        self.assertEqual(
            call.kwargs["params"], {"workspace_id": f"eq.{UUID(int=2)}", "id": f"eq.{UUID(int=3)}"}
        )
        self.assertEqual(set(call.kwargs["json"]), {"summary"})

    @patch("CastraServices.manager_tools_api.user_client")
    @patch("CastraServices.permissions.authenticate_request")
    def test_non_managers_cannot_write_and_cannot_override_workspace(self, auth, factory):
        for role in ("manager", "member"):
            auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), role, "fixture")
            response = self.client.patch(
                "/api/manager/competitors/",
                {"id": str(UUID(int=3)), "research": profile()},
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 403)
        factory.assert_not_called()


class MetaConnectorSafetyTests(SimpleTestCase):
    @patch("CastraServices.content_policy.enforce")
    @patch("CastraServices.meta_ads_api._get_env_config")
    @patch("CastraServices.permissions.authenticate_request")
    def test_unscoped_connector_never_reads_credentials_or_returns_fake_live_success(
        self, auth, config, policy
    ):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "admin", "fixture")
        for method, path in (
            ("get", ""),
            ("post", "campaign/"),
            ("put", "adset/123/"),
            ("delete", "ad/123/"),
        ):
            kwargs = {} if method == 'get' else {'data':'{}', 'content_type':'application/json'}
            response = getattr(self.client, method)(f"/api/marketing/meta-hierarchy/{path}", **kwargs)
            self.assertEqual(response.status_code, 503)
            self.assertFalse(response.json()["is_live"])
            self.assertEqual(response.json()["error"]["code"], "META_WORKSPACE_CONNECTION_REQUIRED")
        config.assert_not_called()
