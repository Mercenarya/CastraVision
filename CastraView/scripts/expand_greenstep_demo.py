"""Explicit GreenStep-only hosted fixture expansion; never runs at app startup.

Business writes use the current runtime API with real actor JWTs. Credentials and
retry manifest are kept outside Git; no env files or existing passwords touched.
"""

import argparse
import base64
import json
import secrets
import subprocess
from datetime import date, timedelta
from pathlib import Path
from uuid import uuid4

import httpx

REF = "oviqgptccjjdaaqxabwv"
WS = "42f901f0-39d5-443b-a951-a10f55e9cddc"
URL = f"https://{REF}.supabase.co"
API = "http://127.0.0.1:8000/api/"
ROOT = Path(__file__).resolve().parents[2]
PRIVATE = Path.home() / "Documents"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm-workspace", choices=[WS], required=True)
    parser.parse_args()
    credentials = json.loads(
        (PRIVATE / "CastraVision-demo-GreenStep-20261121.json").read_text(encoding="utf-8")
    )
    assert credentials["project"] == REF and credentials["workspaceId"] == WS
    path = PRIVATE / "CastraVision-GreenStep-expansion-20261123.json"
    state = (
        json.loads(path.read_text(encoding="utf-8"))
        if path.exists()
        else {"workspaceId": WS, "ids": {}, "requests": {}}
    )
    assert state["workspaceId"] == WS

    def save():
        path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")

    def rid(key):
        if key not in state["requests"]:
            state["requests"][key] = str(uuid4())
            save()
        return state["requests"][key]

    raw = subprocess.run(
        [
            "npx.cmd",
            "--yes",
            "supabase@2.121.0",
            "projects",
            "api-keys",
            "--project-ref",
            REF,
            "-o",
            "json",
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    keys = json.loads(raw.stdout)
    public = next(x["api_key"] for x in keys if x.get("type") == "publishable")
    service = next(x["api_key"] for x in keys if x.get("name") == "service_role")
    http = httpx.Client(timeout=60)
    tokens = {}

    def result(r, name):
        if r.status_code not in (200, 201):
            err = r.json().get("error", {})
            code = err.get("code", "unknown") if isinstance(err, dict) else "unknown"
            raise RuntimeError(f"{name}: HTTP {r.status_code} / {code}")
        return r.json()

    def api(who, endpoint, data=None, method=None):
        return result(
            http.request(
                method or ("GET" if data is None else "POST"),
                API + endpoint,
                headers={"Authorization": "Bearer " + tokens[who], "X-Workspace-ID": WS},
                json=data,
            ),
            endpoint,
        )

    def wf(who, command, data=None):
        return api(who, "leader/" + command + "/", data or {})

    def once(key, operation):
        if key not in state["ids"]:
            value = operation()
            state["ids"][key] = value["id"]
            save()
        return state["ids"][key]

    def decide(who, pid, decision, key):
        if state.get("done", {}).get(key):
            return
        p = wf(who, "proposal", {"id": pid})
        wf(
            who,
            "decide",
            {
                "id": pid,
                "decision": decision,
                "expectedVersion": p["version"],
                "requestId": rid(key),
                "note": "DEMO: điều chỉnh thông điệp theo guideline GreenStep.",
            },
        )
        state.setdefault("done", {})[key] = True
        save()

    try:
        for who, a in credentials["accounts"].items():
            login = result(
                http.post(
                    URL + "/auth/v1/token?grant_type=password",
                    headers={"apikey": public},
                    json={"email": a["email"], "password": a["password"]},
                ),
                who + " login",
            )
            tokens[who] = login["access_token"]
        wf("manager", "context")
        # Both identity and tenant data are read back through the real user scope.
        profile = api("manager", "business-profile/")["profile"]
        assert profile and "GreenStep" in profile["business_name"]
        teams = api("manager", "workspace/teams/")["items"]
        team_ids = [credentials["teamId"]]
        for name in ["Quảng cáo & Hiệu suất — DEMO", "Nghiên cứu thị trường — DEMO"]:
            existing = next((t for t in teams if t["name"] == name), None)
            tid = (
                existing["id"]
                if existing
                else once(
                    name, lambda name=name: api("manager", "workspace/teams/", {"name": name})
                )
            )
            team_ids.append(tid)
        if "employee_other" not in state:
            state["employee_other"] = {
                "email": "greenstep.research.20261123@castravision.test",
                "password": secrets.token_urlsafe(24) + "Aa1!",
            }
            save()
        other = state["employee_other"]
        admin_headers = {"apikey": service, "Authorization": "Bearer " + service}
        if "id" not in other:
            created = result(
                http.post(
                    URL + "/auth/v1/admin/users",
                    headers=admin_headers,
                    json={
                        "email": other["email"],
                        "password": secrets.token_urlsafe(30),
                        "email_confirm": True,
                        "user_metadata": {"full_name": "Phạm Bảo An — GreenStep Demo"},
                    },
                ),
                "Create additional demo Employee",
            )
            other["id"] = created["id"]
            save()
        if not other.get("passwordReady"):
            result(
                http.put(
                    URL + "/auth/v1/admin/users/" + other["id"],
                    headers=admin_headers,
                    json={"password": other["password"]},
                ),
                "Set new demo password",
            )
            other["passwordReady"] = True
            save()
        login = result(
            http.post(
                URL + "/auth/v1/token?grant_type=password",
                headers={"apikey": public},
                json={"email": other["email"], "password": other["password"]},
            ),
            "New Employee login",
        )
        tokens["other"] = login["access_token"]
        memberships = api("other", "auth/session/")["memberships"]
        if not any(m["workspace_id"] == WS for m in memberships):
            inv = result(
                http.post(
                    URL + "/rest/v1/rpc/membership_invite",
                    headers={"apikey": public, "Authorization": "Bearer " + tokens["manager"]},
                    json={"p_workspace_id": WS, "p_email": other["email"], "p_role": "member"},
                ),
                "Invite demo Employee",
            )
            result(
                http.post(
                    URL + "/rest/v1/rpc/membership_accept_invitation",
                    headers={"apikey": public, "Authorization": "Bearer " + tokens["other"]},
                    json={"p_invitation_id": inv["id"]},
                ),
                "Accept demo invitation",
            )
        for _who, uid, role, tids in [
            ("leader", credentials["accounts"]["leader"]["id"], "manager", team_ids),
            ("other", other["id"], "member", team_ids[1:]),
        ]:
            api(
                "manager",
                "workspace/members/" + uid + "/",
                {"role": role, "teamIds": tids},
                "PATCH",
            )
        campaigns = [credentials["campaignId"]]
        for n, name in enumerate(
            [
                "GreenStep Eco — Tiếp cận khách hàng DEMO",
                "GreenStep Eco — Nghiên cứu thông điệp DEMO",
            ],
            1,
        ):
            campaigns.append(
                once(
                    "campaign" + str(n),
                    lambda n=n, name=name: wf(
                        "leader",
                        "create_campaign",
                        {
                            "teamId": team_ids[n],
                            "name": name,
                            "budget": 45000000,
                            "currency": "VND",
                            "channels": ["Meta", "Google Ads"],
                            "requestId": rid("campaign" + str(n)),
                        },
                    ),
                )
            )
        sid = once(
            "reference-strategy",
            lambda: wf(
                "employee",
                "generate",
                {
                    "campaignId": campaigns[0],
                    "objective": "DEMO — Giới thiệu GreenStep Eco cho người đi làm",
                    "audience": "Người đi làm 22–35 tuổi tại đô thị",
                    "requestId": rid("reference-strategy"),
                },
            ),
        )
        decide("employee", sid, "submit", "strategy-submit")
        decide("leader", sid, "approve", "strategy-approve")
        campaign = wf("leader", "campaign", {"id": campaigns[0]})
        once(
            "budget-proposal",
            lambda: wf(
                "leader",
                "submit",
                {
                    "campaignId": campaign["id"],
                    "kind": "budget_proposal",
                    "title": "DEMO — Phân bổ ngân sách GreenStep Eco",
                    "payload": {
                        "totalBudget": float(campaign["budget"]),
                        "allocations": [
                            {
                                "channel": c,
                                "current": float(campaign["allocations"][c]),
                                "proposed": float(campaign["allocations"][c]),
                            }
                            for c in campaign["channels"]
                        ],
                    },
                    "requestId": rid("budget-proposal"),
                    "submit": True,
                },
            ),
        )
        # Keep budget pending for the owner to demonstrate MM review.
        own_drafts = wf("employee", "proposals", {"mine": True, "status": "draft", "limit": 100})[
            "items"
        ]
        if not own_drafts:
            once(
                "spare-draft",
                lambda: wf(
                    "employee",
                    "submit",
                    {
                        "campaignId": campaigns[0],
                        "kind": "ad_content",
                        "title": "DEMO — Bản nháp dự phòng để trình bày",
                        "payload": {
                            "headline": "Khám phá phong cách GreenStep",
                            "hook": "Đồng hành cùng nhịp sống mỗi ngày",
                            "body": ("DEMO đồ án. Điều kiện áp dụng: "
                                     "nội dung minh họa, chưa xuất bản."),
                            "cta": "Xem bộ sưu tập",
                            "channel": "Meta",
                            "source": "manual",
                        },
                        "requestId": rid("spare-draft"),
                        "submit": False,
                    },
                ),
            )
        for i in range(8):
            key = "content" + str(i)
            campaign = campaigns[i % 3]
            who = "employee" if i % 3 == 0 else "other"
            payload = {
                "headline": "GreenStep Eco — nhịp sống linh hoạt",
                "hook": "Chọn phong cách cho mỗi bước chân.",
                "body": ("DEMO/SYNTHETIC: Nội dung minh họa cho đồ án. "
                         "Điều kiện áp dụng: không phải quảng cáo đang phát hành."),
                "cta": "Khám phá bộ sưu tập",
                "channel": "Meta",
                "source": "manual",
            }
            pid = once(
                key,
                lambda who=who, campaign=campaign, i=i, key=key, payload=payload: wf(
                    who,
                    "submit",
                    {
                        "campaignId": campaign,
                        "kind": "ad_content",
                        "title": f"DEMO {i + 1} — Nội dung GreenStep",
                        "payload": payload,
                        "requestId": rid(key),
                        "submit": i != 0,
                    },
                ),
            )
            if i in [2, 3]:
                decide("leader", pid, "approve", key + "-approve")
            if i == 4:
                decide("leader", pid, "reject", key + "-reject")
            if i in [5, 6]:
                decide("leader", pid, "revision", key + "-revision")
            if i == 6 and not state.get("done", {}).get("content6-resubmit"):
                p = wf(who, "proposal", {"id": pid})
                revised = wf(
                    who,
                    "revise",
                    {
                        "id": pid,
                        "expectedVersion": p["version"],
                        "payload": {**payload, "headline": "GreenStep Eco — phong cách mỗi ngày"},
                        "note": "DEMO: cập nhật tiêu đề theo phản hồi Leader.",
                    },
                )
                wf(
                    who,
                    "decide",
                    {
                        "id": pid,
                        "decision": "submit",
                        "expectedVersion": revised["version"],
                        "requestId": rid("content6-resubmit"),
                    },
                )
                state.setdefault("done", {})["content6-resubmit"] = True
                save()
            tid = once(
                "task" + str(i),
                lambda campaign=campaign, who=who, i=i: api(
                    "leader",
                    "employee/create/",
                    {
                        "campaignId": campaign,
                        "assigneeId": credentials["accounts"]["employee"]["id"]
                        if who == "employee"
                        else other["id"],
                        "title": f"DEMO {i + 1} — Chuẩn bị nội dung GreenStep",
                        "description": ("Dữ liệu minh họa: soạn nội dung, "
                                        "kiểm tra quy tắc và gửi duyệt."),
                        "dueAt": ("2026-11-20" if i == 1 else "2026-11-28") + "T10:00:00+07:00",
                        "requestId": rid("task" + str(i)),
                    },
                ),
            )
            if not state.get("done", {}).get("link" + str(i)):
                t = api(who, "employee/task/", {"id": tid})
                api(
                    who,
                    "employee/update/",
                    {
                        "id": tid,
                        "expectedVersion": t["version"],
                        "status": ["todo", "blocked", "completed", "in_progress"][i % 4],
                        "proposalId": pid,
                    },
                )
                state.setdefault("done", {})["link" + str(i)] = True
                save()
        for ci, cid in enumerate(campaigns):
            key = "performance" + str(ci)
            if not state.get("done", {}).get(key):
                csv = "date,channel,spend,impressions,clicks,conversions,revenue\n"
                for n in range(10):
                    day = date(2026, 11, 23) - timedelta(days=n)
                    csv += (f"{day},facebook,100000,10000,300,12,420000\n"
                            f"{day},google,150000,12000,480,18,630000\n")
                r = http.post(
                    API + "campaign-imports/upload/",
                    headers={"Authorization": "Bearer " + tokens["leader"], "X-Workspace-ID": WS},
                    data={"campaign_id": cid, "mode": "commit"},
                    files={
                        "file": (
                            f"DEMO_SYNTHETIC_GreenStep_20261123_{ci}.csv",
                            csv.encode(),
                            "text/csv",
                        )
                    },
                )
                result(r, "Import synthetic campaign data")
                state.setdefault("done", {})[key] = True
                save()
        for fmt in ["pdf", "csv"]:
            artifact = api(
                "manager",
                "manager/reports/",
                {
                    "from": "2026-11-14",
                    "to": "2026-11-23",
                    "campaignIds": campaigns,
                    "metrics": [
                        "spend",
                        "revenue",
                        "impressions",
                        "clicks",
                        "conversions",
                        "roas",
                        "cpa",
                        "ctr",
                    ],
                    "format": fmt,
                    "requestId": rid("report-" + fmt),
                },
            )
            content = base64.b64decode(artifact["contentBase64"])
            assert content.startswith(b"%PDF-") if fmt == "pdf" else bool(content)
            again = api("manager", "manager/reports/" + artifact["id"] + "/")
            assert again["contentBase64"] == artifact["contentBase64"]
            state["ids"]["report-" + fmt] = artifact["id"]
            save()
        competitors = api("manager", "manager/competitors/")["items"]
        for name in [
            "DEMO — StrideLab (giả định)",
            "DEMO — UrbanFeet (giả định)",
            "DEMO — EcoRunner (giả định)",
        ]:
            if not any(x["keyword"] == name for x in competitors):
                api("manager", "manager/competitors/", {"keyword": name})
        wf("other", "save_profile", {"fullName": "Phạm Bảo An — GreenStep Demo", "avatarUrl": ""})
        evidence = {}
        denied = http.post(
            API + "leader/campaign/",
            headers={"Authorization": "Bearer " + tokens["employee"], "X-Workspace-ID": WS},
            json={"id": campaigns[1]},
        )
        evidence["employeeOtherTeamDenied"] = denied.status_code in (403, 404)
        assert evidence["employeeOtherTeamDenied"]
        notifications = wf("employee", "notifications", {"limit": 20})["items"]
        if notifications:
            wf("employee", "read_notification", {"id": notifications[0]["id"]})
        template = {
            "headline": "GreenStep — nội dung kiểm thử xuyên suốt",
            "hook": "Đồng hành mỗi ngày",
            "body": "DEMO synthetic. Điều kiện áp dụng: dùng cho trình bày đồ án.",
            "cta": "Khám phá",
            "channel": "Meta",
            "source": "manual",
        }
        flow_id = once(
            "e2e-review",
            lambda: wf(
                "employee",
                "submit",
                {
                    "campaignId": campaigns[0],
                    "kind": "ad_content",
                    "title": "DEMO — Vòng Employee sửa và Leader duyệt",
                    "payload": template,
                    "requestId": rid("e2e-review"),
                    "submit": False,
                },
            ),
        )
        decide("employee", flow_id, "submit", "e2e-submit")
        decide("leader", flow_id, "revision", "e2e-revision")
        if not state.get("done", {}).get("e2e-resubmit"):
            p = wf("employee", "proposal", {"id": flow_id})
            revised = wf(
                "employee",
                "revise",
                {
                    "id": flow_id,
                    "payload": {**template, "headline": "GreenStep — tiêu đề đã sửa theo phản hồi"},
                    "expectedVersion": p["version"],
                    "note": "DEMO: làm rõ thông điệp theo yêu cầu Leader.",
                },
            )
            wf(
                "employee",
                "decide",
                {
                    "id": flow_id,
                    "decision": "submit",
                    "expectedVersion": revised["version"],
                    "requestId": rid("e2e-resubmit"),
                },
            )
            state.setdefault("done", {})["e2e-resubmit"] = True
            save()
        decide("leader", flow_id, "approve", "e2e-approve")
        evidence["reviewCycleApproved"] = (
            wf("employee", "proposal", {"id": flow_id})["status"] == "approved"
        )
        rules = api("employee", "employee/brand-safety-rules/")
        checked = api(
            "employee",
            "employee/brand-safety/",
            {
                "fields": {k: template[k] for k in ["hook", "headline", "body", "cta"]},
                "expectedVersion": rules["version"],
            },
        )
        evidence["brandSafetyRealRules"] = checked["status"] == "no_findings"
        (ROOT / "docs/UI/audits/2026-11-23/greenstep-workflow-evidence.json").write_text(
            json.dumps(evidence, indent=2), encoding="utf-8"
        )
        inventory = {
            "workspaceId": WS,
            "businessTeamIds": team_ids,
            "campaigns": wf("manager", "campaigns", {"limit": 100}),
            "tasks": api("manager", "employee/list/", {"limit": 100}),
            "proposals": wf("manager", "proposals", {"limit": 100}),
            "reports": api("manager", "manager/reports/"),
            "competitors": api("manager", "manager/competitors/"),
            "employeeOwn": wf("employee", "proposals", {"mine": True, "limit": 100}),
            "otherOwn": wf("other", "proposals", {"mine": True, "limit": 100}),
        }
        dest = ROOT / "docs/UI/audits/2026-11-23/greenstep-inventory.json"
        dest.write_text(json.dumps(inventory, ensure_ascii=False, indent=2), encoding="utf-8")
        print("Scoped GreenStep expansion completed; credential values withheld.")
    finally:
        for token in tokens.values():
            http.post(
                URL + "/auth/v1/logout?scope=local",
                headers={"apikey": public, "Authorization": "Bearer " + token},
            )
        http.close()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(
            "Expansion stopped: "
            + (str(exc) if isinstance(exc, RuntimeError) else type(exc).__name__)
        )
        raise SystemExit(1) from None
