import argparse
import subprocess
import sys
from uuid import uuid4

import httpx
import psycopg2

from docs.UI.demo.media_safety_local import API, guarded_config


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=["CastraVision-media-safety-test"])
    parser.parse_args()
    config = guarded_config()
    asset_id = str(uuid4())
    headers = {
        "apikey": config["SERVICE_ROLE_KEY"],
        "Authorization": "Bearer " + config["SERVICE_ROLE_KEY"],
    }
    with psycopg2.connect(config["DB_URL"]) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                'select workspace_id,team_id,campaign_id,uploader_id from public.m'
                'edia_assets limit 1'
            )
            workspace, team, campaign, uploader = cursor.fetchone()
            cursor.execute(
                """insert into public.media_assets
    (id,workspace_id,team_id,campaign_id,uploader_id,purpose,filename,object_key,size_bytes,created_at)
    values(%s,%s,%s,%s,%s,'campaign_import','cleanup-fixture.csv',%s,4,now()-interval '2 hours')""",
                [asset_id, workspace, team, campaign, uploader, asset_id + "/1"],
            )
    response = httpx.post(
        API + "/storage/v1/object/media-quarantine/" + asset_id + "/1",
        headers={**headers, "Content-Type": "application/octet-stream"},
        content=b"safe",
    )
    response.raise_for_status()
    command = [
        sys.executable,
        "-m",
        "docs.UI.demo.media_cleanup_local",
        "--confirm",
        "CastraVision-media-safety-test",
    ]
    subprocess.run(command, check=True)
    assert (
        httpx.get(
            API + "/storage/v1/object/media-quarantine/" + asset_id + "/1", headers=headers
        ).status_code
        == 200
    )
    subprocess.run(command + ["--apply"], check=True)
    assert httpx.get(
        API + "/storage/v1/object/media-quarantine/" + asset_id + "/1", headers=headers
    ).status_code in (400, 404)
    with psycopg2.connect(config["DB_URL"]) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "select state,result_code from public.media_assets where id=%s", [asset_id]
            )
            assert cursor.fetchone() == ("cancelled", "OBJECT_PURGED")
    print(
        'Local orphan cleanup: dry-run preserves object; apply removes onl'
        'y stale private fixture: PASS'
    )


if __name__ == "__main__":
    main()
