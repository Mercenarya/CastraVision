
Dưới đây là **mối liên hệ chức năng giữa 4 Role** trong hệ thống **CastraVision** (từ khởi tạo tenant, điều phối chiến dịch, sản xuất nội dung đến kiểm soát ngân sách và báo cáo):

```mermaid
flowchart TD
    SA["System Admin"] -->|"1. Tạo Workspace & Mời Manager"| MM["Marketing Manager (admin)"]
    MM -->|"2. Tạo Team, Duyệt đơn & Phân Role/Team"| L["Leader (manager)"]
    MM -->|"2. Mời / Duyệt nhân sự vào Team"| E["Employee (member)"]
    MM -->|"3. Cấu hình Business Profile, Brand Safety & Token"| CFG["Nền tảng & Chính sách Workspace"]

    CFG -->|"Định hướng & Kiểm duyệt"| L
    CFG -->|"Luật Brand Safety & Brief"| E

    L -->|"4. Tạo Strategy Studio"| MM
    MM -->|"5. Duyệt thành Approved Strategy"| L
    MM -->|"5. Approved Strategy làm mẫu"| E

    L -->|"6. Giao Task theo Campaign"| E
    E -->|"7. Content Gen + Link Task + Submit"| L
    L -->|"8a. Approve / Request revision / Reject"| E
    L -->|"8b. Escalate nội dung hoặc Budget > 20%"| MM

    L -->|"9. Import Campaign Performance"| PERF["Dữ liệu Hiệu suất & Meta Sync"]
    MM -->|"9. Import / Sync Meta & Xuất Reports / Audit"| PERF
```

---

### Chi tiết 5 chuỗi liên kết chính giữa các Role

1. **Chuỗi Khởi tạo & Cô lập phạm vi (`System Admin` → `Marketing Manager` → `Leader` / `Employee`)**

   - **System Admin** tạo doanh nghiệp (`workspaces`), quản lý trạng thái `Active/Inactive` (khóa/mở toàn bộ tenant) và cấp lời mời cho **Marketing Manager** đầu tiên, nhưng **không được xem** dữ liệu nghiệp vụ bên trong.
   - **Marketing Manager** tạo các `Team`, duyệt yêu cầu gia nhập, mời nhân sự và gán `Leader` / `Employee` vào từng Team. Phạm vi hiển thị `Campaigns`, `Tasks`, `Approvals` của Leader và Employee phụ thuộc trực tiếp vào phân công này.
2. **Chuỗi Định hướng & Sản xuất nội dung (`Marketing Manager` ↔ `Leader` ↔ `Employee`)**

   - **Marketing Manager** thiết lập **Business Profile** (mục tiêu, khách hàng, ngân sách) và **Brand Safety Rules** (từ khóa cấm).
   - **Leader** (hoặc Manager) tạo chiến lược ở **Strategy Studio** → gửi duyệt để thành **Approved Strategy**.
   - **Employee** đọc **Approved Strategy** ở mục `Strategy Reference`, dùng làm mẫu trong **Content Gen** (có AI Content Gen, AI Validation và kiểm tra Brand Safety theo luật của Manager), lưu nháp rồi **Submit** để **Leader** duyệt.
   - Nếu **Leader** chọn **Request revision** hoặc **Reject**, hệ thống gửi lý do + thông báo ngược lại cho **Employee** sửa và gửi lại; nếu **Escalate**, đề xuất được đẩy lên **Marketing Manager**.
3. **Chuỗi Giao việc & Theo dõi thực thi (`Leader` / `Marketing Manager` → `Employee`)**

   - **Leader** (hoặc Manager) giao Task gắn với một `Campaign` thuộc Team cho **Employee**.
   - **Employee** cập nhật tiến độ (`todo` → `in_progress` → `completed`) và gắn Proposal mình đã tạo (`workspace_tasks.proposal_id`) vào Task để **Leader / Manager** đối chiếu cả tiến độ công việc lẫn trạng thái duyệt nội dung.
