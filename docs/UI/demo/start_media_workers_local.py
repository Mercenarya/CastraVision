"""Start only the owned local QA worker containers; private credentials stay in memory."""

import argparse
import json
import os
import secrets
import subprocess

from .media_safety_local import API, PROJECT, guarded_config, sql


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=[PROJECT])
    parser.parse_args()
    config = guarded_config()
    password = secrets.token_urlsafe(32)
    sql("alter role media_worker login password '" + password + "';")
    for name in ["castravision-media-qa-worker", "castravision-media-qa-decoder"]:
        result = subprocess.run(["docker", "inspect", name], capture_output=True, text=True)
        if result.returncode == 0:
            if json.loads(result.stdout)[0]["Config"]["Image"] != "castravision-media:local":
                raise RuntimeError("Refusing to replace a container outside this QA image.")
            subprocess.run(["docker", "stop", name], check=True, capture_output=True)
            subprocess.run(["docker", "rm", name], check=True, capture_output=True)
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
    env = os.environ.copy()
    env.update(
        {
            "MEDIA_WORKER_DSN": f"postgresql://media_worker:{password}@host.docker.internal:48322/postgres",
            "MEDIA_SUPABASE_URL": API.replace("127.0.0.1", "host.docker.internal"),
            "MEDIA_STORAGE_KEY": config["SERVICE_ROLE_KEY"],
            "MEDIA_CLAM_HOST": "castravision-media-clam",
        }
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
        env=env,
        check=True,
        capture_output=True,
    )
    print("Started local QA worker and credential-free decoder. No hosted connection.")


if __name__ == "__main__":
    main()
