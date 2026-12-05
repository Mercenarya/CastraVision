# CastraVision — Sơ Đồ Hoạt Động Các Chức Năng Theo Role

**Ngày lập:** 03/12/2026  
**Tài liệu đối chiếu:** [2026-12-01-role-data-flows (1).md](./2026-12-01-role-data-flows%20(1).md)

Tài liệu này mô tả **sơ đồ hoạt động (Activity / Workflow Diagrams)** cho toàn bộ 4 vai trò trong hệ thống **CastraVision**: **Employee**, **Leader**, **Marketing Manager** và **System Admin**.

---

## 1. Bảng ánh xạ Role & Phạm vi chức năng chính

| Role trên UI | Giá trị trong Code / DB | Phạm vi dữ liệu | Nhóm chức năng cốt lõi |
|---|---|---|---|
| **Employee** | `workspace_members.role = 'member'` | Chỉ xem/thao tác trong Team & task được giao | My Tasks, Assigned Campaigns, Strategy Reference, Content Gen, Brand Safety, My Submissions, Notifications |
| **Leader** | `workspace_members.role = 'manager'` | Quản lý trong Team được phân công | Overview/Performance, Giao Task, Strategy Studio, Content Gen, Approvals (trong Team), Campaign Import, Đề xuất/Duyệt Budget (≤ 20%) |
| **Marketing Manager** | `workspace_members.role = 'admin'` | Toàn quyền trong Workspace | Workspace Members (Duyệt gia nhập, Mời, Phân Team/Role), Approvals & Escalated, Business Profile, Brand Safety Rules, Cấu hình `.env` & Token, Budget, Reports, Competitor Insights, Audit Log |
| **System Admin** | `platform_role = 'system_admin'` | Cấp Platform (không vào dữ liệu nội bộ tenant) | Platform Dashboard, Create/Update Company, Active/Inactive Tenant, Cấp/Gửi/Thu hồi Manager Invitations, Platform Notifications |

---

## 2. Sơ đồ tổng quan luồng phối hợp giữa 4 Role

```mermaid
flowchart LR
    SA["System Admin (platform_role = system_admin)"] -->|"Tạo công ty & Mời Manager"| MM["Marketing Manager (DB role: admin)"]
    MM -->|"Tạo Team, Duyệt gia nhập, Phân công"| L["Leader (DB role: manager)"]
    MM -->|"Mời / Duyệt nhân sự vào Team"| E["Employee (DB role: member)"]
    MM -->|"Thiết lập Business Profile & Brand Safety"| BP["Chính sách & Chiến lược Workspace"]
    L -->|"Tạo Strategy / Giao Task"| E
    E -->|"Soạn Content, Link Task & Submit"| L
    L -->|"Duyệt trong Team / Yêu cầu sửa / Escalate"| MM
    MM -->|"Phê duyệt cấp cao, Budget > 20%, Reports, Audit"| OUT["Hiệu suất & Báo cáo Workspace"]
```

---

## 3. Sơ đồ hoạt động của Employee (`role = 'member'`)

```mermaid
flowchart TD
    START(["Employee đăng nhập & Chọn Workspace"]) --> OV["Overview: Đọc số liệu Task, Campaign, Proposal"]
    OV --> TASK["My Tasks: Xem task được giao (workspace_tasks)"]
    OV --> CAMP["Assigned Campaigns: Xem chiến dịch thuộc Team"]
    OV --> REF["Strategy Reference: Đọc Approved Strategy"]

    REF -->|"Dùng mẫu chiến lược"| CG["Content Gen (WorkflowComposer)"]
    CAMP --> CG
    CG -->|"Tùy chọn: AI Content Gen & AI Validation"| EDIT["Soạn Proposal Title, Hook, Headline, Body, CTA"]
    EDIT --> BS["Brand Safety Check (Kiểm tra từ khóa cấm)"]
    BS --> SAVE["Save Draft -> Ghi ad_contents + approvals (draft)"]

    SAVE --> LINK["Link my proposal vào workspace_tasks.proposal_id"]
    TASK --> LINK
    SAVE --> MS["My Submissions: Danh sách đề xuất của tôi"]
    MS --> SUB["Submit for review -> approvals (pending) + notifications"]

    SUB --> WAIT{"Kết quả duyệt từ Leader / Manager"}
    WAIT -->|"revision_requested + lý do"| REV["Sửa nội dung (leader/revise/) -> Submit lại"]
    REV --> WAIT
    WAIT -->|"approved"| DONE["Cập nhật trạng thái Task -> completed"]
    WAIT -->|"rejected + lý do"| END_R(["Kết thúc / Tạo đề xuất mới"])
    DONE --> END_OK(["Hoàn tất chu trình thực thi"])
```

---

## 4. Sơ đồ hoạt động của Leader (`role = 'manager'`)