4. **Chuỗi Dữ liệu Hiệu suất, Ngân sách & Báo cáo (`Leader` ↔ `Marketing Manager`)**

   - **Leader** hoặc **Marketing Manager** nạp dữ liệu hiệu suất qua **Campaign Import** (`campaign_performance`), phục vụ chung cho biểu đồ `Overview / Performance` và đề xuất phân bổ ngân sách.
   - **Leader** chỉ được tự duyệt đề xuất ngân sách của người khác trong ngưỡng **≤ 20%**; các đề xuất vượt **> 20%** bắt buộc chuyển cấp (**Escalate**) để **Marketing Manager** phê duyệt trước khi cập nhật ngân sách kế hoạch của Campaign.
   - **Marketing Manager** sử dụng nguồn dữ liệu này để xuất **Reports** (PDF/CSV có lưu lịch sử), nghiên cứu đối thủ (**Competitor Insights**) và kiểm tra toàn bộ lịch sử thao tác ở **Audit Log**.
5. **Chuỗi Đồng bộ Meta Ads (khi triển khai Giai đoạn 2)**

   - **Marketing Manager**: Kết nối & lưu Token/Ad Account/Page/Pixel mã hóa cho Workspace, toàn quyền `READ / CREATE / UPDATE / DELETE / SYNC`.
   - **Leader**: Lên kế hoạch, tạo/cập nhật Campaign, Ad Set, Ad Creative, Ad trong phạm vi Team (`READ / CREATE / UPDATE`, mặc định tạo `PAUSED`).
   - **Employee**: Chỉ `READ` cấu trúc & chỉ số Meta Ads để lấy ngữ cảnh viết nội dung và tối ưu quảng cáo.

Nếu bạn đã thống nhất mô hình này, hãy xác nhận để tôi tiến hành **Giai đoạn 2** (tạo Migration DB + xây dựng `MetaAdsClient`, `MetaSyncService`, phân quyền RBAC và API đồng bộ 2 chiều).





***có nghĩa là proposal được duyệt, thì nội dung đó sẽ được thêm vào để làm Ads chạy cho Campaigns của Meta ads ?***

**Đúng về mặt mục tiêu nghiệp vụ, nhưng có sự khác biệt giữa *hiện tại* và *sau khi triển khai Giai đoạn 2*:**

### 1. Hiện trạng hiện tại trong code

- Khi một Proposal nội dung (`ad_content`) được **Approve**, hệ thống **mới chỉ cập nhật trong DB nội bộ** (`approvals.status = 'approved'` và `ad_contents.status = 'approved'`).
- Nó **chưa tự động đẩy lên Meta Ads** để tạo Ad hay chạy quảng cáo.

### 2. Luồng chuẩn khi triển khai Giai đoạn 2 (Two-way Sync Meta Ads)

Khi tích hợp đồng bộ 2 chiều với Meta Marketing API, luồng sẽ đi qua **3 bước an toàn** thay vì vừa duyệt là tự chạy trừ tiền ngay:

1. **Duyệt nội bộ (`Approved`)**:
   - **Employee** tạo nội dung (`Hook`, `Headline`, `Body`, `CTA`) gắn với `Campaign`.
   - **Leader / Marketing Manager** kiểm tra và bấm **Approve** $\rightarrow$ `ad_contents.status = 'approved'`.
2. **Đẩy sang Meta Ads làm Ad Creative & Ad (Mặc định `PAUSED`)**:
   - Từ `ad_contents` đã duyệt (hoặc khi bấm **"Sync / Publish to Meta"**), `MetaSyncService` sẽ:
     - Tạo **Ad Creative** (`act_{ad_account_id}/adcreatives`) từ `page_id`, `headline`, `body` (`description`), `cta`, `link_url`/media.
     - Tạo **Ad** (`act_{ad_account_id}/ads`) gắn `creative_id` đó vào **Ad Set** của **Campaign** tương ứng trên Meta.
     - Lưu `meta_creative_id`, `meta_ad_id` vào DB với trạng thái mặc định **`PAUSED`** (để kiểm tra lại trên Ads Manager, tránh phát sinh chi tiêu ngoài ý muốn).
