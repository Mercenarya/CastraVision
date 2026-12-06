import json
import os
from unittest.mock import MagicMock, patch
from uuid import UUID

from django.test import RequestFactory, SimpleTestCase

from .authentication import RequestAuthContext
from .env_settings_api import (
    _build_settings_response,
    decrypt_settings_payload,
    sync_env_to_supabase,
    workspace_env_settings,
)
from .meta_ads_api import _build_sync_service
from .supabase_client import SupabaseAPIError


class MetaConfigurationTests(SimpleTestCase):
    def setUp(self):
        self.auth = RequestAuthContext(UUID(int=1), UUID(int=2), "admin", "synthetic-jwt")
        self.factory = RequestFactory()

    def test_unreadable_ciphertext_is_not_reported_as_empty_configuration(self):
        with self.assertRaises(SupabaseAPIError) as error:
            decrypt_settings_payload("synthetic-invalid-ciphertext")
        self.assertEqual(error.exception.code, "WORKSPACE_SETTINGS_DECRYPTION_FAILED")
        self.assertNotIn("synthetic-invalid-ciphertext", str(error.exception))

    def test_env_only_value_is_available_but_not_a_connected_workspace(self):
        with patch.dict(os.environ, {"FB_ACCESS_TOKEN": "synthetic-env-token"}):
            data = _build_settings_response({}, None)
        item = next(x for x in data["items"] if x["key"] == "FB_ACCESS_TOKEN")
        self.assertFalse(item["configured"])
        self.assertTrue(item["available_in_env"])
        self.assertEqual(item["source"], "env")
        self.assertEqual(item["value"], "")

    def test_meta_preserves_decryption_error_without_falling_back_to_global_token(self):
        error = SupabaseAPIError(
            "Không thể giải mã cấu hình Workspace.",
            code="WORKSPACE_SETTINGS_DECRYPTION_FAILED", status=503,
        )
        with (
            patch("CastraServices.meta_ads_api.request_auth", return_value=self.auth),
            patch("CastraServices.meta_ads_api.get_workspace_meta_credentials", side_effect=error),
            patch("CastraServices.meta_ads_api.MetaAdsClient") as client,
        ):
            _, _, response = _build_sync_service(self.factory.get("/"))
        self.assertEqual(response.status_code, 503)
        self.assertEqual(json.loads(response.content)["error"]["code"], error.code)
        client.assert_not_called()

    def test_save_and_env_sync_never_overwrite_an_unreadable_row(self):
        error = SupabaseAPIError(
            "Không thể giải mã cấu hình Workspace.",
            code="WORKSPACE_SETTINGS_DECRYPTION_FAILED", status=503,
        )
        for view, request in [
            (workspace_env_settings, self.factory.put(
                "/", data=json.dumps({"values": {"FB_ACCESS_TOKEN": "synthetic-new"}}),
                content_type="application/json")),
            (sync_env_to_supabase, self.factory.post("/")),
        ]:
            fn = view.__wrapped__.__wrapped__.__wrapped__
            with (
                patch("CastraServices.env_settings_api.request_auth", return_value=self.auth),
                patch("CastraServices.env_settings_api._read_workspace_row", side_effect=error),
                patch("CastraServices.env_settings_api._upsert_workspace_settings") as save,
            ):
                response = fn(request)
            self.assertEqual(response.status_code, 503)
            save.assert_not_called()

    def test_missing_workspace_credentials_do_not_use_env_credentials(self):
        from .env_settings_api import get_workspace_meta_credentials

        client = MagicMock()
        client.request.return_value = []
        with (
            patch("CastraServices.env_settings_api.service_client", return_value=client),
            self.settings(SUPABASE_SERVICE_ROLE_KEY="synthetic-admin-key"),
            patch.dict(os.environ, {"FB_ACCESS_TOKEN": "synthetic-env-token"}),
        ):
            result = get_workspace_meta_credentials(self.auth)
        self.assertEqual(result["access_token"], "")

    def test_explicit_env_sync_updates_rotated_token_and_preserves_unset_keys(self):
        from .env_settings_api import encrypt_settings_payload

        original = encrypt_settings_payload({
            "FB_ACCESS_TOKEN": "synthetic-old-token", "LOGIN_CUSTOMER_ID": "synthetic-customer"
        })
        client = MagicMock()
        client.request.side_effect = [[{"encrypted_payload": original}], []]
        fn = sync_env_to_supabase.__wrapped__.__wrapped__.__wrapped__
        with (
            patch.dict(os.environ, {"FB_ACCESS_TOKEN": "synthetic-rotated-token"}, clear=True),
            patch("CastraServices.env_settings_api.request_auth", return_value=self.auth),
            patch("CastraServices.env_settings_api.user_client", return_value=client),
        ):
            response = fn(self.factory.post("/"))
            payload = client.request.call_args_list[-1].kwargs["json"]["encrypted_payload"]
            saved = decrypt_settings_payload(payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(saved["FB_ACCESS_TOKEN"], "synthetic-rotated-token")
        self.assertEqual(saved["LOGIN_CUSTOMER_ID"], "synthetic-customer")
