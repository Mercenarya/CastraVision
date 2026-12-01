# 16. Workspace and Team Management (`FR06`)

- **Mã Module**: `FR06`
- **Yêu cầu liên kết**: `FR06 / US-FR06-01–03 / C3–C6`
- **Tổng số Test Case trong Sheet**: **10**
- **Trạng thái kiểm chứng (Lần 4)**: **PASS**
- **Bằng chứng tự động (BE/FE)**: `test_membership_api.py, PersonnelPage.test.jsx (4/4)`

## Danh Sách Chi Tiết Test Cases

| STT | Test Case ID | Req ID | Mô tả Test Case | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu đầu vào | Kết quả kỳ vọng | Trạng thái kiểm chứng |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `TC_FR06_001` | FR06 US-FR06-01 | Create Workspace with Default Team [P1-Critical] | New registered user; no Workspace. | 1. Submit Workspace creation. 2. Inspect membership and Teams. | Name=QA Acme; domain=acme.example.test; identifier=qa-acme | Active Workspace created; creator is Marketing Manager; exactly one Default Team belongs to Workspace. | PASS |
| 2 | `TC_FR06_002` | FR06 US-FR06-01 | Reject duplicate Workspace identifier [P2-High] | Existing identifier qa-acme; separate registered user. | 1. Attempt Workspace creation using same identifier. | identifier=qa-acme | Duplicate identifier error; no second Workspace or membership created. | PASS |
| 3 | `TC_FR06_003` | FR06 US-FR06-01 | Create additional marketing Teams [P1-Critical] | Marketing Manager; active Workspace with Default Team. | 1. Create two Teams with distinct names. 2. Inspect list and audit. | QA Growth; QA Social | Both Teams belong to current Workspace; Default Team remains; creation is audited. | PASS |
| 4 | `TC_FR06_004` | FR06 US-FR06-01 [PROPOSED] | Rename Team without changing membership [P2-High] | Marketing Manager; Team A has members [PROPOSED]. | 1. Rename Team A. 2. Reload. 3. Inspect memberships and audit. | New name=QA Growth | Team name changes; ID, members and historical data remain; before/after audit is recorded. | PASS |
| 5 | `TC_FR06_005` | FR06 US-FR06-01 [PROPOSED] | Archive Team without deleting history [P2-High] | Marketing Manager; additional Team has historical data and no active dependencies [PROPOSED]. | 1. Archive Team. 2. Attempt new work. 3. Inspect historical records/audit. | Team A | Archived Team is unavailable for new work; history remains; action is audited. | PASS |
| 6 | `TC_FR06_006` | FR06 US-FR06-02 | Assign Leader and Employee to a Team [P1-Critical] | Marketing Manager; Teams A/B; member accounts L and E. | 1. Assign both members to Team A with roles. 2. Inspect memberships and review scope. | L=Leader A; E=Employee A | Membership roles/Team IDs are correct; Leader receives A queue and cannot manage Team B. | PASS |
| 7 | `TC_FR06_007` | FR06 US-FR06-01 | Deny Team management to Leader and Employee [P1-Critical] | Leader and Employee A; Team B exists. | 1. As each role, attempt create, rename, archive and member assignment via API. | Team B; name=Unauthorized | All unauthorized mutations are denied; Teams and memberships remain unchanged. | PASS |
| 8 | `TC_FR06_008` | FR06 US-FR06-01 | Maintain independent roles across Workspaces [P1-Critical] | User U is Manager in A and invited Employee in B. | 1. Switch between A and B. 2. Inspect permissions. 3. Try Manager action in B. | A=Marketing Manager; B=Employee | Role changes with Workspace context; Manager rights in A do not grant Manager rights in B. | PASS |
| 9 | `TC_FR06_009` | FR06 US-FR06-03 | Verify default governance policies [P1-Critical] | New active Workspace; Marketing Manager and Employee. | 1. Inspect governance settings. 2. Try Employee draft and import actions. | Threshold=20%; drafting ON; import OFF | Default threshold is 20%; Employee drafting allowed; data import denied until enabled. | PASS |
| 10 | `TC_FR06_010` | FR06 | Use Marketing Manager as fallback Team approver [P1-Critical] | Active Default Team has no Leader; Employee owns Draft. | 1. Submit content for approval. 2. Inspect reviewer queue and notification. | Content=QA-01; no Leader | Marketing Manager receives Pending proposal and notification; Employee has no approval permission. | PASS |
