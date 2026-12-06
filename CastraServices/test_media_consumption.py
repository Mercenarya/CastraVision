from unittest.mock import patch
from uuid import UUID

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase

from .authentication import RequestAuthContext


class MediaConsumptionTests(SimpleTestCase):
    @patch("CastraServices.permissions.authenticate_request")
    def test_server_generated_sandbox_keeps_a_narrow_trusted_import_path(self, auth):
        from django.test import RequestFactory

        from . import campaign_api

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "fixture")
        with (
            patch.object(campaign_api, "service_client") as server,
            patch.object(campaign_api, "user_client"),
        ):
            response = campaign_api.sandbox_import(
                RequestFactory().post("/sandbox/", {"campaign_id": str(UUID(int=3))})
            )
            self.assertEqual(response.status_code, 201)
            self.assertEqual(
                server.return_value.rpc.call_args.args[0], "media_commit_sandbox_import"
            )

    @patch("CastraServices.permissions.authenticate_request")
    @patch("CastraServices.campaign_api._read_rows")
    def test_raw_upload_never_reaches_import_parser(self, parser, auth):
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "fixture")
        response = self.client.post(
            "/api/campaign-imports/upload/",
            {"file": SimpleUploadedFile("data.csv", b"channel\nMeta\n")},
        )
        parser.assert_not_called()
        self.assertEqual(response.status_code, 409)

    @patch("CastraServices.permissions.authenticate_request")
    @patch("CastraServices.media_api.user_client")
    def test_unscanned_asset_does_not_reach_import_parser(self, client, auth):
        from .supabase_client import SupabaseAPIError

        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "fixture")
        client.return_value.rpc.side_effect = SupabaseAPIError(
            "Not allowed", code="MEDIA_NOT_ALLOWED", status=409
        )
        with patch("CastraServices.campaign_api._read_rows") as parser:
            response = self.client.post(
                "/api/campaign-imports/upload/",
                {"asset_id": str(UUID(int=3)), "campaign_id": str(UUID(int=4))},
            )
            parser.assert_not_called()
            self.assertEqual(response.status_code, 409)
