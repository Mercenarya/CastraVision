import json
from CastraServices.authentication import RequestAuthContext
from unittest.mock import MagicMock, patch
from uuid import uuid4

from django.test import RequestFactory, SimpleTestCase

from CastraServices.env_settings_api import (
    decrypt_settings_payload,
    encrypt_settings_payload,
    sync_env_to_supabase,
    workspace_env_settings,
)


class EnvSettingsEncryptionTests(SimpleTestCase):
    def test_fernet_roundtrip_encrypts_and_decrypts_payload(self):
        original = {
            "OPENAI_API_KEY": "sk-test-secret-12345678",
            "FB_ACCESS_TOKEN": "EAAB-meta-token-9999",
            "OPENAI_MODEL": "gpt-5.6-luna",
        }
        token = encrypt_settings_payload(original)
        self.assertNotIn("sk-test-secret-12345678", token)
        self.assertNotIn("EAAB-meta-token-9999", token)
        self.assertEqual(decrypt_settings_payload(token), original)

    def test_non_admin_cannot_access_env_settings(self):
        rf = RequestFactory()
        req = rf.get("/api/workspace/env-settings/")
        auth = RequestAuthContext(user_id=uuid4(), workspace_id=uuid4(), role="member", access_token="tok")
        fn = workspace_env_settings.__wrapped__.__wrapped__.__wrapped__
        with patch("CastraServices.env_settings_api.request_auth", return_value=auth):
            resp = fn(req)
        self.assertEqual(resp.status_code, 403)

    def test_admin_get_masks_secrets_and_put_encrypts_to_supabase(self):
        rf = RequestFactory()
        ws_id = uuid4()
        actor_id = uuid4()
        auth = RequestAuthContext(user_id=actor_id, workspace_id=ws_id, role="admin", access_token="tok")
        fn = workspace_env_settings.__wrapped__.__wrapped__.__wrapped__

        stored_encrypted = encrypt_settings_payload({"OPENAI_API_KEY": "sk-proj-1234567890abcd"})
        fake_client = MagicMock()
        fake_client.request.side_effect = [
            [{"id": "row-1", "workspace_id": str(ws_id), "encrypted_payload": stored_encrypted, "configured_keys": ["OPENAI_API_KEY"], "updated_at": "2026-12-02T15:00:00Z"}],
        ]
        with patch("CastraServices.env_settings_api.request_auth", return_value=auth), patch(
            "CastraServices.env_settings_api.user_client", return_value=fake_client
        ):
            get_resp = fn(rf.get("/api/workspace/env-settings/"))
        self.assertEqual(get_resp.status_code, 200)
        get_data = json.loads(get_resp.content)
        openai_item = next(x for x in get_data["items"] if x["key"] == "OPENAI_API_KEY")
        self.assertTrue(openai_item["configured"])
        self.assertEqual(openai_item["source"], "supabase")
        self.assertEqual(openai_item["value"], "")
        self.assertIn("•••••", openai_item["masked_value"])
        self.assertNotIn("1234567890", openai_item["masked_value"])

        # Test PUT upserts encrypted payload
        fake_client.request.side_effect = [
            [],
            [{"id": "row-1", "workspace_id": str(ws_id), "encrypted_payload": "enc", "configured_keys": ["FB_ACCESS_TOKEN"], "updated_at": "2026-12-02T15:05:00Z"}],
        ]
        put_req = rf.put(
            "/api/workspace/env-settings/",
            data=json.dumps({"values": {"FB_ACCESS_TOKEN": "EAAB-new-token-xyz1"}}),
            content_type="application/json",
        )
        with patch("CastraServices.env_settings_api.request_auth", return_value=auth), patch(
            "CastraServices.env_settings_api.user_client", return_value=fake_client
        ):
            put_resp = fn(put_req)
        self.assertEqual(put_resp.status_code, 200)
        upsert_call = fake_client.request.call_args_list[-1]
        self.assertEqual(upsert_call.args[0], "POST")
        self.assertEqual(upsert_call.args[1], "workspace_env_settings")
        sent_json = upsert_call.kwargs["json"]
        self.assertNotIn("EAAB-new-token-xyz1", sent_json["encrypted_payload"])
        self.assertEqual(decrypt_settings_payload(sent_json["encrypted_payload"])["FB_ACCESS_TOKEN"], "EAAB-new-token-xyz1")

    def test_sync_env_to_supabase_encrypts_env_values(self):
        rf = RequestFactory()
        ws_id = uuid4()
        actor_id = uuid4()
        auth = RequestAuthContext(user_id=actor_id, workspace_id=ws_id, role="admin", access_token="tok")
        fn = sync_env_to_supabase.__wrapped__.__wrapped__.__wrapped__
        fake_client = MagicMock()
        fake_client.request.side_effect = [
            [],
            [{"id": "row-1", "workspace_id": str(ws_id), "encrypted_payload": "enc", "configured_keys": ["OPENAI_MODEL"], "updated_at": "2026-12-02T15:10:00Z"}],
        ]
        with patch("CastraServices.env_settings_api.request_auth", return_value=auth), patch(
            "CastraServices.env_settings_api.user_client", return_value=fake_client
        ):
            resp = fn(rf.post("/api/workspace/env-settings/sync-from-env/"))
        self.assertEqual(resp.status_code, 200)
