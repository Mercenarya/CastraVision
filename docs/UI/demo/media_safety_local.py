"""Real local integration. Never reads .env or accepts a hosted target."""

import argparse
import json
import os
import secrets
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

import httpx

ROOT = Path(__file__).resolve().parents[3]
PROJECT = "CastraVision-media-safety-test"
CONTAINER = "supabase_db_" + PROJECT
API = "http://127.0.0.1:48321"
APP = "http://127.0.0.1:4880"


def sql(statement):
    result = subprocess.run(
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
            "-v",
            "ON_ERROR_STOP=1",
        ],
        input=statement,
        capture_output=True,
        text=True,
    )
    if result.returncode:
        raise RuntimeError("Local SQL failed; details withheld to avoid credential disclosure.")


def guarded_config():
    inspect = json.loads(subprocess.check_output(["docker", "inspect", CONTAINER], text=True))[0]
    if (
        not inspect["State"]["Running"]
        or inspect["Config"]["Labels"].get("com.supabase.cli.project") != PROJECT
    ):
        raise RuntimeError("Wrong local container/project.")
    result = subprocess.run(
        [
            "npx.cmd" if os.name == "nt" else "npx",
            "--yes",
            "supabase@2.121.0",
            "status",
            "--workdir",
            ".tmp/media-safety-test",
            "--output",
            "json",
        ],
        capture_output=True,
        text=True,
        cwd=ROOT,
        check=True,
    )
    config = json.loads(result.stdout)
    if not all(key in config for key in ('API_URL', 'DB_URL', 'ANON_KEY', 'SERVICE_ROLE_KEY')):
        raise RuntimeError('Dedicated local API/auth/storage containers are not all running; start the complete isolated stack before this test.')
    database = urlsplit(config["DB_URL"])
    if (
        config["API_URL"] != API
        or database.hostname not in {"127.0.0.1", "localhost"}
        or database.port != 48322
    ):
        raise RuntimeError("Only isolated loopback stack is accepted.")
    return config


