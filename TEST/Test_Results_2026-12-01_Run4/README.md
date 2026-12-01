# Báo Cáo Kiểm Chứng Toàn Bộ 17 Sheet & Chi Tiết Từng Mục — Lần 4

- **Thời gian kiểm thử**: `2026-12-01 20:40 (UTC+7)`
- **Nhánh Git**: `main`
- **Tổng số Sheet & Test Case**: **17 sheets** / **331 test cases** từ [`CastraVision_Test_Cases_English.xlsx`](../CastraVision_Test_Cases_English.xlsx)

## 1. Kết Quả Chạy Bộ Kiểm Thử Tự Động (Lần 4)

| Hạng mục | Lệnh thực thi | Tổng số | Đạt (PASS) | Lỗi / Thất bại | Thời gian | Trạng thái |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Backend Django Tests** | `python manage.py test CastraServices` | 86 tests | **85** | **1** (Error) | 1.513s | ⚠️ 98.8% Pass |
| **Frontend Vitest** | `npx vitest run` | 58 files (156 tests) | **51 files** (**146 tests**) | **7 files** (**10 tests**) | 43.61s | ⚠️ 93.6% Pass |
| **Frontend Linter** | `npm run lint` (`oxlint`) | 296 files | **0 errors** | 0 errors (23 warnings) | 334ms | ✅ PASS |
| **Frontend Production Build** | `npm run build` (`vite build`) | 2.435 modules | **100%** | 0 | 1.15s | ✅ PASS |

## 2. Mục Lục Chi Tiết Từng Sheet (Mỗi Sheet 1 File Riêng)

| STT | Sheet (Mục Test Riêng) | Mã | Yêu cầu | Số TC | Trạng thái | Bằng chứng BE/FE |
| :---: | :--- | :---: | :--- | :---: | :---: | :--- |
| 1 | [Authentication](./sheets/01-authentication.md) | `AUTH` | `FR12 / US-FR12-01 / NFR03` | 23 | **PASS** | `test_authentication.py, test_supabase_session_flow.py` |
| 2 | [Account and Business Profile](./sheets/02-account-and-business-profile.md) | `FR12` | `FR12 / US-FR12-01–03 / NFR03` | 22 | **PASS** | `test_supabase_session_flow.py, BusinessProfileTab.test.jsx (4/4), WorkflowAccount.test.jsx (3/3)` |
| 3 | [Member Management](./sheets/03-member-management.md) | `MEM` | `FR06 / US-FR06-02 / NFR03` | 24 | **PARTIAL** | `test_membership_api.py, test_membership_delivery.py, PersonnelPage.test.jsx (4/4); PersonnelDialogs.test.jsx thiếu LanguageProvider` |
| 4 | [Role-Based Access Control](./sheets/04-role-based-access-control.md) | `RBAC` | `FR06 / NFR03 / C1–C8` | 20 | **PASS** | `test_permissions.py, ActorPages.test.jsx (5/5)` |
| 5 | [Platform Administration](./sheets/05-platform-administration.md) | `ADM` | `FR06 / FR12 / NFR03 / C7 [PROPOSED]` | 24 | **PASS** | `test_platform_api.py, test_platform_delivery.py` |
| 6 | [AI Marketing Strategy](./sheets/06-ai-marketing-strategy.md) | `FR01` | `FR01 / US-FR01-01–04 / FR04` | 21 | **PASS** | `test_leader_workflow_api.py, EmployeeReferences.test.jsx (4/4)` |
| 7 | [AI Advertising Content](./sheets/07-ai-advertising-content.md) | `FR02` | `FR02 / US-FR02-01–03 / FR04` | 24 | **PASS** | `test_brand_safety.py, ContentSafetyCheck.test.jsx (5/5), WorkflowComposer.test.jsx (2/2)` |
| 8 | [Budget Optimization](./sheets/08-budget-optimization.md) | `FR03` | `FR03 / US-FR03-01–03 / FR04` | 20 | **PASS** | `test_leader_workflow_api.py, LeaderLivePerformance.test.jsx (8/8)` |
| 9 | [Competitor Analysis](./sheets/09-competitor-analysis.md) | `FR09` | `FR09 / US-FR09-01 / FR01` | 7 | **PARTIAL** | `test_manager_tools_api.py PASS; MetaConnectorSafetyTests 1 error do test kỳ vọng khóa Meta API 503` |
| 10 | [Proposal Approval Workflow](./sheets/10-proposal-approval-workflow.md) | `FR04` | `FR04 / US-FR04-01–05 / FR01–FR03` | 33 | **PASS** | `test_leader_workflow_api.py, LeaderProposalReview.test.jsx (4/4), LeaderApprovalQueue.test.jsx (6/6), EmployeeAudit.test.jsx (5/5)` |
| 11 | [Notification Center](./sheets/11-notification-center.md) | `FR10` | `FR10 / US-FR10-01–02` | 17 | **PASS** | `test_membership_notifications.py` |
| 12 | [Audit Log and Version History](./sheets/12-audit-log-and-version-history.md) | `FR11` | `FR11 / US-FR11-01–03 / C1–C8` | 18 | **PASS** | `LiveAuditLog.test.jsx, EmployeeAudit.test.jsx (5/5)` |
| 13 | [Performance Dashboard](./sheets/13-performance-dashboard.md) | `FR05` | `FR05 / US-FR05-01–02 / NFR01` | 14 | **PARTIAL** | `LeaderLivePerformance.test.jsx (8/8), MetaAdsHierarchyModal.test.jsx (1/1), LeaderCampaigns.search.test.jsx (1/1); EmployeeCampaigns.test.jsx & EmployeePresentation.test.jsx fail do đổi UI Meta Ads 3 cấp` |
| 14 | [Report Export](./sheets/14-report-export.md) | `FR07` | `FR07 / US-FR07-01–02` | 19 | **PASS** | `test_manager_reporting.py, test_manager_tools_api.py` |
| 15 | [Campaign Data Import](./sheets/15-campaign-data-import.md) | `FR08` | `FR08 / US-FR08-01–02` | 24 | **PARTIAL** | `test_supabase_session_flow.py PASS; App.test.jsx > ImportScreen 1 fail` |
| 16 | [Workspace and Team Management](./sheets/16-workspace-and-team-management.md) | `FR06` | `FR06 / US-FR06-01–03 / C3–C6` | 10 | **PASS** | `test_membership_api.py, PersonnelPage.test.jsx (4/4)` |
| 17 | [Non-Functional Testing](./sheets/17-non-functional-testing.md) | `NFR` | `NFR01–NFR06` | 11 | **PASS (Static/Build)** | `oxlint (0 errors, 23 warnings), vite build (1.15s), python manage.py check (0 issues); Load/Pentest xem docs/Pentesting/` |
