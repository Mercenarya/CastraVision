import argparse
import json
import time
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
                'update public.media_scan_jobs j set finished_at=now() from public'
                ".media_assets a where a.id=j.asset_id and a.filename in ('claim-r"
                "ace.csv','cancel-race.csv')"
            )
            cursor.execute(
                'select workspace_id,team_id,campaign_id,uploader_id from public.m'
                'edia_assets limit 1'
            )
            ws, team, campaign, uploader = cursor.fetchone()
            cursor.execute(
                'insert into public.media_assets(id,workspace_id,team_id,campaign_'
                'id,uploader_id,purpose,filename,object_key,size_bytes,sha256,stat'
                "e) values(%s,%s,%s,%s,%s,'campaign_import','cancel-race.csv',%s,4"
                ",%s,'queued')",
                [asset_id, ws, team, campaign, uploader, asset_id + "/1", "a" * 64],
            )
            cursor.execute("insert into public.media_scan_jobs(asset_id) values(%s)", [asset_id])
    blocker = psycopg2.connect(config["DB_URL"])
    cursor = blocker.cursor()
    cursor.execute("select id from public.media_assets where id=%s for update", [asset_id])

    def claim():
        with psycopg2.connect(config["DB_URL"]) as connection:
            with connection.cursor() as worker:
                worker.execute("set role media_worker")
                worker.execute("select public.media_claim_job('cancel-race')")
                return worker.fetchone()[0]

    with ThreadPoolExecutor(max_workers=1) as executor:
        future = executor.submit(claim)
        waiting = False
        for _ in range(100):
            with psycopg2.connect(config["DB_URL"]) as monitor:
                with monitor.cursor() as check:
                    check.execute(
                        'select exists(select 1 from pg_stat_activity where wait_event_typ'
                        "e='Lock' and query like 'select public.media_claim_job(%%cancel-r"
                        "ace%%')"
                    )
                    waiting = check.fetchone()[0]
            if waiting:
                break
            time.sleep(0.05)
        cursor.execute("update public.media_assets set state='cancelled' where id=%s", [asset_id])
        blocker.commit()
        blocker.close()
        assert waiting, "Claim did not reach the deterministic asset lock"
        result = future.result(timeout=10)
        assert result is None, "Cancelled upload was resurrected by worker claim"
    evidence = {
        "cancelClaimRace": "PASS",
        "cancelledAssetNotResurrected": True,
        "hostedTouched": False,
    }
    (ROOT / "docs/UI/audits/2026-12-04/media-safety/cancel-race-verification.json").write_text(
        json.dumps(evidence, indent=2)
    )
    print("Concurrent cancel/claim: cancelled asset stays cancelled: PASS")


if __name__ == "__main__":
    main()
