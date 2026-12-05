# Kịch bản Xóa Dữ liệu Demo & Khởi tạo Dữ liệu Mới (Strategy, Proposal, Campaign, Task...)

Tài liệu này mô tả kịch bản chuẩn để:
1. **Xóa sạch dữ liệu demo nghiệp vụ** trên Supabase (`strategies`, `approvals`, `proposal_revisions`, `ad_contents`, `budget_proposals`, `campaigns`, `campaign_performance`, `workspace_tasks`, `competitor_insights`, `reports`, `notifications`, `meta_*`).
2. **Giữ nguyên tuyệt đối** dữ liệu đăng nhập & cấu hình: `auth.users`, `profiles`, `workspaces`, `workspace_members`, `workspace_teams`, `workspace_team_members`, `business_profiles`, `workspace_env_settings`, và file `.env`.
3. **Tạo bộ dữ liệu mới** sạch cho Workspace **GreenStep Việt Nam — Demo** (`42f901f0-39d5-443b-a951-a10f55e9cddc`).

---

## 1. Các bảng giữ nguyên vs. các bảng xóa

| Nhóm bảng | Hành động | Ghi chú |
| :--- | :--- | :--- |
| `auth.users`, `profiles`, `workspaces`, `workspace_members`, `workspace_teams`, `workspace_team_members`, `business_profiles`, `workspace_env_settings`, `workspace_invitations`, `workspace_join_requests`, `workspace_recruitment_settings` | **GIỮ NGUYÊN** | Đảm bảo 3 tài khoản đăng nhập (`Manager`, `Leader`, `Employee`) và cấu hình Workspace hoạt động bình thường |
| `proposal_revisions`, `approvals`, `ad_contents`, `budget_proposals`, `strategy_context_embeddings`, `strategies`, `campaign_performance`, `workspace_tasks`, `campaigns`, `competitor_insights`, `reports`, `notifications`, `membership_notifications`, `meta_ads`, `meta_ad_sets`, `meta_ad_creatives`, `meta_sync_logs`, `meta_ad_accounts` | **XÓA SẠCH** | Xóa theo thứ tự bảng con trước → bảng cha sau để không vướng khóa ngoại |
| `audit_logs` | **Không xóa (append-only)** | Bảng nhật ký kiểm toán bị khóa quyền `DELETE` ở DB (`42501`) theo chính sách bảo mật |

---

## 2. Kịch bản tạo dữ liệu mới đã thực thi (GreenStep Việt Nam — Demo)

1. **Campaigns (2 chiến dịch)**:
   - `GreenStep EcoRun Q4 — Giày chạy bộ tái chế` (`active`, ngân sách `45.000.000 VND`, kênh `Meta`, `TikTok`, team `Nội dung & Sáng tạo`).
   - `GreenStep Tết 2027 — Bộ sưu tập Bước Xanh` (`draft`, ngân sách `60.000.000 VND`, kênh `Meta`, `Google Ads`, team `Quảng cáo & Hiệu suất — DEMO`).
2. **Strategies (2 chiến lược)**:
   - Chiến lược tăng 35% đơn hàng trực tuyến Q4/2026 (gắn `EcoRun Q4`).
   - Chiến lược phủ nhận diện thương hiệu dịp Tết 2027 đạt 1.2M reach (gắn `Bước Xanh Tết 2027`).
3. **Ad Contents (2 nội dung quảng cáo)**:
   - Bài viết Meta (`approved`) cho EcoRun 2026.
   - Kịch bản video TikTok (`pending`) chờ Leader/Manager duyệt.
4. **Budget Proposals (1 đề xuất ngân sách)**:
   - Đề xuất tăng phân bổ Meta từ `30.000.000` lên `35.000.000 VND` (`pending`).
5. **Approvals / Proposals (3 đề xuất) + Proposal Revisions (4 phiên bản)**:
   - `strategy` (`approved` — v1 `create` bởi Leader, v2 `approve` bởi Manager).
   - `ad_content` (`pending` — v1 `create` bởi Employee).
   - `budget_proposal` (`pending` — v1 `create` bởi Leader).
6. **Workspace Tasks (2 nhiệm vụ cho Employee)**:
   - Hoàn thiện 2 biến thể hook Meta Reels cho EcoRun (`in_progress`, gắn với proposal `ad_content`).
   - Chuẩn bị bộ ảnh Carousel thông số đế foam sinh học (`todo`).
7. **Campaign Performance (4 ngày gần nhất)**:
   - Số liệu `impressions`, `clicks`, `spend`, `conversions`, `revenue`, `ctr`, `cpa`, `roas` cho chiến dịch `EcoRun Q4`.
8. **Competitor Insights (2 đối thủ) & Reports (1 báo cáo CSV `ready`)**:
   - Đối thủ: `Biti's Hunter`, `Ananas Vietnam`.
   - Báo cáo CSV 7 ngày gần nhất cho `EcoRun Q4`.

---

## 3. Cách chạy lại kịch bản khi cần reset dữ liệu

- Chạy trực tiếp script Python (đọc `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` từ `.env` tại thư mục gốc, không sửa `.env`):
  - Reset + tạo dữ liệu mới:
    ```powershell
    E:\CastraVision\CastraVision\.venv\Scripts\python.exe C:\Users\Administrator\.gemini\antigravity\brain\9a755fe5-5131-4f58-aed4-5b9497f1d825\scratch\reset_and_seed_fresh_data.py
    ```
  - Chỉ xóa sạch dữ liệu nghiệp vụ (không seed):
    ```powershell
    E:\CastraVision\CastraVision\.venv\Scripts\python.exe C:\Users\Administrator\.gemini\antigravity\brain\9a755fe5-5131-4f58-aed4-5b9497f1d825\scratch\reset_and_seed_fresh_data.py --clean-only
    ```
- Lưu ý khi tự viết batch insert qua Supabase REST API (PostgREST):
  - Mọi object trong cùng mảng JSON gửi lên `POST /rest/v1/<table>` phải có **cùng tập key** (tránh lỗi `PGRST102: All object keys must match`).
  - `approvals.target_type` chỉ chấp nhận `'ad_content'`, `'budget_proposal'`, `'strategy'`, `'pause_variant'`.
  - `workspace_tasks.request_payload` là cột `NOT NULL`.

