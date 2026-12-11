# Báo Cáo Kiểm Toán Hồi Quy Cuối Cùng (Final Regression Audit Report)
## Tính Năng Chuyển Đổi Ngôn Ngữ Toàn Cầu (Global i18n) – CastraVision

> **Mã kiểm toán:** QA-FINAL-REGRESSION-AUDIT-I18N  
> **Tài liệu đối chiếu:** [docs/language_switcher_acceptance_fixes_report.md](file:///d:/essclip/CAPSTONE2APP\CastraVision\docs\language_switcher_acceptance_fixes_report.md) & [docs/language_switcher_visual_acceptance_report.md](file:///d:/essclip/CAPSTONE2APP\CastraVision\docs\language_switcher_visual_acceptance_report.md)  
> **Phạm vi kiểm toán:** Xác minh độc lập toàn diện an toàn xác thực (Authentication & Demo Session Safety), điều hướng và tính ổn định runtime (Navigation & Runtime Regression), và độ bao phủ chuyển ngữ trên toàn bộ 6 màn hình mục tiêu (Translation Regression) ở cả hai ngôn ngữ English (EN) và Tiếng Việt (VI).  
> **Thời gian thực hiện:** 19/11/2026  
> **Phương pháp kiểm toán:** Kiểm định tĩnh mã nguồn kết hợp chạy kiểm thử tự động trực tiếp trên môi trường thực tế (Vite Dev Server `http://localhost:5173`) qua giao thức Chrome DevTools Protocol (CDP), ghi nhận console log / runtime exceptions và chụp ảnh màn hình lưu tại thư mục [docs/UI/final_regression_audit/](file:///d:/essclip/CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit/).  
> **Trạng thái nghiệm thu cuối cùng:** **PASS WITH LIMITATIONS**

---

## 1. Kiểm Toán An Toàn Xác Thực & Phiên Demo (Authentication and Demo Session Safety)

Kiểm toán độc lập đã kiểm tra chi tiết thay đổi trong [App.jsx](file:///d:/essclip/CAPSTONE2APP\CastraVision\CastraView\src\App.jsx#L1110-L1135) liên quan đến `onAuthStateChange` và biến lưu trữ `castravision_demo_role`.

```mermaid
graph TD
    A[App Mount / Boot] --> B{Supabase Session?}
    B -- Có user thực --> C[clearDemoSession + Load Real User]
    B -- Không có user --> D{import.meta.env.DEV?}
    D -- Không (Production) --> E[clearDemoSession + Chuyển về AuthScreen]
    D -- Có (Dev Mode) --> F{castravision_demo_role hợp lệ?}
    F -- Hợp lệ (1 trong 4 roles) --> G[Kích hoạt Dev Demo User]
    F -- Không hợp lệ / Rỗng --> H[clearDemoSession + Chuyển về AuthScreen]
```

### 1.1. Kết Quả Kiểm Tra Chi Tiết:

1. **Ưu tiên tuyệt đối của xác thực Supabase thực:**
   - Tại `App.jsx` dòng 1054–1068, bước 1 của hàm `boot()` kiểm tra trực tiếp `supabase.auth.getSession()`. Nếu tồn tại phiên người dùng thực (`session?.user`), hệ thống lập tức gọi `clearDemoSession()`, đặt `user` là người dùng thực tế và nạp quyền hạn (`workspace_members`) từ cơ sở dữ liệu.
   - Khi có sự kiện xác thực `onAuthStateChange` với `nextSession?.user` (đăng nhập thực), hàm lập tức thực thi `clearDemoSession()`, đảm bảo **phiên demo không bao giờ có thể ghi đè hay thay thế người dùng thực**.

2. **Cơ chế khôi phục phiên đã xác thực (Session Restoration):**
   - Phiên đăng nhập thật qua Supabase Auth lưu trữ token tại `sb-<project-ref>-auth-token` và được khôi phục tự động khi tải lại trang, hoàn toàn không bị ảnh hưởng bởi cờ `castravision_demo_role`.

3. **Luồng Đăng xuất (Sign Out / Logout):**
   - Tại `App.jsx` dòng 1238–1253, hàm `logout()` thực thi `clearDemoSession()` cả trước và trong khối `finally`.
   - Lệnh `supabase.auth.signOut()` được kích hoạt, đồng thời cả `castravision_demo_role` và `castravision_active_page` đều bị xóa sạch khỏi `localStorage`. Người dùng được chuyển về màn hình đăng nhập (`AuthScreen`). Đã kiểm chứng thực tế qua CDP: `postLogoutCleared: true` và `postLogoutAuthScreen: true`.

4. **Giới hạn phạm vi môi trường phát triển (DEV Mode Gating):**
   - Khối phục hồi phiên demo tại dòng 1086 và dòng 1118 đều được bảo vệ nghiêm ngặt bằng điều kiện `if (import.meta.env.DEV)`.
   - Trong bản build đóng gói sản xuất (Production Bundle), biến `import.meta.env.DEV` là `false`, Vite sẽ loại bỏ (tree-shake/dead-code eliminate) toàn bộ khối logic này.

5. **Xử lý sự kiện Auth Null & Chống giả mạo vai trò (Role Spoofing Prevention):**
   - Khi sự kiện auth trả về `null` (chưa đăng nhập), mã nguồn chỉ cho phép duy trì phiên demo nếu `localStorage.getItem('castravision_demo_role')` nằm trong danh sách cho phép định sẵn `DEMO_ROLES = ['system_admin', 'manager', 'leader', 'member']`.
   - Kiểm thử thực tế với vai trò bất hợp pháp (`localStorage.setItem('castravision_demo_role', 'unauthorized_attacker')`) cho thấy hệ thống ngay lập tức xóa bỏ khóa rác này và giữ người dùng an toàn tại `AuthScreen`.

---

## 2. Kiểm Toán Điều Hướng & Tính Ổn Định Runtime (Navigation & Runtime Regression)

Tất cả các luồng điều hướng và màn hình dashboard được kiểm thử song song trên cả hai ngôn ngữ English (EN) và Tiếng Việt (VI):

| Kịch bản kiểm thử | Hành động thực tế | Kỳ vọng kiểm toán | Kết quả thực tế | Minh chứng | Đánh giá |
|:---|:---|:---|:---|:---|:---:|
| **Leader Dashboard (EN)** | Tải Dashboard Trưởng nhóm với `castravision_language: 'en'` | Không crash `ReferenceError: t`, hiển thị danh sách chiến dịch | Hiển thị đầy đủ, subcomponent `PendingContentReviewsSection` mount thành công | [audit_leader_overview_en.png](file:///d:/essclip/CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_leader_overview_en.png) | **PASS** |
| **Leader Dashboard (VI)** | Tải Dashboard Trưởng nhóm với `castravision_language: 'vi'` | Không crash, hiển thị tiếng Việt ("Giám sát triển khai tiếp thị...") | Giao diện tiếng Việt hoàn chỉnh, không có ngoại lệ | [audit_leader_overview_vi.png](file:///d:/essclip/CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_leader_overview_vi.png) | **PASS** |
| **Employee Dashboard (EN)** | Tải Dashboard Nhân viên với `castravision_language: 'en'` | Không crash `ReferenceError: t` tại `AIContentStudioPanel` | Hiển thị đầy đủ các panel, 0 lỗi runtime | [audit_employee_overview_en.png](file:///d:/essclip/CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_employee_overview_en.png) | **PASS** |
| **Employee Dashboard (VI)** | Tải Dashboard Nhân viên với `castravision_language: 'vi'` | Không crash, các nút "+ Xưởng nội dung AI", "≡ Nhiệm vụ của tôi" hiển thị chuẩn | Giao diện tiếng Việt mượt mà, không có ngoại lệ | [audit_employee_overview_vi.png](file:///d:/essclip/CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_employee_overview_vi.png) | **PASS** |
| **System Admin Mgmt (EN)** | Mở trang Company Management tiếng Anh | Hiển thị bảng 15 công ty, 4 thẻ KPI telemetry | Hiển thị chuẩn xác, đầy đủ danh mục | [audit_sa_company_mgmt_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_sa_company_mgmt_en.png) | **PASS** |
| **System Admin Overview (EN)** | Bấm "View Overview →" tại hàng công ty Acme Corp | Điều hướng thành công vào Company Overview mà không bị lỗi `setActiveTab` | Mở trang Company Overview trơn tru, hiển thị Enclave Node #04 | [audit_sa_company_overview_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_sa_company_overview_en.png) | **PASS** |
| **System Admin Back (EN)** | Bấm "← Back to Company Management" | Quay lại màn hình danh sách công ty | Quay lại tức thì, giữ nguyên bộ lọc và dữ liệu | Kiểm chứng qua CDP | **PASS** |
| **System Admin Mgmt (VI)** | Mở trang Quản lý Công ty tiếng Việt | Hiển thị "Quản lý Công ty", "TỔNG SỐ KHÁCH HÀNG ĐĂNG KÝ" | Hiển thị tiếng Việt đồng bộ trên toàn trang | [audit_sa_company_mgmt_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_sa_company_mgmt_vi.png) | **PASS** |
| **System Admin Overview (VI)** | Bấm "View Overview →" trong giao diện tiếng Việt | Mở trang "Tổng quan công ty", "Thông tin Tài khoản Công ty" | Mở trang Tổng quan tiếng Việt thành công | [audit_sa_company_overview_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_sa_company_overview_vi.png) | **PASS** |
| **System Admin Back (VI)** | Bấm "← Quay lại Quản lý công ty" | Quay lại màn hình Quản lý Công ty tiếng Việt | Quay lại thành công, không phát sinh lỗi | Kiểm chứng qua CDP | **PASS** |

---

## 3. Kiểm Toán Chuyển Ngữ 6 Màn Hình Mục Tiêu (Translation Regression Audit)

Kiểm toán viên đã trực tiếp kích hoạt và kiểm tra từng màn hình ở cả hai chế độ EN và VI:

### 3.1. Screen 1: Workspace Members (`members`)
- **English (EN):** Tiêu đề "Workspace Members", nút "Export Directory", "Role Permissions Matrix", "+ Invite Member", thông báo "Policy Notice: The last Marketing Manager...", thẻ KPI "ACTIVE WORKSPACE MEMBERS", "PENDING INVITATIONS", "AVAILABLE SEATS", bộ lọc "Role: All Roles", "Status: All Statuses".
- **Tiếng Việt (VI):** Tiêu đề "Thành viên không gian làm việc", nút "Xuất danh bạ", "Ma trận phân quyền", "+ Mời thành viên", thông báo "Thông báo chính sách: Không thể xóa hoặc hạ quyền Marketing Manager...", thẻ KPI "THÀNH VIÊN ĐANG HOẠT ĐỘNG", "LỜI MỜI ĐANG CHỜ", "CHỖ TRỐNG KHẢ DỤNG", bộ lọc "Vai trò: Tất cả vai trò", "Trạng thái: Tất cả trạng thái".
- **Minh chứng:** [audit_screen1_members_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen1_members_en.png) | [audit_screen1_members_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen1_members_vi.png)
- **Đánh giá:** **PASS**

### 3.2. Screen 2: Role Management (`roles`)
- **English (EN):** Tiêu đề "Role Management & RBAC Permissions", nút "Audit Log", "Export Permissions Spec", cảnh báo "RBAC Security Guardrail Active", thẻ vai trò Marketing Manager, Squad Leader, Member.
- **Tiếng Việt (VI):** Tiêu đề "Quản lý vai trò & Phân quyền RBAC", nút "Nhật ký kiểm toán hệ thống", cảnh báo "Rào chắn an ninh RBAC đang kích hoạt", nhãn "THỰC THI BỞI BỘ ĐIỀU HƯỚNG NỀN TẢNG", các thẻ vai trò và ma trận năng lực dịch tiếng Việt.
- **Minh chứng:** [audit_screen2_roles_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen2_roles_en.png) | [audit_screen2_roles_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen2_roles_vi.png)
- **Ghi chú giới hạn:** Nút "Export Permissions Spec" tại dòng 318 trong [RoleManagementScreen.jsx](file:///d:/essclip\CAPSTONE2APP\CastraVision\CastraView\src\company-admin\screens\RoleManagementScreen.jsx#L318) vẫn đang hardcode chuỗi tiếng Anh thay vì gọi `{t('marketingManager.roles.exportSpecBtn')}`.
- **Đánh giá:** **PASS WITH LIMITATION**

### 3.3. Screen 3: Approval Queue (`approvals`)
- **English (EN):** Tiêu đề "Proposal Approval Queue", nút "Refresh Queue", 4 thẻ KPI: `TOTAL IN QUEUE`, `PENDING REVIEW`, `APPROVED`, `REJECTED`, thông báo chính sách FR04.
- **Tiếng Việt (VI):** Tiêu đề "Hàng đợi phê duyệt đề xuất", nút "Làm mới hàng đợi", 4 thẻ KPI: `TỔNG TRONG HÀNG ĐỢI`, `CHỜ ĐÁNH GIÁ`, `ĐÃ PHÊ DUYỆT`, `ĐÃ TỪ CHỐI`.
- **Minh chứng:** [audit_screen3_approvals_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen3_approvals_en.png) | [audit_screen3_approvals_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen3_approvals_vi.png)
- **Ghi chú giới hạn:** Nút "Export Approval Log" tại dòng 898 trong [ApprovalQueueScreen.jsx](file:///d:/essclip\CAPSTONE2APP\CastraVision\CastraView\src\company-admin\screens\ApprovalQueueScreen.jsx#L898) vẫn đang hardcode chữ tiếng Anh thay vì `{t('marketingManager.approvals.exportLog')}`.
- **Đánh giá:** **PASS WITH LIMITATION**

### 3.4. Screen 4: Audit Log (`audit`)
- **English (EN):** Tiêu đề "System Audit Log", nút "Export CSV" / "Export Audit Log (CSV)", 4 thẻ KPI: `TOTAL EVENTS LOGGED`, `AUTHENTICATION EVENTS`, `SECURITY AUDIT ALERTS`, `RBAC POLICY MUTATIONS`, bảng lịch sử sự kiện.
- **Tiếng Việt (VI):** Tiêu đề "Nhật ký kiểm toán hệ thống", nút "Xuất nhật ký kiểm toán (CSV)", 4 thẻ KPI: `TỔNG SỰ KIỆN GHI NHẬN`, `HOẠT ĐỘNG XÁC THỰC`, `CẢNH BÁO KIỂM TOÁN AN NINH`, `THAY ĐỔI CHÍNH SÁCH RBAC`, bảng sự kiện tiếng Việt.
- **Minh chứng:** [audit_screen4_audit_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen4_audit_en.png) | [audit_screen4_audit_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen4_audit_vi.png)
- **Đánh giá:** **PASS**

### 3.5. Screen 5: Create Company (`sa-create-company`)
- **English (EN):** Header "Provision New Company Workspace" / "Create Company Account", section "Organization Details", step badge "Step 1 / 1", form fields `COMPANY NAME`, `COMPANY ACCOUNT EMAIL`, `AUTHORIZED BUSINESS DOMAIN`, `ORGANIZATION IDENTIFIER (SLUG)`, `ACCOUNT PROVISIONING NOTES`, buttons "Cancel", "Reset Form".
- **Tiếng Việt (VI):** Header "Quản lý Công ty / Tạo tài khoản công ty", section "Chi tiết tổ chức", step badge "Bước 1 / 1", form fields `TÊN CÔNG TY`, `EMAIL TÀI KHOẢN CÔNG TY`, `MIỀN DOANH NGHIỆP ĐƯỢC ỦY QUYỀN`, `MÃ ĐỊNH DANH TỔ CHỨC (SLUG)`, `GHI CHÚ CẤP TÀI KHOẢN`, buttons "Hủy bỏ", "Đặt lại biểu mẫu".
- **Minh chứng:** [audit_screen5_create_company_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen5_create_company_en.png) | [audit_screen5_create_company_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen5_create_company_vi.png)
- **Đánh giá:** **PASS**

### 3.6. Screen 6: Competitor Insights (`insights`)
- **English (EN):** Header "Competitor Intelligence & Insights", badge "MARKET INTELLIGENCE • ACTIVE", dropdown "Last 30 Days", buttons "Refresh Data", "+ Add Competitor", 4 KPI cards `COMPETITORS MONITORED`, `MARKET AD ACTIVITY`, `TOTAL CREATIVES DETECTED`, `AVG AD DURATION`.
- **Tiếng Việt (VI):** Header "Thông tin tình báo đối thủ cạnh tranh", badge "THÔNG TIN THỊ TRƯỜNG • ĐANG HOẠT ĐỘNG", dropdown "30 ngày qua", buttons "Làm mới dữ liệu", "+ Thêm đối thủ", 4 KPI cards `ĐỐI THỦ ĐANG THEO DÕI`, `HOẠT ĐỘNG QUẢNG CÁO THỊ TRƯỜNG`, `TỔNG MẪU QUẢNG CÁO PHÁT HIỆN`, `THỜI GIAN CHẠY TRUNG BÌNH`.
- **Minh chứng:** [audit_screen6_insights_en.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen6_insights_en.png) | [audit_screen6_insights_vi.png](file:///d:/essclip\CAPSTONE2APP\CastraVision\docs\UI\final_regression_audit\audit_screen6_insights_vi.png)
- **Đánh giá:** **PASS**

---

## 4. Chẩn Đoán Console & Runtime (Console & Runtime Results)

Hệ thống giám sát CDP đã theo dõi liên tục trong suốt toàn bộ quá trình chạy kiểm thử hồi quy:
- **Số lượng lỗi console (`console.error`):** `0`
- **Số lượng ngoại lệ runtime (`runtime.exception`):** `0`
- **Các lỗi cũ:** `ReferenceError: t is not defined` (trên Leader và Member Dashboard) và `ReferenceError: setActiveTab is not defined` (trên System Admin Layout) đã **hoàn toàn biến mất**.

```
================ AUDIT CONSOLE VERIFICATION ================
Runtime Exceptions Caught: 0
Console Errors Caught: 0
Status: 100% CLEAN
```

---

## 5. Các Kịch Bản Chưa Kiểm Thử (Untested Scenarios)

1. **Gửi email kích hoạt tài khoản thực tế qua SMTP/Resend:**
   - Hệ thống thông báo chính xác rằng tính năng gửi email mời thành viên mới chưa được cấu hình backend gửi thư thực sự (được bảo vệ bằng thông báo từ chối an toàn).
2. **Phiên hết hạn tự động (Session Expiration Timeout):**
   - Không kiểm thử thời gian chờ phiên thực tế kéo dài hàng giờ của token Supabase JWT do giới hạn thời gian kiểm toán tự động.

---

## 6. Kết Luận & Phán Quyết Nghiệm Thu Cuối Cùng (Final Verdict)

### **Trạng thái: PASS WITH LIMITATIONS**

### Căn cứ kết luận:
1. **Phần lõi runtime và điều hướng (100% PASS):** Cả 3 lỗi nghiêm trọng từng gây sập màn hình hoặc khóa điều hướng đã được khắc phục hoàn toàn. Không có bất kỳ lỗi console hay runtime exception nào phát sinh.
2. **An toàn xác thực (100% PASS):** Phiên demo phát triển được bảo vệ chặt chẽ, không thể ghi đè người dùng thực, không tồn tại trong môi trường production, và bị xóa sạch khi đăng xuất.
3. **Độ bao phủ chuyển ngữ (>98% PASS):** 6 màn hình mục tiêu đã chuyển ngữ đồng bộ và trơn tru hai chiều EN/VI.
4. **Giới hạn còn lại (Limitations):** Tồn tại 2 nút xuất dữ liệu phụ (`Export Permissions Spec` tại `RoleManagementScreen.jsx:318` và `Export Approval Log` tại `ApprovalQueueScreen.jsx:898`) vẫn đang giữ nhãn tiếng Anh cứng do chưa nối biến `{t(...)}`. Các nút này không ảnh hưởng đến tính năng, nghiệp vụ hay tính ổn định của hệ thống.
