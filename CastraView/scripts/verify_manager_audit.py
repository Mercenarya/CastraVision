"""GreenStep Manager acceptance checks; --apply enables additive QA records only.

No environment-file access, service role, Auth updates, email or external ad writes.
"""

import argparse
import base64
import csv
import io
import json
from uuid import UUID, uuid5

from seed_greenstep_leader_views import API, ROOT, WS, GreenStepSession

CAMPAIGN = "2b1a23e8-1e20-46b1-862e-aacc1f5f0ee7"


def rid(label):
    return str(uuid5(UUID(WS), "manager-acceptance-20261130:" + label))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    s = GreenStepSession()
    checks = {}
    context = s.wf("manager", "context")
    assert context["role"] == "admin" and context["workspace"]["id"] == WS
    people = s.api("manager", "workspace/personnel/?tab=members&limit=50")
    checks["members"] = {"total": people["total"]}
    checks["teams"] = len(s.api("manager", "workspace/teams/")["items"])
    checks["joinRequests"] = s.api("manager", "workspace/personnel/?tab=requests&limit=50")["total"]
    checks["invitations"] = s.api("manager", "workspace/personnel/?tab=invitations&limit=50")[
        "total"
    ]
    assert s.wf("manager", "campaign", {"id": CAMPAIGN})["id"] == CAMPAIGN
    metrics = s.wf(
        "manager", "analytics", {"campaignId": CAMPAIGN, "from": "2026-11-01", "to": "2026-11-30"}
    )
    raw = s.rest(
        "manager",
        "campaign_performance",
        {
            "workspace_id": "eq." + WS,
            "campaign_id": "eq." + CAMPAIGN,
            "select": "spend,revenue,conversions,record_date",
            "record_date": "gte.2026-11-01",
            "and": "(record_date.lte.2026-11-30)",
            "limit": 1000,
        },
    )
    for name in ("spend", "revenue", "conversions"):
        assert abs(sum(float(r[name]) for r in raw) - float(metrics[name])) < 0.01
    assert abs(metrics["roas"] - metrics["revenue"] / metrics["spend"]) < 0.00001
    checks["analyticsRawReadback"] = {
        key: metrics[key] for key in ("rowCount", "spend", "revenue", "conversions", "roas")
    }
    checks["demoMetricsNotice"] = (
        "Persisted synthetic campaign observations; not external ad results."
    )
    checks["approvalQueue"] = s.wf("manager", "proposals", {"limit": 100})["total"]
    audit = s.rest(
        "manager",
        "audit_logs",
        {"workspace_id": "eq." + WS, "select": "id,entity_type,action", "limit": 5},
    )
    assert audit
    checks["auditRead"] = len(audit)
    profile = s.api("manager", "business-profile/")["profile"]
    assert profile
    checks["businessProfileRead"] = True
    rules = s.api("manager", "employee/brand-safety-rules/")
    assert rules["canEdit"]
    checks["brandSafetyRulesRead"] = True
    competitors = s.api("manager", "manager/competitors/")["items"]
    assert sum(bool(row.get("research")) for row in competitors) >= 3
    checks["sourcedCompetitors"] = 3
    for actor in ("leader", "employee"):
        response = s.http.get(
            API + "manager/reports/",
            headers={"Authorization": "Bearer " + s.tokens[actor], "X-Workspace-ID": WS},
        )
        assert response.status_code == 403
        checks[actor + "CannotReadCompanyReports"] = 403
    meta = s.http.get(
        API + "marketing/meta-hierarchy/",
        headers={"Authorization": "Bearer " + s.tokens["manager"], "X-Workspace-ID": WS},
    )
    assert meta.status_code == 503 and not meta.json()["is_live"]
    checks["metaConnection"] = (
        "Blocked: tenant-scoped verified connection required; no fallback/live claim."
    )
    preview = s.http.post(
        API + "campaign-imports/upload/",
        headers={"Authorization": "Bearer " + s.tokens["manager"], "X-Workspace-ID": WS},
        data={"mode": "preview", "campaign_id": CAMPAIGN},
        files={
            "file": (
                "QA-preview-only.csv",
                b"channel,period,spend,clicks,impressions,conversions,revenue\nMeta,2026-11-30,1000,5,100,1,2000\n",
                "text/csv",
            )
        },
    )
    parsed = s.checked(preview, "CSV preview")
    assert parsed["row_count"] == 1 and parsed["error_count"] == 0
    checks["importPreviewNoWrite"] = True
    if args.apply:
        for format_ in ("csv", "pdf"):
            payload = {
                "from": "2026-11-01",
                "to": "2026-11-30",
                "campaignIds": [CAMPAIGN],
                "metrics": ["spend", "revenue", "conversions", "roas", "cpa"],
                "format": format_,
                "requestId": rid("report-" + format_),
            }
            created = s.api("manager", "manager/reports/", payload)
            downloaded = s.api("manager", "manager/reports/" + payload["requestId"] + "/")
            content = base64.b64decode(downloaded["contentBase64"], validate=True)
            assert created["contentBase64"] == downloaded["contentBase64"]
            if format_ == "pdf":
                assert content.startswith(b"%PDF-") and b"%%EOF" in content[-100:]
            else:
                rows = list(csv.reader(io.StringIO(content.decode("utf-8-sig"))))
                assert len(rows) >= 4 and "Chi tiêu" in str(rows)
            checks[format_ + "PersistDownload"] = {
                "id": payload["requestId"],
                "bytes": len(content),
            }
        # One new Leader content tests Manager decisions without consuming demo fixtures.
        item = s.wf(
            "leader",
            "submit",
            {
                "campaignId": CAMPAIGN,
                "kind": "ad_content",
                "title": "QA — Kiểm chứng Marketing Manager 30-11",
                "payload": {
                    "hook": "Khám phá GreenStep Eco.",
                    "headline": "QA — nội dung kiểm chứng",
                    "body": "Dữ liệu minh họa cho đồ án. "
                    "Điều kiện áp dụng: chưa phát hành quảng cáo.",
                    "cta": "Tìm hiểu thông tin sản phẩm",
                    "channel": "Meta",
                    "source": "manual",
                },
                "submit": True,
                "requestId": rid("content"),
            },
        )
        item = s.wf("manager", "proposal", {"id": item["id"]})
        if item["status"] == "pending" and not any(
            h.get("operation") == "revision" for h in item.get("history", [])
        ):
            s.wf(
                "manager",
                "decide",
                {
                    "id": item["id"],
                    "expectedVersion": item["version"],
                    "decision": "revision",
                    "note": "QA: bổ sung mục tiêu tìm hiểu sản phẩm; giữ điều kiện áp dụng.",
                    "requestId": rid("revision"),
                },
            )
            item = s.wf("leader", "proposal", {"id": item["id"]})
        if item["status"] == "revision_requested":
            s.wf(
                "leader",
                "revise",
                {
                    "id": item["id"],
                    "expectedVersion": item["version"],
                    "payload": {
                        **item["payload"],
                        "body": item["payload"]["body"] + " Mục tiêu: tăng lượt tìm hiểu sản phẩm.",
                    },
                    "note": "QA: đã bổ sung theo phản hồi.",
                },
            )
            item = s.wf("leader", "proposal", {"id": item["id"]})
            s.wf(
                "leader",
                "decide",
                {
                    "id": item["id"],
                    "expectedVersion": item["version"],
                    "decision": "submit",
                    "note": "",
                    "requestId": rid("resubmit"),
                },
            )
            item = s.wf("manager", "proposal", {"id": item["id"]})
        if item["status"] == "pending":
            s.wf(
                "manager",
                "decide",
                {
                    "id": item["id"],
                    "expectedVersion": item["version"],
                    "decision": "approve",
                    "note": "",
                    "requestId": rid("approve"),
                },
            )
        final = s.wf("leader", "proposal", {"id": item["id"]})
        assert final["status"] == "approved"
        assert any(h.get("operation") == "revision" for h in final["history"])
        checks["revisionResubmitApprove"] = {
            "id": final["id"],
            "status": final["status"],
            "historyEntries": len(final["history"]),
        }
    target = ROOT / "docs/UI/audits/2026-11-30/manager-live-acceptance.json"
    target.write_text(json.dumps(checks, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(checks, ensure_ascii=True, indent=2))


if __name__ == "__main__":
    main()
