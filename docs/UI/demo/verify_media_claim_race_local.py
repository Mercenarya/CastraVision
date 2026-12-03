import argparse
import json
import threading
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import psycopg2

from docs.UI.demo.media_safety_local import ROOT, guarded_config


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=["CastraVision-media-safety-test"])
    parser.parse_args()
    config = guarded_config()
    asset_id = str(uuid4())
    with psycopg2.connect(config["DB_URL"]) as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                'select workspace_id,team_id,campaign_id,uploader_id from public.m'
                'edia_assets limit 1'
            )
            ws, team, campaign, uploader = cursor.fetchone()
            cursor.execute(
                'insert into public.media_assets(id,workspace_id,team_id,campaign_'
                'id,uploader_id,purpose,filename,object_key,size_bytes,sha256,stat'
                "e) values(%s,%s,%s,%s,%s,'campaign_import','claim-race.csv',%s,4,"
                "%s,'queued')",
                [asset_id, ws, team, campaign, uploader, asset_id + "/1", "a" * 64],
            )
            cursor.execute("insert into public.media_scan_jobs(asset_id) values(%s)", [asset_id])
    barrier = threading.Barrier(2)

    def claim(worker):
        with psycopg2.connect(config["DB_URL"]) as connection:
            with connection.cursor() as cursor:
                cursor.execute("set role media_worker")
                barrier.wait(timeout=10)
                cursor.execute("select public.media_claim_job(%s)", [worker])
                return cursor.fetchone()[0]

    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(claim, ["race-a", "race-b"]))
    assert sum(x is not None for x in results) == 1
    assert next(x for x in results if x)["id"] == asset_id
    evidence = {
        "concurrentConnections": 2,
        "workerRole": "media_worker",
        "claimedJobs": 1,
        "secondClaimEmpty": True,
        "hostedTouched": False,
    }
    (ROOT / "docs/UI/audits/2026-12-04/media-safety/claim-race-verification.json").write_text(
        json.dumps(evidence, indent=2)
    )
    print("Two simultaneous role-restricted worker connections claimed exactly one job: PASS")


if __name__ == "__main__":
    main()
