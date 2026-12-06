"""Dry-run by default. Remove only stale quarantine objects in the disposable local stack."""

import argparse
from uuid import UUID

import httpx
import psycopg2

from .media_safety_local import API, PROJECT, guarded_config


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=[PROJECT])
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    config = guarded_config()
    with psycopg2.connect(config["DB_URL"]) as connection:
        with connection.cursor() as cursor:
            cursor.execute("""select id from public.media_assets
where state in ('uploading','cancelled') and created_at<now()-interval '1 hour'
and result_code is distinct from 'OBJECT_PURGED'
order by created_at limit 50 for update skip locked""")
            ids = [str(UUID(str(row[0]))) for row in cursor.fetchall()]
            if not args.apply:
                print("Dry-run stale private objects:", len(ids))
                return
            headers = {
                "apikey": config["SERVICE_ROLE_KEY"],
                "Authorization": "Bearer " + config["SERVICE_ROLE_KEY"],
            }
            for asset_id in ids:
                # Rows are locked and terminal-cancelled before physical deletion.
                # No allowed/queued/scanning asset can enter this cleanup path.
                cursor.execute(
                    "update public.media_assets set state='cancelled' where id=%s", [asset_id]
                )
                response = httpx.request(
                    "DELETE",
                    API + "/storage/v1/object/media-quarantine",
                    headers=headers,
                    json={"prefixes": [asset_id + "/1"]},
                    timeout=15,
                )
                response.raise_for_status()
                cursor.execute(
                    "update public.media_assets set result_code='OBJECT_PURGED',"
                    "updated_at=now() where id=%s",
                    [asset_id],
                )
                cursor.execute(
                    "insert into media_private.events(asset_id,worker_id,state) "
                    "values(%s,'local-reconciler','object_purged')",
                    [asset_id],
                )
    print("Removed verified stale local objects:", len(ids))


if __name__ == "__main__":
    main()