def start_server(config):
    with socket.socket() as check:
        check.bind(("127.0.0.1", 4880))
    environment = os.environ.copy()
    environment.update(
        {
            "MEDIA_LOCAL_API": API,
            "MEDIA_LOCAL_ANON": config["ANON_KEY"],
            "MEDIA_LOCAL_SERVICE": config["SERVICE_ROLE_KEY"],
        }
    )
    code = """import os,dotenv
dotenv.load_dotenv=lambda *a,**k:False
os.environ['DJANGO_SETTINGS_MODULE']='CastraVision.settings'
import django; django.setup()
from django.conf import settings
settings.SUPABASE_URL=os.environ['MEDIA_LOCAL_API']
settings.SUPABASE_PUBLISHABLE_KEY=os.environ['MEDIA_LOCAL_ANON']
settings.SUPABASE_SERVICE_ROLE_KEY=os.environ['MEDIA_LOCAL_SERVICE']
settings.ALLOWED_HOSTS=['127.0.0.1','host.docker.internal','localhost']
settings.CORS_ALLOWED_ORIGINS=['http://127.0.0.1:4873','http://localhost:4873']
from django.core.management import call_command
call_command('runserver','0.0.0.0:4880',use_reloader=False)
"""
    process = subprocess.Popen(
        [sys.executable, "-c", code],
        cwd=ROOT,
        env=environment,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(30):
        try:
            if httpx.get(APP + "/api/media/assets/", timeout=1).status_code == 401:
                return process
        except httpx.HTTPError:
            pass
        time.sleep(1)
    process.terminate()
    raise RuntimeError("Local test HTTP server did not become ready.")


def run(image_fixture=None):
    config = guarded_config()
    report = {
        "project": PROJECT,
        "hostedTouched": False,
        "cases": {},
        "visualCalibration": "not established",
    }
    headers = {
        "apikey": config["SERVICE_ROLE_KEY"],
        "Authorization": "Bearer " + config["SERVICE_ROLE_KEY"],
    }
    actors = {}
    password = secrets.token_urlsafe(24)
    for role in ["admin", "manager", "member", "outsider", "system_admin"]:
        email = f"media-{role}-{uuid4().hex[:8]}@example.test"
        response = httpx.post(
            API + "/auth/v1/admin/users",
            headers=headers,
            json={
                "email": email,
                "password": password,
                "email_confirm": True,
                "app_metadata": {"platform_role": "system_admin"} if role == "system_admin" else {},
            },
            timeout=15,
        )
        response.raise_for_status()
        identity = response.json()["id"]
        # Match the real onboarding password-completion step for these disposable users.
        password = secrets.token_urlsafe(24)
        updated = httpx.put(API + '/auth/v1/admin/users/' + identity, headers=headers,
            json={'password': password}, timeout=15)
        updated.raise_for_status()
        session = httpx.post(
            API + "/auth/v1/token?grant_type=password",
            headers={"apikey": config["ANON_KEY"]},
            json={"email": email, "password": password},
            timeout=15,
        )
        session.raise_for_status()
        actors[role] = {"id": identity, "token": session.json()["access_token"]}
    workspace, team, campaign = [str(uuid4()) for _ in range(3)]
    sql(
        f"""insert into public.workspaces(id,name,owner_id)
values('{workspace}','Media integration demo','{actors["admin"]["id"]}');
insert into public.workspace_teams(id,workspace_id,name)
values('{team}','{workspace}','Media QA');
"""
        + "\n".join(
            f"insert into public.workspace_members(workspace_id,user_id,role) "
            f"values('{workspace}','{actors[r]['id']}','{r}'); "
            "insert into public.workspace_team_members(workspace_id,team_id,user_id) "
            f"values('{workspace}','{team}','{actors[r]['id']}');"
            for r in ["admin", "manager", "member"]
        )
        + f"""
insert into public.campaigns(id,workspace_id,team_id,name,budget,currency,channels,
created_by,request_id)
values('{campaign}','{workspace}','{team}','Local media campaign',1000000,'VND',
array['Meta'],'{actors["admin"]["id"]}','{uuid4()}');
"""
    )
    worker_password = secrets.token_urlsafe(32)
    sql("alter role media_worker login password '" + worker_password + "';")
    environment = os.environ.copy()
    environment.update(
        {
            "MEDIA_WORKER_DSN": f"postgresql://media_worker:{worker_password}@host.docker.internal:48322/postgres",
            "MEDIA_SUPABASE_URL": API.replace("127.0.0.1", "host.docker.internal"),
            "MEDIA_STORAGE_KEY": config["SERVICE_ROLE_KEY"],
            "MEDIA_CLAM_HOST": "castravision-media-clam",
        }
    )
    # Only names, not credential values, are included in docker command arguments.
    for name in ["castravision-media-qa-worker", "castravision-media-qa-decoder"]:
        existing = subprocess.run(["docker", "inspect", name], capture_output=True)
        if existing.returncode == 0:
            raise RuntimeError("QA container name already exists; inspect before rerunning.")
    common = [
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--pids-limit=64",
        "--cpus=1",
        "-v",
        "castravision-media-qa-spool:/jobs",
    ]
    subprocess.run(
        [
            "docker",
            "run",
            "-d",
            "--name",
            "castravision-media-qa-decoder",
            "--network",
            "none",
            "--memory",
            "1g",
            "--tmpfs",
            "/tmp:size=256m,mode=1777",
            *common,
            "castravision-media:local",
        ],
        check=True,
        capture_output=True,
    )
    subprocess.run(
        [
            "docker",
            "run",
            "-d",
            "--name",
            "castravision-media-qa-worker",
            "--network",
            "castravision-media-private",
            "--memory",
            "256m",
            "--add-host",
            "host.docker.internal:host-gateway",
            *common,
            "-e",
            "MEDIA_WORKER_DSN",
            "-e",
            "MEDIA_SUPABASE_URL",
            "-e",
            "MEDIA_STORAGE_KEY",
            "-e",
            "MEDIA_CLAM_HOST",
            "castravision-media:local",
            "python",
            "-m",
            "workers.media.main",
        ],
        env=environment,
        check=True,
        capture_output=True,
    )
    server = start_server(config)
    try:

        def request(role, method, path, **kwargs):
            return httpx.request(
                method,
                APP + "/api/" + path,
                headers={
                    "Authorization": "Bearer " + actors[role]["token"],
                    "X-Workspace-ID": workspace,
                },
                timeout=40,
                **kwargs,
            )

        def settled(role, asset_id):
            for _ in range(80):
                response = request(role, "GET", f"media/assets/{asset_id}/")
                if response.status_code != 200:
                    raise RuntimeError(
                        "Authorized status check failed: " + str(response.status_code)
                    )
                asset = response.json()
                if asset["state"] not in ["queued", "scanning"]:
                    return asset
                time.sleep(2)
            raise RuntimeError("Media scan did not settle within test deadline.")

        data = {"purpose": "campaign_import", "teamId": team, "campaignId": campaign}
        content = (
            b"channel,period,spend,clicks,impressions,conversions,revenue\n"
            b"Meta,2026-12-01,1000,10,100,1,3000\n"
        )
        response = request(
            "manager",
            "POST",
            "media/assets/",
            data=data,
            files={"file": ("metrics.csv", content, "text/csv")},
        )
        if response.status_code != 202:
            raise RuntimeError(
                "Upload failed: "
                + str(response.status_code)
                + "/"
                + str(response.json().get("error", {}).get("code"))
            )
        asset_id = response.json()["assetId"]
        clean = settled("manager", asset_id)
        report["cases"]["clean_csv"] = clean["state"]
        if clean["state"] != "allowed":
            raise RuntimeError("CSV did not pass real scan: " + str(clean.get("result_code")))
        report["cases"]["import_preview"] = request(
            "manager",
            "POST",
            "campaign-imports/upload/",
            data={"asset_id": asset_id, "campaign_id": campaign, "mode": "preview"},
        ).status_code
        report["cases"]["import_commit"] = request(
            "manager",
            "POST",
            "campaign-imports/upload/",
            data={"asset_id": asset_id, "campaign_id": campaign, "mode": "commit"},
        ).status_code
        report["cases"]["other_employee_asset_access"] = request(
            "member", "GET", f"media/assets/{asset_id}/"
        ).status_code
        for role in ["outsider", "system_admin"]:
            report["cases"][role + "_tenant_access"] = request(
                role, "GET", "media/assets/"
            ).status_code
        # Create antivirus fixtures only INSIDE a disposable container, never on host.
        fixture_environment = os.environ.copy()
        fixture_environment.update(
            {
                "QA_TOKEN": actors["manager"]["token"],
                "QA_MEMBER_TOKEN": actors["member"]["token"],
                "QA_WORKSPACE": workspace,
                "QA_TEAM": team,
                "QA_CAMPAIGN": campaign,
            }
        )
        fixture_code = """import os,httpx,json,base64,io
from PIL import Image,ImageDraw,ImageFont
headers={'Authorization':'Bearer '+os.environ['QA_TOKEN'],
         'X-Workspace-ID':os.environ['QA_WORKSPACE']}
data={'purpose':'campaign_import','teamId':os.environ['QA_TEAM'],'campaignId':os.environ['QA_CAMPAIGN']}
eicar=base64.b64decode('WDVPIVAlQEFQWzRcUFpYNTQoUF4pN0NDKTd9JEVJQ0FSLVNUQU5EQVJELUFOVElWSVJVUy1URVNULUZJTEUhJEgrSCo=')
out={}
for name,content,purpose in [('eicar.csv',eicar,'campaign_import')]:
 r=httpx.post('http://host.docker.internal:4880/api/media/assets/',headers=headers,data={**data,'purpose':purpose},files={'file':(name,content)},timeout=40);out['eicar']=r.json()
image=Image.new('RGB',(1200,300),'white')
draw=ImageDraw.Draw(image)
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',64)
draw.text((40,40),'FUCK YOU',fill='black',font=font)
buffer=io.BytesIO();image.save(buffer,format='PNG')
r=httpx.post('http://host.docker.internal:4880/api/media/assets/',headers=headers,data={**data,'purpose':'creative'},files={'file':('ocr.png',buffer.getvalue(),'image/png')},timeout=40);out['ocr']=r.json()
image=Image.new('RGB',(1200,300),'white')
ImageDraw.Draw(image).text((40,40),'GreenStep Eco',fill='black',font=font)
buffer=io.BytesIO();image.save(buffer,format='PNG')
member_headers={**headers,'Authorization':'Bearer '+os.environ['QA_MEMBER_TOKEN']}
r=httpx.post('http://host.docker.internal:4880/api/media/assets/',headers=member_headers,data={**data,'purpose':'creative'},files={'file':('member-clean.png',buffer.getvalue(),'image/png')},timeout=40)
out['member_creative']=r.json();print(json.dumps(out))
"""
        result = subprocess.run(
            [
                "docker",
                "run",
                "--rm",
                "-i",
                "--add-host",
                "host.docker.internal:host-gateway",
                "--memory",
                "512m",
                "--tmpfs",
                "/tmp:size=64m",
                "-e",
                "QA_TOKEN",
                "-e",
                "QA_MEMBER_TOKEN",
                "-e",
                "QA_WORKSPACE",
                "-e",
                "QA_TEAM",
                "-e",
                "QA_CAMPAIGN",
                "--entrypoint",
                "python",
                "castravision-media:local",
                "-",
            ],
            input=fixture_code,
            env=fixture_environment,
            capture_output=True,
            text=True,
            check=True,
        )
        fixtures = json.loads(result.stdout)
        for name, result in fixtures.items():
            if "assetId" not in result:
                raise RuntimeError("Fixture upload failed: " + name)
            owner_role = "member" if name == "member_creative" else "manager"
            asset = settled(owner_role, result["assetId"])
            report["cases"][name] = {"state": asset["state"], "code": asset["result_code"]}
            expected = "review_required" if name == "member_creative" else "blocked"
            if asset["state"] != expected:
                raise RuntimeError("Expected block: " + name + "/" + str(asset["result_code"]))
            report["cases"][name + "_download"] = request(
                "manager", "POST", f"media/assets/{asset['id']}/access/"
            ).status_code
            if name == "member_creative":
                for role in ["member", "manager", "admin"]:
                    code = request(role, "GET", f"media/assets/{asset['id']}/").status_code
                    report["cases"][role + "_assigned_creative_read"] = code
                    if code != 200:
                        raise RuntimeError("Assigned creative read failed for local role: " + role)
        for role in ('member', 'manager', 'admin'):
            for index, word in enumerate(('đmm', 'ngu', 'cc')):
                response = request(role, 'POST', 'leader/submit/', json={
                    'campaignId': campaign, 'kind': 'ad_content', 'title': 'Local strict safety QA',
                    'requestId': str(uuid4()), 'submit': True,
                    'payload': {'hook': 'Comfortable shoes for daily use', 'headline': 'GreenStep Eco',
                        'body': word, 'cta': 'Learn more', 'channel': 'Meta', 'source': 'manual'},
                })
                report['cases'][f'{role}_profanity_{index}'] = response.status_code
                if response.status_code != 422:
                    raise RuntimeError('Strict text policy test failed for ' + role + ': HTTP ' + str(response.status_code) + '/' + str(response.json().get('error', {}).get('code')))
            if image_fixture:
                image_data = Path(image_fixture).read_bytes()
                response = request(role, 'POST', 'media/assets/', data={**data, 'purpose': 'creative'},
                    files={'file': ('strict-visual-fixture.jpg', image_data, 'image/jpeg')})
                if response.status_code != 202:
                    raise RuntimeError('Strict image fixture upload failed for ' + role)
                asset = settled(role, response.json()['assetId'])
                report['cases'][role + '_strict_image'] = {'state': asset['state'], 'code': asset['result_code']}
                if asset['state'] != 'blocked' or asset['result_code'] != 'VISUAL_POLICY_BLOCKED':
                    raise RuntimeError('Strict image not blocked for ' + role)
                code = request(role, 'POST', f"media/assets/{asset['id']}/access/").status_code
                report['cases'][role + '_strict_image_download'] = code
                if code != 409:
                    raise RuntimeError('Blocked image exposed a download for ' + role)
        report["passed"] = (
            report["cases"]["import_commit"] == 201
            and report["cases"]["other_employee_asset_access"] == 403
        )
        output = ROOT / "docs/UI/audits/2026-12-11-content-safety/real-integration.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, indent=2))
        print(json.dumps(report, indent=2))
    finally:
        server.terminate()
        server.wait(timeout=15)
        subprocess.run(
            ["docker", "stop", "castravision-media-qa-worker", "castravision-media-qa-decoder"],
            capture_output=True,
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=[PROJECT])
    parser.add_argument('--image-fixture', help='Optional local JPEG; uploaded only to the isolated loopback stack')
    args = parser.parse_args()
    run(args.image_fixture)
