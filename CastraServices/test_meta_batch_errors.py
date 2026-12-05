import json
from unittest.mock import MagicMock, patch
from uuid import UUID

from django.test import SimpleTestCase

from .authentication import RequestAuthContext
from .meta_client import MetaAdsClient, MetaAPIError


class MetaBatchFailureTests(SimpleTestCase):
    def client_for(self, entries):
        session = MagicMock()
        session.post.return_value.status_code = 200
        session.post.return_value.content = b"synthetic"
        session.post.return_value.json.return_value = entries
        return MetaAdsClient(
            access_token="synthetic-token", ad_account_id="act_123", session=session
        )

    def test_inner_permission_denied_is_not_a_successful_empty_list(self):
        client = self.client_for([{"code": 403, "body": json.dumps({"error": {
            "code": 200, "message": "synthetic private upstream message"
        }})}])
        with self.assertRaises(MetaAPIError) as caught:
            client.batch_request([{"method": "GET", "relative_url": "act_123/campaigns"}])
        self.assertEqual(caught.exception.code, "META_PERMISSION_DENIED")
        self.assertEqual(caught.exception.status, 403)
        self.assertNotIn("private upstream", str(caught.exception))

    def test_inner_expired_token_is_not_a_successful_empty_list(self):
        client = self.client_for([{"code": 400, "body": json.dumps({"error": {
            "code": 190, "error_subcode": 463, "message": "Token expired"
        }})}])
        with self.assertRaises(MetaAPIError) as caught:
            client.batch_request([{"method": "GET", "relative_url": "act_123/ads"}])
        self.assertEqual(caught.exception.code, "META_TOKEN_EXPIRED")
        self.assertEqual(caught.exception.status, 401)

    def test_one_failed_part_rejects_the_entire_snapshot(self):
        client = self.client_for([
            {"code": 200, "body": json.dumps({"data": [{"id": "synthetic-campaign"}]})},
            {"code": 403, "body": json.dumps({"error": {"code": 200}})},
        ])
        with self.assertRaises(MetaAPIError):
            client.batch_request([
                {"method": "GET", "relative_url": "act_123/campaigns"},
                {"method": "GET", "relative_url": "act_123/ads"},
            ])

    def test_successful_empty_data_is_valid_but_missing_parts_are_not(self):
        spec = [{"method": "GET", "relative_url": "act_123/ads"}]
        entries = [{"code": 200, "body": json.dumps({"data": []})}]
        self.assertEqual(self.client_for(entries).batch_request(spec), entries)
        with self.assertRaises(MetaAPIError) as caught:
            self.client_for([]).batch_request(spec)
        self.assertEqual(caught.exception.code, "META_INVALID_RESPONSE")

    def test_hierarchy_endpoint_propagates_inner_permission_error(self):
        failure = {"code": 403, "body": json.dumps({"error": {"code": 200}})}
        client = self.client_for([failure] * 4)
        auth = RequestAuthContext(UUID(int=1), UUID(int=2), "manager", "synthetic-jwt")
        with (
            patch("CastraServices.permissions.authenticate_request", return_value=auth),
            patch("CastraServices.meta_ads_api.get_workspace_meta_credentials", return_value={
                "access_token": "synthetic-token", "ad_account_id": "act_123"
            }),
            patch("CastraServices.meta_ads_api.MetaAdsClient", return_value=client),
            patch("CastraServices.meta_sync_service.user_client"),
        ):
            response = self.client.get("/api/marketing/meta-hierarchy/")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(response.json()["is_live"])
        self.assertEqual(response.json()["error"]["code"], "META_PERMISSION_DENIED")
