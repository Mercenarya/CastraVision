"""Launch isolated demo UI/API without editing environment files or exposing local keys."""

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def main():
    result = subprocess.run(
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
    config = json.loads(result.stdout)
    if config.get("API_URL") not in {"http://127.0.0.1:56321", "http://localhost:56321"}:
        raise RuntimeError("Refusing anything except isolated loopback Supabase.")
    environment = os.environ.copy()
    environment.update(
        {
            "POLICY_LOCAL_URL": config["API_URL"],
            "POLICY_LOCAL_KEY": config["ANON_KEY"],
            "VITE_SUPABASE_URL": config["API_URL"],
            "VITE_SUPABASE_PUBLISHABLE_KEY": config["ANON_KEY"],
            "VITE_API_BASE_URL": "http://127.0.0.1:5800",
            "SUPABASE_URL": config["API_URL"],
            "SUPABASE_PUBLISHABLE_KEY": config["ANON_KEY"],
            "SUPABASE_KEY": config["ANON_KEY"],
            "SUPABASE_ANON_KEY": config["ANON_KEY"],
            "SUPABASE_SERVICE_ROLE_KEY": "",
            "SUPABASE_SECRET_KEY": "",
        }
    )
    backend = """import os,sys
sys.path.insert(0,os.getcwd())
url,key=os.environ['POLICY_LOCAL_URL'],os.environ['POLICY_LOCAL_KEY']
os.environ['DJANGO_SETTINGS_MODULE']='CastraVision.settings'
import dotenv
dotenv.load_dotenv=lambda *args,**kwargs: False
import django
django.setup()
from django.conf import settings
settings.SUPABASE_URL=url
settings.SUPABASE_PUBLISHABLE_KEY=key
settings.SUPABASE_SERVICE_ROLE_KEY=''
settings.CORS_ALLOWED_ORIGINS=['http://127.0.0.1:56300','http://localhost:56300']
settings.ALLOWED_HOSTS=['127.0.0.1','localhost']
from django.core.management import call_command
call_command('runserver','127.0.0.1:5800',use_reloader=False)
"""
    logdir = ROOT / ".tmp"
    children = []
    try:
        with (logdir / "policy-local-backend.log").open("w", encoding="utf-8") as log:
            children.append(
                subprocess.Popen(
                    [sys.executable, "-c", backend],
                    cwd=ROOT,
                    env=environment,
                    stdout=log,
                    stderr=log,
                )
            )
        with (logdir / "policy-local-frontend.log").open("w", encoding="utf-8") as log:
            children.append(
                subprocess.Popen(
                    [
                        "npm.cmd",
                        "run",
                        "dev",
                        "--",
                        "--host",
                        "127.0.0.1",
                        "--port",
                        "56300",
                        "--strictPort",
                    ],
                    cwd=ROOT / "CastraView",
                    env=environment,
                    stdout=log,
                    stderr=log,
                )
            )
        print("Local policy demo: http://127.0.0.1:56300 (API 5800; Supabase 56321).")
        print(
            "Keep this terminal open. Ctrl+C stops this demo launcher; no environment file changed."
        )
        for child in children:
            child.wait()
    finally:
        # Windows process trees include npm's Vite child.
        for child in children:
            if child.poll() is None:
                subprocess.run(
                    ["taskkill", "/PID", str(child.pid), "/T", "/F"], capture_output=True
                )


if __name__ == "__main__":
    main()