3. **Kích hoạt chạy thật (`ACTIVE`)**:
   - **Leader / Marketing Manager** chủ động bấm **Bật (`ACTIVE`)** trên giao diện quản lý Meta Ads $\rightarrow$ gọi Meta API cập nhật `status = ACTIVE` $\rightarrow$ quảng cáo mới chính thức phân phối và chi tiêu ngân sách trên Meta.

Nếu bạn đồng ý với luồng 3 bước này (duyệt nội bộ $\rightarrow$ tạo Meta Creative/Ad ở trạng thái `PAUSED` $\rightarrow$ chủ động bật `ACTIVE`), tôi có thể bắt đầu triển khai **Giai đoạn 2** ngay.







Created 20261203120000_meta_two_way_sync.sql
Edited env_settings_api.py
Edited env_settings_api.py
Created meta_client.py
Ran check if CastraServices/tasks.py exists
Analyzed tasks.py:L1-25
Created meta_sync_service.py
Edited tasks.py
Analyzed test_competitor_research.py:L125-149
Edited meta_ads_api.py
Edited urls.py
Created test_meta_two_way_sync.py
Ran run full CastraServices test suite · Exited with code 1
Checked task Run full CastraServices test suite
Edited test_meta_two_way_sync.py
Edited test_meta_two_way_sync.py
Ran run full CastraServices test suite

Đã hoàn tất **Giai đoạn 2: Thiết kế và triển khai cơ chế đồng bộ 2 chiều (Two-way Sync + Full CRUD)** với **Meta Marketing API (Graph API v26.0+ / v27.0)**.

### 1. Migration DB & Credentials theo Workspace

