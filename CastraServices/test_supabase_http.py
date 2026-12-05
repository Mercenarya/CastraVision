from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import httpx
from django.test import SimpleTestCase, override_settings

from .supabase_client import SupabaseDataClient


@override_settings(SUPABASE_URL="https://supabase.example", SUPABASE_HTTP_TIMEOUT_SECONDS=9)
class SupabaseConnectionPoolTests(SimpleTestCase):
    def test_reuses_connection_client_without_reusing_identity_or_cookies(self):
        from . import supabase_http

        seen = []

        def handle(request):
            seen.append(request)
            return httpx.Response(200, json=[], headers={"set-cookie": "upstream=private; Path=/"})

        client = httpx.Client(transport=httpx.MockTransport(handle))
        self.addCleanup(client.close)
        with patch.object(supabase_http, "_client", None), patch.object(
            supabase_http.httpx, "Client", return_value=client
        ) as factory:
            first = SupabaseDataClient("synthetic-user-a", api_key="synthetic-public")
            second = SupabaseDataClient("synthetic-user-b", api_key="synthetic-public")
            first.request("GET", "campaigns", params={"limit": "1"})
            second.request("GET", "approvals", params={"limit": "2"})
            factory.assert_called_once()
        self.assertEqual([r.headers["authorization"] for r in seen],
                         ["Bearer synthetic-user-a", "Bearer synthetic-user-b"])
        self.assertTrue(all("cookie" not in r.headers for r in seen))
        self.assertNotIn("authorization", client.headers)
        self.assertEqual(seen[1].url.params["limit"], "2")
        self.assertEqual(seen[1].extensions["timeout"]["read"], 9)

    def test_concurrent_requests_keep_their_own_bearer_token(self):
        from . import supabase_http

        def handle(request):
            return httpx.Response(200, json={"identity": request.headers["authorization"]})

        with httpx.Client(transport=httpx.MockTransport(handle)) as client:
            with patch.object(supabase_http, "_client", client):
                def read(identity):
                    return SupabaseDataClient(identity, api_key="synthetic-public").request(
                        "GET", "profiles"
                    )

                identities = ["synthetic-a", "synthetic-b"] * 8
                with ThreadPoolExecutor(max_workers=4) as pool:
                    rows = list(pool.map(read, identities))
        self.assertEqual([row["identity"] for row in rows], ["Bearer " + x for x in identities])

    def test_identity_checks_use_pool_but_still_query_auth_for_every_request(self):
        from django.test import RequestFactory

        from . import supabase_http
        from .identity import verified_identity

        requests = []

        def handle(request):
            requests.append(request)
            return httpx.Response(200, json={"id": "11111111-1111-4111-8111-111111111111",
                                             "email_confirmed_at": "2026-12-04T00:00:00Z"})

        with httpx.Client(transport=httpx.MockTransport(handle)) as client:
            with (
                patch.object(supabase_http, "_client", client),
                override_settings(SUPABASE_PUBLISHABLE_KEY="synthetic-public"),
            ):
                for name in ["synthetic-a", "synthetic-b"]:
                    verified_identity(
                        RequestFactory().get("/", HTTP_AUTHORIZATION="Bearer " + name)
                    )
        self.assertEqual(len(requests), 2)
        self.assertEqual(
            [r.headers["authorization"] for r in requests],
            ["Bearer synthetic-a", "Bearer synthetic-b"],
        )
