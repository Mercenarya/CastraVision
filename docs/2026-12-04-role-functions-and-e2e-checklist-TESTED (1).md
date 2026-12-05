# Kết quả kiểm thử checklist 4 role — 04/12/2026

**18/28 mục đạt trong môi trường local; 7 mục đạt một phần; 2 mục chờ Meta test thật; 1 mục lỗi tái hiện.**

- `[x] PASS`: đạt yêu cầu trong phạm vi kiểm thử được ghi ngay dưới từng mục; không đồng nghĩa đã thử trên hosted.
- `[ ] PARTIAL`: một phần chạy được, còn điều kiện chưa kiểm chứng.
- `[ ] WAIT_EXTERNAL`: chờ cấu hình đích Meta test. Chưa chạy thao tác quảng cáo thật hoặc AI trả phí.
- `[ ] FAIL`: có hành vi sai đã tái hiện; không tích đạt chỉ vì các nhánh khác của mục đó chạy.

**Môi trường:** main `b9543b4` cùng các file untracked đang có trên máy; Supabase local riêng `CastraVision-role-checklist-test`, API 47321 / DB 47322; frontend QA 4874 / backend QA 4881. Không đọc `.env`, không ghi hosted, không sửa source app, không commit/push. Dữ liệu và tài khoản thử là tổng hợp. Email dùng Mailpit local.

**Lưu ý baseline:** local có 28 migration tracked trên main + 1 migration content-policy untracked; 20 SQL test files gồm 1 file untracked. Kết quả không phải chứng nhận riêng checkout main sạch hoặc database hosted hiện tại. Media safety trên nhánh Dat không nằm trong baseline main này.

[Báo cáo bằng chứng, lỗi và kết quả hồi quy](../audits/2026-12-04/role-checklist/README.md).

---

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

- [x] **SA-01 | Tạo Company & Cấp lời mời Manager**: Tạo công ty thử nghiệm → kiểm tra tạo `workspaces`, `companies`, `manager_invitations` (`pending`).

  **Kết quả 04/12/2026: PASS.** Local Auth/API/RPC và truy vấn DB thật xác nhận đúng workspace, company và lời mời pending. Danh bạ System Admin hiển thị lại các công ty đã tạo.

- [x] **SA-02 | Gửi / Thu hồi lời mời**: Bấm Send/Resend và thử Revoke một lời mời chưa dùng → kiểm tra `delivery_status` và `status = revoked`.

  **Kết quả 04/12/2026: PASS.** Đã gửi, gửi lại sau khoảng chờ chống spam và thu hồi lời mời chưa dùng; reload đúng trạng thái. Email đến Mailpit local, chưa xác nhận Gmail/SMTP hosted.

- [x] **SA-03 | Khóa / Mở Tenant (`Active` ↔ `Inactive`)**: Tắt `Inactive` một công ty thử nghiệm → dùng token tenant của công ty đó gọi API bất kỳ → xác nhận server chặn `403 WORKSPACE_INACTIVE`. Bật lại `Active`.

  **Kết quả 04/12/2026: PASS.** JWT cấp trước khi khóa bị 403 WORKSPACE_INACTIVE; mở Active lại thì cùng JWT truy cập được. Kiểm thử công ty local riêng.

- [x] **SA-04 | Ranh giới cô lập Platform**: Dùng token System Admin gọi `/api/marketing/meta-hierarchy/` hoặc `/api/workspace/env-settings/` → phải trả `403 WORKSPACE_FORBIDDEN`.

  **Kết quả 04/12/2026: PASS.** JWT System Admin gọi cả Meta hierarchy và env-settings đều 403 WORKSPACE_FORBIDDEN. UI chỉ hiển thị metadata và tổng membership.


### Giai đoạn B — Marketing Manager (`role = 'admin'`)

- [x] **MM-01 | Accept lời mời & Đăng nhập**: Nhận link mời Manager → đặt mật khẩu → vào đúng Workspace.

  **Kết quả 04/12/2026: PASS.** Email local thực → link xác nhận → đặt mật khẩu → đăng nhập bằng mật khẩu → accept RPC → đúng Workspace và role admin. Không dùng link/email thật.

- [ ] **MM-02 | Cấu hình `.env` & Token (Mã hóa Fernet → Supabase)**: Vào `Settings` → tab `Cấu hình .env & Token` → bấm **Nạp từ .env & Lưu Supabase** (đảm bảo có `NVIDIA_API_KEY`, `FB_ACCESS_TOKEN`, `FB_AD_ACCOUNT_ID`, `FB_PAGE_ID`) → reload trang kiểm tra trạng thái `Supabase (Đã mã hóa)` và các secret đều bị che (`•••••`).

  **Kết quả 04/12/2026: PARTIAL.** Giá trị giả được mã hóa Fernet, lưu DB, đọc lại che khóa; UI reload đúng nguồn Supabase và input secret rỗng. Đã bấm lưu trên UI. Chưa thử nút nạp .env; không đọc .env và không xác nhận khóa Meta/AI hợp lệ.

