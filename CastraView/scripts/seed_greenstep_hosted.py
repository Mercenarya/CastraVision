"""Explicitly authorized hosted demo; no schema changes, emails or env-file reads.

Passwords remain in a private file outside Git. Business mutations use real user
JWTs through production Django endpoints/RPCs, never service-role CRUD.
"""

import argparse
import json
import os
import re
import secrets
import subprocess
import sys
import time
from pathlib import Path
from uuid import uuid4

import httpx

ROOT = Path(__file__).resolve().parents[2]
REF = "oviqgptccjjdaaqxabwv"
URL = f"https://{REF}.supabase.co"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--confirm-project", required=True, choices=[REF])
    parser.add_argument("--state-file", type=Path, required=True)
    parser.add_argument("--operator-credentials", type=Path, required=True)
    args = parser.parse_args()
    state_path = args.state_file.resolve()
    if state_path.is_relative_to(ROOT.parents[1]) or state_path.name.startswith(".env"):
        raise SystemExit("Credential state must stay outside the repository.")
    state = (
        json.loads(state_path.read_text(encoding="utf-8"))
        if state_path.exists()
        else {
            "project": REF,
            "company": "GreenStep Việt Nam — Demo",
            "accounts": {},
            "requests": {},
        }
    )
    if state.get("project") != REF:
        raise SystemExit("Saved state project mismatch.")

    def save():
        state_path.parent.mkdir(parents=True, exist_ok=True)
        state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")

    def request_id(name):
        if name not in state["requests"]:
            state["requests"][name] = str(uuid4())
            save()
        return state["requests"][name]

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
        timeout=60,
    )
    keys = json.loads(raw.stdout)
    public = next(x["api_key"] for x in keys if x.get("type") == "publishable")
    service = next(x["api_key"] for x in keys if x.get("name") == "service_role")
    os.environ.update(
        PYTHON_DOTENV_DISABLED="1",
        DJANGO_SETTINGS_MODULE="CastraVision.settings",
        SUPABASE_URL=URL,
        SUPABASE_PUBLISHABLE_KEY=public,
        SUPABASE_ANON_KEY=public,
        SUPABASE_SERVICE_ROLE_KEY="",
        SUPABASE_SECRET_KEY="",
        DATABASE_URL="sqlite:///:memory:",
        OPENAI_API_KEY="",
        ALLOWED_HOSTS="testserver,localhost,127.0.0.1",
    )
    sys.path.insert(0, str(ROOT))
    import django

    django.setup()
    from django.test import Client

    client = Client()
    http = httpx.Client(timeout=35, transport=httpx.HTTPTransport(retries=1))
    tokens = {}
    checks = []

    def require(response, label, statuses=(200, 201)):
        if response.status_code not in statuses:
            code = response.json().get("error", {})
            code = code.get("code", "unknown") if isinstance(code, dict) else "unknown"
            raise RuntimeError(f"{label}: HTTP {response.status_code}, code {code}")
        return response.json() if response.content else {}

    def auth_headers(label):
        return {"apikey": public, "Authorization": "Bearer " + tokens[label]}

    def login(label, email, password):
        result = require(
            http.post(
                URL + "/auth/v1/token?grant_type=password",
                headers={"apikey": public},
                json={"email": email, "password": password},
            ),
            label + " login",
        )
        tokens[label] = result["access_token"]
        return result["user"]["id"]

    def api(label, path, method="get", data=None, scoped=True):
        headers = {"HTTP_AUTHORIZATION": "Bearer " + tokens[label]}
        if scoped:
            headers["HTTP_X_WORKSPACE_ID"] = state["workspaceId"]
        if method == "get":
            return client.get("/api/" + path, **headers)
        return getattr(client, method)(
            "/api/" + path, data=json.dumps(data or {}), content_type="application/json", **headers
        )

    def rpc(label, name, data):
        return require(
            http.post(URL + "/rest/v1/rpc/" + name, headers=auth_headers(label), json=data), name
        )

    def check(name, condition):
        checks.append({"case": name, "pass": bool(condition)})
        if not condition:
            raise RuntimeError("Verification failed: " + name)

    try:
        pairs = dict(
            re.findall(
                r"Email: ([^\r\n]+)\r?\nPassword: ([^\r\n]+)",
                args.operator_credentials.read_text(encoding="utf-8"),
            )
        )
        operator_email = "systemadmin.demo@castravision.test"
        login("system", operator_email, pairs[operator_email])
        for _ in range(15):
            verified = api("system", "auth/session/", scoped=False)
            if verified.status_code != 401:
                break
            time.sleep(1)
        check(
            "Operator verified System Admin",
            require(verified, "operator context")["platform_role"] == "system_admin",
        )

        for label, role, name in [
            ("manager", "Marketing Manager", "Nguyễn Minh Anh — GreenStep"),
            ("leader", "Leader", "Trần Hoàng Nam — GreenStep"),
            ("employee", "Employee", "Lê Thu Hà — GreenStep"),
        ]:
            account = state["accounts"].setdefault(
                label,
                {
                    "email": f"greenstep.{label}.20261121@castravision.test",
                    "password": secrets.token_urlsafe(22) + "aA1!",
                    "role": role,
                    "name": name,
                },
            )
            save()
            if not account.get("id"):
                created = require(
                    http.post(
                        URL + "/auth/v1/admin/users",
                        headers={"apikey": service, "Authorization": "Bearer " + service},
                        json={
                            "email": account["email"],
                            "password": secrets.token_urlsafe(30) + "aA1!",
                            "email_confirm": True,
                            "user_metadata": {"full_name": name},
                        },
                    ),
                    "Create dedicated " + label,
                )
                account["id"] = created["id"]
                save()
                # Only these newly created demo users are provisioned. The Auth
                # password trigger records genuine setup; no onboarding bypass.
                require(
                    http.put(
                        URL + "/auth/v1/admin/users/" + account["id"],
                        headers={"apikey": service, "Authorization": "Bearer " + service},
                        json={"password": account["password"]},
                    ),
                    "Set demo password " + label,
                )
            check(
                label + " real password login",
                login(label, account["email"], account["password"]) == account["id"],
            )
            require(
                http.post(
                    URL + "/rest/v1/profiles",
                    headers={
                        **auth_headers(label),
                        "Prefer": "resolution=merge-duplicates,return=representation",
                    },
                    json={"id": account["id"], "full_name": name},
                ),
                "Own public profile " + label,
            )

        if not state.get("workspaceId"):
            company = require(
                api(
                    "system",
                    "platform/companies/",
                    "post",
                    {
                        "requestId": request_id("company"),
                        "name": state["company"],
                        "slug": "greenstep-demo-20261121",
                        "accountEmail": state["accounts"]["manager"]["email"],
                        "legalEntity": "Doanh nghiệp minh họa GreenStep Việt Nam",
                        "domain": "",
                        "notes": (
                            "Dữ liệu demo đồ án; không phải doanh nghiệp hoặc hiệu suất thực tế."
                        ),
                        "status": "Active",
                    },
                    scoped=False,
                ),
                "Create GreenStep company",
            )
            state.update(workspaceId=company["id"], managerInvitationId=company["invitation"]["id"])
            save()
        require(
            api(
                "manager",
                "onboarding/manager-invitations/" + state["managerInvitationId"] + "/accept/",
                "post",
                {},
                scoped=False,
            ),
            "Accept MM demo invitation",
        )
        for label, role in [("leader", "manager"), ("employee", "member")]:
            context = require(api(label, "auth/session/", scoped=False), label + " context")
            if not any(m["workspace_id"] == state["workspaceId"] for m in context["memberships"]):
                invite = rpc(
                    "manager",
                    "membership_invite",
                    {
                        "p_workspace_id": state["workspaceId"],
                        "p_email": state["accounts"][label]["email"],
                        "p_role": role,
                    },
                )
                rpc(label, "membership_accept_invitation", {"p_invitation_id": invite["id"]})

        if not state.get("teamId"):
            team = require(
                api("manager", "workspace/teams/", "post", {"name": "Nội dung & Sáng tạo"}),
                "Create Team",
            )
            state["teamId"] = team["id"]
            save()
        for label, role in [("manager", "admin"), ("leader", "manager"), ("employee", "member")]:
            # MM scope is company-wide; this endpoint must never grant admin.
            if label != "manager":
                require(
                    api(
                        "manager",
                        "workspace/members/" + state["accounts"][label]["id"] + "/",
                        "patch",
                        {"role": role, "teamIds": [state["teamId"]]},
                    ),
                    "Assign demo Team " + label,
                )
            session = require(
                api(label, "auth/session/", scoped=False), "Verified context " + label
            )
            check(
                label + " verified company role",
                any(
                    m["workspace_id"] == state["workspaceId"] and m["role"] == role
                    for m in session["memberships"]
                ),
            )

        require(
            api(
                "manager",
                "business-profile/",
                "put",
                {
                    "business_name": state["company"],
                    "industry": "Retail",
                    "business_size": "Small",
                    "target_customers": (
                        "Người đi làm 22–35 tuổi quan tâm giày thể thao và tiêu dùng bền vững."
                    ),
                    "product_service": (
                        "Giày GreenStep Eco — sản phẩm giả định dùng cho demo đồ án."
                    ),
                    "primary_goal": (
                        "Giới thiệu sản phẩm và thu hút khách hàng tìm hiểu bộ sưu tập."
                    ),
                    "preferred_channels": ["Meta", "Google Ads"],
                    "monthly_budget": 75000000,
                    "currency": "VND",
                },
            ),
            "Business profile",
        )
        rules = require(api("manager", "employee/brand-safety-rules/"), "Read rules")
        require(
            api(
                "manager",
                "employee/brand-safety-rules/",
                "patch",
                {
                    "expectedVersion": rules["version"],
                    "rules": {
                        "schemaVersion": 1,
                        "bannedTerms": ["chữa khỏi hoàn toàn"],
                        "requiredTerms": ["Điều kiện áp dụng"],
                        "warnAbsoluteClaims": True,
                        "warnPersonalData": True,
                    },
                },
            ),
            "Save brand rules",
        )

        def workflow(label, command, data=None):
            return require(api(label, "leader/" + command + "/", "post", data or {}), command)

        if not state.get("campaignId"):
            campaign = workflow(
                "leader",
                "create_campaign",
                {
                    "teamId": state["teamId"],
                    "name": "Ra mắt giày GreenStep Eco — Demo",
                    "budget": 75000000,
                    "currency": "VND",
                    "channels": ["Meta", "Google Ads"],
                    "requestId": request_id("campaign"),
                },
            )
            state["campaignId"] = campaign["id"]
            save()
        for label, title, submit in [
            ("draft", "GreenStep Eco — Bản nháp để trình bày", False),
            ("pending", "GreenStep Eco — Nội dung chờ Leader duyệt", True),
        ]:
            if label + "ProposalId" not in state:
                proposal = workflow(
                    "employee",
                    "submit",
                    {
                        "campaignId": state["campaignId"],
                        "kind": "ad_content",
                        "title": title,
                        "requestId": request_id(label + "Proposal"),
                        "submit": submit,
                        "payload": {
                            "hook": "Bước nhẹ mỗi ngày, chọn phong cách của bạn.",
                            "headline": "Khám phá GreenStep Eco",
                            "body": (
                                "Thiết kế linh hoạt cho nhịp sống thành thị. "
                                "Khám phá bộ sưu tập GreenStep Eco. Điều kiện áp dụng: "
                                "thông tin minh họa cho đồ án, không phải quảng cáo đang phát hành."
                            ),
                            "cta": "Khám phá bộ sưu tập",
                            "channel": "Meta",
                            "source": "manual",
                        },
                    },
                )
                state[label + "ProposalId"] = proposal["id"]
                save()
            proposal = workflow("employee", "proposal", {"id": state[label + "ProposalId"]})
            check(
                label + " proposal persisted",
                proposal["status"] == ("pending" if submit else "draft"),
            )
            task_key = label + "TaskId"
            if task_key not in state:
                task = require(
                    api(
                        "leader",
                        "employee/create/",
                        "post",
                        {
                            "campaignId": state["campaignId"],
                            "assigneeId": state["accounts"]["employee"]["id"],
                            "title": "Soạn nội dung GreenStep Eco"
                            if label == "draft"
                            else "Hoàn thiện nội dung gửi Leader",
                            "description": (
                                "Dữ liệu demo: kiểm tra Brand Safety, "
                                "liên kết đề xuất và cập nhật tiến độ."
                            ),
                            "dueAt": "2026-11-28T10:00:00+07:00",
                            "requestId": request_id(label + "Task"),
                        },
                    ),
                    "Assign task",
                )
                state[task_key] = task["id"]
                save()
            task = require(
                api("employee", "employee/task/", "post", {"id": state[task_key]}),
                "Read assigned task",
            )
            if task.get("proposal_id") != state[label + "ProposalId"]:
                task = require(
                    api(
                        "employee",
                        "employee/update/",
                        "post",
                        {
                            "id": task["id"],
                            "status": "in_progress" if label == "draft" else "completed",
                            "expectedVersion": task["version"],
                            "proposalId": state[label + "ProposalId"],
                        },
                    ),
                    "Link own proposal",
                )
            check(label + " task linked", task["proposal_id"] == state[label + "ProposalId"])
        check(
            "Leader sees pending demo",
            any(
                x["id"] == state["pendingProposalId"]
                for x in workflow("leader", "proposals", {"status": "pending"})["items"]
            ),
        )
        check(
            "Employee cannot access platform",
            api("employee", "platform/companies/", scoped=False).status_code == 403,
        )
        check(
            "Employee cannot assign tasks",
            api("employee", "employee/create/", "post", {}).status_code == 403,
        )
        scoped = http.get(
            URL + "/rest/v1/business_profiles",
            headers=auth_headers("system"),
            params={"workspace_id": "eq." + state["workspaceId"], "select": "workspace_id"},
        )
        check(
            "System Admin cannot read company profile",
            scoped.status_code == 200 and scoped.json() == [],
        )
        state["checks"] = checks
        state["ready"] = True
        save()
        print(
            json.dumps(
                {
                    "ready": True,
                    "company": state["company"],
                    "workspaceId": state["workspaceId"],
                    "checksPassed": len(checks),
                    "accounts": [
                        {"role": x["role"], "email": x["email"]} for x in state["accounts"].values()
                    ],
                    "privateCredentialFile": str(state_path),
                },
                ensure_ascii=False,
            )
        )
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
            "Demo setup stopped: "
            + (str(exc) if isinstance(exc, RuntimeError) else type(exc).__name__)
        )
        raise SystemExit(1) from None
