"""Credential-free, network-disabled decoder service with a bounded spool protocol."""

import json
import os
import signal
import time
from pathlib import Path
from uuid import UUID

from .scanners import scan_file


def main():
    root = Path("/jobs")
    while True:
        for request in root.glob("*/request.json"):
            try:
                UUID(request.parent.name)
                output = request.parent / "result.json"
                if output.exists() or request.stat().st_size > 8192:
                    continue
                task = json.loads(request.read_text())
                signal.signal(signal.SIGALRM, lambda *_: (_ for _ in ()).throw(TimeoutError()))
                signal.alarm(120)
                try:
                    result = scan_file(request.parent / "input", task["extension"], task["malware"])
                finally:
                    signal.alarm(0)
                pending = request.parent / "result.pending"
                pending.write_text(json.dumps(result))
                os.replace(pending, output)
            except Exception:
                # The orchestrator times out and keeps the asset inaccessible.
                continue
        time.sleep(1)


if __name__ == "__main__":
    main()