- **Supabase Migration** ([20261203120000_meta_two_way_sync.sql](file:///e:/CastraVision/CastraVision/supabase/migrations/20261203120000_meta_two_way_sync.sql)):
  - Mở rộng `public.campaigns` (`ad_account_id`, `meta_campaign_id`, `objective`, `daily_budget`, `lifetime_budget`, `sync_status`, `last_synced_at`, `sync_error_log`, `deleted_at`) và `public.ad_contents` (`meta_creative_id`, `meta_ad_id`, `sync_status`, `last_synced_at`, `sync_error_log`).
  - Tạo mới các bảng có RLS theo `workspace_id`: `meta_ad_accounts`, `meta_ad_sets`, `meta_ad_creatives`, `meta_ads`, và `meta_sync_logs`.
- **Credentials & Scoped Vault** ([env_settings_api.py](file:///e:/CastraVision/CastraVision/CastraServices/env_settings_api.py#L36-L37)):
  - Bổ sung `FB_PAGE_ID` và `FB_PIXEL_ID` vào danh mục cấu hình `.env` mã hóa Fernet.
  - Thêm `get_workspace_meta_credentials(context)` đọc/giải mã credential **riêng từng `workspace_id`**, chặn hoàn toàn việc dùng nhầm credential global.

### 2. Các module đồng bộ Meta Ads đã triển khai

- **`MetaAdsClient`** ([meta_client.py](file:///e:/CastraVision/CastraVision/CastraServices/meta_client.py)):
  - Chuẩn Graph API `v26.0` (cấu hình qua `META_GRAPH_API_VERSION`), tự động loại bỏ tham số deprecated (`date_format`, `pretty`, `debug`, `ids`) và placement `messenger_positions: ["story"]`.
  - Hỗ trợ **Batch API** (`batch_request`), đọc header `x-business-use-case-usage` / `x-ad-account-usage`, **exponential backoff** khi gặp rate limit (`17`, `80004`, `429`), và bắt lỗi hết hạn token (`190` $\rightarrow$ `MetaTokenExpiredError`).
- **`MetaSyncService`** ([meta_sync_service.py](file:///e:/CastraVision/CastraVision/CastraServices/meta_sync_service.py)):
  - Full CRUD 4 cấp: **Campaign** $\rightarrow$ **Ad Set** $\rightarrow$ **Ad Creative** $\rightarrow$ **Ad**.
  - **Create**: Mặc định `status="PAUSED"` để an toàn ngân sách; đánh dấu `SYNC_FAILED` nếu Meta lỗi validation.
  - **Update**: Đẩy lên Meta trước, nhận kết quả thành công mới commit vào Supabase.
  - **Delete / Archive**: Đổi `status="DELETED"` / `"ARCHIVED"` trên Meta và soft-delete (`deleted_at`, `sync_status="DELETED"`) trong DB.
  - **Publish Approved Content**: `publish_approved_content()` chỉ cho phép đẩy `ad_contents.status == 'approved'` lên Meta thành `AdCreative` + `Ad` (`PAUSED`).
  - **Pull Sync & Audit Log**: Dùng Batch API kéo Campaigns, Ad Sets, Ads, Effective Status & Insights về Supabase, ghi toàn bộ lịch sử vào `meta_sync_logs`.
- **Background Worker & API Endpoints** ([tasks.py](file:///e:/CastraVision/CastraVision/CastraServices/tasks.py#L28-L55), [meta_ads_api.py](file:///e:/CastraVision/CastraVision/CastraServices/meta_ads_api.py), [urls.py](file:///e:/CastraVision/CastraVision/CastraServices/urls.py#L21-L30)):
  - Thêm Celery task `sync_workspace_meta_ads`.
  - RBAC chặt chẽ: `member` (**Employee**) chỉ `READ`; `manager` (**Leader**) được `READ / CREATE / UPDATE / PUBLISH / SYNC` (`403` khi `DELETE`); `admin` (**Marketing Manager**) toàn quyền bao gồm `DELETE`.
  - Workspace chưa cấu hình credential trả về `503 META_WORKSPACE_CONNECTION_REQUIRED`.

### 3. Kết quả kiểm thử

- **Backend Test Suite (`python manage.py test CastraServices`)**: **98/98 tests PASS** (`3.040s`, **0 failures**, **0 errors** — bao gồm cả [test_meta_two_way_sync.py](file:///e:/CastraVision/CastraVision/CastraServices/test_meta_two_way_sync.py) và `MetaConnectorSafetyTests`).

> **Lưu ý**: Cần chạy migration [20261203120000_meta_two_way_sync.sql](file:///e:/CastraVision/CastraVision/supabase/migrations/20261203120000_meta_two_way_sync.sql) lên Supabase project để các bảng và cột đồng bộ Meta Ads sẵn sàng trên môi trường live.






Sau khi hoàn tất **Giai đoạn 2 (Two-way Sync + Full CRUD Meta Ads v26.0+)**, cơ chế hoạt động và phân quyền giữa các Role vận hành theo đúng nguyên tắc **tách biệt theo Workspace (`X-Workspace-ID`)**, **an toàn ngân sách (`PAUSED` mặc định)** và **ghi Audit Log (`meta_sync_logs`)** như sau:

```mermaid
flowchart TD
    MM["Marketing Manager (admin)"] -->|"1. Lưu & mã hóa Token/Page/Pixel"| VAULT[("workspace_env_settings (Fernet)")]
    VAULT -->|"Giải mã đúng Workspace"| SYNC["MetaSyncService + MetaAdsClient (v26.0+)"]

    E["Employee (member)"] -->|"2. Soạn Content Gen -> Submit"| APP["Approvals + ad_contents"]
    L["Leader (manager)"] -->|"3. Duyệt Proposal -> approved"| APP

    APP -->|"4. Publish ad_contents approved"| SYNC
    L -->|"Create / Update / Activate / Sync (Không được Delete)"| SYNC
    MM -->|"Full CRUD: Create / Update / Delete / Sync"| SYNC
    E -->|"Chỉ READ Hierarchy & Sync Logs"| SYNC

    SYNC <-->|"Batch Pull & Meta-first Push"| META["Meta Marketing API (v26.0+)"]
    SYNC --> DB[("Supabase: campaigns, meta_ad_sets, meta_ad_creatives, meta_ads, meta_sync_logs")]
```

---

### Cơ chế chi tiết theo từng Role

| Role (UI / DB)                            | Quyền Meta Ads & Settings                                                                                                 | Luồng hoạt động thực tế sau cập nhật                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Marketing Manager** (`admin`)   | **Toàn quyền** (`READ`, `CREATE`, `UPDATE`, `PUBLISH`, `SYNC`, **`DELETE`**, `Vault Settings`) | 1. Cấu hình `FB_APP_ID`, `FB_APP_SECRET`, `FB_ACCESS_TOKEN`, `FB_AD_ACCOUNT_ID`, `FB_PAGE_ID`, `FB_PIXEL_ID` trong tab **Cấu hình .env & Token** (mã hóa Fernet vào `workspace_env_settings`).2. Quản lý nhân sự, duyệt Strategy/Content/Budget > 20%.3. Thực hiện toàn bộ CRUD 4 cấp (`Campaign` $\rightarrow$ `Ad Set` $\rightarrow$ `Ad Creative` $\rightarrow$ `Ad`), xuất bản `ad_contents` đã duyệt lên Meta (`PAUSED`), bật/tắt `ACTIVE`/`PAUSED`, chạy Pull Sync (đồng bộ hoặc Celery background), và là **role duy nhất được `DELETE`/`ARCHIVE`** trên Meta + soft-delete trong DB. |
| **Leader** (`manager`)            | **Vận hành** (`READ`, `CREATE`, `UPDATE`, `PUBLISH`, `SYNC` — **cấm `DELETE`**)                | 1. Dùng kết nối Meta đã được Manager cấu hình (không xem/sửa được token gốc).2. Giao Task cho Employee, duyệt nội dung (`ad_contents.status = 'approved'`), duyệt Budget ≤ 20%.3. Được tạo mới Campaign / Ad Set / Ad Creative / Ad (**mặc định `PAUSED`**), đẩy nội dung đã duyệt sang Meta, sửa ngân sách/targeting/trạng thái (`Meta-first` rồi mới commit DB) và chạy Pull Sync.4. Gọi `DELETE` sẽ bị chặn ngay `403 PERMISSION_DENIED`.                                                                                                                                                                           |
| **Employee** (`member`)           | **Chỉ đọc** (`READ` hierarchy & sync-logs)                                                                      | 1. Chỉ gọi được `GET /api/marketing/meta-hierarchy/` và `GET /api/marketing/meta-hierarchy/sync-logs/` để xem hiệu suất & cấu trúc quảng cáo làm ngữ cảnh sáng tạo nội dung.2. Soạn nội dung bằng **Content Gen** + **AI Validation** + **Brand Safety**, gắn vào Task và Submit chờ Leader/Manager duyệt (không tự đẩy lên Meta).3. Mọi request `POST`/`PUT`/`DELETE` vào Meta API đều bị chặn `403 PERMISSION_DENIED`.                                                                                                                                                                                         |
| **System Admin** (`system_admin`) | **Không truy cập** (`403 WORKSPACE_FORBIDDEN`)                                                                   | Quản lý cấp Platform (`/api/platform/...`): tạo/cập nhật công ty, bật/tắt `Active/Inactive` tenant, cấp lời mời Manager; hoàn toàn không đọc được token Meta hay dữ liệu quảng cáo của doanh nghiệp.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

---

### Điểm an toàn cốt lõi được áp dụng cho mọi Role

1. **Chưa cấu hình Token theo Workspace $\rightarrow$ Fail-closed (`503`)**: Không bao giờ đọc nhầm `.env` dùng chung hay trả dữ liệu giả lập khi Workspace chưa kết nối Meta riêng.
2. **Budget Safety (`PAUSED` mặc định)**: Mọi Campaign, Ad Set, Ad tạo mới hoặc xuất bản từ Proposal đều ở trạng thái `PAUSED` trên Meta cho đến khi Leader/Manager chủ động bật `ACTIVE`.
3. **Meta-first Update & Audit Trail**: Cập nhật chỉ được ghi vào Supabase sau khi Meta API xác nhận thành công (nếu lỗi đánh dấu `SYNC_FAILED`); mọi thao tác và lỗi (`17`/`80004` rate limit, `190` token expired) đều được ghi vào `meta_sync_logs`.




**HƯỚNG DẪN CHẠY:**



Dưới đây là **hướng dẫn thực hiện chi tiết** các chức năng vừa được cập nhật trong hệ thống **CastraVision**:

---

### Bước 1: Khởi động & Cấu hình Token (`.env` → Supabase)

1. **Khởi động Backend & Frontend**:
   - Backend: `python manage.py runserver` (cổng `8000`)
   - Frontend: `cd CastraView; npm run dev` (cổng `5173`)
2. **Thiết lập Settings mã hóa cho Workspace** (tài khoản **Marketing Manager**):
   - Vào **Cài đặt (`Settings`)** $\rightarrow$ tab **`Cấu hình .env & Token`** ([EnvSettingsTab.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/components/settings/EnvSettingsTab.jsx)).
   - Bấm **Nạp từ .env & Lưu Supabase** (hoặc nhập thủ công các khóa `NVIDIA_API_KEY`, `FB_APP_ID`, `FB_APP_SECRET`, `FB_ACCESS_TOKEN`, `FB_AD_ACCOUNT_ID`, `FB_PAGE_ID`, `FB_PIXEL_ID`) $\rightarrow$ bấm **Lưu cấu hình mã hóa vào Supabase**.
   - Toàn bộ dữ liệu được mã hóa Fernet (`CRYPTOGRAPHY_KEY`) và lưu riêng theo từng Workspace trong bảng `workspace_env_settings`.

---

### Bước 2: Strategy Studio + AI Validation (`Employee`, `Leader`, `Manager`)

1. Mở **Chiến lược (`Strategy Studio`)** $\rightarrow$ chọn **Chiến dịch (`Campaign`)**, nhập **Mục tiêu chiến lược** và **Đối tượng**.
2. Tại khung **AI Validation & Đề xuất tối ưu Chiến lược**, bấm **Phân tích & Đánh giá AI** để xem điểm (`0–100`), 5 tiêu chí đánh giá và bản tối ưu $\rightarrow$ bấm **Áp dụng đề xuất cải thiện** nếu muốn cập nhật vào form.
3. Tạo chiến lược $\rightarrow$ gửi **Leader / Manager** duyệt thành **Approved Strategy**.

---

### Bước 3: Content Gen 5 phần + AI Validation (`Employee`, `Leader`, `Manager`)

1. Mở **Tạo nội dung (`Content Gen`)** ([WorkflowComposer.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/leader/screens/WorkflowComposer.jsx)).
2. Chọn **Chiến dịch (`Campaign`)** và **Chiến lược đã duyệt (`Approved Strategy`)**.
3. Tại khung **AI Agent Content Studio**:
   - Nhập yêu cầu + số ký tự mong muốn (`50–4000`) $\rightarrow$ bấm **Tạo nội dung AI**.
   - Xem kết quả đã tách sẵn 5 phần (`Proposal Title`, `Hook (0–3s)`, `Headline`, `Body copy`, `Call to action`) $\rightarrow$ bấm **Điền vào ô trống** hoặc **Áp dụng toàn bộ**.
4. Bấm **Phân tích & Đánh giá AI** để AI chấm điểm và đề xuất chỉnh sửa 5 phần $\rightarrow$ kiểm tra **Content Safety** $\rightarrow$ bấm **Lưu bản nháp** và **Submit** để gửi duyệt.
5. Khi xem chi tiết đề xuất ở [LeaderProposalReview.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/leader/components/LeaderProposalReview.jsx), **Leader / Manager** cũng có thể bấm **Phân tích & Đánh giá AI** trước khi **Approve**.

---

### Bước 4: Đồng bộ 2 chiều & Full CRUD Meta Ads (Graph API v26.0+)

*(Các thao tác gọi qua [metaAdsService.js](file:///e:/CastraVision/CastraVision/CastraView/src/services/metaAdsService.js) hoặc màn hình Meta Ads / API `/api/marketing/meta-hierarchy/...` với header `Authorization` + `X-Workspace-ID`)*:

1. **Xem phân cấp & Kéo dữ liệu (Pull Sync)**:
   - `Employee / Leader / Manager`: Gọi `GET /api/marketing/meta-hierarchy/` để xem Campaigns, Ad Sets, Ads, Insights (tự động đồng bộ theo Workspace).
   - `Leader / Manager`: Gọi `POST /api/marketing/meta-hierarchy/sync/` với `{"days_back": 7, "async": false}` (đặt `"async": true` nếu muốn chạy qua Celery worker `sync_workspace_meta_ads`).
2. **Tạo mới Campaign / Ad Set / Ad (`Leader`, `Manager`)**:
   - Gọi `POST /api/marketing/meta-hierarchy/campaign/` (hoặc `/adset/`, `/ad/`).
   - Hệ thống **luôn tạo mới ở trạng thái `PAUSED`** trên Meta để an toàn ngân sách.
3. **Đẩy nội dung đã Approved lên Meta thành Ad (`Leader`, `Manager`)**:
   - Sau khi Proposal nội dung được **Approve** (`ad_contents.status = 'approved'`), gọi `POST /api/marketing/meta-hierarchy/creative/` với:
     ```json
     {
       "ad_content_id": "<UUID của ad_contents>",
       "adset_id": "<META_ADSET_ID>",
       "ad_name": "Tên quảng cáo (tùy chọn)",
       "link_url": "https://..."
     }
     ```
   - Hệ thống tự tạo **Ad Creative** $\rightarrow$ tạo **Ad (`PAUSED`)** và lưu `meta_creative_id`, `meta_ad_id` vào Supabase.
4. **Cập nhật & Bật/Tắt chạy (`Leader`, `Manager`)**:
   - Gọi `PUT /api/marketing/meta-hierarchy/campaign/<meta_id>/` (hoặc `/adset/<id>/`, `/ad/<id>/`) để đổi tên, ngân sách (`daily_budget`/`lifetime_budget`), targeting hoặc chuyển `{"status": "ACTIVE"}` / `{"status": "PAUSED"}`.
   - Hệ thống đẩy lên Meta thành công rồi mới commit vào Supabase.
5. **Xóa / Lưu trữ (Chỉ `Marketing Manager` — `admin`)**:
   - Gọi `DELETE /api/marketing/meta-hierarchy/campaign/<meta_id>/` (thêm `?archive=true` nếu muốn lưu trữ thay vì xóa) $\rightarrow$ cập nhật `DELETED`/`ARCHIVED` trên Meta và soft-delete trong DB.
6. **Kiểm tra nhật ký đồng bộ (`Employee`, `Leader`, `Manager`)**:
   - Gọi `GET /api/marketing/meta-hierarchy/sync-logs/` để xem lịch sử CRUD, lỗi rate limit (`17`/`80004`) hoặc cảnh báo hết hạn token (`190`).

---

### Lưu ý về Global Loading Dialog

Trong quá trình thực hiện bất kỳ thao tác ghi/đồng bộ nào (`POST`, `PUT`, `PATCH`, `DELETE`), **Global Loading Dialog** ([GlobalLoadingDialog.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/components/GlobalLoadingDialog.jsx)) với icon 12 vạch tròn đồng tâm sẽ tự động hiển thị theo ngữ cảnh tác vụ và tự đóng khi hoàn tất.
