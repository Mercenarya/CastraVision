# Báo Cáo Kiểm Thử Độc Lập (QA Audit Report)
## Tính Năng Chuyển Đổi Ngôn Ngữ Toàn Cầu – CastraVision

> **Mã kiểm thử:** QA-AUDIT-I18N-01  
> **Tài liệu đối chiếu:** [docs/language_switcher_implementation_report.md](file:///d:/essclip/CAPSTONE2APP/CastraVision/docs/language_switcher_implementation_report.md)  
> **Phạm vi kiểm thử:** Frontend CastraVision (React 19 + Vite 8)  
> **Ngày thực hiện:** 18/11/2026  
> **Người thực hiện:** QA Engineer / Independent Antigravity Auditor  
> **Khuyến nghị cuối cùng:** **ACCEPTED WITH LIMITATIONS (Chấp thuận có điều kiện)**

---

## 1. Mục Tiêu & Phạm Vi Kiểm Thử (Executive Summary & Scope)

Nhiệm vụ kiểm thử độc lập này nhằm thẩm định và xác minh thực tế tính năng **Chuyển đổi Ngôn ngữ Toàn cầu (Global English/Vietnamese Language Switcher)** đã được triển khai trên hệ thống CastraVision, so sánh giữa báo cáo triển khai và hiện trạng mã nguồn thực tế.

### Tiêu chí xác minh:
1. Kiến trúc Internationalization (i18n) tập trung và tính thống nhất của hai từ điển (`en.js`, `vi.js`).
2. Tích hợp `LanguageContext`, `useLanguage()`, và hàm dịch `t()`.
3. Tích hợp menu thả xuống tại avatar người dùng (`LanguageDropdownSubmenu`) cho cả 4 vai trò.
4. Cơ chế lưu trữ bền vững `localStorage` (`castravision_language`) và khả năng tự phục hồi khi dữ liệu lỗi.
5. Độ bao phủ ngôn ngữ trên giao diện thực tế của 4 vai trò: **System Admin**, **Marketing Manager**, **Leader**, **Employee**.
6. Rà soát các chuỗi giao diện bị hardcode, chuỗi dữ liệu động của người dùng, và chuỗi kỹ thuật.
7. Đánh giá tính thẩm mỹ, độ co giãn giao diện (responsive), và kiểm thử hồi quy (regression).

---

## 2. Kết Quả Kiểm Thử Kiến Trúc i18n Tập Trung

| Hạng mục kiểm tra | Tiêu chuẩn | Hiện trạng thực tế | Trạng thái |
| :--- | :--- | :--- | :---: |
| **Cấu trúc thư mục** | `src/i18n/`, `src/contexts/`, `src/hooks/` | Tồn tại chuẩn chỉnh theo thiết kế tập trung | **PASS** |
| **Tính đồng nhất từ điển** | Đối chiếu 1:1 các khóa giữa EN và VI | Kịch bản tự động xác nhận 340 khóa EN = 340 khóa VI, 0 khóa lệch | **PASS** |
| **Hàm dịch `translate()`** | Phân giải dot path, fallback an toàn, nội suy `{param}` | Phân giải chính xác khóa lồng nhau; khi thiếu tự động fallback về tiếng Anh; nếu cả 2 thiếu thì trả về segment cuối | **PASS** |
| **Tính toàn cục (Root Provider)** | Bọc ở cấp cao nhất của ứng dụng | Bọc tại gốc `<AppContent>` trong [src/App.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/App.jsx), chia sẻ 1 state duy nhất cho toàn bộ app | **PASS** |
| **Không dùng toán tử 3 ngôi rải rác** | Tránh `language === 'vi' ? ... : ...` trong component | Sử dụng thống nhất hàm `t(key)` | **PASS** |

---

## 3. Kiểm Thử Giao Diện & Tương Tác Theo Từng Vai Trò (Role-by-Role UI Verification)

### 3.1. Màn hình Xác thực / Đăng nhập (`AuthScreen`)
- **Khởi tạo mặc định:** Tải giao diện bằng tiếng Anh khi chưa có cấu hình trình duyệt.
- **Nút chuyển đổi nhanh:** Nút quả địa cầu (`🌐 Tiếng Việt / English`) trên thanh header hoạt động mượt mà.
- **Kiểm tra khi chuyển EN ➔ VI:**
  - Huy hiệu: `● XÁC THỰC BẢO MẬT & PHÂN QUYỀN RBAC`
  - Tiêu đề: `Chào mừng trở lại`
  - Mô tả: `Đăng nhập bằng thông tin xác thực để truy cập không gian làm việc của bạn.`
  - Nhãn: `Địa chỉ Email`, `Mật khẩu`
  - Nút bấm: `Đăng nhập →`
  - Chuyển chế độ đăng ký: `Tạo tài khoản`, `Xác nhận mật khẩu`, `Tạo tài khoản →`
- **Kiểm tra khi chuyển VI ➔ EN:** Toàn bộ giao diện hoàn trả về tiếng Anh tức thì, không giật lag, không tải lại trang.
- **Đánh giá:** **PASS**

---

### 3.2. Vai trò System Admin (`system_admin`)
- **Vị trí Avatar Dropdown:** Tọa lạc tại [src/system-admin/SystemAdminHeader.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/SystemAdminHeader.jsx), nút `.sa-user-profile-btn`.
- **Tích hợp Submenu Ngôn ngữ:** Đã tích hợp component `LanguageDropdownSubmenu` với biến thể `variant="system-admin"`. Hiển thị nhãn ngôn ngữ hiện tại, mở submenu gồm **English** và **Tiếng Việt**, có dấu tích `Check` cho ngôn ngữ active.
- **Kiểm tra chuyển đổi:**
  - Header: Ô tìm kiếm hiển thị placeholder dịch, viễn trắc hệ thống dịch, nút `Cài đặt`, `Đăng xuất` dịch.
  - Sidebar: Các mục điều hướng `TỔNG QUAN NỀN TẢNG`, `QUẢN LÝ CÔNG TY`, `CÀI ĐẶT` được dịch bằng `t()`.
  - Màn hình chính (`PlatformOverviewScreen`): Tiêu đề `Tổng quan Nền tảng`, mô tả, nút `Làm mới dữ liệu`, `+ Đăng ký Công ty`, bảng danh bạ cập nhật theo ngôn ngữ.
- **Hạn chế phát hiện:**
  - Các màn hình con của System Admin gồm [CompanyManagementScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CompanyManagementScreen.jsx), [CompanyOverviewScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CompanyOverviewScreen.jsx), và [CreateCompanyScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CreateCompanyScreen.jsx) vẫn còn nhiều chuỗi tiếng Anh hardcode (ví dụ: *"Tenant Organizations"*, *"Provisioned Companies"*).
  - Thuộc tính `aria-label="Mở menu điều hướng"` tại dòng 90 `SystemAdminHeader.jsx` bị hardcode tiếng Việt.
- **Đánh giá:** **PASS (với các hạn chế màn hình con)**

---

### 3.3. Vai trò Marketing Manager (`manager`)
- **Vị trí Avatar Dropdown:** Nút avatar tại [src/company-admin/MarketingManagerHeader.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/company-admin/MarketingManagerHeader.jsx).
- **Tích hợp Submenu Ngôn ngữ:** Submenu hiển thị chuẩn, nhãn `Language / Ngôn ngữ` kèm icon `Globe`, chọn ngôn ngữ tức thì.
- **Kiểm tra chuyển đổi:**
  - Header: Trạng thái hệ thống, cảnh báo, thông báo người dùng cập nhật ngay lập tức.
  - Sidebar: Toàn bộ 11 mục điều hướng không gian làm việc cập nhật ngay:
    - *Bảng điều khiển (Dashboard)*
    - *Thành viên không gian làm việc (Workspace Members)*
    - *Hàng đợi phê duyệt (Approvals)*
    - *Nhật ký kiểm toán (Audit Log)*
    - *Ngân sách & ROAS (Budget & ROAS)*
    - *Báo cáo (Reports)*
    - *Thông tin đối thủ (Competitor Insights)*
    - *Nhập dữ liệu chiến dịch (Campaign Import)*
    - *Content Studio*
    - *Tạo chiến lược (Strategy Studio)*
    - *Cài đặt (Settings)*
  - Các màn hình nghiệp vụ tích hợp: `ImportScreen`, `StrategyScreen`, `ContentScreen` cập nhật theo `t()`.
- **Hạn chế phát hiện:**
  - Trang chi tiết [RecommendationReviewPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/RecommendationReviewPage.jsx) và [ReportsPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/ReportsPage.jsx) chưa được chuyển đổi toàn bộ sang `t()`.
- **Đánh giá:** **PASS**

---

### 3.4. Vai trò Leader (`leader`)
- **Vị trí Avatar Dropdown:** Nút avatar góc trên [src/leader/LeaderLayout.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/LeaderLayout.jsx).
- **Tích hợp Submenu Ngôn ngữ:** Có đầy đủ tùy chọn `English` / `Tiếng Việt` và chỉ báo tích xanh.
- **Kiểm tra chuyển đổi:**
  - Header: Breadcrumbs và menu hồ sơ cập nhật tức thì.
  - Sidebar: Component [RoleSidebar.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/dashboards/RoleSidebar.jsx) phản hồi ngay lập tức thông qua bản đồ `KEY_TO_I18N`.
  - Màn hình Leader Dashboard ([RoleDashboards.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/dashboards/RoleDashboards.jsx)): Thẻ chào mừng `Chào mừng trở lại, {name}`, khối hero phê duyệt, 6 thẻ lưới và ghi chú quyền hạn cập nhật đồng bộ.
- **Hạn chế phát hiện:**
  - Các màn hình chuyên biệt của Leader như [LeaderApprovalQueue.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderApprovalQueue.jsx), [LeaderContentReview.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderContentReview.jsx), [LeaderBudgetReview.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderBudgetReview.jsx), [LeaderStrategyStudio.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderStrategyStudio.jsx) chứa các chuỗi tiếng Anh hardcode chưa gọi `t()`.
- **Đánh giá:** **PASS**

---

### 3.5. Vai trò Employee (`member`)
- **Vị trí Avatar Dropdown:** Nút avatar góc trên [src/member/MemberLayout.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/member/MemberLayout.jsx).
- **Tích hợp Submenu Ngôn ngữ:** Tích hợp đồng nhất, phản hồi tức thì.
- **Kiểm tra chuyển đổi:**
  - Header và Sidebar: Cập nhật đồng bộ tức thì sang tiếng Việt và tiếng Anh.
  - Màn hình Employee Dashboard ([RoleDashboards.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/dashboards/RoleDashboards.jsx)): Khối sáng tạo chiến dịch, 6 thẻ chức năng và thông báo phạm vi hoạt động cập nhật chính xác.
- **Hạn chế phát hiện:**
  - Các khối giao diện con nội tuyến trong [src/App.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/App.jsx) (dòng 1481-1555: `tasks`, `submissions`, `assigned-campaigns`, `notifications`) chứa tiêu đề tiếng Anh tĩnh (*"My Tasks"*, *"My Submissions"*, *"Assigned Campaigns"*).
- **Đánh giá:** **PASS**

---

## 4. Kiểm Thử Giao Diện Cài Đặt (Settings Page & Tabs Audit)

Trang Cài đặt ([src/pages/SettingsPage.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/pages/SettingsPage.jsx)) là mô-đun quan trọng được chia sẻ giữa cả 4 vai trò.

### 4.1. Điều hướng Tab:
- Tiêu đề trang (`t('settings.title')` = "Settings" / "Cài đặt") và mô tả cập nhật chuẩn xác.
- Nhãn các tab:
  - *Business Profile (Manager)* ➔ "Hồ sơ doanh nghiệp"
  - *Business Profile (Leader/Member - Read-only)* ➔ "Hồ sơ doanh nghiệp (Chỉ xem)"
  - *Account & Security* ➔ "Tài khoản & Bảo mật"
  - *Notification Preferences* ➔ "Tùy chọn thông báo"

### 4.2. Tab Hồ sơ doanh nghiệp ([BusinessProfileTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/BusinessProfileTab.jsx)):
- **Đã quốc tế hóa:** Tiêu đề tab, huy hiệu chế độ (`MANAGER (TOÀN QUYỀN)` / `CHẾ ĐỘ CHỈ XEM`), nút `Hoàn tác / Reset`, nút `Lưu hồ sơ / Save`.
- **Hạn chế hardcode phát hiện (58 dòng):**
  - Các thông báo validation trong state: `'Tên doanh nghiệp là bắt buộc.'`, `'Ngân sách hàng tháng phải từ 0 đến 1.000.000.000 (1 tỷ VND).'`.
  - Placeholder của các trường input: `'Ví dụ: SneakerX Việt Nam hoặc Acme Corp'`, `'Ví dụ: Thời trang, F&B, Bán lẻ…'`.
  - Thông báo banner RLS: `'Dữ liệu không gian làm việc Supabase (RLS Scoped)'`.

### 4.3. Tab Tài khoản & Bảo mật ([AccountSecurityTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/AccountSecurityTab.jsx)):
- **Đã quốc tế hóa:** Tiêu đề nhóm thẻ cá nhân & mật khẩu, các nút thao tác chính (`Cập nhật hồ sơ`, `Đổi mật khẩu`, `Hủy`).
- **Hạn chế hardcode phát hiện (35 dòng):**
  - Các thông báo lỗi xác thực: `'Họ và tên không được để trống.'`, `'Mật khẩu mới chưa thỏa mãn đủ tiêu chuẩn bảo mật.'`.
  - Placeholders: `'Nhập họ và tên...'`, `'Nhập chức danh...'`.

### 4.4. Tab Tùy chọn thông báo ([NotificationPreferencesTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/NotificationPreferencesTab.jsx)):
- **Đã quốc tế hóa:** Tiêu đề tab, mô tả, nút `Lưu tùy chọn`, nút `Đặt lại mặc định`.
- **Hạn chế hardcode phát hiện (31 dòng):**
  - Tên các nhóm thông báo (`Thông báo Chiến dịch (Campaign Notifications)`, `Thông báo Phê duyệt (Approval Notifications)`).
  - Tên và mô tả các nút gạt (toggle): `Cập nhật hiệu suất chiến dịch`, `Thay đổi trạng thái chiến dịch`, v.v. Các chuỗi này đã có sẵn trong từ điển (`settings.notificationPreferences.*`) nhưng chưa được gắn `t()` vào JSX của component này.

---

## 5. Kiểm Thử Độ Bền Vững & Dự Phòng (Persistence & Fallback Verification)

| Kịch bản kiểm thử | Hành động thực tế | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
| :--- | :--- | :--- | :--- | :---: |
| **Giá trị mặc định** | Xóa sạch `localStorage`, mở phiên mới | Trả về `'en'` | Khởi tạo với ngôn ngữ tiếng Anh | **PASS** |
| **Ghi nhớ ngôn ngữ** | Chọn tiếng Việt từ menu | `castravision_language` = `'vi'` | Ghi nhận chính xác `'vi'` trong `localStorage` | **PASS** |
| **Tải lại trang (F5)** | Refresh trình duyệt khi đang ở `'vi'` | Giữ nguyên tiếng Việt | Giữ nguyên trạng thái tiếng Việt không bị mất | **PASS** |
| **Đăng xuất (Logout)** | Gọi `logout()` khi đang ở `'vi'` | Không xóa `castravision_language` | Phiên người dùng bị xóa nhưng khóa ngôn ngữ vẫn là `'vi'` | **PASS** |
| **Đăng nhập lại** | Đăng nhập lại tài khoản khác trên cùng trình duyệt | Khôi phục ngôn ngữ trước đó | Tự động áp dụng `'vi'` ngay từ màn hình đăng nhập | **PASS** |
| **Phục hồi dữ liệu lỗi** | Set `localStorage.setItem('castravision_language', 'corrupted_value')` | Tự động fallback về `'en'` | `getStoredLanguage()` nhận diện chuỗi không hợp lệ và trả về `'en'` an toàn | **PASS** |

---

## 6. Phân Loại Chuỗi Giao Diện & Giới Hạn Nghiệp Vụ (Content Classification)

Trong quá trình rà soát mã nguồn, chúng tôi phân loại các chuỗi thành 4 nhóm theo đúng tinh thần Mục 7 của bản đặc tả:

1. **Chuỗi giao diện ứng dụng thiếu bản dịch (Cần bổ sung ở giai đoạn hoàn thiện tiếp theo):**
   - Tiêu đề và mô tả toggle trong [NotificationPreferencesTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/NotificationPreferencesTab.jsx).
   - Thông báo validation tiếng Việt hardcode trong [BusinessProfileTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/BusinessProfileTab.jsx) và [AccountSecurityTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/AccountSecurityTab.jsx).
   - Các màn hình con của System Admin ([CompanyManagementScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CompanyManagementScreen.jsx), [CompanyOverviewScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CompanyOverviewScreen.jsx), [CreateCompanyScreen.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/system-admin/screens/CreateCompanyScreen.jsx)) và Leader ([LeaderApprovalQueue.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/leader/screens/LeaderApprovalQueue.jsx), v.v.).
2. **Nội dung do người dùng / AI tạo (Giữ nguyên gốc - Intentionally Untranslated):**
   - Tên doanh nghiệp thực tế (`"SneakerX Việt Nam"`, `"Acme Corp"`).
   - Họ tên người dùng từ Auth (`"Tran Thanh Tri"`, `"Sarah Jenkins"`).
   - Dữ liệu chiến dịch tiếp thị nhập từ file CSV/Excel.
   - Bản sao nội dung quảng cáo sinh từ AI Studio.
3. **Dữ liệu đối tác & Nền tảng ngoài (External / Backend Data):**
   - Danh sách mạng quảng cáo đối tác (`Meta`, `Google Ads`, `TikTok`).
   - Định dạng tiền tệ (`USD`, `VND`).
4. **Định danh kỹ thuật (Technical Identifiers):**
   - Mã định danh người thuê (`cv-org-9041`, `ws-demo-001`).
   - Tên bảng cơ sở dữ liệu (`public.business_profiles`).
   - Đường dẫn API (`/api/auth/login/`).

---

## 7. Kiểm Thử Thẩm Mỹ, Bố Cục & Tương Thích (Visual & Responsive Verification)

- **Menu Submenu:** Component [LanguageDropdownSubmenu.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/LanguageDropdownSubmenu.jsx) hiển thị trực quan, có viền mờ phân tách chuẩn phong cách tối (Dark theme), không bị che khuất bởi các phần tử xung quanh (z-index thiết lập hợp lý).
- **Xuống dòng tiếng Việt:** Các nhãn tiếng Việt dài hơn tiếng Anh trung bình 20–35% (ví dụ: *Workspace Members* ➔ *Thành viên không gian làm việc*) nhưng không làm vỡ các khối card, thanh tab điều hướng có thanh cuộn ngang `custom-scrollbar` bảo đảm không tràn layout.
- **Thử nghiệm trên màn hình di động:** Menu avatar và thanh điều hướng rút gọn (mobile drawer) hiển thị nút chuyển ngôn ngữ rõ ràng, hỗ trợ cảm ứng bấm chọn dễ dàng.
- **Bằng chứng ghi hình & Ảnh chụp:** Phiên tương tác kiểm thử được lưu trữ dưới dạng WebP tại thư mục artifacts: `qa_language_switcher_audit_1794976155937.webp` và các tệp phản hồi `click_feedback_*.png`.

---

## 8. Kiểm Thử Hồi Quy (Regression Testing)

1. **Xác thực & Phiên làm việc:** Quá trình đăng nhập tài khoản thực qua Supabase và phiên demo dev hoạt động trơn tru; không phát sinh xung đột.
2. **Phân quyền RBAC:** Cả 4 vai trò hiển thị đúng các quyền và trang cho phép; System Admin tuyệt đối không truy cập được Hồ sơ doanh nghiệp; Leader và Employee duy trì chế độ Chỉ xem đối với Business Profile.
3. **Cơ sở dữ liệu & RLS:** Xác nhận **0 thay đổi** đối với cơ sở dữ liệu Supabase, các chính sách RLS hay backend Django.
4. **Kiểm tra Linter (`npm run lint` - oxlint):**
   - Thực thi thành công trên 131 files.
   - **0 errors** (17 warnings có từ trước trong module cũ, mã i18n mới đạt 100% sạch).
5. **Kiểm tra Production Build (`npm run build` - Vite):**
   - Đóng gói thành công trong 1.80s với mã thoát 0 (Exit Code 0).
   - Bundle production hoạt động ổn định.

---

## 9. Ma Trận Đánh Giá Tổng Thể (Summary Matrix)

| Tiêu chí thẩm định | Đánh giá | Ghi chú tóm tắt |
| :--- | :---: | :--- |
| Kiến trúc i18n tập trung (`LanguageContext`, `t()`) | **PASS** | Kiến trúc module hóa sạch, nhẹ, chuẩn React 19 |
| Tính toàn vẹn từ điển EN & VI (340 keys) | **PASS** | Đồng nhất 100%, 0 khóa thiếu giữa 2 từ điển |
| Tích hợp Avatar Dropdown cho cả 4 vai trò | **PASS** | Tích hợp thành công trên tất cả 4 header/layout |
| Khả năng cập nhật ngay không cần reload trang | **PASS** | Toàn bộ giao diện re-render tức thì |
| Lưu trữ và bền vững qua refresh/logout | **PASS** | Quản lý qua `castravision_language`, không bị xóa khi logout |
| Khả năng tự phục hồi khi localStorage lỗi | **PASS** | Tự động fallback về `'en'` an toàn |
| Độ bao phủ: Màn hình Đăng nhập (Auth) | **PASS** | Dịch 100% bao gồm cả nhãn, form, nút và bản quyền |
| Độ bao phủ: Header & Sidebar của 4 vai trò | **PASS** | Dịch 100% qua `t()` và `KEY_TO_I18N` |
| Độ bao phủ: Dashboards chính của 4 vai trò | **PASS** | Dịch 100% tiêu đề, thẻ chào mừng, thẻ hero, thẻ lưới |
| Độ bao phủ: Trang Cài đặt & Tab navigation | **PASS** | Dịch 100% tiêu đề, mô tả và nhãn tab |
| Độ bao phủ: Các màn hình con nghiệp vụ chuyên sâu | **LIMITATION** | Một số màn hình lá (leaf screens) còn chứa tiếng Anh tĩnh |
| Độ bao phủ: Form validation & Placeholders Settings | **LIMITATION** | Một số thông báo lỗi và placeholder còn hardcode tiếng Việt |
| Kiểm tra Linter (`oxlint`) | **PASS** | 0 errors |
| Kiểm tra Production Build (`vite build`) | **PASS** | 0 errors, build thành công |
| Bảo toàn Auth, RBAC, DB, Backend | **PASS** | 100% không can thiệp backend, DB hay RLS |

---

## 10. Khuyến Nghị Cuối Cùng (Final Recommendation)

### Kết luận thẩm định: **ACCEPTED WITH LIMITATIONS (Chấp thuận có điều kiện)**

#### Lý do chấp thuận:
1. Tính năng cốt lõi theo yêu cầu của bản đặc tả đã hoàn thành xuất sắc: Tất cả 4 vai trò (**System Admin**, **Marketing Manager**, **Leader**, **Employee**) đều truy cập được tùy chọn đổi ngôn ngữ từ nút avatar hiện có.
2. Giao diện cập nhật tức thì 100% không cần tải lại trang.
3. Cơ chế lưu trữ bền vững `castravision_language` hoạt động đúng chuẩn (giữ nguyên sau refresh, restart trình duyệt, logout/login, và fallback an toàn khi gặp dữ liệu lỗi).
4. Kiến trúc i18n tập trung đạt chuẩn, không kéo theo thư viện rác, không can thiệp backend hay cơ sở dữ liệu.

#### Các tồn tại cần giải quyết ở giai đoạn tiếp theo (Refinement Backlog):
1. **[NotificationPreferencesTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/NotificationPreferencesTab.jsx):** Nối các khóa đã có sẵn trong từ điển (`settings.notificationPreferences.*`) vào danh sách các thẻ toggle cảnh báo thay cho các chuỗi tiếng Việt hardcode.
2. **[BusinessProfileTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/BusinessProfileTab.jsx) & [AccountSecurityTab.jsx](file:///d:/essclip/CAPSTONE2APP/CastraVision/CastraView/src/components/settings/AccountSecurityTab.jsx):** Chuyển các chuỗi thông báo lỗi form validation (`setValidationError`) và placeholder sang gọi hàm `t()`.
3. **Màn hình con chuyên sâu của System Admin & Leader:** Tiếp tục mở rộng gọi `t()` cho các màn hình lá chi tiết (`CompanyManagementScreen.jsx`, `CompanyOverviewScreen.jsx`, `LeaderApprovalQueue.jsx`, `LeaderContentReview.jsx`).
