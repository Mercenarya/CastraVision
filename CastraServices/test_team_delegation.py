from __future__ import annotations

import json
from unittest.mock import MagicMock, patch
from uuid import UUID, uuid4
from django.test import SimpleTestCase

from CastraServices.env_settings_api import encrypt_settings_payload
from CastraServices.permissions import RequestAuthContext


class TeamDelegationAndScopeTests(SimpleTestCase):
    @patch("CastraServices.membership_api.service_client")
    @patch("CastraServices.membership_api.authenticate_request")
    def test_manager_can_rename_and_delete_team_and_delegate_campaign(self, mock_auth, mock_srv):
        ws_id = uuid4()
        team_id = uuid4()
        camp_id = uuid4()
        mock_auth.return_value = RequestAuthContext(uuid4(), ws_id, "admin", "jwt")

        srv = MagicMock()
        srv.request.side_effect = [
            [{"id": str(team_id), "name": "Old Team"}],  # existing teams check
            [{"id": str(team_id), "name": "Team A"}],    # PATCH workspace_teams
            [],                                          # DELETE workspace_team_members
            [],                                          # PATCH campaigns team_id=None
            [{"id": str(team_id)}],                      # DELETE workspace_teams
            [{"id": str(camp_id), "team_id": str(team_id)}],  # PATCH campaigns delegate
        ]
        mock_srv.return_value = srv

        r_patch = self.client.patch(
            f"/api/workspace/teams/{team_id}/",
            data=json.dumps({"name": "Team A"}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer jwt",
            HTTP_X_WORKSPACE_ID=str(ws_id),
        )
        self.assertEqual(r_patch.status_code, 200)
        self.assertEqual(r_patch.json()["name"], "Team A")

        r_del = self.client.delete(
            f"/api/workspace/teams/{team_id}/",
            HTTP_AUTHORIZATION="Bearer jwt",
            HTTP_X_WORKSPACE_ID=str(ws_id),
        )
        self.assertEqual(r_del.status_code, 200)

        r_assign = self.client.post(
            "/api/workspace/teams/campaigns/",
            data=json.dumps({"campaignId": str(camp_id), "teamId": str(team_id)}),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer jwt",
            HTTP_X_WORKSPACE_ID=str(ws_id),
        )
        self.assertEqual(r_assign.status_code, 200)
        self.assertEqual(r_assign.json()["item"]["team_id"], str(team_id))

        srv.request.side_effect = [
            [],  # no existing mapped meta_campaign_id
            [{"id": str(uuid4()), "team_id": str(team_id), "meta_campaign_id": "mc-live-1"}],
        ]
        r_meta_assign = self.client.post(
            "/api/workspace/teams/campaigns/",
            data=json.dumps(
                {
                    "teamId": str(team_id),
                    "metaCampaign": {
                        "campaign_id": "mc-live-1",
                        "campaign_name": "Meta Live Camp",
                        "status": "ACTIVE",
                    },
                }
            ),
            content_type="application/json",
            HTTP_AUTHORIZATION="Bearer jwt",
            HTTP_X_WORKSPACE_ID=str(ws_id),
        )
        self.assertEqual(r_meta_assign.status_code, 201)
        self.assertEqual(r_meta_assign.json()["item"]["meta_campaign_id"], "mc-live-1")

    @patch("CastraServices.meta_ads_api.service_client")
    @patch("CastraServices.env_settings_api.service_client")
    @patch("CastraServices.meta_ads_api.MetaAdsClient.batch_request")
    @patch("CastraServices.permissions.authenticate_request")
    def test_leader_only_sees_meta_campaigns_delegated_to_their_team(
        self, auth, mock_batch, mock_env_srv, mock_meta_srv
    ):
        ws_id = UUID(int=2)
        team_a = str(uuid4())
        auth.return_value = RequestAuthContext(UUID(int=7), ws_id, "manager", "leader-jwt")

        enc = encrypt_settings_payload(
            {"FB_ACCESS_TOKEN": "EAAB-token", "FB_AD_ACCOUNT_ID": "1459980572331391"}
        )
        env_srv = MagicMock()
        env_srv.request.return_value = [{"workspace_id": str(ws_id), "encrypted_payload": enc}]
        mock_env_srv.return_value = env_srv

        meta_srv = MagicMock()
        meta_srv.request.side_effect = [
            [{"team_id": team_a}],                  # workspace_team_members
            [{"meta_campaign_id": "c-team-a"}],     # campaigns delegated to team_a
        ]
        mock_meta_srv.return_value = meta_srv

        mock_batch.return_value = [
            {
                "code": 200,
                "body": json.dumps(
                    {
                        "data": [
                            {"id": "c-team-a", "name": "Camp Team A", "status": "ACTIVE"},
                            {"id": "c-other", "name": "Camp Other Team", "status": "ACTIVE"},
                        ]
                    }
                ),
            },
            {
                "code": 200,
                "body": json.dumps(
                    {
                        "data": [
                            {"id": "as-1", "name": "AdSet A", "campaign_id": "c-team-a", "status": "ACTIVE"},
                            {"id": "as-2", "name": "AdSet Other", "campaign_id": "c-other", "status": "ACTIVE"},
                        ]
                    }
                ),
            },
            {"code": 200, "body": json.dumps({"data": []})},
            {"code": 200, "body": json.dumps({"data": []})},
        ]

        with self.settings(SUPABASE_SERVICE_ROLE_KEY="srv-role-key"), patch(
            "CastraServices.meta_sync_service.user_client"
        ):
            resp = self.client.get("/api/marketing/meta-hierarchy/")

        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual([c["campaign_id"] for c in body["campaigns"]], ["c-team-a"])
        self.assertEqual([a["adset_id"] for a in body["flat_adsets"]], ["as-1"])
        self.assertEqual(body["summary"]["total_campaigns"], 1)