- [x] **MM-03 | Business Profile & Brand Safety Rules**: Cập nhật thông tin doanh nghiệp và thêm từ khóa cấm vào Brand Safety Rules → lưu thành công.

  **Kết quả 04/12/2026: PASS.** Business Profile và quy tắc riêng doanh nghiệp lưu/đọc lại qua API thật; UI lưu mục tiêu marketing, Leader đọc lại đúng nội dung ở chế độ read-only.

- [x] **MM-04 | Quản trị Teams & Nhân sự**: Tạo Team → mời/duyệt **Leader** và **Employee** vào đúng Team → reload kiểm tra vẫn giữ đủ Team đã gán.

  **Kết quả 04/12/2026: PASS.** Tạo Team, mời/accept Leader và Employee, duyệt yêu cầu gia nhập Employee; phân Leader hai Team và reload giữ đủ. Dữ liệu/tài khoản tổng hợp chỉ ở local.

- [x] **MM-05 | Duyệt Chiến lược & Escalated Proposals**: Duyệt một chiến lược thành **Approved Strategy**; xử lý đề xuất nội dung hoặc Budget **> 20%** do Leader chuyển cấp (`Escalate`).

  **Kết quả 04/12/2026: PASS.** Chiến lược nhập tay được MM duyệt; ngân sách >20% bị Leader chặn, chuyển cấp rồi MM duyệt thành công. MM/Leader tự duyệt content của mình bị 403 SELF_APPROVAL_FORBIDDEN. Đây không phải phép thử sinh chiến lược bằng AI.

- [ ] **MM-06 | Meta Ads Full CRUD & Soft-Delete**:

  **Kết quả 04/12/2026: WAIT_EXTERNAL.** Chưa chạy CREATE/ACTIVE/đổi ngân sách/DELETE lên Meta thật. Bạn xác nhận có tài khoản test nhưng chưa cung cấp Workspace, act_ID và cấu hình an toàn để xác định đích. Không dùng token cũ trong chat.

  - Tạo Campaign/AdSet/Ad mới → kiểm tra mặc định **`PAUSED`**.
  - Bật `ACTIVE` hoặc sửa ngân sách → kiểm tra `meta_sync_logs` ghi `SUCCESS` (không lộ token).
  - Xóa (`DELETE`) một test Ad/Campaign trên Meta → kiểm tra Meta nhận `DELETED` và DB soft-delete (`sync_status = DELETED`).
- [x] **MM-07 | Reports, Competitors & Audit Log**: Xuất Report PDF/CSV và tải lại từ lịch sử; lưu hồ sơ Competitor; lọc Audit Log theo `entity_type` và xuất CSV.

  **Kết quả 04/12/2026: PASS.** PDF có header %PDF-, CSV có nội dung, lưu reports và tải lại lịch sử thành công; competitor có profile/source/date lưu và reload. Profile là fixture minh họa, không phải nghiên cứu đối thủ thật. Trên UI Audit Log lọc ad_contents và export CSV thật 6 dòng, 1.152 byte.


### Giai đoạn C — Leader (`role = 'manager'`)

- [x] **LD-01 | Kiểm tra phạm vi Team & Settings**: Vào `Settings` → xác nhận Business Profile là Read-only và **không** thấy tab `Cấu hình .env & Token` hay `Brand Safety Rules`.

  **Kết quả 04/12/2026: PASS.** UI Settings không có tab env/rules; Business Profile có 0 input/textarea sửa được. Gọi trực tiếp API sửa profile/rules/env bằng JWT Leader bị 403.

- [x] **LD-02 | Giao Task cho Employee**: Chọn Campaign thuộc Team → tạo Task cho đúng Employee thuộc Team đó → xác nhận Employee thấy ở `My Tasks`.

  **Kết quả 04/12/2026: PASS.** Leader tạo task cho Employee đúng Team qua API, task lưu DB và xuất hiện trong My Tasks; task của Employee khác không xuất hiện.

- [ ] **LD-03 | Strategy Studio + AI Validation**: Nhập Mục tiêu & Đối tượng → bấm **Phân tích & Đánh giá AI** → áp dụng đề xuất cải thiện → tạo nháp chiến lược và gửi Manager duyệt (không tự approve bài mình).

  **Kết quả 04/12/2026: PARTIAL.** Tạo chiến lược nhập tay, gửi/duyệt và chặn tự duyệt đã kiểm chứng. Chưa gọi provider AI thật để xác nhận phân tích và áp dụng cải thiện.

