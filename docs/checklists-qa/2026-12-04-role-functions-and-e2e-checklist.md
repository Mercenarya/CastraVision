# CastraVision — Phân Tích Chức Năng & Checklist Kịch Bản Theo Role

**Ngày lập:** 04/12/2026**Tài liệu liên quan:**

- [2026-12-01-role-data-flows (1).md](<./2026-12-01-role-data-flows%20(1).md>)
- [2026-12-03-role-activity-diagrams.md](./2026-12-03-role-activity-diagrams.md)

---

## PHẦN 1: PHÂN TÍCH TOÀN BỘ CHỨC NĂNG THEO ROLE

| Role (UI / DB)                                                       | Phạm vi truy cập                           | Nhóm chức năng chính                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Giới hạn & Ràng buộc bảo mật                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. System Admin**(`platform_role = 'system_admin'`)        | Cấp **Platform** (ngoài Workspace)   | - Dashboard tổng hợp số lượng công ty & thành viên.- Tạo công ty mới (`workspaces` + `companies`), sửa metadata, bật/tắt `Active/Inactive` tenant.- Cấp, gửi lại, thu hồi `Manager Invitations`.- Xem & đánh dấu đã đọc `Platform Notifications` (`audit_events`).- Settings cá nhân & đổi mật khẩu.                                                                                                                                                                                                                                                                                                                                                                                                                                                      | - **Bị chặn 100%** khỏi mọi business API của tenant (`403 WORKSPACE_FORBIDDEN`).- Không có tab Business Profile hay Token `.env` của doanh nghiệp.                                                                                                    |
| **2. Marketing Manager**(`workspace_members.role = 'admin'`) | Toàn **Workspace**                    | - **Workspace Members**: Duyệt/từ chối `Join Requests`, mời/thu hồi nhân sự, tạo `Teams`, phân công Role & nhiều Team, cấu hình `Recruitment`.- **Settings**: Sửa `Business Profile`, sửa `Brand Safety Rules`, quản lý tab **`Cấu hình .env & Token`** (mã hóa Fernet vào `workspace_env_settings`).- **Approvals & Budget**: Duyệt Strategy, Content, Escalated proposals và Budget mọi ngưỡng (> 20%).- **Meta Ads Full CRUD**: `READ`, `CREATE` (`PAUSED`), `UPDATE` (Meta-first), `PUBLISH` nội dung đã duyệt, `PULL_SYNC` (Batch/Celery), và **quyền `DELETE`/`ARCHIVE` duy nhất**.- **Tools**: Campaign Import, Reports (PDF/CSV lưu `reports`), Competitor Insights, Audit Log. | - Không tự duyệt proposal nội dung/budget của chính mình.- Bảo vệ `admin` cuối cùng không bị tự xóa khỏi Workspace.                                                                                                                                    |
| **3. Leader**(`workspace_members.role = 'manager'`)          | Trong **Team** được phân công     | - **Overview & Performance**: Xem KPI, biểu đồ theo ngày/tiền tệ.- **Quản lý Task**: Giao task cho Employee trong Team (`workspace_tasks`).- **Strategy Studio & Content Gen**: Tạo chiến lược/nội dung kèm **AI Content Studio** & **AI Validation**.- **Approvals**: Duyệt/Từ chối/Yêu cầu sửa nội dung trong Team; **Escalate** lên Manager; duyệt Budget **≤ 20%**.- **Campaign Import**: Preview → Commit vào `campaign_performance`.- **Meta Ads Vận hành**: `READ`, `CREATE` (`PAUSED`), `UPDATE`, `PUBLISH` nội dung đã duyệt, `PULL_SYNC`.                                                                                                                                      | - **Không** được `DELETE` trên Meta Ads (`403 PERMISSION_DENIED`).- **Không** thấy tab `Cấu hình .env & Token` và `Brand Safety Rules` trong Settings.- **Không** tự approve bài của chính mình (`SELF_APPROVAL_FORBIDDEN`). |
| **4. Employee**(`workspace_members.role = 'member'`)         | **Task được giao** & **Team** | - **Overview & My Tasks**: Xem task được giao, cập nhật tiến độ (`todo` → `in_progress` → `completed`), liên kết `proposal_id`.- **Assigned Campaigns & Meta Ads (Read-only)**: Xem danh sách Campaign, số lượng Nhóm QC, số lượng Ads, chỉ số Insights (dùng kết nối Meta do Manager đã cấu hình).- **Strategy Reference**: Đọc Approved Strategy làm mẫu.- **Content Gen**: Dùng AI Content Studio (5 phần + số ký tự), **AI Validation**, **Brand Safety Check**, `Save Draft`, sửa theo feedback (`Revise`) và `Submit`.                                                                                                                                                                               | - **Chỉ `READ`** trên Meta Ads (`POST/PUT/DELETE/SYNC` trả `403`).- Không tạo campaign mới, không sửa Business Profile/Rules/Settings `.env`, không tải Reports công ty.                                                                        |

