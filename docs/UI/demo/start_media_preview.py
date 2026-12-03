"""Disposable local browser QA startup; never uses hosted users or .env files."""

import argparse
import json
import os
import secrets
import subprocess
from uuid import uuid4

import httpx

from .media_safety_local import API, ROOT, guarded_config, sql, start_server


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=["CastraVision-media-safety-test"])
    parser.parse_args()
    config = guarded_config()
    password = secrets.token_urlsafe(24)
    email = "media-browser-" + uuid4().hex[:8] + "@example.test"
    headers = {
        "apikey": config["SERVICE_ROLE_KEY"],
        "Authorization": "Bearer " + config["SERVICE_ROLE_KEY"],
    }
    response = httpx.post(
        API + "/auth/v1/admin/users",
        headers=headers,
        json={"email": email, "password": password, "email_confirm": True},
        timeout=15,
    )
    response.raise_for_status()
    user_id = response.json()["id"]
    workspace, team, campaign = [str(uuid4()) for _ in range(3)]
    sql(f"""insert into public.workspaces(id,name,owner_id)
values('{workspace}','Local media browser QA','{user_id}');
insert into public.workspace_members(workspace_id,user_id,role)
values('{workspace}','{user_id}','admin');
insert into public.workspace_teams(id,workspace_id,name) values('{team}','{workspace}','Media QA');
insert into public.workspace_team_members(workspace_id,team_id,user_id)
values('{workspace}','{team}','{user_id}');
insert into public.business_profiles(workspace_id,industry,product_service,
primary_goal,target_customer)
values('{workspace}','Retail','Local synthetic shoe','Local media QA','Local demo audience');
insert into public.campaigns(id,workspace_id,team_id,name,budget,currency,channels,
created_by,request_id)
values('{campaign}','{workspace}','{team}','Browser QA campaign',1000000,'VND',
array['Meta'],'{user_id}','{uuid4()}');
""")
    response = httpx.post(
        API + "/auth/v1/token?grant_type=password",
        headers={"apikey": config["ANON_KEY"]},
        json={"email": email, "password": password},
        timeout=15,
    )
    response.raise_for_status()
    private = ROOT / ".tmp/media-browser-session.json"
    private.write_text(
        json.dumps({"session": response.json(), "workspace": workspace, "campaign": campaign})
    )
    backend = start_server(config)
    path = ROOT / "CastraView/.tmp/start-media-vite.mjs"
    path.parent.mkdir(exist_ok=True)
    (ROOT / ".tmp/media-empty-env").mkdir(exist_ok=True)
    path.write_text("""import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
const server=await createServer({
 configFile:false,root:process.cwd(),envDir:path.resolve('../.tmp/media-empty-env'),
 plugins:[react(),tailwindcss()],resolve:{alias:{'@':path.resolve('src')}},
 server:{host:'127.0.0.1',port:4873,strictPort:true}
});
await server.listen();
""")
    environment = os.environ.copy()
    environment.update(
        {
            "VITE_SUPABASE_URL": API,
            "VITE_SUPABASE_PUBLISHABLE_KEY": config["ANON_KEY"],
            "VITE_API_BASE_URL": "http://127.0.0.1:4880",
        }
    )
    frontend = subprocess.Popen(
        ["node", str(path)],
        cwd=ROOT / "CastraView",
        env=environment,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    (ROOT / ".tmp/media-browser-pids.json").write_text(
        json.dumps({"backend": backend.pid, "frontend": frontend.pid})
    )
    print("Local browser preview started on 4873/4880. Credentials withheld.")


if __name__ == "__main__":
    main()
