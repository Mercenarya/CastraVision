import argparse
import hashlib
import json
import secrets

import httpx
import psycopg2

from docs.UI.demo.media_safety_local import API, APP, ROOT, guarded_config, start_server


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=["CastraVision-media-safety-test"])
    parser.parse_args()
    config = guarded_config()
    with psycopg2.connect(config["DB_URL"]) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                'select a.id,a.workspace_id,a.uploader_id,u.email,a.sha256 from pu'
                'blic.media_assets a join auth.users u on u.id=a.uploader_id where'
                " a.state='allowed' and a.filename='metrics.csv' limit 1"
            )
            asset_id, workspace, uploader, email, digest = cursor.fetchone()
    assert email.startswith("media-manager-") and email.endswith("@example.test")
    headers = {
        "apikey": config["SERVICE_ROLE_KEY"],
        "Authorization": "Bearer " + config["SERVICE_ROLE_KEY"],
    }
    password = secrets.token_urlsafe(24)
    response = httpx.put(
        API + "/auth/v1/admin/users/" + str(uploader), headers=headers, json={"password": password}
    )
    response.raise_for_status()
    response = httpx.post(
        API + "/auth/v1/token?grant_type=password",
        headers={"apikey": config["ANON_KEY"]},
        json={"email": email, "password": password},
    )
    response.raise_for_status()
    token = response.json()["access_token"]
    server = start_server(config)
    try:
        response = httpx.post(
            APP + "/api/media/assets/" + str(asset_id) + "/access/",
            headers={"Authorization": "Bearer " + token, "X-Workspace-ID": str(workspace)},
            timeout=20,
        )
        assert response.status_code == 200, response.status_code
        payload = response.json()
        assert payload["expiresIn"] == 60
        content = httpx.get(payload["url"], timeout=20)
        assert content.status_code == 200
        assert hashlib.sha256(content.content).hexdigest() == digest
        (ROOT / "docs/UI/audits/2026-12-04/media-safety/access-verification.json").write_text(
            json.dumps(
                {
                    "authorizedAccess": 200,
                    "signedDownload": 200,
                    "ttlSeconds": 60,
                    "exactHashMatches": True,
                    "hostedTouched": False,
                },
                indent=2,
            )
        )
        print("Real allowed-asset access + 60s signed download + exact hash: PASS; URL withheld.")
    finally:
        server.terminate()
        server.wait(timeout=15)


if __name__ == "__main__":
    main()
