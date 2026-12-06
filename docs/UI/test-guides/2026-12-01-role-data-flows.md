# CastraVision — Sơ đồ dữ liệu theo từng vai trò và hướng dẫn kiểm thử

**Ngày đối chiếu:** 01/12/2026. **Mốc code:** bản xuất bản nhánh `Dat`, commit `16c2112`, và các module tương ứng trong workspace hiện tại.

Mục tiêu: biết **bấm gì → đi qua đâu → ghi/đọc bảng nào → ai nhìn thấy ở màn hình nào → kiểm tra ra sao**.

Đây là tài liệu truy vết từ code, API, RPC và migration; không phải xác nhận lại mọi thao tác trên database hosted vào ngày lập tài liệu. Các kiểm thử thực tế ngày 30/11 được dẫn riêng ở cuối. Không đọc `.env`, không ghi database, không thay đổi code ứng dụng trong tác vụ lập tài liệu này.

## Mục lục

1. [Cách đọc và phạm vi quyền](#1-cách-đọc-và-phạm-vi-quyền)
2. [Sơ đồ tổng thể](#2-sơ-đồ-tổng-thể)
3. [Đăng ký, đặt mật khẩu và gia nhập doanh nghiệp](#3-đăng-ký-đặt-mật-khẩu-và-gia-nhập-doanh-nghiệp)
4. [Employee](#4-employee)
5. [Leader](#5-leader)
6. [Marketing Manager](#6-marketing-manager)
7. [System Admin](#7-system-admin)
8. [Bản đồ bảng và các ID dễ nhầm](#8-bản-đồ-bảng-và-các-id-dễ-nhầm)
9. [Luồng trạng thái và thông báo](#9-luồng-trạng-thái-và-thông-báo)
10. [Các trường hợp không ghi Supabase](#10-các-trường-hợp-không-ghi-supabase)
11. [Kịch bản kiểm thử xuyên suốt](#11-kịch-bản-kiểm-thử-xuyên-suốt)
12. [SQL chỉ đọc để đối chiếu](#12-sql-chỉ-đọc-để-đối-chiếu)
13. [Nguồn code và giới hạn đã biết](#13-nguồn-code-và-giới-hạn-đã-biết)

## 1. Cách đọc và phạm vi quyền

### 1.1. Tên vai trò trên UI khác giá trị trong database

| Vai trò bạn dùng để test | Nguồn quyền chính | Giá trị trong code/database |
|---|---|---|
| Employee | Membership của doanh nghiệp, Team được giao | `public.workspace_members.role = 'member'` |
| Leader | Membership của doanh nghiệp, Team được giao | `public.workspace_members.role = 'manager'` |
| Marketing Manager | Membership quản trị doanh nghiệp | `public.workspace_members.role = 'admin'` |
| System Admin | Quyền nền tảng do người vận hành cấp | App metadata được máy chủ xác minh, `platform_role = 'system_admin'`; code có hỗ trợ giá trị `role` tương thích |

**Đặc biệt:** role database `manager` là **Leader**, không phải Marketing Manager. `admin` trong membership là **Marketing Manager**, không tự biến người đó thành System Admin.

- Một người có thể có nhiều membership ở nhiều doanh nghiệp. Workspace đang chọn là ngữ cảnh thao tác; máy chủ vẫn kiểm tra lại quyền.
- Marketing Manager quản trị trong doanh nghiệp của mình; Leader làm việc trong Team được phân công; Employee có các hạn chế theo người được giao/tác giả/trạng thái.
- System Admin xem danh bạ và số liệu tổng hợp doanh nghiệp, không vì quyền nền tảng mà được mở dữ liệu nội bộ hay hồ sơ cá nhân nhân viên.
- Dùng `user_metadata`, email hoặc sửa localStorage không cấp thêm quyền.

### 1.2. Ký hiệu trong tài liệu

| Ký hiệu | Ý nghĩa |
|---|---|
| **ĐỌC** | Truy vấn dữ liệu, không tự tạo bản ghi nghiệp vụ mới |
| **GHI** | Thao tác thành công làm dữ liệu lưu lâu dài thay đổi |
| **TẠM** | State React, localStorage hoặc file tải về; không phải bảng nghiệp vụ |
| **CHẶN / CÓ ĐIỀU KIỆN** | Có đường gọi nhưng còn phụ thuộc cấu hình, quyền hoặc đang bị khóa |

Các đường API phía dưới viết **không kèm `/api/`**; ví dụ `leader/submit/` nghĩa là `/api/leader/submit/`.

`POST` không phải lúc nào cũng ghi: các lệnh `leader/context`, `leader/proposals`, `employee/list`, `leader/analytics` dùng POST để gửi bộ lọc nhưng chủ yếu **đọc**.

## 2. Sơ đồ tổng thể

```mermaid
flowchart TD
    U[Người dùng thao tác trên UI] --> S[Service frontend]
    S --> AUTH[Supabase Auth: đăng nhập / mật khẩu]
    S --> API[Django API: Bearer JWT + Workspace đang chọn]
    S --> REST[Supabase Data API: đọc trực tiếp bằng JWT người dùng]
    API --> VERIFY[Xác minh danh tính, membership, tenant Active]
    VERIFY --> RPC[RPC nghiệp vụ kiểm tra Workspace / Team / tác giả / version]
    VERIFY --> DBREST[Data API bằng JWT của người dùng]
    RPC --> DB[(Supabase PostgreSQL)]
    DBREST --> DB
    REST --> RLS[RLS: lọc hàng dữ liệu được phép]
    RLS --> DB
    AUTH --> AU[(auth.users và dữ liệu phiên Auth)]
    DB --> LOG[Audit / lịch sử / thông báo khi có logic tương ứng]
    DB --> RES[API hoặc Data API trả kết quả]
    RES --> UI[UI hiển thị lại / làm mới / tải trang]
    U --> TMP[State, bộ lọc, animation, file xuất trên máy]
```

**Không lấy sự tồn tại của cookie Django làm bằng chứng đã đăng nhập CastraVision.** Luồng hiện tại dùng Supabase Auth và Bearer JWT; các endpoint Django login/register cũ đang được trả trạng thái ngừng sử dụng.

**Hiển thị giữa hai tài khoản không đồng nghĩa cập nhật tức thì qua Realtime.** Một số màn hình cần Refresh, mở lại hoặc chờ polling. Sau thao tác, hãy kiểm tra ở tài khoản nhận bằng nút làm mới trước khi kết luận mất dữ liệu.

## 3. Đăng ký, đặt mật khẩu và gia nhập doanh nghiệp

```mermaid
flowchart TD
    A[Nhập email đăng ký] --> B[Supabase Auth signInWithOtp]
    B --> C[Email xác nhận / magic link]
    B --> D[(auth.users)]
    C --> E[Callback trên website đang chạy]
    E --> F[Đặt mật khẩu cá nhân qua Auth updateUser]
    F --> G[(auth.users: dữ liệu xác thực được Auth bảo vệ)]
    F --> H[(membership_private.password_setup: trạng thái hoàn tất)]
    H --> I{Đã có quyền doanh nghiệp?}
    I -->|Chưa| J[Chọn doanh nghiệp nhận yêu cầu]
    J --> K[(workspace_join_requests: pending)]
    K --> L[Marketing Manager: Workspace Members / Chờ duyệt]
    L --> M{Quyết định}
    M -->|Duyệt và chọn Team| N[(workspace_members + workspace_team_members)]
    M -->|Từ chối| O[(workspace_join_requests: rejected + lý do)]
    N --> P[Employee mở được Workspace và dữ liệu đúng Team]
    I -->|Có membership hợp lệ| P
```

| Thao tác | Đường đi | Dữ liệu lưu/đọc | Nơi hiển thị và cách test |
|---|---|---|---|
| Nhập email đăng ký | Frontend → Supabase Auth `signInWithOtp` | Auth quản lý `auth.users`; gửi email phụ thuộc cấu hình | Có thể đã có user Auth nhưng chưa có membership. Không chờ thấy ngay trong Workspace Members |
| Bấm email xác nhận | Link Auth → callback frontend | Phiên Supabase Auth; trạng thái xác nhận email | Phải mở trên máy có website local tương ứng. `localhost` trên điện thoại là điện thoại, không phải máy tính |
| Đặt mật khẩu | Supabase Auth `updateUser({password})` | Auth lưu dữ liệu mật khẩu bảo vệ; trigger theo dõi `membership_private.password_setup.completed` | Đăng xuất rồi đăng nhập bằng email/mật khẩu; không tìm mật khẩu dạng rõ trong `public.profiles` |
| Tìm doanh nghiệp | `onboarding/companies/` → RPC membership | **ĐỌC** danh bạ từ `workspaces` + `workspace_recruitment_settings` của doanh nghiệp đang nhận yêu cầu | Màn hình chọn công ty chỉ công khai tên/mô tả, không công khai nhân viên/campaign |
| Gửi yêu cầu gia nhập | `onboarding/requests/` → `membership_request_join` | **GHI** `workspace_join_requests`; có sự kiện nhân sự liên quan | Người đăng ký thấy yêu cầu pending; Manager thấy ở Chờ duyệt và thông báo nhân sự |
| Hủy yêu cầu | `onboarding/requests/{id}/cancel/` | `workspace_join_requests.status = cancelled` | Không tạo membership; Manager không được duyệt một yêu cầu đã đóng |
| Manager duyệt | `workspace/requests/{id}/review/` → `membership_review_request` | Cập nhật trạng thái/người duyệt/thời điểm; thêm membership Employee và Team khi phù hợp; audit/thông báo theo workflow | Employee làm mới ngữ cảnh quyền rồi vào đúng Workspace/Team |
| Manager từ chối | Cùng API, `decision=reject` | `workspace_join_requests.status`, lý do và người duyệt; thông báo liên quan | Người xin gia nhập thấy bị từ chối; không tự có quyền doanh nghiệp |
| Nhận lời mời Employee/Leader | `onboarding/invitations/{id}/accept/` | `workspace_invitations` accepted; `workspace_members`, `workspace_team_members`; audit/thông báo | Xác nhận email và đặt mật khẩu không thay thế bước accept lời mời |
| Nhận lời mời Marketing Manager | `onboarding/manager-invitations/{id}/accept/` | `platform_private.manager_invitations`; membership `admin`; Team mặc định nếu cần | Đây là luồng cấp Manager riêng của người vận hành, không phải tự chọn role lúc đăng ký |

## 4. Employee

### 4.1. Sơ đồ thao tác chính

```mermaid
flowchart LR
    T[My Tasks] --> WT[(workspace_tasks)]
    C[Assigned Campaigns] --> CP[(campaigns + Team membership)]
    R[Strategy Reference] --> ST[(approvals approved strategy + strategies)]
    ST --> FORM[Content Gen: dùng mẫu / soạn nội dung]
    FORM --> BS[Brand Safety: kiểm tra trong bộ nhớ]
    FORM --> SAVE[Save Draft qua leader_workflow]
    SAVE --> AC[(ad_contents)]
    SAVE --> AP[(approvals draft + proposal_revisions)]
    AP --> MS[My Submissions]
    WT --> LINK[Lưu liên kết đề xuất]
    AP --> LINK
    LINK --> WT
    MS --> SUB[Submit for review]
    SUB --> PN[(approvals pending + notifications)]
    PN --> L[Leader Approvals / Manager Approvals]
```

### 4.2. Bảng truy vết toàn bộ nhóm chức năng Employee

| Màn hình / thao tác | API/RPC hoặc service | Nguồn và đích dữ liệu | Hiển thị ở đâu sau thao tác / điểm test |
|---|---|---|---|
| Overview | `employeeOverview` → `leader/context`, `proposals`, `campaigns`, `notifications`; `employee/summary`, `employee/list` | **ĐỌC** membership/Team, `profiles`, `campaigns`, `approvals`, `workspace_tasks`, `notifications` | Thẻ số lượng, nhiệm vụ và đề xuất gần đây. Không có bảng `employee_dashboard` riêng |
| My Tasks: danh sách / lọc / chi tiết | `employee/list/`, `employee/task/` → `employee_tasks` | **ĐỌC** `workspace_tasks` theo người được giao và phạm vi hợp lệ | Employee phải thấy task được giao cho mình, không phải toàn bộ task của Team |
| Đổi trạng thái task | `employee/update/` | **GHI** `workspace_tasks.status`, `version`, `updated_at`; có thể tạo `notifications` cho người giao; task có audit trigger | Đổi ở Employee rồi mở bảng giao việc của Leader/Manager; Refresh để đối chiếu |
| Link my proposal | `employee/update/` với `proposalId` | **GHI** `workspace_tasks.proposal_id` trỏ tới **`approvals.id`** | Chỉ nhận đề xuất của chính Employee, cùng Workspace, Team và campaign với task |
| Open linked proposal | Mở theo `proposal_id` → `leader/proposal/` | **ĐỌC** `approvals`, bản ghi đích và `proposal_revisions` | Nếu vừa tạo proposal ở campaign khác, nó không phải lựa chọn hợp lệ cho task này |
| Assigned Campaigns: tìm kiếm / xem chi tiết | `leader/campaigns/`, `leader/campaign/` | **ĐỌC** `campaigns` + `workspace_teams` trong phạm vi Team | Gõ từ khóa rồi Enter. Không tạo campaign mới; Employee không có quyền quản trị campaign |
| Content Gen: nhập/chỉnh form | State React trong `WorkflowComposer` | **TẠM**: chưa ghi bảng khi chỉ đang gõ hoặc lấy mẫu | Chỉ sau Save Draft thành công mới có record để tìm trong My Submissions |
| Dùng chiến lược đã duyệt làm mẫu | `leader/proposals/` lọc strategy approved → `leader/proposal/` | **ĐỌC** `approvals.payload`; dựng nội dung form cục bộ | Nút dùng mẫu chưa tự tạo bản nháp. Campaign và `strategyId` gắn với chiến lược được chọn |
| Kiểm tra Brand Safety | `employee/brand-safety/` | Đọc `business_profiles.brand_safety_rules`; kết quả tính trong bộ nhớ và trả UI | Không có bảng lưu lịch sử Brand Safety riêng. Kiểm tra không phải phê duyệt nội dung hoặc chứng nhận pháp lý |
| Save Draft nội dung | `leader/submit/`, `kind=ad_content`, `submit=false` | **GHI** `ad_contents`; `approvals` draft; `proposal_revisions` create; audit trên các bảng có trigger | My Submissions của tác giả. Draft không xuất hiện như nội dung chờ duyệt ở Leader |
| My Submissions: danh sách / chi tiết | `leader/proposals/` với `mine=true`; `leader/proposal/` | **ĐỌC** `approvals`, `proposal_revisions`, thông tin campaign/tác giả | Tìm theo tiêu đề proposal, không mặc định theo nội dung Body |
| Sửa nội dung đã lưu | `leader/revise/` | Cập nhật `approvals.payload`, tăng `version`; cập nhật `ad_contents.headline/description/cta`; thêm `proposal_revisions` | Lưu sửa **không tự gửi duyệt**. Trạng thái yêu cầu sửa có thể vẫn giữ đến khi gửi lại |
| Submit / gửi lại | `leader/decide/`, `decision=submit` | `approvals.status=pending`, tăng version; lịch sử và thông báo cho người duyệt | Sau đó Leader/Manager mới thấy hàng đợi chờ duyệt trong phạm vi tương ứng |
| Xem lý do Leader yêu cầu sửa | `leader/proposal/` | `approvals.reject_reason`; lịch sử `proposal_revisions.note` của operation revision | Khối phản hồi nổi bật trong chi tiết My Submissions; không chỉ nằm trong Audit History |
| Audit History của đề xuất | `leader/proposal/` trả `history` | **ĐỌC** `proposal_revisions` theo `approval_id` | Đây là lịch sử proposal, không phải toàn bộ `audit_logs` doanh nghiệp |
| Strategy Reference: đọc brief | `leader/proposals/` strategy approved; `leader/proposal/` | `approvals.payload`, gồm `strategy` và brief nếu đã bổ sung; `strategies.generation` là bản lưu tương ứng | Đối tượng, nhu cầu, hướng giải quyết có thể nằm trong JSON; không mặc định có cột `customer_need` riêng |
| Tạo bản nháp chiến lược từ mục Reference | `WorkflowStudio` → `leader/generate/` | Sinh kết quả rồi lưu `strategies`, `approvals` draft, `proposal_revisions` | Đọc chiến lược tham khảo là read-only; nút tạo bản nháp là luồng đề xuất mới, không sửa chiến lược đã duyệt |
| Notifications: mở / đánh dấu đã đọc | `leader/notifications/`, `leader/read_notification/` | `notifications.user_id`, `is_read`, `entity_id`, `entity_type` | Badge giảm theo nguồn thông báo công việc; không làm mọi thông báo nhân sự thành đã đọc |
| Settings | Xem [luồng dùng chung](#10-các-trường-hợp-không-ghi-supabase) | Hồ sơ cá nhân/Auth; business profile read-only; tùy chọn thông báo cục bộ | Không đổi role/Team bằng cách sửa hồ sơ |

**Trạng thái task:** `todo`, `in_progress`, `blocked`, `completed`, `cancelled`. UI có thể dịch thành “Not started”, “In progress”… Employee không được tự hủy task theo nhánh `cancelled` dành cho người quản lý.

**Hoàn thành task không đồng nghĩa proposal đã approved.** Hai vòng đời độc lập; muốn đánh giá đúng phải xem cả `workspace_tasks.status` lẫn `approvals.status`.

## 5. Leader

### 5.1. Sơ đồ dữ liệu duyệt và điều phối

```mermaid
flowchart TD
    A[Campaign nội bộ trong Team] --> B[Giao nhiệm vụ]
    B --> T[(workspace_tasks)]
    T --> E[Employee My Tasks]
    E --> P[(approvals pending)]
    P --> Q[Leader Approvals]
    Q --> D{Quyết định}
    D -->|Yêu cầu sửa| R[(approvals revision_requested + lý do + revisions)]
    R --> ES[Employee My Submissions + Notifications]
    D -->|Duyệt nội dung| OK[(approvals + ad_contents approved)]
    D -->|Từ chối| NO[(approvals rejected + lý do)]
    D -->|Chuyển cấp| ESC[(approvals escalated)]
    ESC --> M[Marketing Manager Approvals]
    IMP[Campaign Import: lưu dữ liệu] --> PERF[(campaign_performance)]
    PERF --> DASH[Leader Overview / Performance và Manager Dashboard / Budget / Reports]
```

### 5.2. Bảng truy vết chức năng Leader

| Màn hình / thao tác | Đường đi | Bảng / đích dữ liệu | Hiển thị và điểm test |
|---|---|---|---|
| Overview | `leader/analytics/`, danh sách proposal/task và daily performance service | **ĐỌC** `campaign_performance`, `campaigns`, `approvals`, `workspace_tasks`, `profiles` | KPI/chart/bảng tiến độ được tổng hợp, không ghi thêm bảng dashboard |
| Sync Squad Data / Refresh | Tải lại các query trong phạm vi hiện tại | **ĐỌC**, không tự import hay sinh hiệu suất | Không chờ xuất hiện bản ghi mới chỉ vì bấm Sync |
| Approvals: tìm/lọc/xem | `leader/proposals/`, `leader/proposal/` | `approvals` và `proposal_revisions`, trong Team được giao | Draft của tác giả khác không phải record chờ duyệt |
| Request revision | `leader/decide/` → RPC | `approvals.status=revision_requested`, `reject_reason`, reviewer, version; nội dung `ad_contents.status=draft`; lịch sử, thông báo và audit liên quan | Employee thấy phản hồi; trạng thái của bảng nghiệp vụ có thể khác trạng thái chi tiết của `approvals` |
| Approve nội dung | Cùng API, `decision=approve` | `approvals.status=approved`; `ad_contents.status=approved`; revisions, notifications, audit | Tác giả thấy Approved. Không tự xuất bản lên Meta/Google/TikTok |
| Reject | Cùng API, `decision=reject`, có lý do | `approvals` và nội dung đích rejected; revisions/notifications/audit liên quan | Tác giả thấy bị từ chối và lý do; không dùng Reject thay cho yêu cầu sửa |
| Escalate | Cùng API, `decision=escalate`, có lý do | `approvals.status=escalated`; thông báo tới Marketing Manager | Manager mở được việc chuyển cấp; Leader không xử lý tiếp như một pending bình thường |
| My Proposals | `leader/proposals/` với `mine=true` | **ĐỌC** đề xuất do Leader tạo | Không chỉ là bản sao toàn bộ Approvals. Nội dung Leader tạo cần người có quyền khác duyệt |
| Campaigns: danh sách nội bộ / xem | `leader/campaigns/`, `leader/campaign/` | `campaigns`, Team, allocations và budget | Phân biệt với tab dữ liệu Meta; ID nội bộ là UUID |
| Campaigns: nút Create hiện tại | **UI gọi `createMetaCampaign` trước**, rồi mới `leader/create_campaign/` | Nhánh nội bộ hợp lệ ghi `campaigns`; nhưng hiện có thể chưa tới nhánh này | **CHẶN:** Meta 503 khiến luồng UI dừng trước khi ghi `campaigns`. Không đánh dấu nút này đã hoạt động chỉ vì RPC nội bộ tồn tại |
| Bật/tắt/xóa campaign/adset/ad Meta | `marketing/meta-hierarchy/...` | **CHẶN** bởi guard kết nối doanh nghiệp; không ghi Supabase hoặc Meta thành công | Không nhầm các nút này với sửa campaign nội bộ |
| Giao task | `employee/candidates/`, `employee/create/` → `employee_tasks` | `workspace_tasks` và `notifications` task_assigned; task có audit | Chọn Employee thuộc Team của campaign; task xuất hiện tại My Tasks của đúng người |
| Xem / đổi trạng thái task quản lý | `employee/list/task/update/` | `workspace_tasks`; lịch sử audit theo trigger | Leader không tự liên kết proposal của Employee thay Employee; `proposalId` có kiểm tra người được giao |
| Strategy Studio: Generate | `leader/generate/` → provider hoặc fallback → RPC submit draft | `strategies.generation`, các trường message/segment/reasoning; `approvals.payload`, revisions | Kết quả mới lưu dưới dạng draft. Provider cần đọc theo dữ liệu trả về, không coi fallback là AI online |
| Strategy Studio: sửa / gửi duyệt | `leader/revise/`, `leader/decide/` | `strategies`, `approvals`, revisions và notifications | Leader không tự approve chiến lược do mình tạo |
| Content Gen | Cùng luồng nội dung của Employee | `ad_contents` + `approvals` + `proposal_revisions` | Có thể dùng approved strategy làm mẫu; không có lời hứa gọi AI sinh content trả phí |
| Campaign Import: tải mẫu / chọn file / Preview | File cục bộ → `campaign-imports/upload/`, mode không phải commit | **TẠM**, backend kiểm tra và trả preview; chưa ghi `campaign_performance` | Preview đúng chưa đồng nghĩa dữ liệu đã lưu |
| Campaign Import: Save / Commit | Cùng endpoint, `mode=commit` → RPC import | **GHI** `campaign_performance`: Workspace/Team/campaign, import_batch_id, source_row, source_filename, record_date, metrics, provenance; audit import | Lịch sử import và biểu đồ đọc cùng bảng; không cần có bảng file-upload riêng để thấy batch |
| Performance & Insights | Analytics RPC và Data API đọc theo ngày/Team/currency | **ĐỌC** `campaign_performance` và `campaigns` | Chọn đúng khoảng ngày. Ngày 01/12 muốn xem bộ demo tháng 11 nên đặt rõ 01/11–30/11/2026 |
| Bấm 7/14/30 ngày, chọn CPA/ROAS, hover chart | Bộ lọc/state + đọc dữ liệu nếu khoảng ngày thay đổi | **TẠM/ĐỌC**, animation và tooltip không ghi DB | CPA/ROAS tính lại từ tổng spend/conversions/revenue, không lấy trung bình các tỷ lệ từng dòng |
| Đề xuất ngân sách / Review Recommendation | `leader/submit/`, kind budget_proposal | `budget_proposals`, `approvals.payload.allocations`, revisions | Đề xuất chưa được duyệt không được thay `campaigns.allocations` |
| Duyệt budget trong thẩm quyền | `leader/decide/` | Approved cập nhật `campaigns.allocations` cùng bản ghi duyệt | Không tự duyệt của mình; thay đổi vượt ngưỡng 20% bị yêu cầu chuyển Manager |
| Xuất danh sách / queue / hiệu suất CSV | Dữ liệu đọc → `downloadCsv` → Blob | **TẠM**: file trên máy; không tạo `reports` | Export CSV của Leader không phải tính năng Reports của Marketing Manager |
| Notifications | Workflow notifications / read_notification | `notifications` | Thông báo task và proposal; phân biệt chuông nhân sự của Manager |
| Account Settings | `leader/save_profile/`, Supabase Auth cho mật khẩu | `profiles.full_name/avatar_url`; Auth cho mật khẩu | Lưu URL ảnh không tải file ảnh lên bucket. Hồ sơ doanh nghiệp chỉ đọc; Content review rules đã bỏ khỏi Settings của Leader |

### 5.3. Ràng buộc khi kiểm tra ngân sách

- Chi tiêu thực tế/quan sát nằm ở `campaign_performance.spend`; ngân sách kế hoạch và phân bổ nằm ở `campaigns.budget/allocations`.
- Phân bổ đề xuất chi tiết nằm ở `approvals.payload.allocations`, không nên chỉ nhìn `budget_proposals.current_allocation/proposed_allocation` để tìm từng kênh.
- Tổng phân bổ phải khớp ngân sách campaign và baseline chưa bị người khác đổi.
- Ngưỡng vượt 20% kiểm tra theo logic phân bổ; không hiểu thành “mọi budget dưới 20% đều được tự duyệt”. Điều kiện tác giả và Team vẫn áp dụng.

## 6. Marketing Manager

### 6.1. Sơ đồ quản trị doanh nghiệp

```mermaid
flowchart TD
    MM[Marketing Manager] --> PERSON[Workspace Members]
    PERSON --> REC[(workspace_recruitment_settings)]
    REC --> DIRECTORY[Ứng viên: danh bạ doanh nghiệp]
    PERSON --> JOIN[(workspace_join_requests)]
    PERSON --> INV[(workspace_invitations)]
    PERSON --> TM[(workspace_teams + workspace_team_members)]
    PERSON --> MEMBERS[(workspace_members)]
    TM --> SCOPE[Leader / Employee thấy đúng campaign và task]
    MEMBERS --> SCOPE
    MM --> APPROVE[Approvals: quyết định và xử lý chuyển cấp]
    APPROVE --> AP[(approvals + revisions + bảng nghiệp vụ)]
    MM --> BP[(business_profiles)]
    BP --> GEN[Chiến lược / tham khảo / Brand Safety]
    MM --> REPORT[Reports]
    REPORT --> RF[(reports.params: snapshot + artifact)]
    MM --> COMP[Competitor Insights]
    COMP --> CI[(competitor_insights.summary: JSON có nguồn)]
    AP --> AUD[(audit_logs khi có trigger / audit nghiệp vụ)]
    MEMBERS --> AUD
    AUD --> AL[Manager Audit Log]
```

### 6.2. Bảng truy vết chức năng Manager

| Màn hình / thao tác | Đường đi | Nơi đọc/ghi | Hiển thị và điểm test |
|---|---|---|---|
| Overview / Dashboard | `managerSummary`, `leader/analytics`, `listAudit` | **ĐỌC** số membership theo role, approvals pending, campaign_performance, audit_logs | Đếm membership, không phải số người online; KPI không có bảng dashboard riêng |
| Workspace Members: Thành viên | `workspace/personnel/?tab=members` → `membership_personnel` | `workspace_members`, `profiles`, Team membership | Tìm tên/email rồi Enter; chọn bộ lọc role/Team không tự đổi role |
| Tab Chờ duyệt | Cùng endpoint, `tab=requests` | `workspace_join_requests` | Xem pending/approved/rejected/cancelled theo bộ lọc |
| Duyệt / từ chối yêu cầu | `workspace/requests/{id}/review/` | Yêu cầu, membership/Team nếu duyệt; membership_notifications và audit theo workflow | Duyệt không tự cấp Marketing Manager/System Admin; đăng ký Auth và vào công ty là hai việc khác nhau |
| Tab Lời mời / Mời nhân sự | `workspace/invitations/` → `membership_invite` và lớp gửi email | `workspace_invitations`: normalized_email, invited_role, team_id, status, delivery_status, expires_at | Có bản ghi lời mời chưa chứng minh email đã đến hoặc người nhận đã có membership |
| Gửi lại lời mời | `workspace/invitations/{id}/resend/` | Delivery attempt/status trên cùng invitation | Kiểm tra cùng ID lời mời, không tạo hàng loạt duplicate khi gửi lỗi |
| Thu hồi lời mời | `workspace/invitations/{id}/revoke/` | Invitation status revoked | Lời mời hết hiệu lực; không đồng nghĩa xóa user Auth đã tồn tại |
| Phân công nhân sự | `workspace/members/{user_id}/`, PATCH → `membership_update_member` | `workspace_members.role`, thay tập `workspace_team_members`; audit/thông báo | Một người có thể thuộc nhiều Team. Reload phải giữ đủ các Team đã chọn |
| Thu hồi thành viên | Cùng endpoint, DELETE → `membership_remove_member` | Xóa membership trong Workspace và Team liên quan theo schema/workflow | Không phải xóa tài khoản `auth.users`; không làm mất membership ở doanh nghiệp khác; bảo vệ Manager cuối cùng |
| Cài đặt nhận yêu cầu gia nhập | `workspace/recruitment/`, PUT → `membership_set_recruitment` | `workspace_recruitment_settings.accepting_join_requests/public_description` | Công ty xuất hiện ở danh bạ của ứng viên đủ điều kiện; đây là cấu hình công khai tên/mô tả, không phải nút “tìm công ty” cho Manager |
| Tạo nhóm | `workspace/teams/`, POST → `membership_create_team` | `workspace_teams` | Chưa tự thêm tất cả nhân viên vào Team. Phải phân Team sau khi tạo |
| Giao nhiệm vụ theo chiến dịch | `employee/create/` | `workspace_tasks` + notifications | Chọn campaign xác định Team; danh sách Employee phải đúng Team; xuất hiện tại Employee My Tasks |
| Role Management | `managerSummary` và ma trận mô tả trong UI | **ĐỌC** membership/count, không ghi role từ ma trận | 1/2/6 là số đã kiểm tra ngày 30/11, không phải số cố định cho mọi thời điểm |
| Export Permissions Spec | JSON dựng trong trình duyệt | **TẠM**, file JSON trên máy | Không thêm `reports`, không sửa quyền; kiểm tra Workspace ID trong file xuất |
| Approvals | `leader/proposals`, `proposal`, `revise`, `decide` | `approvals`, bảng đích, revisions, notifications/audit tương ứng | Xem toàn phạm vi Workspace hợp lệ; có thể xử lý escalated. Không tự duyệt nội dung/budget của mình; có ngoại lệ tự duyệt strategy có log |
| Audit Log: lọc / xem / chi tiết | Data API → `public.audit_logs`, SELECT metadata | **ĐỌC** id, actor_id, action, entity_type/id, created_at, role/status trước/sau | Không dùng đây để xem mật khẩu hay mọi payload bí mật. Tên bảng lọc bằng Enter |
| Audit Log: Xuất CSV | Đọc các trang theo bộ lọc → Blob | **TẠM**, file trên máy | Không tạo một hàng báo cáo mới. Có giới hạn xuất; không coi file trang đầu là toàn bộ log |
| Budget & ROAS: KPI / khuyến nghị | Analytics RPC, bộ quy tắc phía UI | `campaign_performance` + `campaigns` | Chỉ đọc và tính toán cho đến khi bấm gửi đề xuất; khuyến nghị rule-based không phải cam kết lợi nhuận |
| Budget: gửi / duyệt đề xuất | Workflow budget như Leader | `budget_proposals`, `approvals.payload`, revisions; approved đổi campaign allocations | Không đổi tiền trên mạng quảng cáo. Không coi sửa ô số trên form là đã lưu |
| Reports: chọn kỳ/campaign/metric | State UI + preview | **TẠM**, đọc danh sách campaign; chưa ghi `reports` | Cần chọn campaign, metrics và phạm vi ngày hợp lệ |
| Reports: Xuất PDF / CSV | `manager/reports/`, POST | **GHI** `reports`: format, status ready, requested_by, params; `params` chứa snapshot và `artifact` base64 | Xuất mới tạo record; sau reload thấy trong lịch sử; `file_url` không phải nơi lưu file của luồng này |
| Reports: lịch sử / tải lại | `manager/reports/`, GET; `manager/reports/{id}/`, GET | **ĐỌC** file/snapshot đã lưu trong reports.params | Tải lại dùng bản đã lưu, không mặc định tính lại dữ liệu mới nhất. Leader/Employee không được tải báo cáo công ty qua API này |
| Competitor: thêm tên | `manager/competitors/`, POST | `competitor_insights.keyword/workspace_id/created_by` | Chỉ tạo danh sách theo dõi; chưa tự crawl hay có dữ liệu quảng cáo đối thủ |
| Competitor: lưu/cập nhật hồ sơ nghiên cứu | Cùng endpoint POST/PATCH | `competitor_insights.summary` chứa JSON version, ngày thu thập, website, positioning, findings/products/opportunities và nguồn | Hiện card/bảng so sánh/nhận định thủ công. Reload phải giữ dữ liệu; không suy ra thị phần/CPA/ROAS khi chưa có nguồn |
| Competitor: tìm / lọc trên trang | State, áp dụng bằng Enter | **TẠM**, lọc danh sách trang đang tải | Không sửa hồ sơ, không tự chạy một lượt nghiên cứu mới |
| Campaign Import | `campaign-imports/upload/` → RPC import | Preview không ghi; commit ghi campaign_performance | Tổng quan, Budget, Reports và biểu đồ đọc lại nguồn này theo phạm vi ngày/currency |
| Content Studio | WorkflowComposer / WorkflowStudio | Nội dung và workflow chung | Save Draft / submit là hai bước khác nhau; UI có chữ AI không chứng minh gọi provider online |
| Settings: Business Profile | `business-profile/`, PUT | Cập nhật `workspaces.name`; upsert `business_profiles` | Tên, ngành, khách hàng, sản phẩm, mục tiêu, kênh, monthly_budget, currency hiển thị lại ở Settings/Reference/luồng sinh chiến lược |
| Settings: Content review rules | `employee/brand-safety-rules/`, PATCH | `business_profiles.brand_safety_rules`, updated_at | Employee dùng rules mới ở lần kiểm tra sau. Màn hình cũ có thể phải reload vì version đã đổi |
| Settings: cá nhân / mật khẩu / preferences | Xem luồng dùng chung | Auth/profiles hoặc localStorage | Không đồng nhất “Lưu tùy chọn thông báo” với cấu hình gửi email trên máy chủ |
| Chuông thông báo nhân sự | `membership-notifications/`, `.../{id}/read/` | `membership_notifications.recipient_id/read_at` | Các sự kiện mời/duyệt/đổi membership; không phải cùng bảng với notifications của proposal/task |
| Meta Ads Manager | `marketing/meta-hierarchy/` và CRUD liên quan | **CHẶN 503**: kết nối tenant chưa hoàn thiện | Không có dữ liệu Meta live hợp lệ chỉ nhờ một token chung. Thiết kế kết nối riêng chưa phải triển khai |

## 7. System Admin

### 7.1. Sơ đồ dữ liệu nền tảng

```mermaid
flowchart TD
    SA[System Admin] --> API[platform API + RPC được cấp riêng]
    API --> COMP[(platform_private.companies)]
    COMP --> WS[(public.workspaces: doanh nghiệp tương ứng)]
    API --> INV[(platform_private.manager_invitations)]
    INV --> EMAIL[Gửi email qua lớp delivery]
    EMAIL --> ACCEPT[Người nhận xác thực và accept lời mời]
    ACCEPT --> MEMBERS[(workspace_members role admin + Team)]
    API --> EVENTS[(platform_private.audit_events)]
    EVENTS --> NOTICE[Chuông / lịch sử platform]
    NOTICE --> READ[(platform_private.event_receipts)]
    COMP --> ACTIVE{Active hay Inactive?}
    ACTIVE -->|Inactive| BLOCK[API / RPC / RLS chặn hoạt động tenant]
    MEMBERS --> MM[Marketing Manager quản trị doanh nghiệp]
    SA -. Không cấp quyền đọc nội dung tenant .-> PRIV[Campaign / proposal / hồ sơ cá nhân nhân viên]
```

Mũi tên nét đứt ở trên là **ranh giới bị cấm**, không phải kết nối dữ liệu được phép.

### 7.2. Bảng truy vết chức năng System Admin

| Chức năng | API / RPC | Dữ liệu đi về đâu | Hiển thị và cách test |
|---|---|---|---|
| Dashboard nền tảng | `platform/companies/` → `platform_directory` | **ĐỌC** companies/workspaces và aggregate membership | Số doanh nghiệp Active/Inactive, tổng membership; không có quyền xem chi tiết nhân viên từ số đếm |
| Company Management: danh sách / tìm / lọc / phân trang | Cùng API, sau đó UI xử lý danh sách | **ĐỌC/TẠM** metadata doanh nghiệp | Tìm tên không tạo record. Chưa có dữ liệu thì kiểm tra công ty đã tạo thật, không nhìn mockData.js |
| Company Overview: chi tiết/lịch sử | `platform/companies/{id}/` → `platform_company` | `platform_private.companies`, `workspaces`, các audit event liên quan và trạng thái lời mời | Chỉ metadata/quản trị; không trả toàn bộ business_profiles, tasks hoặc danh bạ nhân viên |
| Create Company | `platform/companies/`, POST → `platform_create` | **GHI** workspaces, companies, manager_invitations, audit_events | Tạo doanh nghiệp và lời mời pending. Chưa phải đã tạo sẵn một tài khoản Auth có mật khẩu |
| Sửa thông tin doanh nghiệp | `platform/companies/{id}/`, PATCH → `platform_update` | companies: legal_entity, domain, notes, status, version; workspaces.name nếu đổi tên; audit event | Cần version hiện tại. Slug là định danh riêng; không tự đổi trong form update thông thường |
| Đổi Active / Inactive | Cùng API update | companies.status, version và audit_events | Inactive được thiết kế chặn tenant ở API/RPC/RLS. Phải test bằng một phiên tenant đã đăng nhập từ trước, không chỉ nhìn badge |
| Cấp lời mời Marketing Manager | `platform/companies/{id}/invitations/` → `platform_issue_manager_invitation` | manager_invitations mới và audit liên quan | Không cấp quyền chỉ bằng nhập email. Người nhận cần xác nhận/đặt mật khẩu/accept đúng lời mời |
| Send / resend invitation | `platform/invitations/{id}/send/` → claim attempt → delivery → `platform_record_delivery` | delivery_status/attempt trong manager_invitations; audit_events | `sent` chỉ chứng minh lớp gửi đã chấp nhận thành công, chưa chứng minh vào Inbox hoặc đã accept |
| Revoke invitation | `platform/invitations/{id}/revoke/` → `platform_invitation_action` | manager_invitations.status revoked + audit_events | Không tự xóa membership của một Manager đã accept trước đó |
| Thông báo platform | `platform/notifications/` → `platform_notifications` | **ĐỌC** audit_events; POST đọc thông báo ghi event_receipts | Dấu đã đọc theo từng System Admin, không sửa audit event gốc |
| Settings: hồ sơ cá nhân / mật khẩu | Component AccountSecurityTab / Auth service | Auth metadata, profiles.full_name nếu đồng bộ được; Auth password | Không có tab Business Profile của tenant cho System Admin |
| Ngôn ngữ / tùy chọn thông báo | State/localStorage | **TẠM**, không tự lưu vào bảng platform | Không thay đổi quyền hoặc cơ chế gửi email |
| Đăng xuất | Supabase Auth signOut, dọn trạng thái UI | Phiên Auth và cache phía client | Không xóa companies, workspaces hay tài khoản nhân viên |

**Lưu ý SQL Editor:** các bảng `platform_private.*` không dành cho truy cập Data API trực tiếp từ client. Khi kiểm tra thủ công bằng quyền quản trị, có thể phải dùng SQL Editor thay vì mong chúng xuất hiện như bảng public thông thường.

## 8. Bản đồ bảng và các ID dễ nhầm

### 8.1. Quan hệ xuyên suốt

```mermaid
flowchart TD
    W[workspaces.id] --> T[workspace_teams.id]
    W --> WM[workspace_members: workspace_id + user_id]
    T --> WTM[workspace_team_members: workspace + team + user]
    WM --> WTM
    T --> C[campaigns.id]
    C --> TASK[workspace_tasks.campaign_id]
    C --> A[approvals.campaign_id]
    A -->|target_type + target_id| CONTENT[ad_contents / strategies / budget_proposals]
    TASK -->|proposal_id = approvals.id| A
    A -->|approval_id| REV[proposal_revisions]
    C --> PERF[campaign_performance.campaign_id]
    PERF --> REPORT[reports.params: snapshot và file]
    A --> NOTIF[notifications.entity_id = approvals.id]
```

### 8.2. Bảng tra nhanh

Tất cả tên không ghi schema mặc định thuộc `public`.

| Bảng / vùng lưu | Các trường nên nhìn khi test | Câu hỏi bảng này trả lời |
|---|---|---|
| `auth.users` | ID, email và trạng thái xác nhận qua Auth UI | Người này đã có danh tính Auth chưa? Không xem/in dữ liệu mật khẩu để test |
| `membership_private.password_setup` | user_id, completed | Luồng thiết lập mật khẩu đã hoàn tất chưa? Không chứa mật khẩu rõ |
| `profiles` | id, full_name, avatar_url | Tên/ảnh hiển thị nghiệp vụ của người dùng |
| `workspaces` | id, name | Doanh nghiệp nào? |
| `workspace_members` | workspace_id, user_id, role | Người này thuộc doanh nghiệp nào và có vai trò gì? Không có nghĩa System Admin |
| `workspace_teams` | id, workspace_id, name | Các nhóm của doanh nghiệp |
| `workspace_team_members` | workspace_id, team_id, user_id | Người này thuộc những Team nào? |
| `workspace_recruitment_settings` | accepting_join_requests, public_description | Công ty có xuất hiện cho người xin gia nhập không? |
| `workspace_join_requests` | id, applicant_id, workspace_id, status, message, thông tin xét duyệt | Yêu cầu xin vào công ty đang ở bước nào? |
| `workspace_invitations` | normalized_email, invited_role, team_id, status, delivery_status, expires_at | Lời mời Employee/Leader đã gửi/accept/chưa? |
| `business_profiles` | workspace_id, target_customer, product_service, primary_goal, monthly_budget, currency, brand_safety_rules | Brief doanh nghiệp và quy tắc dùng chung |
| `campaigns` | id, workspace_id, team_id, name, budget, currency, channels, allocations, status | Chiến dịch thuộc Team nào; ngân sách kế hoạch bao nhiêu? |
| `workspace_tasks` | id, campaign_id, assignee_id, assigned_by, status, proposal_id, version | Ai đang làm việc gì và liên kết đề xuất nào? |
| `approvals` | id, target_type, target_id, created_by, title, payload, status, version, reviewer_id, reject_reason | Đề xuất cần duyệt và trạng thái chi tiết của nó |
| `ad_contents` | id, strategy_id, campaign_id, channel, headline, description, cta, status | Nội dung nghiệp vụ đã lưu; `body` trên form tương ứng `description` ở đây |
| `strategies` | id, campaign_id, key_message, target_segment, ai_reasoning, generation | Chiến lược, dữ liệu sinh và brief được lưu |
| `budget_proposals` | id, campaign_id, current_allocation, proposed_allocation, status | Bản ghi đích ngân sách; phân bổ từng kênh đọc thêm trong approvals.payload |
| `proposal_revisions` | approval_id, version, actor_id, operation, payload, note, created_at | Ai sửa/gửi/duyệt/yêu cầu sửa và nội dung ở phiên bản đó? |
| `campaign_performance` | campaign_id, team_id, record_date, channel, spend, revenue, conversions, import_batch_id, source_filename, metric_provenance | Quan sát hiệu suất nhập vào dùng cho biểu đồ/tổng hợp |
| `notifications` | user_id, type, entity_type, entity_id, is_read | Thông báo công việc cho người nhận |
| `membership_notifications` | recipient_id, event_type, request_id, invitation_id, read_at | Thông báo nhân sự, tách khỏi thông báo công việc |
| `audit_logs` | actor_id, action, entity_type, entity_id, before_value, after_value, created_at | Audit của các bảng/sự kiện đã được gắn trigger hoặc ghi nghiệp vụ |
| `reports` | id, requested_by, format, status, params | Snapshot báo cáo và file base64, không chỉ một URL tải công khai |
| `competitor_insights` | keyword, summary, created_by, workspace_id | Danh sách và hồ sơ nghiên cứu đối thủ có nguồn |
| `platform_private.companies` | workspace_id, slug, status, version, legal_entity | Danh bạ quản trị nền tảng |
| `platform_private.manager_invitations` | workspace_id, normalized_email, status, delivery_status, accepted_by | Lời mời Marketing Manager do vận hành cấp |
| `platform_private.audit_events` | workspace_id, actor_id, action, changes | Nhật ký platform, không phải nội dung audit tenant |
| `platform_private.event_receipts` | event_id, user_id, read_at | System Admin nào đã đọc thông báo nào? |

### 8.3. Bốn ID phải ghi lại trong một lần test

| ID | Lấy từ đâu | Dùng để đối chiếu |
|---|---|---|
| Workspace ID | Ngữ cảnh doanh nghiệp / bảng workspaces | Lọc mọi record đúng doanh nghiệp |
| Campaign ID | Campaign chi tiết / campaigns.id | Task, strategy, content và performance cùng campaign |
| Proposal ID | Trang review / approvals.id | task.proposal_id, revisions.approval_id, notification entity_id |
| Target ID | approvals.target_id | ID thực của ad_contents/strategies/budget_proposals; **khác Proposal ID** |

`payload.strategyId` khi dùng mẫu nội dung trỏ tới **approval của chiến lược**; `ad_contents.strategy_id` trỏ tới **bản ghi strategies**. RPC thực hiện bước chuyển qua target_id, không nên tự thay hai ID cho nhau.

## 9. Luồng trạng thái và thông báo

### 9.1. Vòng đời proposal

```mermaid
stateDiagram-v2
    [*] --> draft: Save Draft
    draft --> pending: Tác giả gửi duyệt
    pending --> revision_requested: Người duyệt yêu cầu sửa + lý do
    revision_requested --> revision_requested: Tác giả lưu sửa
    revision_requested --> pending: Tác giả gửi lại
    pending --> approved: Người có quyền phê duyệt
    pending --> rejected: Từ chối + lý do
    pending --> escalated: Chuyển cấp + lý do
    escalated --> approved: Marketing Manager duyệt
    escalated --> rejected: Marketing Manager từ chối
    escalated --> revision_requested: Marketing Manager yêu cầu sửa
```

- Save Draft không tự xuất hiện ở hàng đợi duyệt của người khác.
- `version` tăng khi chỉnh sửa/quyết định. Tab cũ gửi `expectedVersion` cũ có thể nhận `STALE_VERSION`; phải tải lại trước khi thao tác.
- `requestId` giúp nhận biết cùng một yêu cầu; không tạo UUID mới và gửi liên tục khi chưa rõ yêu cầu trước đã thành công chưa.
- Approved không đồng nghĩa quảng cáo đã phát hành hoặc tiền đã chi.
- `ad_contents.status` chỉ phản ánh trạng thái nghiệp vụ đơn giản hơn; để thấy `revision_requested`/`escalated` phải xem `approvals.status`.

### 9.2. Thông báo được gửi cho ai?

| Sự kiện | Nơi lưu | Người nhận / nơi xem |
|---|---|---|
| Proposal pending | notifications, type proposal_pending | Manager trong Workspace và Leader trong Team, loại trừ tác giả theo logic notify |
| Proposal approved/rejected/revision_requested | notifications | Tác giả proposal; Employee/Leader mở Notifications và My Submissions/My Proposals |
| Proposal escalated | notifications | Marketing Manager |
| Task assigned | notifications, type task_assigned | Employee được giao |
| Task updated bởi người khác người giao | notifications, type task_updated | Người giao task |
| Join request / lời mời / thay đổi membership | membership_notifications | Người nhận xác định bởi workflow nhân sự; xem chuông/danh sách thông báo nhân sự |
| Platform create/update/invitation event | platform_private.audit_events | Platform notifications; đã đọc lưu riêng ở event_receipts |

Không kỳ vọng một người duyệt cũng nhận cùng thông báo dành cho tác giả. Không kỳ vọng đánh dấu `notifications.is_read=true` làm `membership_notifications.read_at` tự đổi.

### 9.3. Audit không đồng nghĩa mọi thao tác chỉ có đúng một log

Một lần duyệt nội dung có thể cập nhật cả `approvals` và `ad_contents`, nên có nhiều audit record tương ứng. `proposal_revisions` là lịch sử theo version của proposal, thường dễ dùng hơn để trình bày vòng sửa/duyệt.

Không mặc định search, hover biểu đồ, tải file hay mọi bảng đều sinh audit. Chỉ các bảng được gắn trigger và những sự kiện có logic audit cụ thể mới có log. Khi lọc `entity_type`, dùng đúng tên đang được code ghi; không suy từ nhãn tiếng Việt trên UI.

## 10. Các trường hợp không ghi Supabase

| Thao tác | Lưu ở đâu / tác dụng thật | Cách test tránh nhầm |
|---|---|---|
| Gõ nội dung trước Save | State React | Chưa có record mới trong approvals/ad_contents |
| Search / lọc / phân trang | State/bộ lọc; query đọc dữ liệu | Không thêm record nghiệp vụ. Chỉ Enter mới áp dụng ở các ô đã đổi sang submitted search; không mặc định mọi ô toàn app cùng hành vi |
| Bấm 7/14/30 ngày / metric / animation / tooltip | State, truy vấn đọc và tính toán | Không tạo lịch sử performance mới |
| Tải CSV queue, audit, danh sách, hiệu suất | Blob và file tải về trên máy | Không tự tạo reports row |
| Xuất PDF/CSV trong Manager Reports | **Có ghi reports** trước khi tải file | Đây là ngoại lệ so với CSV xuất nhanh |
| Preview CSV/XLSX | File trên máy và dữ liệu xử lý trong bộ nhớ backend | Chỉ Commit thành công mới có campaign_performance |
| Brand Safety Check | Đọc rules, trả kết quả trong response | Không có bảng brand_safety_checks trong luồng đã đối chiếu |
| URL ảnh đại diện Leader | URL string trong profiles.avatar_url, ảnh lấy từ host bên ngoài | Không có file mới trong Supabase Storage chỉ vì dán URL |
| Cá nhân Employee/Manager/System Admin | Auth metadata full_name/job_title, sau đó đồng bộ profiles.full_name | Hai lần lưu không phải một transaction; có thể thành công Auth nhưng lỗi đồng bộ profiles và UI báo cảnh báo |
| Hồ sơ Leader | RPC save_profile ghi profiles.full_name/avatar_url | Không mặc định sửa raw_user_meta_data như component cá nhân của các role khác |
| Đổi mật khẩu | Supabase Auth: xác minh mật khẩu cũ rồi updateUser | Không ghi cột password vào profiles, không đổi role; không đọc hash để xác nhận |
| Notification Preferences | localStorage `castravision_notif_prefs:<userId>` | Hiện chưa điều khiển server notification/email và chưa đồng bộ Supabase |
| Chọn doanh nghiệp đang làm việc | localStorage `castravision:active-workspace:<userId>` và state | Chỉ là lựa chọn, không cấp membership |
| Chọn ngôn ngữ | State/localStorage của cấu hình giao diện | Không đổi dữ liệu nội dung hay quyền người dùng |
| Xem trước giao diện phát triển | Fixtures/mock/state của Preview | Không dùng thao tác trong Preview để chứng minh có dữ liệu hosted |
| Nghiên cứu đối thủ | Bản ghi chỉ đổi khi Add/Save research thành công | Nhập tên/domain không tự thu thập mọi thông tin thị trường |
| Meta Ads hiện tại | HTTP handlers trả 503 chưa có kết nối tenant xác minh | Không có thao tác live thành công hoặc local fallback được công nhận là dữ liệu thật |
| Sprint / một số card AI | Phụ thuộc dữ liệu/provider thực sự được nối | Không có subsystem sprint thật chỉ vì layout có nhãn sprint |

### RAG và sinh chiến lược

Đường `leader/generate/` đọc hồ sơ doanh nghiệp, campaign và gọi `generate_strategy`; kết quả lưu vào luồng strategy/proposal. Code có provider online và deterministic fallback: đọc `provider`/`warning` để phân biệt.

Không mặc định bấm Generate sẽ ghi `public.embeddings` hoặc `public.knowledge_docs`. Repo còn có module ingestion/RAG dùng model Django; dữ liệu kho tri thức phụ thuộc đường ingestion và model được cấu hình. Đó không phải một thao tác upload/ingest đã được xác nhận ở các màn hình role nêu trên. Đừng dùng sự có mặt của bảng vector để kết luận UI đã nối RAG end-to-end.

## 11. Kịch bản kiểm thử xuyên suốt

### 11.1. Chuẩn bị

1. Mở các phiên riêng cho Employee, Leader và Marketing Manager; System Admin mở phiên thứ tư khi test platform. Không ghi mật khẩu/token vào file test.
2. Xác nhận **cùng doanh nghiệp** và đúng Team trước khi bắt đầu. Ghi lại Workspace ID và Campaign ID.
3. Dùng campaign có sẵn để test workflow nội bộ; tránh phụ thuộc nút Create Campaign đang gọi Meta trước.
4. Dùng tiền tố duy nhất, ví dụ `QA-FLOW-1201-A`, cho task/proposal mới. Ghi thêm giờ tạo để phân biệt các lần chạy.
5. Nếu dùng dữ liệu GreenStep tháng 11: đặt khoảng ngày **01/11/2026–30/11/2026**. Đừng dùng mặc định “7 ngày gần nhất” rồi kết luận dữ liệu đã mất.
6. Mỗi ca có bốn cột ghi nhận: **thao tác, ID, giá trị lưu, màn hình người nhận**. Sau Save, reload để loại trừ hiệu ứng state tạm.

### 11.2. Các ca ưu tiên

| Ca | Làm gì | Kiểm tra dữ liệu | Kiểm tra UI bên nhận / kết quả đạt |
|---|---|---|---|
| T01 — Giao việc | Leader/Manager giao task QA cho Employee trong campaign có sẵn | workspace_tasks có đúng campaign_id, assignee_id, assigned_by, status todo | Employee My Tasks thấy task; Employee khác không được đọc task riêng này |
| T02 — Lưu draft | Employee nhập content rồi Save Draft | approvals draft + target ad_contents + revisions create | My Submissions thấy; Leader chưa thấy như một pending để duyệt |
| T03 — Link task | Employee chọn proposal mới trong task rồi Save | workspace_tasks.proposal_id = approvals.id vừa tạo | Open linked proposal mở đúng tiêu đề; reload giữ liên kết |
| T04 — Gửi duyệt | Employee Submit và Confirm | approvals pending, version tăng | Leader đúng Team tìm được proposal; tab cũ cần Refresh |
| T05 — Yêu cầu sửa | Leader Request revision, nhập lý do rõ rồi Confirm | status revision_requested, reject_reason, revisions.note | Employee thấy lý do trong khối phản hồi và thông báo dành cho tác giả |
| T06 — Sửa và gửi lại | Employee đổi Body, Save; sau đó Submit lại | payload.body đổi; ad_contents.description đổi; revision mới; trạng thái sau gửi là pending | Leader đọc lại đúng nội dung mới, không dùng snapshot tab cũ |
| T07 — Duyệt | Leader có quyền khác tác giả Approve | approvals/ad_contents approved; reviewer và history đúng | Employee thấy Approved; không có quảng cáo tự được phát hành |
| T08 — Hoàn tất task | Employee đổi task sang completed | workspace_tasks.status đổi độc lập với proposal | Leader/Manager bảng giao việc thấy completed sau Refresh |
| T09 — Tự duyệt bị chặn | Leader thử approve proposal của mình | Không thay status/version vì quyết định bị từ chối | SELF_APPROVAL_FORBIDDEN hoặc UI không cho phép; không bypass bằng API |
| T10 — Budget chuyển cấp | Leader gửi phân bổ vượt ngưỡng, thử duyệt/chuyển cấp theo quyền | Chưa approved thì campaigns.allocations không đổi; escalated có Manager nhận | Manager xử lý. Chỉ khi Manager đủ quyền duyệt thì baseline phân bổ mới thay |
| T11 — Import | Manager/Leader Preview file nhỏ trước, sau đó Commit dữ liệu demo có nhãn | Preview không thêm hàng; Commit có batch_id/source_filename và các metric | History, Overview, Performance, Budget, Reports thấy trong đúng kỳ; không nhập trùng nếu chưa rõ lần trước thành công |
| T12 — Reports | Manager tạo CSV/PDF rồi tải lại từ lịch sử | reports.ready, requested_by đúng, params chứa artifact/snapshot | Tải lại được file đúng định dạng; Leader/Employee gọi API company reports bị từ chối |
| T13 — Competitor | Manager mở hồ sơ Ananas/Allbirds/Biti's, cập nhật một ghi chú có nguồn nếu được phép | competitor_insights.summary là JSON hợp lệ, đúng Workspace | Card/bảng so sánh giữ dữ liệu sau reload; không xuất hiện thị phần bịa hoặc tự chuyển USD sang VND |
| T14 — Phân Team | Manager lưu tập Team của tài khoản demo đã được phép dùng | workspace_team_members giữ đủ tập Team đã chọn | Người đó refresh ngữ cảnh thấy đúng campaign; không tự có thêm doanh nghiệp khác |
| T15 — Onboarding | Email mới → đặt mật khẩu → xin vào công ty nhận yêu cầu → Manager duyệt | Auth, password_setup, join_request, membership và Team đúng thứ tự | Trước duyệt không vào Workspace; sau duyệt vào đúng Employee. Dùng email thử do bạn kiểm soát |
| T16 — Platform | System Admin tạo công ty QA và gửi/accept lời mời Manager khi được phép | companies/workspaces/invitation; membership admin chỉ sau accept | Không coi Create Company là đã tạo tài khoản dùng được ngay |
| T17 — Inactive | System Admin tắt doanh nghiệp thử nghiệm, giữ phiên tenant cũ để gọi lại dữ liệu | companies.status Inactive | Phiên cũ vẫn bị chặn ở server, không chỉ đổi badge. **Không dùng GreenStep đang demo cho ca phá vỡ truy cập này** |
| T18 — Meta | Mở mục Meta hoặc thử nút gọi Meta | Hiện chưa có ghi live hợp lệ | 503 rõ ràng; không có báo thành công giả hoặc fallback được gắn nhãn Live |

T13–T17 có thể thay đổi dữ liệu hoặc gửi email. Chỉ chạy với tài khoản/doanh nghiệp thử nghiệm do bạn kiểm soát, và ghi lại giá trị cũ nếu định khôi phục. Tài liệu này không tự thực hiện các thao tác đó.

### 11.3. Dấu hiệu phân biệt lỗi dữ liệu với lỗi hiển thị

| Hiện tượng | Kiểm tra trước |
|---|---|
| Dropdown Link my proposal thiếu bản vừa tạo | Đã Save thành công? Cùng tác giả, campaign, Team, Workspace? Có dùng approvals.id? |
| Leader không tìm thấy proposal | Còn draft? Đã Submit và Confirm? Đúng Team? Bộ lọc status/kind/search còn giữ gì? |
| Đã yêu cầu sửa nhưng không còn nút duyệt | Đang revision_requested: chờ tác giả sửa/gửi lại; không phải pending |
| Lý do sửa không xuất hiện | Xem reject_reason và revision operation/note của đúng proposal, không xem nhầm ad_contents.id |
| Biểu đồ trống | Có Commit file chưa? record_date trong khoảng chọn? Currency, Team, campaign và provenance hợp lệ? |
| Thống kê khác giữa hai role | Hai role có thể đọc các phạm vi khác nhau; so cùng Workspace/Team/campaign/kỳ trước |
| Auth có user nhưng Workspace Members chưa có | Chưa có lời mời accepted hoặc yêu cầu approved; Auth user không đồng nghĩa membership |
| Có invitation nhưng chưa đăng nhập được với role mong muốn | Email đã xác nhận? Mật khẩu đã đặt? Lời mời đã accept, chưa hết hạn, doanh nghiệp Active? |
| Có chữ thành công nhưng reload mất | Có thể chỉ là state/Preview; kiểm tra response và bản ghi lưu thực tế |
| Tạo campaign Leader bị lỗi Meta | Nhánh UI gọi Meta trước nên chưa ghi campaign nội bộ; không phải bằng chứng Supabase không lưu |

## 12. SQL chỉ đọc để đối chiếu

**Chạy trong Supabase SQL Editor của đúng project.** Các câu này chỉ SELECT và không đọc mật khẩu/token. SQL Editor thường có quyền cao hơn người dùng ứng dụng: nhìn thấy một record ở đây **không chứng minh** Employee/Leader có quyền đọc record đó. Phải test quyền bằng phiên đăng nhập tương ứng.

UUID GreenStep dưới đây là Workspace đã dùng trong kiểm thử trước; nếu bạn test doanh nghiệp khác, thay UUID này.

### 12.1. Tìm campaign

```sql
select id, team_id, name, budget, currency, allocations, status
from public.campaigns
where workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
order by created_at desc;
```

### 12.2. Tìm proposal QA và bản ghi nội dung đích

```sql
select a.id as proposal_id, a.target_id as content_id,
       a.campaign_id, a.team_id, a.created_by,
       a.title, a.status as review_status, a.version,
       a.reject_reason, a.payload->>'body' as body_in_payload,
       c.headline, c.description as body_in_content,
       c.status as content_status
from public.approvals a
left join public.ad_contents c
  on a.target_type = 'ad_content'
 and c.id = a.target_id and c.workspace_id = a.workspace_id
where a.workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
  and a.title ilike 'QA-FLOW-1201-A%'
order by a.created_at desc;
```

### 12.3. Task và proposal có cùng campaign không?

```sql
select t.id as task_id, t.title, t.assignee_id, t.assigned_by,
       t.status as task_status, t.campaign_id as task_campaign,
       t.proposal_id, a.title as proposal_title,
       a.campaign_id as proposal_campaign, a.status as proposal_status
from public.workspace_tasks t
left join public.approvals a
  on a.id = t.proposal_id and a.workspace_id = t.workspace_id
where t.workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
  and t.title ilike 'QA-FLOW-1201-A%'
order by t.created_at desc;
```

### 12.4. Lịch sử sửa/duyệt và lý do

```sql
select a.id as proposal_id, a.title, r.version,
       r.operation, r.actor_id, r.note, r.created_at
from public.proposal_revisions r
join public.approvals a
  on a.id = r.approval_id and a.workspace_id = r.workspace_id
where r.workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
  and a.title ilike 'QA-FLOW-1201-A%'
order by a.id, r.version;
```

### 12.5. Kiểm tra dữ liệu hiệu suất theo campaign và ngày

```sql
select campaign_id, channel, count(*) as row_count,
       min(record_date) as first_day, max(record_date) as last_day,
       sum(spend) as spend, sum(revenue) as revenue,
       sum(conversions) as conversions,
       sum(revenue) / nullif(sum(spend), 0) as roas,
       sum(spend) / nullif(sum(conversions), 0) as cpa
from public.campaign_performance
where workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
  and record_date between date '2026-11-01' and date '2026-11-30'
  and metric_provenance = 'observed'
group by campaign_id, channel
order by campaign_id, channel;
```

`observed` là nhãn provenance của hệ thống; bộ demo nhập với tên source chứa DEMO/SYNTHETIC vẫn là dữ liệu minh họa. Khi tổng hợp nhiều campaign, đối chiếu thêm currency; không cộng VND với USD.

### 12.6. Báo cáo đã có file và đối thủ đã có hồ sơ chưa?

```sql
select id, format, status, requested_by, created_at,
       params->>'from' as date_from, params->>'to' as date_to,
       params->>'currency' as currency,
       coalesce(length(params->>'artifact'), 0) > 0 as has_artifact
from public.reports
where workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
order by created_at desc;

select id, keyword, created_by, created_at,
       summary is not null and length(summary) > 0 as has_summary
from public.competitor_insights
where workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
order by created_at desc;
```

Không ép `summary::jsonb` cho mọi hàng cũ: summary legacy có thể là text thường. `has_summary=true` chưa chứng minh hồ sơ có nguồn hợp lệ; frontend/API còn kiểm tra cấu trúc JSON.

### 12.7. Phân biệt hai loại thông báo trong doanh nghiệp

```sql
select id, user_id, type, entity_type, entity_id, is_read, created_at
from public.notifications
where workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
order by created_at desc limit 30;

select id, recipient_id, event_type, request_id, invitation_id, read_at, created_at
from public.membership_notifications
where workspace_id = '42f901f0-39d5-443b-a951-a10f55e9cddc'
order by created_at desc limit 30;
```

## 13. Nguồn code và giới hạn đã biết

### 13.1. Nguồn chính để đối chiếu lại

| Phần | File |
|---|---|
| Route API hiện được nối | [CastraServices/urls.py](../../../CastraServices/urls.py) |
| Auth context, không dùng Django login mirror | [auth_api.py](../../../CastraServices/auth_api.py), [emailOnboarding.js](../../../CastraView/src/auth/emailOnboarding.js) |
| Workflow proposal/campaign | [leader_workflow_api.py](../../../CastraServices/leader_workflow_api.py), [RPC](../../../supabase/migrations/20261118092000_leader_workflow_rpc.sql), [schema](../../../supabase/migrations/20261118091000_leader_workflow_schema.sql) |
| Task | [employee_api.py](../../../CastraServices/employee_api.py), [task schema và RPC](../../../supabase/migrations/20261120104659_employee_assigned_tasks.sql) |
| Nhân sự / lời mời / duyệt | [membership_api.py](../../../CastraServices/membership_api.py), [membership workflows](../../../supabase/migrations/20261117063248_membership_join_workflows.sql), [membership schema](../../../supabase/migrations/20261117063244_membership_join_schema.sql) |
| Hồ sơ doanh nghiệp / import | [workspace_api.py](../../../CastraServices/workspace_api.py), [campaign_api.py](../../../CastraServices/campaign_api.py) |
| Reports / đối thủ | [manager_tools_api.py](../../../CastraServices/manager_tools_api.py), [competitor_research.py](../../../CastraServices/competitor_research.py) |
| Platform | [platform_api.py](../../../CastraServices/platform_api.py), [registry schema](../../../supabase/migrations/20261119204654_platform_registry_and_manager_invitations.sql), [Inactive và delivery](../../../supabase/migrations/20261119205026_platform_tenant_suspension_and_delivery.sql) |
| Mật khẩu / tùy chọn thông báo | [accountSecurityService.js](../../../CastraView/src/services/accountSecurityService.js), [NotificationPreferencesTab.jsx](../../../CastraView/src/components/settings/NotificationPreferencesTab.jsx) |
| Nút Create Campaign gọi Meta trước | [LeaderCampaigns.jsx](../../../CastraView/src/leader/screens/LeaderCampaigns.jsx) |
| Meta bị chặn | [meta_connector_safety.py](../../../CastraServices/meta_connector_safety.py) |

`CastraServices/account_api.py` còn chứa code session/model Django cũ và helper dùng lại; **không lấy sự tồn tại của hàm cũ làm bằng chứng route đăng nhập/profile đang dùng nó**. Xem `urls.py` trước.

### 13.2. Bằng chứng kiểm thử trước và phạm vi tài liệu này

- [Manager: kiểm thử lưu thật, report và luồng sửa/duyệt ngày 30/11](../audits/2026-11-30/marketing-manager-live-audit.md).
- [Workspace Members: Team, recruitment và phân công](../audits/2026-11-30/workspace-members-remediation.md).
- [Leader: kiểm thử mật khẩu và khôi phục](../audits/2026-11-30/leader-password-hosted-verification.md).
- [Bản thiết kế kết nối Meta riêng](../specs/2026-11-30-workspace-meta-connection.md): mới là thiết kế, không phải kết nối đã triển khai.

Những phần cần giữ nhãn giới hạn khi bạn test:

1. Meta Ads live đang bị khóa; nút tạo campaign Leader có phụ thuộc Meta trước khi lưu nội bộ.
2. Notification Preferences mới lưu trên browser, chưa tác động máy chủ.
3. Email invitation cần kiểm tra riêng việc gửi, nhận và accept; một bước thành công không chứng minh cả ba.
4. Không giả định mọi migration có trong repo đã được áp dụng trên project mà bạn đang mở. Nếu thiếu bảng/RPC, dừng ở việc xác định phiên bản, không tự sửa dữ liệu cho khớp ảnh.
5. Tài liệu chỉ đọc/ghi file Markdown; không tự tạo user, đổi role, reset dữ liệu, gửi email hoặc chạy các SQL phía trên.

**Mẫu ghi kết quả:** `Mã ca | Role | Workspace/Team | Campaign ID | Proposal/Task ID | Giá trị trước → sau | Bảng đã kiểm tra | Màn hình bên nhận | PASS/FAIL và lỗi cụ thể`.
