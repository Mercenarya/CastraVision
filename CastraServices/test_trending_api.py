from __future__ import annotations

from unittest.mock import MagicMock, patch
from uuid import UUID
import pandas as pd
from django.test import SimpleTestCase

from CastraServices.permissions import RequestAuthContext
from Utils.trending_view import build_timeframe, search_trending_keywords


class TrendingViewUtilsTests(SimpleTestCase):
    def test_build_timeframe_supports_1_to_12_months(self):
        self.assertEqual(build_timeframe(1), "today 1-m")
        self.assertEqual(build_timeframe(3), "today 3-m")
        self.assertEqual(build_timeframe(12), "today 12-m")
        self.assertIn(" ", build_timeframe(6))
        with self.assertRaises(ValueError):
            build_timeframe(0)
        with self.assertRaises(ValueError):
            build_timeframe(13)

    def test_search_trending_keywords_slices_head_and_normalizes_values(self):
        mock_client = MagicMock()
        mock_client.related_queries.return_value = {
            "giày chạy": {
                "top": pd.DataFrame(
                    [
                        {"query": "giày chạy bộ", "value": 100},
                        {"query": "giày chạy nike", "value": 72},
                        {"query": "giày chạy giá rẻ", "value": 45},
                    ]
                ),
                "rising": pd.DataFrame(
                    [
                        {"query": "giày chạy carbon", "value": 450},
                        {"query": "giày chạy tái chế", "value": 210},
                        {"query": "giày chạy marathon", "value": 120},
                    ]
                ),
            }
        }
        res = search_trending_keywords(["giày chạy"], months=6, head=2, trend_client=mock_client)
        self.assertEqual(res["months"], 6)
        self.assertEqual(res["head"], 2)
        self.assertEqual(len(res["top"]), 2)
        self.assertEqual(len(res["rising"]), 2)
        self.assertEqual(res["top"][0]["query"], "giày chạy bộ")
        self.assertEqual(res["rising"][0]["value"], 450)


class TrendingAPITests(SimpleTestCase):
    def test_anonymous_rejected(self):
        resp = self.client.post(
            "/api/marketing/trending-keywords/",
            data='{"keywords": "serum"}',
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 401)

    @patch("CastraServices.permissions.authenticate_request")
    @patch("CastraServices.trending_api.search_trending_keywords")
    def test_roles_can_search_with_filters(self, mock_search, mock_auth):
        mock_search.return_value = {
            "keywords": ["Serum"],
            "months": 3,
            "head": 5,
            "geo": "VN",
            "timeframe": "today 3-m",
            "top": [{"keyword": "Serum", "query": "serum vitamin c", "value": 100, "type": "top"}],
            "rising": [{"keyword": "Serum", "query": "serum b5", "value": 320, "type": "rising"}],
        }
        for role in ("admin", "manager", "member"):
            mock_auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), role, "jwt")
            with patch("CastraServices.trending_api.run_agent") as mock_agent:
                mock_agent.return_value = {
                    "model": "test-model",
                    "reply": '{"evaluation": "Xu hướng tốt", "recommended_objective": "Tăng đơn Serum Q4", "recommended_audience": "Nữ 22-35 quan tâm serum b5", "hook_angles": ["Hook B5"], "retargeting_angles": ["Review Vitamin C"]}',
                }
                resp = self.client.post(
                    "/api/marketing/trending-keywords/",
                    data='{"keywords": ["Serum"], "months": 3, "head": 5, "campaign_name": "Chiến dịch Serum Q4"}',
                    content_type="application/json",
                )
            self.assertEqual(resp.status_code, 200)
            body = resp.json()
            self.assertEqual(body["status"], "success")
            self.assertEqual(body["months"], 3)
            self.assertEqual(body["head"], 5)
            self.assertEqual(body["top"][0]["value"], 100)
            self.assertEqual(body["rising"][0]["value"], 320)
            self.assertEqual(body["ai_recommendation"]["provider"], "ai")
            self.assertEqual(body["ai_recommendation"]["recommended_objective"], "Tăng đơn Serum Q4")

    @patch("CastraServices.permissions.authenticate_request")
    def test_rejects_out_of_range_months_and_head(self, mock_auth):
        mock_auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "jwt")
        r_months = self.client.post(
            "/api/marketing/trending-keywords/",
            data='{"keywords": "Serum", "months": 15, "head": 5}',
            content_type="application/json",
        )
        self.assertEqual(r_months.status_code, 400)

        r_head = self.client.post(
            "/api/marketing/trending-keywords/",
            data='{"keywords": "Serum", "months": 6, "head": 12}',
            content_type="application/json",
        )
        self.assertEqual(r_head.status_code, 400)

    @patch("CastraServices.permissions.authenticate_request")
    @patch("CastraServices.trending_api.search_trending_keywords", side_effect=RuntimeError("429 Too Many Requests"))
    def test_upstream_failure_returns_503(self, _mock_search, mock_auth):
        mock_auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "admin", "jwt")
        resp = self.client.post(
            "/api/marketing/trending-keywords/",
            data='{"keywords": "Serum", "months": 6, "head": 5}',
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 503)
        self.assertEqual(resp.json()["error"]["code"], "TRENDS_UPSTREAM_UNAVAILABLE")
