import json
from types import SimpleNamespace
from unittest.mock import patch

from django.test import RequestFactory, TestCase

from CastraServices.env_settings_api import (
    SCOPED_MEMBER_EDITABLE_KEYS,
    generate_long_lived_meta_token,
    workspace_env_settings,
)


class EnvSettingsScopeTests(TestCase):
    def setUp(self):
        self.factory = RequestFactory()
        self.leader_ctx = SimpleNamespace(
            workspace_id="11111111-1111-4111-8111-111111111111",
            user_id="22222222-2222-4222-8222-222222222222",
            role="manager",
            access_token="jwt-leader",
        )

    @patch("CastraServices.env_settings_api._read_workspace_row", return_value=(None, {"FB_APP_SECRET": "sec"}))
    @patch("CastraServices.env_settings_api.request_auth")
    @patch("CastraServices.permissions.request_auth")
    def test_leader_get_only_returns_scoped_keys(self, mock_perm_auth, mock_api_auth, _mock_read):
        mock_perm_auth.return_value = self.leader_ctx
        mock_api_auth.return_value = self.leader_ctx
        req = self.factory.get("/api/workspace/env-settings/")
        res = workspace_env_settings(req)
        self.assertEqual(res.status_code, 200)
        payload = json.loads(res.content)
        keys = {item["key"] for item in payload["items"]}
        self.assertTrue(keys.issubset(SCOPED_MEMBER_EDITABLE_KEYS))
        self.assertNotIn("FB_APP_SECRET", keys)
        self.assertNotIn("SUPABASE_URL", keys)

    @patch("CastraServices.env_settings_api._read_workspace_row", return_value=(None, {}))
    @patch("CastraServices.env_settings_api.request_auth")
    @patch("CastraServices.permissions.request_auth")
    def test_leader_cannot_modify_forbidden_keys(self, mock_perm_auth, mock_api_auth, _mock_read):
        mock_perm_auth.return_value = self.leader_ctx
        mock_api_auth.return_value = self.leader_ctx
        req = self.factory.put(
            "/api/workspace/env-settings/",
            data=json.dumps({"values": {"FB_APP_SECRET": "new-secret"}}),
            content_type="application/json",
        )
        res = workspace_env_settings(req)
        self.assertEqual(res.status_code, 403)

    @patch("CastraServices.env_settings_api._upsert_workspace_settings", return_value={"updated_at": "2026-12-11T00:00:00Z"})
    @patch("CastraServices.env_settings_api.FacebookTokenManager")
    @patch(
        "CastraServices.env_settings_api._read_workspace_row",
        return_value=(None, {"FB_APP_ID": "app-1", "FB_APP_SECRET": "sec-1", "FB_ACCESS_TOKEN": "short-tok"}),
    )
    @patch("CastraServices.env_settings_api.request_auth")
    @patch("CastraServices.permissions.request_auth")
    def test_generate_long_lived_meta_token_saves_new_token(
        self, mock_perm_auth, mock_api_auth, _mock_read, mock_fb_cls, mock_upsert
    ):
        mock_perm_auth.return_value = self.leader_ctx
        mock_api_auth.return_value = self.leader_ctx
        mock_fb_cls.return_value.exchange_for_long_lived_user_token.return_value = {
            "access_token": "long-lived-tok-60d",
            "expires_in": 5184000,
        }
        mock_fb_cls.return_value.get_permanent_page_tokens.return_value = [
            {"page_id": "p1", "page_name": "Page 1", "permanent_page_token": "ptok"}
        ]

        req = self.factory.post("/api/workspace/env-settings/long-lived-token/", data="{}", content_type="application/json")
        res = generate_long_lived_meta_token(req)
        self.assertEqual(res.status_code, 200)
        payload = json.loads(res.content)
        self.assertEqual(payload["remain"], 60)
        self.assertEqual(mock_upsert.call_args[0][1]["FB_ACCESS_TOKEN"], "long-lived-tok-60d")

