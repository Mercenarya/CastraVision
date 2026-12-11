import hashlib
from unittest.mock import patch
from uuid import UUID

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase

from .authentication import RequestAuthContext


class MediaApiTests(SimpleTestCase):
    @patch("CastraServices.permissions.authenticate_request")
    def test_missing_media_service_never_approves_upload_for_any_role(self, auth):
        from . import media_api
        from .supabase_client import SupabaseAPIError

        for role in ("member", "manager", "admin"):
            for code, status in (("SUPABASE_UNAVAILABLE", 502), ("PGRST202", 404), ("PGRST205", 404)):
                with self.subTest(role=role, code=code), patch.object(media_api, "user_client") as client, patch.object(media_api, "QuarantineStorage") as storage:
                    auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), role, "fixture")
                    client.return_value.rpc.side_effect = SupabaseAPIError("Missing media service", code=code, status=status)
                    response = self.client.post("/api/media/assets/", {
                        "file": SimpleUploadedFile("x.csv", b"a,b\n1,2"),
                        "purpose": "campaign_import", "teamId": str(UUID(int=4)),
                    })
                    self.assertGreaterEqual(response.status_code, 400)
                    self.assertNotIn("assetId", response.json())
                    self.assertNotEqual(response.json().get("state"), "allowed")
                    storage.assert_not_called()

    @patch("CastraServices.permissions.authenticate_request")
    def test_media_list_failure_is_visible(self, auth):
        from . import media_api
        from .supabase_client import SupabaseAPIError

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "member", "fixture")
        with patch.object(media_api, "user_client") as client:
            client.return_value.rpc.side_effect = SupabaseAPIError("Unavailable")
            self.assertEqual(self.client.get("/api/media/assets/").status_code, 502)

    @patch("CastraServices.permissions.authenticate_request")
    def test_failed_storage_upload_cancels_incomplete_asset(self, auth):
        from . import media_api
        from .supabase_client import SupabaseAPIError

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "fixture")
        with (
            patch.object(media_api, "user_client") as client,
            patch.object(media_api, "QuarantineStorage") as storage,
        ):
            client.return_value.rpc.return_value = {"id": str(UUID(int=3)), "state": "uploading"}
            storage.return_value.put.side_effect = SupabaseAPIError("unavailable")
            self.client.post(
                "/api/media/assets/",
                {
                    "file": SimpleUploadedFile("x.csv", b"a,b\n1,2"),
                    "purpose": "campaign_import",
                    "teamId": str(UUID(int=4)),
                    "campaignId": str(UUID(int=5)),
                },
            )
            self.assertEqual(client.return_value.rpc.call_args.args[1]["p_command"], "cancel")

    def test_media_route_requires_authentication(self):
        response = self.client.get("/api/media/assets/")
        self.assertEqual(response.status_code, 401)

    @patch("CastraServices.permissions.authenticate_request")
    def test_upload_is_finalized_with_hash_computed_from_bytes(self, auth):
        from . import media_api

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "fixture")
        body = b"channel,period,spend\nMeta,2026-12-01,1\n"
        with (
            patch.object(media_api, "user_client") as client,
            patch.object(media_api, "QuarantineStorage") as storage,
        ):
            client.return_value.rpc.side_effect = [
                {"id": str(UUID(int=3)), "state": "uploading"},
                {"id": str(UUID(int=3)), "state": "queued"},
            ]
            response = self.client.post(
                "/api/media/assets/",
                {
                    "file": SimpleUploadedFile("x.csv", body),
                    "purpose": "campaign_import",
                    "teamId": str(UUID(int=4)),
                    "campaignId": str(UUID(int=5)),
                },
            )
            self.assertEqual(response.status_code, 202)
            params = client.return_value.rpc.call_args.args[1]["p_data"]
            self.assertEqual(params["sha256"], hashlib.sha256(body).hexdigest())
            self.assertEqual(params["size"], len(body))
            storage.return_value.put.assert_called_once()

    @patch("CastraServices.permissions.authenticate_request")
    def test_raw_executable_rejected_without_storage_write(self, auth):
        from . import media_api

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "member", "fixture")
        with patch.object(media_api, "QuarantineStorage") as storage:
            response = self.client.post(
                "/api/media/assets/",
                {
                    "file": SimpleUploadedFile("safe.png", b"MZmalicious"),
                    "purpose": "creative",
                    "teamId": str(UUID(int=4)),
                },
            )
            self.assertEqual(response.status_code, 400)
            storage.assert_not_called()

    @patch("CastraServices.permissions.authenticate_request")
    def test_download_refuses_quarantine_before_signing(self, auth):
        from . import media_api
        from .supabase_client import SupabaseAPIError

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "member", "fixture")
        with (
            patch.object(media_api, "user_client") as client,
            patch.object(media_api, "QuarantineStorage") as storage,
        ):
            client.return_value.rpc.side_effect = SupabaseAPIError(
                "MEDIA_NOT_ALLOWED", code="MEDIA_NOT_ALLOWED", status=409
            )
            response = self.client.post(f"/api/media/assets/{UUID(int=3)}/access/")
            self.assertEqual(response.status_code, 409)
            storage.assert_not_called()
