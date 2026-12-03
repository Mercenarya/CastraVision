# Báo Cáo Nghiệm Thu Trực Quan (Final Visual Acceptance Report)
## Tính Năng Chuyển Đổi Ngôn Ngữ Toàn Cầu (Global i18n) – CastraVision

> **Mã kiểm thử:** QA-VISUAL-ACCEPTANCE-I18N-FINAL  
> **Tài liệu đối chiếu:** [docs/language_switcher_full_coverage_report.md](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/language_switcher_full_coverage_report.md) & [docs/language_switcher_qa_audit_report.md](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/language_switcher_qa_audit_report.md)  
> **Phạm vi kiểm thử:** Toàn bộ 4 vai trò người dùng (`System Admin`, `Marketing Manager`, `Leader`, `Employee`) trên toàn bộ 33 mục tiêu trang ứng dụng.  
> **Thời gian thực hiện:** 18/11/2026  
> **Phương pháp kiểm thử:** Khởi chạy môi trường thực tế (`http://localhost:5173`), điều khiển trực tiếp qua Chrome DevTools Protocol (CDP), kích hoạt chuyển đổi ngôn ngữ hai chiều (EN ➔ VI ➔ EN) thông qua Avatar Dropdown Submenu, thu thập ảnh chụp màn hình thực tế và kiểm tra console log / runtime exception.  
> **Trạng thái nghiệm thu cuối cùng:** **REJECTED (TỪ CHỐI NGHIỆM THU)**

---

## 1. Tóm Tắt Điều Hành (Executive Summary)

Đợt kiểm thử nghiệm thu trực quan độc lập (Final Visual Acceptance Test) đã được tiến hành trên toàn bộ **33 màn hình và component con** của hệ thống CastraVision theo danh mục tại báo cáo kiểm toán độ bao phủ trước đó.

### Kết quả tổng quan:
1. **Kiến trúc chuyển đổi tương tác (Interactive Language Switcher):**
   - Hoạt động ổn định trên vỏ ứng dụng (`Header`, `Sidebar`, `Avatar Dropdown Submenu`).
   - Phản hồi tức thì không cần tải lại trang (Zero reload) nhờ kiến trúc React Context (`LanguageContext`).
   - Lưu trữ trạng thái bền vững qua `localStorage` (`castravision_language`).
   - Khôi phục mượt mà hai chiều EN ➔ VI và VI ➔ EN.
2. **Lỗi nghiêm trọng cấp độ Crash runtime (Critical Runtime Crashes):**
   - **Leader Dashboard (`LeaderDashboardView.jsx`):** Ném lỗi `ReferenceError: t is not defined` tại dòng 488, khiến toàn bộ giao diện màn hình Leader bị unmount/trắng xóa trên cả tiếng Anh và tiếng Việt.
   - **Employee Dashboard (`MemberDashboardView.jsx`):** Ném lỗi `ReferenceError: t is not defined` tại dòng 230, khiến toàn bộ giao diện màn hình Employee bị unmount/trắng xóa trên cả tiếng Anh và tiếng Việt.
   - **System Admin Company Overview (`SystemAdminLayout.jsx`):** Ném lỗi `ReferenceError: setActiveTab is not defined` tại dòng 100, chặn hoàn toàn khả năng người dùng điều hướng vào màn hình xem chi tiết công ty.
3. **Hiện tượng chuỗi tĩnh chưa được dịch (Untranslated Static UI Elements):**
   - Mặc dù báo cáo trước tuyên bố "100% 33/33 trang đã dịch", việc kiểm tra trực quan thực tế phát hiện hàng loạt màn hình quản trị nòng cốt (`WorkspaceMembersScreen`, `RoleManagementScreen`, `ApprovalQueueScreen`, `AuditLogScreen`, `CreateCompanyScreen`) vẫn hiển thị hoàn toàn tiêu đề, thẻ KPI, bộ lọc dropdown, nút hành động và thông báo quy định bằng tiếng Anh.
4. **Quyết định:** Căn cứ nguyên tắc kiểm thử nghiêm ngặt không cấp phép nghiệm thu nếu tồn tại trang bị crash hoặc nội dung chính chưa được chuyển ngữ, đợt kiểm thử quyết định: **REJECTED**.

---

## 2. Danh Mục 33 Trang Được Kiểm Thử Theo Từng Vai Trò (Test Scope by Role)

Toàn bộ 33 trang được chia theo 4 vai trò người dùng và không gian làm việc chung:

```mermaid
graph TD
    A[CastraVision Platform] --> B[System Admin - 4 Targets]
    A --> C[Marketing Manager - 8 Targets]
    A --> D[Shared Workspace - 8 Targets]
    A --> E[Leader - 7 Targets]
    A --> F[Employee / Member - 6 Targets]
```

