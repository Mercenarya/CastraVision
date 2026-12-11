"""One job at a time; infrastructure errors can never produce allowed content."""

import hashlib
import json
import os
import re
import shutil
import time
from pathlib import Path
from uuid import UUID

import httpx

from .clam import scan
from .repository import Repository


def apply_policy(result, assessment):
    result.pop("_text", None)
    if assessment.get("decision") not in ("allow", "warn", "block"):
        raise ValueError("POLICY_UNAVAILABLE")
    result["coverage"]["text"] = True
    for item in assessment.get("findings", []):
        result["findings"].append(
            {
                "ruleId": item["ruleId"],
                "severity": item["severity"] if item["severity"] == "block" else "warn",
                "provider": "content-policy-v1",
            }
        )
    if assessment["decision"] == "block":
        result.update(state="blocked", code="CONTENT_POLICY_BLOCKED")
    elif assessment.get("coverageComplete") is False:
        result.update(state="review_required", code="TEXT_POLICY_COVERAGE_LIMIT")
    elif (
        result["state"] == "scanning"
        and result["coverage"].get("decoded") is True
        and result["coverage"].get("malware") is True
    ):
        result["coverage"]["complete"] = True
        result.update(state="allowed", code="SCOPED_CHECKS_COMPLETE")
    elif result["state"] == "scanning":
        result.update(state="error", code="SCAN_INCOMPLETE")
    return result


def assess_text(repository, job, text):
    if len(text) > 64_000:
        raise ValueError("TEXT_LIMIT")
    fields = {f"ocr{i:05d}": text[i : i + 8000] for i in range(0, max(len(text), 1), 8000)}
    verdict = repository.call("media_assess_text", job["jobId"], job["leaseToken"], fields)
    # Keep the initial total <=64k. Separate small calls inspect chunk boundaries.
    for boundary in range(8000, len(text), 8000):
        extra = repository.call(
            "media_assess_text",
            job["jobId"],
            job["leaseToken"],
            {"boundary": text[boundary - 500 : boundary + 500]},
        )
        if extra.get("decision") not in ("allow", "warn", "block"):
            raise ValueError("POLICY_UNAVAILABLE")
        blocks = [f for f in extra.get("findings", []) if f.get("severity") == "block"]
        if blocks:
            verdict["decision"] = "block"
            verdict.setdefault("findings", []).extend(blocks)
    # The lexical separator patterns are unbounded. Do not claim complete coverage
    # when a deliberately long separator run could outgrow boundary windows.
    verdict["coverageComplete"] = not bool(re.search(r"[ ._-]{32,}", text))
    return verdict


def download(job):
    key = os.environ["MEDIA_STORAGE_KEY"]
    url = os.environ["MEDIA_SUPABASE_URL"].rstrip("/")
    if not url.startswith("https://") and not any(
        url.startswith(x)
        for x in ("http://127.0.0.1:", "http://localhost:", "http://host.docker.internal:")
    ):
        raise ValueError("UNSAFE_STORAGE_URL")
    data = bytearray()
    with httpx.stream(
        "GET",
        url + "/storage/v1/object/media-quarantine/" + str(UUID(job["id"])) + "/1",
        headers={"apikey": key, "Authorization": "Bearer " + key},
        timeout=30,
    ) as response:
        response.raise_for_status()
        for chunk in response.iter_bytes():
            data.extend(chunk)
            if len(data) > min(job["size_bytes"], 20_000_000):
                raise ValueError("MEDIA_HASH_MISMATCH")
    if len(data) != job["size_bytes"] or hashlib.sha256(data).hexdigest() != job["sha256"]:
        raise ValueError("MEDIA_HASH_MISMATCH")
    return bytes(data)


def process_one(repository, worker_id):
    job = repository.call("media_claim_job", worker_id)
    if not job:
        return False
    # Retries use a new lease directory, so a stale decoder cannot overwrite a new attempt.
    directory = Path("/jobs") / str(UUID(job["leaseToken"]))
    try:
        data = download(job)
        malware = scan(data, os.environ.get("MEDIA_CLAM_HOST", "clam"))
        if malware.get("clean") is False:
            repository.call(
                "media_finish_job",
                job["jobId"],
                job["leaseToken"],
                {
                    "state": "blocked",
                    "code": "MALWARE_FOUND",
                    "sha256": job["sha256"],
                    "engines": {"clamav": malware["version"]},
                    "coverage": {"malware": True},
                    "findings": [
                        {"ruleId": "MALWARE_FOUND", "severity": "block", "provider": "clamav"}
                    ],
                },
            )
            return True
        if malware.get("clean") is not True:
            raise ValueError("MALWARE_UNAVAILABLE")
        directory.mkdir(mode=0o700, exist_ok=False)
        (directory / "input").write_bytes(data)
        pending = directory / "request.pending"
        pending.write_text(
            json.dumps(
                {"extension": job["filename"].rsplit(".", 1)[-1].lower(), "malware": malware}
            )
        )
        os.replace(pending, directory / "request.json")
        deadline = time.monotonic() + 125
        heartbeat_at = time.monotonic() + 10
        output = directory / "result.json"
        while not output.exists():
            if time.monotonic() > deadline:
                raise TimeoutError
            time.sleep(0.5)
            if time.monotonic() >= heartbeat_at:
                repository.call("media_heartbeat_job", job["jobId"], job["leaseToken"])
                heartbeat_at = time.monotonic() + 10
        if output.stat().st_size > 150_000:
            raise ValueError("RESULT_LIMIT")
        result = json.loads(output.read_text())
        text = result.pop("_text", None)
        if text is not None:
            result = apply_policy(result, assess_text(repository, job, text))
        repository.call("media_finish_job", job["jobId"], job["leaseToken"], result)
    except Exception:
        # Never log exceptions containing DSNs, URLs, OCR, user filenames or API bodies.
        repository.call("media_fail_job", job["jobId"], job["leaseToken"], "WORKER_SCAN_ERROR")
    finally:
        if directory.exists() and directory.parent == Path("/jobs"):
            shutil.rmtree(directory)
    return True


def main():
    while True:
        try:
            repository = Repository()
            from .preflight import check_policy
            check_policy(repository)
            while True:
                found = process_one(repository, os.environ.get("MEDIA_WORKER_ID", "central-worker"))
                time.sleep(0.1 if found else 2)
        except Exception:
            print("MEDIA_WORKER_RETRY", flush=True)
            time.sleep(5)


if __name__ == "__main__":
    main()