- [ ] **LD-04 | Duyệt Proposal của Employee**:

  **Kết quả 04/12/2026: PARTIAL.** Request revision có lý do, thông báo, Employee sửa/gửi lại và Leader approve đều chạy qua API/DB thật. Chưa kiểm chứng AI chấm đủ 5 tiêu chí với provider thật.

  - Bấm **Phân tích & Đánh giá AI** ngay trong `LeaderProposalReview` để xem điểm 5 tiêu chí.
  - Thử nhánh **Request revision** (nhập lý do) → xác nhận Employee nhận thông báo & thấy lý do.
  - Sau khi Employee sửa & Submit lại → bấm **Approve** (`ad_contents.status = approved`).
- [x] **LD-05 | Campaign Import & Budget ≤ 20%**: Upload file CSV/XLSX nhỏ → kiểm tra **Preview** (chưa ghi DB) → bấm **Commit** → kiểm tra số liệu xuất hiện trên biểu đồ Performance; thử duyệt Budget ≤ 20% (đạt) và > 20% (bắt buộc Escalate).

  **Kết quả 04/12/2026: PASS.** CSV preview chưa ghi dữ liệu; commit ghi 1 performance row; API/UI Performance hiển thị ROAS 2,5, revenue 250, ngân sách 1.000 USD. <=20% Leader duyệt, >20% buộc chuyển cấp. Đã thử CSV, chưa thử thêm định dạng XLSX.

- [ ] **LD-06 | Meta Ads Publish & Quyền hạn**:

  **Kết quả 04/12/2026: WAIT_EXTERNAL.** Chưa publish creative/ad hoặc Pull Sync thành công với Meta test thật; không đánh dấu đạt chỉ dựa vào mock.

  - Đẩy `ad_contents` đã `approved` lên Meta (`POST /creative/`) → kiểm tra tạo `AdCreative` + `Ad` ở trạng thái **`PAUSED`**.
  - Chạy `Pull Sync` → kiểm tra hiển thị đủ số **Nhóm QC** và **Quảng cáo** trong từng chiến dịch.
- [x] **LD-07 | Kiểm tra chặn `DELETE` trên Meta**: Thử gọi `DELETE /api/marketing/meta-hierarchy/campaign/<id>/` bằng token Leader → phải bị chặn `403 PERMISSION_DENIED`.

  **Kết quả 04/12/2026: PASS.** DELETE bằng JWT Leader bị 403 PERMISSION_DENIED trước khi gọi provider.


### Giai đoạn D — Employee (`role = 'member'`)

- [ ] **EM-01 | My Tasks & Assigned Campaigns**: Đăng nhập → kiểm tra chỉ thấy Task giao cho mình và Campaign thuộc Team của mình.

  **Kết quả 04/12/2026: PARTIAL.** My Tasks và API campaign nội bộ đã chứng minh giới hạn theo người/Team, foreign-Team detail bị chặn. Nhưng Assigned Campaigns UI hiện là Meta hierarchy, chưa xác minh danh sách live Meta theo Team; không coi API nội bộ là bằng chứng cho màn Meta.

- [ ] **EM-02 | Meta Ads Read-only (Kế thừa kết nối của Manager)**: Mở màn hình Meta Ads của Employee → xác nhận tải thành công danh sách Campaign, số **Nhóm QC (`adsets.length`)**, số **Quảng cáo (`ads.length`)** và Insights; gọi `POST/PUT/DELETE` vào Meta phải trả `403`.

  **Kết quả 04/12/2026: FAIL.** Tái hiện thật: khi Meta API lỗi, màn Assigned Campaigns vẫn hiện tài khoản volga advertisement và số đếm 11/3/1/5/1/1 dù danh sách rỗng. Backend bị ngắt mạng provider trong môi trường QA trả 500 chung. Employee POST/PUT/DELETE/SYNC bị 403 đúng; phần read/live counts chưa đạt.

- [ ] **EM-03 | Strategy Reference → Content Gen 5 phần**:

  **Kết quả 04/12/2026: PARTIAL.** UI có chọn chiến dịch, approved strategy và đủ 5 ô biên tập. Chưa gọi AI thật để kiểm chứng body đúng 300 ký tự, không lặp hook, áp dụng toàn bộ và loading của lần sinh. Ngoài ra Employee UI/API cho tạo strategy draft, khác mô tả Strategy Reference chỉ đọc; cần chốt nghiệp vụ, chưa chứng minh leo thang quyền duyệt.

  - Chọn **Campaign** + **Approved Strategy**.
  - Dùng **AI Agent Content Studio** nhập yêu cầu + số ký tự (VD: `300`) → kiểm tra **Global Loading Dialog** (icon 12 vạch tròn) hiển thị và kết quả tách đủ 5 phần (`Proposal Title`, `Hook (0–3s)`, `Headline`, `Body copy`, `Call to action`).
  - Bấm **Áp dụng toàn bộ** → kiểm tra Body đúng số ký tự, Hook không bị lặp trong Body.