### 2.1. Phân nhóm chi tiết:
- **System Admin (4 trang):**
  1. `sa-dashboard`: Platform Overview Screen ([PlatformOverviewScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/PlatformOverviewScreen.jsx))
  2. `sa-company-mgmt`: Company Management Screen ([CompanyManagementScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CompanyManagementScreen.jsx))
  3. `sa-company-overview`: Company Overview Screen ([CompanyOverviewScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CompanyOverviewScreen.jsx))
  4. `sa-create-company`: Create Company Screen ([CreateCompanyScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CreateCompanyScreen.jsx))
- **Marketing Manager (8 trang):**
  5. `overview` / `admin`: Marketing Manager Dashboard ([MarketingManagerDashboardScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/screens/MarketingManagerDashboardScreen.jsx))
  6. `members`: Workspace Members Directory ([WorkspaceMembersScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/screens/WorkspaceMembersScreen.jsx))
  7. `roles`: Role Management & Permissions ([RoleManagementScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/screens/RoleManagementScreen.jsx))
  8. `approvals`: Proposal Approval Queue ([ApprovalQueueScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/screens/ApprovalQueueScreen.jsx))
  9. `audit`: Workspace Audit Log ([AuditLogScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/screens/AuditLogScreen.jsx))
  10. `audit-details`: Audit Log Event Details ([AuditLogDetailsScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/screens/AuditLogDetailsScreen.jsx))
  11. `invite-modal`: Invite Member Modal Dialog ([InviteMemberModal.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/screens/InviteMemberModal.jsx))
  12. `layout-header-titles`: Layout Dynamic Header Titles ([MarketingManagerLayout.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/MarketingManagerLayout.jsx))
- **Shared Workspace (8 trang):**
  13. `insights`: Competitor & Market Insights ([CompetitorInsightsPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/CompetitorInsightsPage.jsx))
  14. `budget`: Budget Optimization Engine ([BudgetOptimizationPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/BudgetOptimizationPage.jsx))
  15. `budget-review`: Recommendation Review Page ([RecommendationReviewPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/RecommendationReviewPage.jsx))
  16. `reports`: Analytics & Reports Center ([ReportsPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/ReportsPage.jsx))
  17. `profile` / `settings`: Workspace Settings & Tabs ([SettingsPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/SettingsPage.jsx) & Tabs)
  18. `import`: Campaign Import Console ([App.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/App.jsx))
  19. `strategy`: Strategy Studio Blueprint ([App.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/App.jsx))
  20. `content`: AI Content Studio Creative ([App.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/App.jsx))
- **Leader (7 trang):**
  21. `overview`: Leader Dashboard View ([LeaderDashboardView.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/ui/LeaderDashboardView.jsx))
  22. `approvals`: Leader Approval Queue ([LeaderApprovalQueue.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/LeaderApprovalQueue.jsx))
  23. `content-review-detail`: Creative Review Modal ([LeaderContentReview.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/LeaderContentReview.jsx))
  24. `budget-review-detail`: Leader Budget Allocation Review ([LeaderBudgetReview.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderBudgetReview.jsx))
  25. `assigned-campaigns`: Assigned Campaigns Management ([LeaderCampaigns.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderCampaigns.jsx))
  26. `performance`: Squad Performance Diagnostics ([LeaderPerformance.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderPerformance.jsx))
  27. `strategy`: Leader Strategy Blueprint ([LeaderStrategyStudio.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderStrategyStudio.jsx))
- **Employee / Member (6 trang):**
  28. `overview`: Member Priority Tasks Dashboard ([MemberDashboardView.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/member/ui/MemberDashboardView.jsx))
  29. `strategy`: Strategy References Guide ([MemberStrategyReferences.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/member/screens/MemberStrategyReferences.jsx))
  30. `legacy-budget`: Fallback Budget View ([ActorPages.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/actor-ui/ActorPages.jsx))
  31. `legacy-insights`: Fallback Market Intelligence ([ActorPages.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/actor-ui/ActorPages.jsx))
  32. `notifications`: Inlined Notifications Panel ([App.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/App.jsx))
  33. `emp-tasks`: Inlined Tasks Panel ([App.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/App.jsx))

---

## 3. Bảng Đánh Giá Chi Tiết & Minh Chứng Trực Quan (Pass/Fail & Screenshot Matrix)

Tất cả ảnh chụp màn hình được lưu trữ tại thư mục dự án: `docs/UI/i18n_acceptance/`.