---

## PHẦN 2: BỘ CHECKLIST CHẠY KỊCH BẢN THEO ROLE

### Giai đoạn A — System Admin (`platform_role = 'system_admin'`)

- [ ] **SA-01 | Tạo Company & Cấp lời mời Manager**: Tạo công ty thử nghiệm → kiểm tra tạo `workspaces`, `companies`, `manager_invitations` (`pending`).
- [ ] **SA-02 | Gửi / Thu hồi lời mời**: Bấm Send/Resend và thử Revoke một lời mời chưa dùng → kiểm tra `delivery_status` và `status = revoked`.
- [ ] **SA-03 | Khóa / Mở Tenant (`Active` ↔ `Inactive`)**: Tắt `Inactive` một công ty thử nghiệm → dùng token tenant của công ty đó gọi API bất kỳ → xác nhận server chặn `403 WORKSPACE_INACTIVE`. Bật lại `Active`.
- [ ] **SA-04 | Ranh giới cô lập Platform**: Dùng token System Admin gọi `/api/marketing/meta-hierarchy/` hoặc `/api/workspace/env-settings/` → phải trả `403 WORKSPACE_FORBIDDEN`.

### Giai đoạn B — Marketing Manager (`role = 'admin'`)

- [ ] **MM-01 | Accept lời mời & Đăng nhập**: Nhận link mời Manager → đặt mật khẩu → vào đúng Workspace.
- [ ] **MM-02 | Cấu hình `.env` & Token (Mã hóa Fernet → Supabase)**: Vào `Settings` → tab `Cấu hình .env & Token` → bấm **Nạp từ .env & Lưu Supabase** (đảm bảo có `NVIDIA_API_KEY`, `FB_ACCESS_TOKEN`, `FB_AD_ACCOUNT_ID`, `FB_PAGE_ID`) → reload trang kiểm tra trạng thái `Supabase (Đã mã hóa)` và các secret đều bị che (`•••••`).
- [ ] **MM-03 | Business Profile & Brand Safety Rules**: Cập nhật thông tin doanh nghiệp và thêm từ khóa cấm vào Brand Safety Rules → lưu thành công.
- [ ] **MM-04 | Quản trị Teams & Nhân sự**: Tạo Team → mời/duyệt **Leader** và **Employee** vào đúng Team → reload kiểm tra vẫn giữ đủ Team đã gán.
- [ ] **MM-05 | Duyệt Chiến lược & Escalated Proposals**: Duyệt một chiến lược thành **Approved Strategy**; xử lý đề xuất nội dung hoặc Budget **> 20%** do Leader chuyển cấp (`Escalate`).
- [ ] **MM-06 | Meta Ads Full CRUD & Soft-Delete**:
  - Tạo Campaign/AdSet/Ad mới → kiểm tra mặc định **`PAUSED`**.
  - Bật `ACTIVE` hoặc sửa ngân sách → kiểm tra `meta_sync_logs` ghi `SUCCESS` (không lộ token).
  - Xóa (`DELETE`) một test Ad/Campaign trên Meta → kiểm tra Meta nhận `DELETED` và DB soft-delete (`sync_status = DELETED`).
- [ ] **MM-07 | Reports, Competitors & Audit Log**: Xuất Report PDF/CSV và tải lại từ lịch sử; lưu hồ sơ Competitor; lọc Audit Log theo `entity_type` và xuất CSV.

### Giai đoạn C — Leader (`role = 'manager'`)

- [ ] **LD-01 | Kiểm tra phạm vi Team & Settings**: Vào `Settings` → xác nhận Business Profile là Read-only và **không** thấy tab `Cấu hình .env & Token` hay `Brand Safety Rules`.
- [ ] **LD-02 | Giao Task cho Employee**: Chọn Campaign thuộc Team → tạo Task cho đúng Employee thuộc Team đó → xác nhận Employee thấy ở `My Tasks`.
- [ ] **LD-03 | Strategy Studio + AI Validation**: Nhập Mục tiêu & Đối tượng → bấm **Phân tích & Đánh giá AI** → áp dụng đề xuất cải thiện → tạo nháp chiến lược và gửi Manager duyệt (không tự approve bài mình).
- [ ] **LD-04 | Duyệt Proposal của Employee**:
  - Bấm **Phân tích & Đánh giá AI** ngay trong `LeaderProposalReview` để xem điểm 5 tiêu chí.
  - Thử nhánh **Request revision** (nhập lý do) → xác nhận Employee nhận thông báo & thấy lý do.
  - Sau khi Employee sửa & Submit lại → bấm **Approve** (`ad_contents.status = approved`).