```mermaid
flowchart TD
    START(["Leader đăng nhập & Vào LeaderWorkspace"]) --> OV["Overview / Performance: Đọc campaign_performance & KPI"]
    START --> TEAM["Quản lý Team & Chiến dịch nội bộ (campaigns)"]

    TEAM --> ASSIGN["Giao nhiệm vụ (employee/create/) -> workspace_tasks + notifications"]
    TEAM --> STRAT["Strategy Studio: Generate / Soạn chiến lược -> Gửi Manager duyệt"]
    TEAM --> CONT["Content Gen: Soạn nội dung -> Gửi người khác duyệt"]

    START --> IMP["Campaign Import: Chọn file CSV/XLSX"]
    IMP --> PREV["Preview (Tạm, chưa ghi DB)"]
    PREV --> COMM["Commit -> Ghi campaign_performance"]
    COMM --> OV

    START --> APP["Approvals Queue: Xem đề xuất pending trong Team"]
    APP --> DEC{"Quyết định của Leader"}
    DEC -->|"Approve (không phải bài của mình)"| AP_OK["approvals & ad_contents -> approved"]
    DEC -->|"Request revision + lý do"| AP_REV["approvals -> revision_requested + notify tác giả"]
    DEC -->|"Reject + lý do"| AP_NO["approvals -> rejected + notify tác giả"]
    DEC -->|"Escalate (hoặc Budget > 20%)"| AP_ESC["approvals -> escalated -> Chuyển Marketing Manager"]

    TEAM --> BUD["Đề xuất phân bổ Budget (budget_proposals)"]
    BUD -->|"Trong ngưỡng <= 20% & khác tác giả"| AP_OK
    BUD -->|"Vượt ngưỡng > 20%"| AP_ESC
```

---

## 5. Sơ đồ hoạt động của Marketing Manager (`role = 'admin'`)

```mermaid
flowchart TD
    START(["Marketing Manager đăng nhập"]) --> DASH["Overview / Dashboard: Tổng hợp nhân sự, approvals, performance, audit"]

    START --> HR["Workspace Members (Quản trị nhân sự)"]
    HR --> REC["Cấu hình Recruitment Settings (Mở/đóng nhận đơn)"]
    HR --> JOIN["Duyệt / Từ chối Join Requests"]
    HR --> INV["Mời / Gửi lại / Thu hồi Invitations"]
    HR --> TM["Tạo Teams & Phân công Role / Team cho thành viên"]

    START --> SET["Settings (Quản trị doanh nghiệp)"]
    SET --> BP["Cập nhật Business Profile"]
    SET --> BSR["Cập nhật Brand Safety Rules"]
    SET --> ENV["Cấu hình .env & Token (Mã hóa Fernet -> workspace_env_settings)"]

    START --> APP["Approvals Toàn Workspace & Escalated"]
    APP -->|"Approve / Reject / Request revision"| AP_DB["Cập nhật approvals + bảng đích + audit_logs"]

    START --> TOOLS["Công cụ phân tích & Quản trị"]
    TOOLS --> IMP["Campaign Import (Preview -> Commit -> campaign_performance)"]
    TOOLS --> BUD["Budget & ROAS (Phê duyệt phân bổ ngân sách mọi ngưỡng)"]
    TOOLS --> REP["Reports (Xuất PDF/CSV -> Ghi snapshot vào reports.params)"]
    TOOLS --> COMP["Competitor Insights (Thêm & lưu hồ sơ đối thủ)"]
    TOOLS --> AUD["Audit Log (Tra cứu lịch sử & Xuất CSV)"]
```

---

## 6. Sơ đồ hoạt động của System Admin (`platform_role = 'system_admin'`)

```mermaid
flowchart TD
    START(["System Admin đăng nhập"]) --> DIR["Platform Dashboard: Đọc danh bạ companies & aggregate membership"]
    DIR --> MGMT["Company Management"]

    MGMT --> CREATE["Create Company -> Ghi workspaces + companies + manager_invitations"]
    MGMT --> UPDATE["Sửa thông tin công ty (legal_entity, domain, notes)"]
    MGMT --> STATUS{"Đổi trạng thái Active / Inactive"}
    STATUS -->|"Inactive"| BLOCK["Khóa toàn bộ API / RPC / RLS của Tenant đó"]
    STATUS -->|"Active"| ALLOW["Cho phép Tenant hoạt động bình thường"]

    MGMT --> INV["Quản lý Manager Invitations (Cấp / Gửi lại / Thu hồi)"]
    INV --> ACCEPT["Manager nhận email, đặt password & accept -> Role admin"]

    START --> NOTIF["Platform Notifications: Đọc audit_events & đánh dấu event_receipts"]
    START --> SEC["Settings cá nhân: Đổi thông tin cá nhân & Mật khẩu (Không có Business Profile)"]

    START -.->|"Ranh giới cấm: Không đọc được dữ liệu nội bộ Tenant"| DENY["campaigns, approvals, tasks, hồ sơ nhân viên"]
```

