"""Scoped, idempotent public research. Default read-only; no schema changes."""

import argparse
import json

from seed_greenstep_leader_views import ROOT, WS, GreenStepSession


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    session = GreenStepSession()
    context = session.wf("manager", "context")
    if context["role"] != "admin" or context["workspace"]["id"] != WS:
        raise RuntimeError("Expected GreenStep Marketing Manager only")
    profiles = json.loads(
        (ROOT / "docs/UI/demo/greenstep-public-competitors-20261130.json").read_text(
            encoding="utf-8"
        )
    )
    items = []
    offset = 0
    while True:
        page = session.api("manager", f"manager/competitors/?offset={offset}")
        items.extend(page["items"])
        if not page.get("hasMore"):
            break
        offset += 20
    for entry in profiles:
        existing = next(
            (item for item in items if item["keyword"].casefold() == entry["keyword"].casefold()),
            None,
        )
        if existing and existing.get("research") == entry["research"]:
            print(entry["keyword"] + ": existing sourced profile verified")
        elif not args.apply:
            print(entry["keyword"] + ": pending public research write (--apply required)")
        elif existing and existing.get("research"):
            raise RuntimeError("Existing sourced research differs; preserve it for review")
        elif existing:
            session.api(
                "manager",
                "manager/competitors/",
                {"id": existing["id"], "research": entry["research"]},
                "PATCH",
            )
            print(entry["keyword"] + ": sourced profile added to existing registry")
        else:
            session.api("manager", "manager/competitors/", entry)
            print(entry["keyword"] + ": new sourced profile saved")
    if args.apply:
        result = session.api("manager", "manager/competitors/")
        for entry in profiles:
            actual = next(item for item in result["items"] if item["keyword"] == entry["keyword"])
            if actual["research"] != entry["research"]:
                raise RuntimeError("Research readback mismatch")
        print(
            "PASS: 3 public profiles read back from the GreenStep API; "
            "no schema/role/password/email changes"
        )


if __name__ == "__main__":
    main()