- [ ] **LD-05 | Campaign Import & Budget ≤ 20%**: Upload file CSV/XLSX nhỏ → kiểm tra **Preview** (chưa ghi DB) → bấm **Commit** → kiểm tra số liệu xuất hiện trên biểu đồ Performance; thử duyệt Budget ≤ 20% (đạt) và > 20% (bắt buộc Escalate).
- [ ] **LD-06 | Meta Ads Publish & Quyền hạn**:
  - Đẩy `ad_contents` đã `approved` lên Meta (`POST /creative/`) → kiểm tra tạo `AdCreative` + `Ad` ở trạng thái **`PAUSED`**.
  - Chạy `Pull Sync` → kiểm tra hiển thị đủ số **Nhóm QC** và **Quảng cáo** trong từng chiến dịch.
- [ ] **LD-07 | Kiểm tra chặn `DELETE` trên Meta**: Thử gọi `DELETE /api/marketing/meta-hierarchy/campaign/<id>/` bằng token Leader → phải bị chặn `403 PERMISSION_DENIED`.

### Giai đoạn D — Employee (`role = 'member'`)

- [ ] **EM-01 | My Tasks & Assigned Campaigns**: Đăng nhập → kiểm tra chỉ thấy Task giao cho mình và Campaign thuộc Team của mình.
- [ ] **EM-02 | Meta Ads Read-only (Kế thừa kết nối của Manager)**: Mở màn hình Meta Ads của Employee → xác nhận tải thành công danh sách Campaign, số **Nhóm QC (`adsets.length`)**, số **Quảng cáo (`ads.length`)** và Insights; gọi `POST/PUT/DELETE` vào Meta phải trả `403`.
- [ ] **EM-03 | Strategy Reference → Content Gen 5 phần**:
  - Chọn **Campaign** + **Approved Strategy**.
  - Dùng **AI Agent Content Studio** nhập yêu cầu + số ký tự (VD: `300`) → kiểm tra **Global Loading Dialog** (icon 12 vạch tròn) hiển thị và kết quả tách đủ 5 phần (`Proposal Title`, `Hook (0–3s)`, `Headline`, `Body copy`, `Call to action`).
  - Bấm **Áp dụng toàn bộ** → kiểm tra Body đúng số ký tự, Hook không bị lặp trong Body.
- [ ] **EM-04 | AI Validation & Brand Safety**: Bấm **Phân tích & Đánh giá AI** để xem điểm/đề xuất → áp dụng cải thiện → chạy **Content Safety Check** kiểm tra từ khóa cấm của Manager.
- [ ] **EM-05 | Save Draft → Link Task → Submit → Revise**:
  - Bấm **Lưu bản nháp** (`draft`) → vào `My Tasks` liên kết `proposal_id` → vào `My Submissions` bấm **Submit** (`pending`).
  - Khi Leader yêu cầu sửa (`revision_requested`), sửa lại Body → lưu (`revise`) → Submit lại.
- [ ] **EM-06 | Hoàn tất Task**: Sau khi Proposal được `approved`, cập nhật trạng thái Task sang `completed` → Leader/Manager kiểm tra thấy `completed`.

### Giai đoạn E — Kiểm thử chéo & Bảo mật (Cross-Role & Resilience)

- [ ] **SEC-01 | Cross-Tenant IDOR**: Dùng token của User Workspace A gửi kèm header `X-Workspace-ID: <Workspace_B_UUID>` → mọi endpoint phải trả `403`.
- [ ] **SEC-02 | Unscoped Workspace Meta**: Dùng Workspace mới chưa cấu hình Token Meta trong `Settings` gọi `/api/marketing/meta-hierarchy/` → phải trả `503 META_WORKSPACE_CONNECTION_REQUIRED` (không lấy nhầm `.env` hay data mẫu).
- [ ] **SEC-03 | Audit Log Redaction & Zero Denominator**: Kiểm tra `GET /api/marketing/meta-hierarchy/sync-logs/` không lộ `access_token`/`app_secret`; chiến dịch có `spend = 0` / `conversions = 0` trả `roas = null`, `cpa = null` (không lỗi chia cho `0`).
- [ ] **SEC-04 | UX Global Loading Dialog**: Xác nhận mọi thao tác ghi (`POST/PUT/PATCH/DELETE`) đều bật `GlobalLoadingDialog` với thông điệp đúng ngữ cảnh và tự đóng khi hoàn tất hoặc báo lỗi.
