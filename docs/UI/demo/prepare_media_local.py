"""Prepare only the dedicated disposable media stack; never copies environment files."""

import argparse
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PROJECT = "CastraVision-media-safety-test"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm", required=True, choices=[PROJECT])
    parser.add_argument("--start", action="store_true")
    args = parser.parse_args()
    target = ROOT / ".tmp/media-safety-test/supabase"
    target.mkdir(parents=True, exist_ok=True)
    config = (ROOT / "supabase/config.toml").read_text(encoding="utf-8")
    if 'project_id = "CastraVision-main"' not in config:
        raise RuntimeError("Review the base project identifier before preparing media tests.")
    config = config.replace("CastraVision-main", PROJECT)
    for suffix in [20, 21, 22, 23, 24, 25, 26, 27, 29]:
        config = config.replace(str(54300 + suffix), str(48300 + suffix))
    (target / "config.toml").write_text(config.replace("env(OPENAI_API_KEY)", ""), encoding="utf-8")
    for name in ["migrations", "tests"]:
        shutil.copytree(ROOT / "supabase" / name, target / name, dirs_exist_ok=True)
    shutil.copyfile(ROOT / "supabase/seed.sql", target / "seed.sql")
    if args.start:
        result = subprocess.run(
            [
                "npx.cmd",
                "--yes",
                "supabase@2.121.0",
                "start",
                "--workdir",
                ".tmp/media-safety-test",
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        if result.returncode:
            raise RuntimeError(
                'Dedicated local stack did not start; inspect Docker ports/logs. C'
                'redentials withheld.'
            )
    print("Prepared dedicated media test stack at 48321/48322; no hosted connection.")


if __name__ == "__main__":
    main()