| STT | Vai trò | Tên màn hình / Mã định danh | Ảnh chụp English (EN) | Ảnh chụp Tiếng Việt (VI) | Đánh giá | Ghi chú & Khiếm khuyết phát hiện |
|:---:|:---|:---|:---|:---|:---:|:---|
| 1 | **System Admin** | `sa-dashboard`<br>(Platform Overview) | [sa-dashboard_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-dashboard_en.png) | [sa-dashboard_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-dashboard_vi.png) | **PASS** | Chuyển ngữ đầy đủ tiêu đề, mô tả, thẻ KPI, bảng danh bạ công ty, nút hành động. |
| 2 | **System Admin** | `sa-company-mgmt`<br>(Company Management) | [sa-company-mgmt_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-company-mgmt_en.png) | [sa-company-mgmt_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-company-mgmt_vi.png) | **PASS** | Chuyển đổi chính xác tiêu đề, bộ lọc tìm kiếm, bảng danh sách công ty. |
| 3 | **System Admin** | `sa-company-overview`<br>(Company Overview) | [sa-company-overview_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-company-overview_en.png) | [sa-company-overview_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-company-overview_vi.png) | **FAIL** | **Lỗi điều hướng:** Bấm "View Overview →" gây lỗi `ReferenceError: setActiveTab is not defined` tại `SystemAdminLayout.jsx:100`. |
| 4 | **System Admin** | `sa-create-company`<br>(Create Company) | [sa-create-company_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-create-company_en.png) | [sa-create-company_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa-create-company_vi.png) | **FAIL** | **Nhiều chuỗi chưa dịch:** Header "Create Company Account", nhãn "Organization Details", các field label "COMPANY NAME", "COMPANY ACCOUNT EMAIL", "AUTHORIZED BUSINESS DOMAIN", "ORGANIZATION IDENTIFIER (SLUG)", "CLUSTER PLACEMENT" đều giữ nguyên tiếng Anh. |
| 5 | **Marketing Manager** | `overview`<br>(Manager Dashboard) | [marketing_manager_overview_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_en.png) | [marketing_manager_overview_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_vi.png) | **PASS** | Banner chào mừng, 4 thẻ KPI, nút hành động nhanh, bảng phân bổ kênh và sức khỏe chiến dịch dịch hoàn chỉnh. |
| 6 | **Marketing Manager** | `members`<br>(Workspace Members) | [marketing_manager_members_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_members_en.png) | [marketing_manager_members_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_members_vi.png) | **FAIL** | **Nhiều chuỗi chưa dịch:** Nút "Export Directory", "Role Permissions Matrix", "+ Invite Member", thông báo "Policy Notice: The last Marketing Manager cannot be removed...", nhãn "ENFORCED BY PLATFORM ROUTER", placeholder "Search by name or email...", dropdown "Role: All Roles", "Status: All Statuses" đều là tiếng Anh cứng. |
| 7 | **Marketing Manager** | `roles`<br>(Role Management) | [marketing_manager_roles_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_roles_en.png) | [marketing_manager_roles_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_roles_vi.png) | **FAIL** | **Nhiều chuỗi chưa dịch:** Tiêu đề "Role Management & Permissions", nút "Audit Log", "Export Permissions Spec", cảnh báo guardrail, tiêu đề thẻ vai trò và phần mô tả năng lực bị hardcode tiếng Anh. |
| 8 | **Marketing Manager** | `approvals`<br>(Approval Queue) | [marketing_manager_approvals_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_approvals_en.png) | [marketing_manager_approvals_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_approvals_vi.png) | **FAIL** | **Nhiều chuỗi chưa dịch:** Tiêu đề "Proposal Approval Queue", nút "Refresh Queue", "Export Approval Log", cảnh báo ngưỡng chính sách, toàn bộ 4 thẻ KPI ("TOTAL IN QUEUE", "PENDING REVIEW", "APPROVED", "REJECTED") bị hardcode tiếng Anh. |
| 9 | **Marketing Manager** | `audit`<br>(Workspace Audit Log) | [marketing_manager_audit_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_audit_en.png) | [marketing_manager_audit_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_audit_vi.png) | **FAIL** | **Nhiều chuỗi chưa dịch:** Tiêu đề "Workspace Audit Log", nút "Export Audit Log (CSV)", toàn bộ 4 thẻ KPI viễn trắc, ô tìm kiếm và bộ lọc dropdown ("All Actions", "All Modules", "Past 30 Days") bị hardcode tiếng Anh. |
| 10 | **Marketing Manager** | `audit-details`<br>(Audit Event Modal) | [marketing_manager_audit_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_audit_en.png) | [marketing_manager_audit_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_audit_vi.png) | **PASS** | Phân giải tiêu đề và metadata card theo `t('marketingManager.auditDetails.*')`. |
| 11 | **Marketing Manager** | `invite-modal`<br>(Invite Member Modal) | [marketing_manager_members_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_members_en.png) | [marketing_manager_members_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_members_vi.png) | **PASS** | Khóa dịch modal title, email label, expiration notice hoạt động đúng. |
| 12 | **Marketing Manager** | `layout-header-titles`<br>(Header Dynamic) | [marketing_manager_overview_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_en.png) | [marketing_manager_overview_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_vi.png) | **PASS** | Tiêu đề trên Header thay đổi đồng bộ theo `pageTitleMap` khi đổi trang và ngôn ngữ. |
| 13 | **Shared Workspace** | `insights`<br>(Competitor Insights) | [marketing_manager_insights_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_insights_en.png) | [marketing_manager_insights_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_insights_vi.png) | **FAIL** | **Chưa dịch hoàn chỉnh:** Tiêu đề và badge đã dịch, tuy nhiên dropdown chu kỳ ("Last 30 Days"), nút xuất dữ liệu, thẻ tóm tắt thị trường vẫn giữ nguyên tiếng Anh. |
| 14 | **Shared Workspace** | `budget`<br>(Budget Optimization) | [marketing_manager_budget_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_budget_en.png) | [marketing_manager_budget_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_budget_vi.png) | **PASS** | Tiêu đề, thẻ sẵn sàng, đề xuất phân bổ kênh, tỷ lệ ROAS và nút chuyển sang màn hình phê duyệt đều dịch tốt. |
| 15 | **Shared Workspace** | `budget-review`<br>(Recommendation Review) | [marketing_manager_budget-review_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_budget-review_en.png) | [marketing_manager_budget-review_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_budget-review_vi.png) | **PASS** | Bảng so sánh ngân sách Hiện tại/Đề xuất/Chênh lệch, ghi chú quản trị và nút gửi đề xuất dịch chính xác. |
| 16 | **Shared Workspace** | `reports`<br>(Reports & Analytics) | [marketing_manager_reports_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_reports_en.png) | [marketing_manager_reports_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_reports_vi.png) | **FAIL** | **Chưa dịch hoàn chỉnh:** Cấu hình báo cáo đã dịch, nhưng dropdown lọc khoảng thời gian ("7 Days", "14 Days", "30 Days") và nút định dạng file xuất vẫn còn tiếng Anh. |
| 17 | **Shared Workspace** | `profile` / `settings`<br>(Settings & Tabs) | [settings_business_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/settings_business_en.png) | [settings_business_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/settings_business_vi.png) | **PASS** | Toàn bộ 4 tab (`Hồ sơ cá nhân`, `Hồ sơ doanh nghiệp`, `Tài khoản & Bảo mật`, `Tùy chọn thông báo`) dịch 100% không sót nhãn nào. |
| 18 | **Shared Workspace** | `import`<br>(Campaign Import) | [marketing_manager_import_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_import_en.png) | [marketing_manager_import_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_import_vi.png) | **PASS** | Bảng kéo thả tệp, nhãn kiểm tra hợp lệ, cảnh báo định dạng CSV/XLSX dịch tốt. |
| 19 | **Shared Workspace** | `strategy`<br>(Strategy Studio) | [marketing_manager_overview_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_en.png) | [marketing_manager_overview_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_vi.png) | **PASS** | Toàn bộ blueprint định hướng và tiêu chí khán giả mục tiêu chuyển ngữ đầy đủ. |
| 20 | **Shared Workspace** | `content`<br>(AI Content Studio) | [marketing_manager_overview_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_en.png) | [marketing_manager_overview_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_overview_vi.png) | **PASS** | Các bước chỉ dẫn sáng tạo, bộ chọn giọng văn, nhãn xem trước bản thảo dịch đầy đủ. |
| 21 | **Leader** | `overview`<br>(Leader Dashboard) | [leader_overview_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_overview_en.png) | [leader_overview_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_overview_vi.png) | **CRITICAL FAIL** | **Runtime Crash:** Uncaught `ReferenceError: t is not defined` tại [LeaderDashboardView.jsx:488](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/ui/LeaderDashboardView.jsx#L488) trong helper `PendingContentReviewsSection`. Màn hình bị unmount hoàn toàn. |
| 22 | **Leader** | `approvals`<br>(Leader Approval Queue) | [leader_approvals_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_approvals_en.png) | [leader_approvals_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_approvals_vi.png) | **PASS** | Toàn bộ hàng đợi duyệt đề xuất của Leader dịch chuẩn chỉnh (64 `t()` calls). |
| 23 | **Leader** | `content-review-detail`<br>(Review Creative) | [leader_content-review-detail_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_content-review-detail_en.png) | [leader_content-review-detail_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_content-review-detail_vi.png) | **PASS** | Form chấm điểm nội dung, tiêu chí và nút duyệt/từ chối dịch hoàn chỉnh. |
| 24 | **Leader** | `budget-review-detail`<br>(Budget Review) | [leader_budget-review-detail_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_budget-review-detail_en.png) | [leader_budget-review-detail_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_budget-review-detail_vi.png) | **PASS** | Huy hiệu trạng thái, thông báo quy chuẩn và nút chuyển tiếp đề xuất dịch đúng. |
| 25 | **Leader** | `assigned-campaigns`<br>(Campaigns) | [leader_assigned-campaigns_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_assigned-campaigns_en.png) | [leader_assigned-campaigns_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_assigned-campaigns_vi.png) | **PASS** | Danh sách chiến dịch được giao, kênh quảng cáo và bộ lọc dịch đầy đủ. |
| 26 | **Leader** | `performance`<br>(Squad Performance) | [leader_performance_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_performance_en.png) | [leader_performance_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_performance_vi.png) | **PASS** | Hiệu suất thành viên, số liệu chi tiêu nhóm và ROAS trung bình dịch đúng. |
| 27 | **Leader** | `strategy`<br>(Leader Strategy) | [leader_strategy_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_strategy_en.png) | [leader_strategy_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_strategy_vi.png) | **PASS** | Định hướng chiến lược, quy tắc rủi ro và khán giả mục tiêu dịch hoàn chỉnh. |
| 28 | **Employee** | `overview`<br>(Member Dashboard) | [employee_overview_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/employee_overview_en.png) | [employee_overview_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/employee_overview_vi.png) | **CRITICAL FAIL** | **Runtime Crash:** Uncaught `ReferenceError: t is not defined` tại [MemberDashboardView.jsx:230](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/member/ui/MemberDashboardView.jsx#L230) trong helper `AIContentStudioPanel`. Màn hình bị unmount hoàn toàn. |
| 29 | **Employee** | `strategy`<br>(Strategy Reference) | [employee_strategy_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/employee_strategy_en.png) | [employee_strategy_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/employee_strategy_vi.png) | **PASS** | Thư viện quy chuẩn nội dung, góc tiếp cận sáng tạo và quy tắc tuân thủ dịch tốt. |
| 30 | **Employee** | `legacy-budget`<br>(Fallback Budget) | [marketing_manager_budget_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_budget_en.png) | [marketing_manager_budget_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_budget_vi.png) | **PASS** | Màn hình dự phòng ngân sách trong `ActorPages.jsx` gọi `t()` chính xác. |
| 31 | **Employee** | `legacy-insights`<br>(Fallback Insights) | [marketing_manager_insights_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_insights_en.png) | [marketing_manager_insights_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/marketing_manager_insights_vi.png) | **PASS** | Màn hình dự phòng thị trường trong `ActorPages.jsx` gọi `t()` chính xác. |
| 32 | **Employee** | `notifications`<br>(Notifications Panel) | [leader_notifications_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_notifications_en.png) | [leader_notifications_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/leader_notifications_vi.png) | **PASS** | Tiêu đề và mô tả trung tâm thông báo thời gian thực dịch chính xác. |
| 33 | **Employee** | `emp-tasks`<br>(Tasks Panel) | [employee_emp-tasks_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/employee_emp-tasks_en.png) | [employee_emp-tasks_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/employee_emp-tasks_vi.png) | **PASS** | Tiêu đề danh sách nhiệm vụ và mô tả phân công nhiệm vụ sáng tạo dịch chính xác. |

---

## 4. Báo Cáo Chi Tiết Về Các Chuỗi Chưa Được Dịch (Untranslated Elements Found)

Trái ngược với kết luận "0 static strings remaining" tại báo cáo trước đó, quá trình thanh tra trực quan phát hiện các thành phần giao diện tĩnh sau đây hoàn toàn chưa được dịch hoặc bị hardcode tiếng Anh:

### 4.1. Màn hình Workspace Members (`WorkspaceMembersScreen.jsx`)
- **Nút bấm:**
  - `"Export Directory"` ➔ Chưa gắn `t('marketingManager.members.exportBtn')` trên JSX thực tế.
  - `"Role Permissions Matrix"` ➔ Bị hardcode cứng.
  - `"+ Invite Member"` ➔ Nút chính chưa được gán nhãn tiếng Việt tương ứng.
- **Biểu ngữ chính sách:**
  - `"Policy Notice: The last Marketing Manager cannot be removed or demoted from this tenant."` ➔ Hardcode tiếng Anh.
  - `"ENFORCED BY PLATFORM ROUTER"` ➔ Hardcode tiếng Anh.
- **Ô tìm kiếm & Bộ lọc Dropdown:**
  - Placeholder: `"Search by name or email..."` ➔ Hardcode tiếng Anh.
  - Lựa chọn: `"Role: All Roles"`, `"Status: All Statuses"` ➔ Hardcode tiếng Anh.

### 4.2. Màn hình Phân quyền Vai trò (`RoleManagementScreen.jsx`)
- **Tiêu đề & Nút bấm:**
  - Header: `"Role Management & Permissions"` ➔ Hardcode tiếng Anh.
  - Nút: `"Audit Log"`, `"Export Permissions Spec"` ➔ Hardcode tiếng Anh.
- **Biểu ngữ bảo vệ:**
  - `"PLATFORM GUARDRAIL: Role hierarchy is strictly enforced. Role modifications require an active session."` ➔ Hardcode tiếng Anh.
- **Tiêu đề thẻ & Mô tả:**
  - Các thẻ `"MARKETING MANAGER"`, `"LEADER"`, `"EMPLOYEE"` cùng các mô tả năng lực (`"Full workspace authority"`, `"Operational authority over campaigns"`, v.v.) chưa được gán hàm `t()`.

### 4.3. Màn hình Hàng đợi Duyệt (`ApprovalQueueScreen.jsx`)
- **Tiêu đề & Hành động:**
  - Header: `"Proposal Approval Queue"` ➔ Hardcode tiếng Anh.
  - Nút: `"Refresh Queue"`, `"Export Approval Log"` ➔ Hardcode tiếng Anh.
- **Thẻ KPI viễn trắc:**
  - 4 thẻ KPI: `"TOTAL IN QUEUE"`, `"PENDING REVIEW"`, `"APPROVED"`, `"REJECTED"` hoàn toàn giữ nguyên tiếng Anh.
- **Cảnh báo chính sách:**
  - `"GOVERNANCE POLICY: Budget allocations exceeding $10,000 require Marketing Manager approval."` ➔ Hardcode tiếng Anh.

### 4.4. Màn hình Nhật ký Kiểm toán (`AuditLogScreen.jsx`)
- **Tiêu đề & Hành động:**
  - Header: `"Workspace Audit Log"` ➔ Hardcode tiếng Anh.
  - Nút: `"Export Audit Log (CSV)"` ➔ Hardcode tiếng Anh.
- **Thẻ KPI:**
  - 4 thẻ thống kê: `"TOTAL EVENTS (30D)"`, `"SECURITY ACTIONS"`, `"POLICY REJECTIONS"`, `"UNIQUE ACTORS"` bị hardcode tiếng Anh.
- **Bộ lọc:**
  - Dropdown options: `"All Actions"`, `"All Modules"`, `"Past 30 Days"` bị hardcode tiếng Anh.

### 4.5. Màn hình Tạo Công ty (`CreateCompanyScreen.jsx` - System Admin)
- **Tiêu đề form & Mô tả:**
  - Header: `"Create Company Account"` và mô tả hướng dẫn bên dưới chưa được nối từ điển.
  - Tiêu đề mục: `"Organization Details"` bị hardcode tiếng Anh.
- **Nhãn trường thông tin (Field Labels):**
  - `"COMPANY NAME"`, `"COMPANY ACCOUNT EMAIL"`, `"AUTHORIZED BUSINESS DOMAIN"`, `"ORGANIZATION IDENTIFIER (SLUG)"`, `"INITIAL ACCOUNT STATUS"` hoàn toàn là tiếng Anh.
- **Khối triển khai:**
  - Thẻ chọn `"Dedicated Cluster"` và `"Multi-Tenant Shared"` giữ nguyên tiếng Anh.

---

## 5. Phân Tích Lỗi Runtime Khiến Trang Bị Crash (Critical Runtime Exceptions)

Trong quá trình nghiệm thu, 2 lỗi cú pháp scope JavaScript và 1 lỗi biến state navigation đã bị bỏ sót ở đợt triển khai trước, gây lỗi nghiêm trọng khi người dùng truy cập:

### 5.1. Leader Dashboard Crash
- **Vị trí lỗi:** [src/leader/ui/LeaderDashboardView.jsx:488](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/ui/LeaderDashboardView.jsx#L488)
- **Đoạn mã gây lỗi:**
  ```javascript
  // Dòng 458: Helper function nằm ngoài component LeaderDashboardView
  function PendingContentReviewsSection({ onOpenPage, notify }) {
    // ...
    // Dòng 488:
    placeholder={t('leaderPages.dashboard.searchPlaceholder')}
  }
  ```
- **Nguyên nhân kỹ thuật:** `const { t } = useLanguage()` chỉ được khai báo ở đầu component cha `LeaderDashboardView`. Component con `PendingContentReviewsSection` được định nghĩa độc lập ở cấp module và không được truyền `t` qua props, cũng không gọi hook `useLanguage()`.
- **Hậu quả:** Trình duyệt ném ngoại lệ `ReferenceError: t is not defined` không được bắt (unhandled), làm crash cây render của React, dẫn đến trang hiển thị một khung màu xanh đậm trống rỗng không có nội dung.

### 5.2. Employee Dashboard Crash
- **Vị trí lỗi:** [src/member/ui/MemberDashboardView.jsx:230](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/member/ui/MemberDashboardView.jsx#L230)
- **Đoạn mã gây lỗi:**
  ```javascript
  // Dòng 203: Helper function nằm ngoài component MemberDashboardView
  function AIContentStudioPanel({ onOpenPage }) {
    // ...
    // Dòng 230:
    <span className="emp-ai-fastpath">{t('memberPages.dashboard.memberFastPath')}</span>
  }
  ```
- **Nguyên nhân kỹ thuật:** Tương tự như trên, `AIContentStudioPanel` được viết ở ngoài component chính và cố gắng sử dụng hàm `t()` khi biến này chưa hề tồn tại trong scope của nó.
- **Hậu quả:** Ném ngoại lệ `ReferenceError: t is not defined`, làm sụp đổ hoàn toàn màn hình Tổng quan của nhân viên (Employee Overview).

### 5.3. System Admin Company Overview Navigation Crash
- **Vị trí lỗi:** [src/system-admin/SystemAdminLayout.jsx:100](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/SystemAdminLayout.jsx#L100)
- **Đoạn mã gây lỗi:**
  ```javascript
  function handleSelectCompany(company) {
    setSelectedCompany(company);
    setActiveTab('sa-company-overview'); // setActiveTab is not defined!
  }
  ```
- **Nguyên nhân kỹ thuật:** Trong `SystemAdminLayout.jsx`, state quản lý tab được đặt tên là `[internalTab, setInternalTab] = useState(...)`. Lập trình viên đã gọi nhầm hàm `setActiveTab(...)` không tồn tại.
- **Hậu quả:** Khi người quản trị click vào nút "View Overview →" của bất kỳ công ty nào, JavaScript ném lỗi `ReferenceError: setActiveTab is not defined`, ngăn chặn hoàn toàn việc chuyển tab vào màn hình `sa-company-overview`.

---

## 6. Đánh Giá Độ Ổn Định Layout & Trải Nghiệm Người Dùng (Layout & UX Stability)

Trên các màn hình render thành công (không bị crash):

### 6.1. Độ co giãn giao diện với văn bản tiếng Việt dài hơn (Text Expansion)
- Tiếng Việt có độ dài ký tự trung bình dài hơn tiếng Anh khoảng 15% – 30% và chứa các dấu thanh âm (`ă`, `â`, `đ`, `ê`, `ô`, `ơ`, `ư`, dấu sắc, huyền, hỏi, ngã, nặng).
- **Kết quả kiểm tra trực quan:**
  - **Sidebar Navigation:** Các mục menu (`TỔNG QUAN NỀN TẢNG`, `HÀNG ĐỢI PHÊ DUYỆT`, `NHẬT KÝ KIỂM TOÁN`, `TỐI ƯU HÓA NGÂN SÁCH`) không bị tràn chiều ngang (horizontal overflow) và ngắt dòng tự nhiên, giữ đúng padding quy định.
  - **Header Bar:** Avatar và nhãn người dùng giữ nguyên vị trí căn phải, không bị xô lệch layout.
  - **KPI Cards:** Các nhãn dài như `"CHI PHÍ ĐÃ CAM KẾT (30 NGÀY)"` hoặc `"TỔNG QUY MÔ THÀNH VIÊN"` co dãn tốt trên grid CSS, không làm vỡ viền card hay tràn ra ngoài container.
  - **Table Headers:** Các cột trong bảng `CompanyManagementScreen` và `RecommendationReviewPage` hiển thị chữ tiếng Việt rõ ràng, cỡ chữ đồng đều, không bị che khuất.

### 6.2. Minh chứng tương tác Avatar Language Switcher
- Kịch bản mở Submenu kiểm tra thực tế:
  1. Click vào Avatar người dùng ở góc trên bên phải.
  2. Di chuột / click vào mục có icon quả địa cầu `Ngôn ngữ / Language`.
  3. Menu con xổ ra hiển thị hai tùy chọn: **English** và **Tiếng Việt**, kèm icon `Check` đánh dấu ngôn ngữ đang chọn ([avatar_language_submenu_open.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/avatar_language_submenu_open.png)).
  4. Click `Tiếng Việt`: Giao diện cập nhật tức thì sang tiếng Việt ([sa_live_switched_vi.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa_live_switched_vi.png)).
  5. Click `English`: Giao diện lập tức hoàn trả về tiếng Anh nguyên bản ([sa_live_switched_en.png](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/UI/i18n_acceptance/sa_live_switched_en.png)).

---

## 7. Các Trang Bị Gián Đoạn Không Thể Hoàn Tất Kiểm Thử Đầy Đủ

| Trang bị ảnh hưởng | Vai trò | Trạng thái kỹ thuật | Hậu quả kiểm thử trực quan |
|---|---|---|---|
| `overview`<br>([LeaderDashboardView.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/ui/LeaderDashboardView.jsx)) | Leader | Crash (`ReferenceError: t is not defined`) | Không thể kiểm tra trực quan nội dung thẻ KPI và danh sách bài đánh giá. |
| `overview`<br>([MemberDashboardView.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/member/ui/MemberDashboardView.jsx)) | Employee | Crash (`ReferenceError: t is not defined`) | Không thể kiểm tra trực quan danh sách công việc ưu tiên và bảng hỗ trợ AI. |
| `sa-company-overview`<br>([CompanyOverviewScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CompanyOverviewScreen.jsx)) | System Admin | Crash navigation (`ReferenceError: setActiveTab is not defined`) | Không thể truy cập màn hình bằng luồng thao tác thông thường của người dùng từ bảng danh sách. |

---

## 8. Kết Quả Kiểm Tra Cú Pháp & Biên Dịch (Linter & Build Validation)

Dù tồn tại lỗi runtime scope ở các helper function nói trên, công cụ kiểm tra cú pháp và quá trình build Vite production vẫn thành công vì các component này không vi phạm cú pháp tĩnh (Static Syntax Valid):

### 8.1. Oxlint
```bash
npm run lint
```
```
> castraview@0.0.0 lint
> oxlint

Found 17 warnings and 0 errors.
Finished in 470ms on 131 files with 104 rules using 12 threads.
```
*(17 cảnh báo không nghiêm trọng liên quan đến fast-refresh export và biến chưa dùng trong test cũ).*

### 8.2. Vite Production Build
```bash
npm run build
```
```
> castraview@0.0.0 build
> vite build

vite v8.3.5 building client environment for production...
transforming...
✓ 2285 modules transformed.
rendering chunks...
dist/index.html                     0.94 kB │ gzip:   0.49 kB
dist/assets/index-F6cs_Opv.css    310.43 kB │ gzip:  50.47 kB
dist/assets/index-D4kXtlfb.js   1,382.07 kB │ gzip: 330.29 kB
✓ built in 2.22s
```
**Trạng thái Build:** Mã thoát `0` (Thành công).

---

## 9. Kết Luận & Quyết Định Nghiệm Thu (Final Acceptance Verdict)

### Trạng thái: **REJECTED (TỪ CHỐI NGHIỆM THU)**

### Căn cứ đưa ra quyết định:
1. **Lỗi nghiêm trọng cấp độ hiển thị (Fatal Runtime Crashes):** Màn hình chính của hai vai trò quan trọng (**Leader Overview** và **Employee Overview**) bị unmount trắng tinh do lỗi `ReferenceError: t is not defined`.
2. **Lỗi điều hướng (Broken Navigation):** Màn hình chi tiết công ty của **System Admin** không thể truy cập từ bảng điều khiển do lỗi `ReferenceError: setActiveTab is not defined`.
3. **Độ bao phủ ngôn ngữ thực tế không đạt yêu cầu đề ra:** Các màn hình quản trị nòng cốt của **Marketing Manager** (`WorkspaceMembersScreen`, `RoleManagementScreen`, `ApprovalQueueScreen`, `AuditLogScreen`) và **System Admin** (`CreateCompanyScreen`) vẫn để sót hàng loạt tiêu đề, thẻ KPI, bộ lọc và nút bấm bằng tiếng Anh cứng, trái ngược với kết luận hoàn thành trước đó.

### Khuyến nghị khắc phục trước đợt nghiệm thu kế tiếp:
1. **Sửa lỗi scope `t` trong Leader/Member Dashboard:**
   - Trong [LeaderDashboardView.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/ui/LeaderDashboardView.jsx), truyền `t` vào props của `PendingContentReviewsSection({ onOpenPage, notify, t })` hoặc gọi `const { t } = useLanguage()` bên trong hàm đó.
   - Trong [MemberDashboardView.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/member/ui/MemberDashboardView.jsx), gọi `const { t } = useLanguage()` bên trong hàm `AIContentStudioPanel`.
2. **Sửa lỗi điều hướng trong SystemAdminLayout:**
   - Trong [SystemAdminLayout.jsx:100](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/SystemAdminLayout.jsx#L100), đổi `setActiveTab('sa-company-overview')` thành `setInternalTab('sa-company-overview')`.
3. **Hoàn thiện chuyển ngữ các màn hình còn sót:**
   - Nối hàm `t()` vào các tiêu đề, thẻ KPI, bộ lọc, nút bấm trong `WorkspaceMembersScreen.jsx`, `RoleManagementScreen.jsx`, `ApprovalQueueScreen.jsx`, `AuditLogScreen.jsx`, và `CreateCompanyScreen.jsx`.