- [ ] **EM-04 | AI Validation & Brand Safety**: Bấm **Phân tích & Đánh giá AI** để xem điểm/đề xuất → áp dụng cải thiện → chạy **Content Safety Check** kiểm tra từ khóa cấm của Manager.

  **Kết quả 04/12/2026: PARTIAL.** Quy tắc Brand Safety doanh nghiệp lưu thật và phát hiện cụm từ đã cấu hình. Chưa kiểm chứng điểm/cải thiện từ AI thật. Check quy tắc không phải bằng chứng có chốt chặn mọi đường ghi.

- [x] **EM-05 | Save Draft → Link Task → Submit → Revise**:

  **Kết quả 04/12/2026: PASS.** Draft → task.proposal_id → submit → revision reason/notification → revise → resubmit chạy với JWT user thật và dữ liệu DB local.

  - Bấm **Lưu bản nháp** (`draft`) → vào `My Tasks` liên kết `proposal_id` → vào `My Submissions` bấm **Submit** (`pending`).
  - Khi Leader yêu cầu sửa (`revision_requested`), sửa lại Body → lưu (`revise`) → Submit lại.
- [x] **EM-06 | Hoàn tất Task**: Sau khi Proposal được `approved`, cập nhật trạng thái Task sang `completed` → Leader/Manager kiểm tra thấy `completed`.

  **Kết quả 04/12/2026: PASS.** ad_contents đã approved; cập nhật task completed và đọc lại đúng ở Employee, Leader, MM. UI My Tasks hiển thị completed.


### Giai đoạn E — Kiểm thử chéo & Bảo mật (Cross-Role & Resilience)

- [x] **SEC-01 | Cross-Tenant IDOR**: Dùng token của User Workspace A gửi kèm header `X-Workspace-ID: <Workspace_B_UUID>` → mọi endpoint phải trả `403`.

  **Kết quả 04/12/2026: PASS.** 65/65 trường hợp header Workspace khác trả 403 trên ma trận business endpoints đã liệt kê. Không bao gồm URL public, personal/onboarding hoặc platform; không diễn giải thành chứng minh mọi URL của ứng dụng.

- [x] **SEC-02 | Unscoped Workspace Meta**: Dùng Workspace mới chưa cấu hình Token Meta trong `Settings` gọi `/api/marketing/meta-hierarchy/` → phải trả `503 META_WORKSPACE_CONNECTION_REQUIRED` (không lấy nhầm `.env` hay data mẫu).

  **Kết quả 04/12/2026: PASS.** Workspace mới chưa có cấu hình trả 503 META_WORKSPACE_CONNECTION_REQUIRED, không dùng kết nối .env chung hoặc dữ liệu mẫu làm kết quả API.

- [x] **SEC-03 | Audit Log Redaction & Zero Denominator**: Kiểm tra `GET /api/marketing/meta-hierarchy/sync-logs/` không lộ `access_token`/`app_secret`; chiến dịch có `spend = 0` / `conversions = 0` trả `roas = null`, `cpa = null` (không lỗi chia cho `0`).

  **Kết quả 04/12/2026: PASS.** Marker bí mật GIẢ lồng nhiều cấp được redact trước khi ghi DB thật; GET sync-logs không trả payload/marker. Batch Meta giả lập số 0 chạy thuật toán thật trả ROAS/CPA null; không gọi Meta thật. Hai lỗi đầu trong helper (action ngoài CHECK, chờ payload vốn không được API trả) đã sửa ở helper, không phải lỗi sản phẩm.

- [ ] **SEC-04 | UX Global Loading Dialog**: Xác nhận mọi thao tác ghi (`POST/PUT/PATCH/DELETE`) đều bật `GlobalLoadingDialog` với thông điệp đúng ngữ cảnh và tự đóng khi hoàn tất hoặc báo lỗi.

  **Kết quả 04/12/2026: PARTIAL.** Đã thấy GlobalLoadingDialog xuất hiện rồi đóng khi lưu env/profile trên UI; thông điệp quan sát là chung. Chưa kiểm đủ mọi POST/PUT/PATCH/DELETE, ngữ cảnh và nhánh lỗi; không đánh dấu toàn bộ đạt.

