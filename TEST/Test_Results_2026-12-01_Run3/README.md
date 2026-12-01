# Báo Cáo Kiểm Chứng Toàn Bộ 17 Sheet & Kết Quả Test — Lần 3

- **Thời gian kiểm thử**: `2026-12-01 20:38 (UTC+7)`
- **Nhánh Git**: `main`
- **Tài liệu nguồn**: [`TEST/CastraVision_Test_Cases_English.xlsx`](../CastraVision_Test_Cases_English.xlsx) (17 sheet nghiệp vụ & phi chức năng, tổng **331 test cases**)

---

## 1. Tổng Quan Kết Quả Thực Thi (Lần 3)

| Hạng mục | Lệnh thực thi | Tổng số | Đạt (PASS) | Lỗi / Thất bại | Thời gian | Trạng thái |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Backend Django Tests** | `python manage.py test CastraServices` | 86 tests | **85** | **1** (Error) | 1.402s | ⚠️ 98.8% Pass |
| **Frontend Vitest** | `npx vitest run` | 58 files (156 tests) | **51 files** (**146 tests**) | **7 files** (**10 tests**) | 35.71s | ⚠️ 93.6% Pass |
| **Frontend Linter** | `npm run lint` (`oxlint`) | 296 files | **0 errors** | 0 errors (23 warnings) | 335ms | ✅ PASS |
| **Frontend Production Build** | `npm run build` (`vite build`) | 2.435 modules | **100%** | 0 | 1.19s | ✅ PASS |

---

## 2. Bảng Đối Chiếu Kiểm Chứng Toàn Bộ 17 Sheet (331 Test Cases)

| STT | Sheet trong Excel | Mã | Yêu cầu liên kết | Số TC | Kiểm thử tự động tương ứng (BE & FE) | Kết quả kiểm chứng |
| :---: | :--- | :---: | :--- | :---: | :--- | :--- |
| 1 | `Authentication` | `AUTH` | `FR12 / US-FR12-01 / NFR03` | 23 | `test_authentication.py`, `test_supabase_session_flow.py` | ✅ PASS |
| 2 | `Account and Business Profile` | `FR12` | `FR12 / US-FR12-01–03 / NFR03` | 22 | `test_supabase_session_flow.py`, `BusinessProfileTab.test.jsx` (4/4), `WorkflowAccount.test.jsx` (3/3) | ✅ PASS |
| 3 | `Member Management` | `MEM` | `FR06 / US-FR06-02 / NFR03` | 24 | `test_membership_api.py`, `test_membership_delivery.py`, `PersonnelPage.test.jsx` (4/4) | ⚠️ Partial (`PersonnelDialogs.test.jsx` thiếu `LanguageProvider`) |
| 4 | `Role-Based Access Control` | `RBAC` | `FR06 / NFR03 / C1–C8` | 20 | `test_permissions.py`, `ActorPages.test.jsx` (5/5) | ✅ PASS |
| 5 | `Platform Administration` | `ADM` | `FR06 / FR12 / NFR03 / C7` | 24 | `test_platform_api.py`, `test_platform_delivery.py` | ✅ PASS |
| 6 | `AI Marketing Strategy` | `FR01` | `FR01 / US-FR01-01–04 / FR04` | 21 | `test_leader_workflow_api.py`, `EmployeeReferences.test.jsx` (4/4) | ✅ PASS |
| 7 | `AI Advertising Content` | `FR02` | `FR02 / US-FR02-01–03 / FR04` | 24 | `test_brand_safety.py`, `ContentSafetyCheck.test.jsx` (5/5), `WorkflowComposer.test.jsx` (2/2) | ✅ PASS |
| 8 | `Budget Optimization` | `FR03` | `FR03 / US-FR03-01–03 / FR04` | 20 | `test_leader_workflow_api.py`, `LeaderLivePerformance.test.jsx` (8/8) | ✅ PASS |
| 9 | `Competitor Analysis` | `FR09` | `FR09 / US-FR09-01 / FR01` | 7 | `test_manager_tools_api.py`, `test_competitor_research.py` | ⚠️ 1 Error (`MetaConnectorSafetyTests` kỳ vọng khóa Meta API 503) |
| 10 | `Proposal Approval Workflow` | `FR04` | `FR04 / US-FR04-01–05 / FR01–FR03` | 33 | `test_leader_workflow_api.py`, `LeaderProposalReview.test.jsx` (4/4), `LeaderApprovalQueue.test.jsx` (6/6), `EmployeeAudit.test.jsx` (5/5) | ✅ PASS |
| 11 | `Notification Center` | `FR10` | `FR10 / US-FR10-01–02` | 17 | `test_membership_notifications.py` | ✅ PASS |
| 12 | `Audit Log and Version History` | `FR11` | `FR11 / US-FR11-01–03 / C1–C8` | 18 | `LiveAuditLog.test.jsx`, `EmployeeAudit.test.jsx` (5/5) | ✅ PASS |
| 13 | `Performance Dashboard` | `FR05` | `FR05 / US-FR05-01–02 / NFR01` | 14 | `LeaderLivePerformance.test.jsx` (8/8), `leaderDailyPerformance.test.js` (5/5), `MetaAdsHierarchyModal.test.jsx` (1/1), `LeaderCampaigns.search.test.jsx` (1/1) | ⚠️ Partial (`EmployeeCampaigns.test.jsx` & `EmployeePresentation.test.jsx` do đổi UI Meta Ads) |
| 14 | `Report Export` | `FR07` | `FR07 / US-FR07-01–02` | 19 | `test_manager_reporting.py`, `test_manager_tools_api.py` | ✅ PASS |
| 15 | `Campaign Data Import` | `FR08` | `FR08 / US-FR08-01–02` | 24 | `test_supabase_session_flow.py` (CSV upload), `App.test.jsx` (`ImportScreen`) | ⚠️ Partial (`App.test.jsx > ImportScreen` 1 fail) |
| 16 | `Workspace and Team Management` | `FR06` | `FR06 / US-FR06-01–03 / C3–C6` | 10 | `test_membership_api.py`, `PersonnelPage.test.jsx` (4/4) | ✅ PASS |
| 17 | `Non-Functional Testing` | `NFR` | `NFR01–NFR06` | 11 | `oxlint` (0 errors), `vite build` (1.19s), `python manage.py check` (0 issues) | ✅ Build & Static Checks PASS *(Load/Pentest cần chạy theo bộ kịch bản `docs/Pentesting/`)* |

---

## 3. Tổng Kết Chi Tiết Lỗi Cần Lưu Ý

1. **Backend (1/86 error)**: `MetaConnectorSafetyTests.test_unscoped_connector_never_reads_credentials_or_returns_fake_live_success` trong `CastraServices/test_competitor_research.py` — do test kỳ vọng khóa Meta API (`503`), còn bản chính thức giữ luồng Meta Ads API chạy trực tiếp.
2. **Frontend (7/58 files, 10/156 tests fail)**: Chủ yếu đến từ `EmployeeCampaigns.test.jsx` (2 fail do UI đã nâng cấp lên Meta Ads 3 cấp), `PersonnelDialogs.test.jsx` (thiếu `<LanguageProvider>`), `EmployeePresentation.test.jsx` (1 fail) và `App.test.jsx` (`ImportScreen`, 1 fail).

