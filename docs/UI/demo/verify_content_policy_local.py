"""Opt-in real JWT → Django → local Supabase verification. Never targets hosted.

Run from repo: .venv\Scripts\python.exe docs/UI/demo/verify_content_policy_local.py
Requires the isolated stack .tmp/content-policy-test. No keys/tokens are printed or saved.
"""

import argparse
import getpass
import json
import os
import secrets
import subprocess
import sys
from pathlib import Path
from uuid import uuid4

import httpx

ROOT = Path(__file__).resolve().parents[3]
CONTAINER = "supabase_db_CastraVision-content-policy-test"


def sql(statement):
    run = subprocess.run(
        [
            "docker",
            "exec",
            "-i",
            CONTAINER,
            "psql",
            "-U",
            "postgres",
            "-d",
            "postgres",
            "-X",
            "-At",
            "-v",
            "ON_ERROR_STOP=1",
        ],
        input=statement,
        text=True,
        capture_output=True,
        cwd=ROOT,
    )
    if run.returncode:
        raise RuntimeError("Local fixture SQL failed; content intentionally suppressed.")
    return run.stdout.strip()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--prepare-demo",
        action="store_true",
        help="Prompt privately for a local demo password and retain fixtures after checks.",
    )
    args = parser.parse_args()
    demo_password = (
        getpass.getpass("Password for LOCAL demo accounts (not printed): ")
        if args.prepare_demo
        else None
    )
    if demo_password is not None and len(demo_password) < 12:
        raise RuntimeError("Use at least 12 characters for the local demo password.")
    inspect = subprocess.run(
        ["docker", "inspect", CONTAINER], capture_output=True, text=True, check=True
    )
    state = json.loads(inspect.stdout)[0]
    if (
        not state["State"]["Running"]
        or state["Config"]["Labels"].get("com.supabase.cli.project")
        != "CastraVision-content-policy-test"
    ):
        raise RuntimeError("Isolated local container guard refused.")
    status = subprocess.run(
        [
            "npx.cmd",
            "--yes",
            "supabase@2.121.0",
            "status",
            "--workdir",
            ".tmp/content-policy-test",
            "--output",
            "json",
        ],
        capture_output=True,
        text=True,
        cwd=ROOT,
        check=True,
    )
    config = json.loads(status.stdout)
    url = config["API_URL"]
    if url not in {"http://127.0.0.1:56321", "http://localhost:56321"}:
        raise RuntimeError("Only the isolated loopback API on port 56321 is permitted.")
    sys.path.insert(0, str(ROOT))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "CastraVision.settings")
    os.environ.update({"SUPABASE_URL": url, "SUPABASE_KEY": config["ANON_KEY"],
                       "SUPABASE_PUBLISHABLE_KEY": config["ANON_KEY"],
                       "SUPABASE_ANON_KEY": config["ANON_KEY"], "SUPABASE_SERVICE_ROLE_KEY": ""})
    # Isolated QA must not load the repository's hosted environment file.
    import dotenv

    dotenv.load_dotenv = lambda *args, **kwargs: False
    import django

    django.setup()
    from django.test import Client, override_settings

    users = []
    tokens = {}
    demo_accounts = []
    retain = False
    workspace, team, campaign = [str(uuid4()) for _ in range(3)]
    headers = {
        "apikey": config["SERVICE_ROLE_KEY"],
        "Authorization": "Bearer " + config["SERVICE_ROLE_KEY"],
    }
    try:
        with httpx.Client(base_url=url, timeout=20) as http:
            for role in ("admin", "manager", "member", "system_admin"):
                email = f"policy-{uuid4().hex}@example.test"
                password = secrets.token_urlsafe(28)
                response = http.post(
                    "/auth/v1/admin/users",
                    headers=headers,
                    json={
                        "email": email,
                        "password": password,
                        "email_confirm": True,
                        "app_metadata": {"platform_role": "system_admin"}
                        if role == "system_admin"
                        else {},
                    },
                )
                if response.status_code != 200:
                    raise RuntimeError(f"Local user provisioning failed ({response.status_code}).")
                user = response.json()["id"]
                users.append(user)
                demo_accounts.append({"role": role, "email": email, "id": user})
                response = http.post(
                    "/auth/v1/token?grant_type=password",
                    headers={"apikey": config["ANON_KEY"]},
                    json={"email": email, "password": password},
                )
                if response.status_code != 200:
                    raise RuntimeError("Local fixture sign-in failed.")
                tokens[role] = response.json()["access_token"]
                changed = http.put(
                    "/auth/v1/user",
                    headers={
                        "apikey": config["ANON_KEY"],
                        "Authorization": "Bearer " + tokens[role],
                    },
                    json={"password": demo_password or secrets.token_urlsafe(28)},
                )
                if changed.status_code != 200:
                    raise RuntimeError("Local fixture password completion failed.")
            sql(f"""begin;
            insert into public.workspaces(id,name,owner_id)
            values('{workspace}','Policy isolated demo','{users[0]}');
            insert into public.business_profiles(workspace_id,industry)
            values('{workspace}','Retail');
            insert into public.workspace_members(workspace_id,user_id,role)
            values('{workspace}','{users[0]}','admin'),
            ('{workspace}','{users[1]}','manager'),('{workspace}','{users[2]}','member');
            insert into public.workspace_teams(id,workspace_id,name)
            values('{team}','{workspace}','Content');
            insert into public.workspace_team_members(workspace_id,user_id,team_id)
            values('{workspace}','{users[1]}','{team}'),('{workspace}','{users[2]}','{team}');
            insert into public.campaigns(id,workspace_id,team_id,name,budget,currency,
            channels,created_by,request_id) values('{campaign}','{workspace}','{team}',
            'GreenStep local policy test',1000,'VND',array['Meta'],'{users[1]}','{uuid4()}');
            commit;""")
            with override_settings(
                SUPABASE_URL=url,
                SUPABASE_PUBLISHABLE_KEY=config["ANON_KEY"],
                SUPABASE_SERVICE_ROLE_KEY="",
                ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"],
            ):
                client = Client()
                for role in ("member", "manager", "admin"):
                    payload = {
                        "campaignId": campaign,
                        "kind": "ad_content",
                        "title": "Local policy demonstration",
                        "requestId": str(uuid4()),
                        "submit": False,
                        "payload": {
                            "hook": "A comfortable shoe for every day",
                            "headline": "GreenStep Eco",
                            "body": "đồ ngu",
                            "cta": "Learn more",
                            "channel": "Meta",
                            "source": "manual",
                        },
                    }
                    auth = {
                        "HTTP_AUTHORIZATION": "Bearer " + tokens[role],
                        "HTTP_X_WORKSPACE_ID": workspace,
                    }
                    response = client.post(
                        "/api/leader/submit/", payload, content_type="application/json", **auth
                    )
                    if (
                        response.status_code != 422
                        or response.json().get("error", {}).get("code") != "CONTENT_POLICY_BLOCKED"
                    ):
                        raise RuntimeError(
                            f"{role} local JWT API rejection failed: HTTP {response.status_code}."
                        )
                    if not response.json()["error"]["details"].get("fieldErrors"):
                        raise RuntimeError("Field metadata missing.")
                    print(f"PASS {role}: real local JWT -> Django -> DB rejected content (422)")
                if (
                    sql(f"select count(*) from public.approvals where workspace_id='{workspace}';")
                    != "0"
                ):
                    raise RuntimeError("Blocked requests persisted approval rows.")
                print("PASS atomic create: no approval rows after blocked API requests")
                payload["payload"]["body"] = "Comfortable shoes for everyday work."
                payload["requestId"] = str(uuid4())
                response = client.post(
                    "/api/leader/submit/", payload, content_type="application/json", **auth
                )
                if response.status_code != 200:
                    raise RuntimeError(f"Corrected retry failed: HTTP {response.status_code}.")
                print("PASS corrected content saves through the same API with real JWT")
                response = client.post(
                    "/api/platform/companies/",
                    {
                        "requestId": str(uuid4()),
                        "name": "fuck you",
                        "slug": "policy-" + uuid4().hex[:12],
                        "accountEmail": "manager@example.test",
                        "legalEntity": "Safe local company",
                        "domain": "example.test",
                        "notes": "",
                        "status": "Active",
                    },
                    content_type="application/json",
                    HTTP_AUTHORIZATION="Bearer " + tokens["system_admin"],
                )
                if response.status_code != 422:
                    raise RuntimeError(
                        f"System Admin company rejection failed: HTTP {response.status_code}."
                    )
                print("PASS system_admin: real local JWT company creation blocked (422)")
            if args.prepare_demo:
                manifest = {
                    "workspace": workspace,
                    "team": team,
                    "campaign": campaign,
                    "accounts": demo_accounts,
                }
                destination = ROOT / ".tmp" / f"content-policy-demo-{workspace}.json"
                destination.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
                retain = True
                print(
                    "Local demo fixtures retained; no password/token saved. Metadata:", destination
                )
                for account in demo_accounts:
                    print(account["role"] + ": " + account["email"])
    finally:
        if users and not retain:
            # Only delete the UUIDs this runner created, on the guarded local database.
            sql(f"delete from public.workspaces where id='{workspace}';")
            with httpx.Client(base_url=url, timeout=20) as http:
                for user in users:
                    result = http.delete("/auth/v1/admin/users/" + user, headers=headers)
                    if result.status_code not in (200, 204):
                        raise RuntimeError("Local fixture cleanup failed.")
            print("PASS cleanup: local fixture workspace/users removed")


if __name__ == "__main__":
    main()
