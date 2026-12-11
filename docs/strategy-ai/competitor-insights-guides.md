
Dưới đây là **hướng dẫn sử dụng** các tính năng vừa hoàn thiện trong hệ thống **CastraVision**:

---

### 1. Phân tích Đối thủ & Thị trường với VectorDB + Nemotron ([LiveManagerCompetitors.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/pages/LiveManagerCompetitors.jsx))

1. **Mở màn hình**: Đăng nhập bằng tài khoản **Marketing Manager** → chọn mục **Competitor Insights / Phân tích đối thủ** trên thanh menu trái.
2. **Nạp dữ liệu vào VectorDB (Agent 1 tự động gắn nhãn)**:
   - **Cách A — Đồng bộ từ dữ liệu sẵn có**: Bấm nút **Đồng bộ từ hồ sơ đối thủ** (`Sync Competitor Profiles`) để tự động chuyển toàn bộ hồ sơ đối thủ đã lưu của Workspace vào VectorDB.
   - **Cách B — Nạp mẫu mới thủ công**: Bấm **Nạp mẫu vào VectorDB** (`Ingest to VectorDB`), điền:
     - **Thương hiệu đối thủ** (VD: `La Roche-Posay`)
     - **Collection**:
       - `competitor_ads`: Nội dung quảng cáo đối thủ (kèm **Số ngày chạy QC** `ad_duration_days` — chạy càng lâu càng có trọng số cao).
       - `voice_of_customer`: Bình luận, đánh giá Shopee/Lazada/TikTok, nỗi đau khách hàng.
       - `market_trends`: Dữ liệu xu hướng tìm kiếm, báo cáo thị trường, bảng giá.
     - **Nguồn dữ liệu** (`meta_ads`, `tiktok_ads`, `shopee_review`, `google_trends`, `market_report`).
     - **Nội dung thô** → bấm **Nạp & Gắn nhãn tự động**: **Agent 1** sẽ tự làm sạch và gắn thẻ `sentiment` (`pain_point`, `negative`, `positive`, `neutral`), `hook_type` và `tags`.
3. **Phân tích đối chiếu AI (Agent 2 + Agent 3)**:
   - Nhập câu hỏi vào ô **Câu hỏi / Chủ đề phân tích** (VD: *"Điểm yếu serum trị mụn đối thủ & góc hook hiệu quả?"*).
   - Chọn lọc theo **Collection** (hoặc để *Tất cả* để đối chiếu chéo) và **Filter Brand** nếu muốn.
   - Bấm **Phân tích Nemotron**:
     - **Agent 2** truy xuất các mẫu liên quan nhất kết hợp lọc Metadata và chấm điểm **Time-Decay** (ưu tiên dữ liệu mới).
     - **Agent 3** tổng hợp **Nỗi đau khách hàng (VoC)**, **Lỗ hổng thị trường** và **Góc tiếp cận đề xuất**, kèm danh sách các bản ghi VectorDB gốc bên dưới để kiểm chứng.

---

### 2. Tạo Access Token dài hạn & Settings `.env` theo Role ([EnvSettingsTab.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/components/settings/EnvSettingsTab.jsx))

- **Phạm vi quyền**:
  - **Marketing Manager**: Chỉnh sửa toàn bộ khóa (AI, Meta Ads, Google Ads, Supabase) và có nút **Nạp từ .env & Lưu Supabase**.
  - **Leader & Employee**: Truy cập **Settings → Cấu hình .env & Token**, chỉ được chỉnh sửa `FB_ACCESS_TOKEN`, Token AI (`OPENAI_API_KEY`, `NVIDIA_API_KEY`) và Model AI (`OPENAI_MODEL`, `OPENAI_EMBEDDING_MODEL`, `EMBEDDING_PROVIDER`).
  - **System Admin**: Không có tab này.
- **Tạo Access Token dài hạn (60 ngày)**:
  1. Đảm bảo Manager đã cấu hình `FB_APP_ID` và `FB_APP_SECRET` trong Workspace.
  2. Dán short-lived token vào ô `FB_ACCESS_TOKEN` (hoặc dùng token đã lưu sẵn).
  3. Bấm **Tạo Access Token dài hạn (60 ngày)** → hệ thống tự gọi Meta Graph API đổi sang token 60 ngày, mã hóa Fernet lưu vào Supabase và hiển thị trạng thái loading rồi **tự động tải lại trang** để toàn bộ hệ thống áp dụng token mới.

---

### 3. Manager Overview đồng bộ Meta Ads & Troubleshooting ([ManagerPerformanceOverview.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/company-admin/screens/ManagerPerformanceOverview.jsx), [SystemTroubleshootingDialog.jsx](file:///e:/CastraVision/CastraVision/CastraView/src/components/SystemTroubleshootingDialog.jsx))

- **Overview / Dashboard của Manager**: Tự động đồng bộ danh sách chiến dịch và số liệu trực tiếp từ **Meta Ads Live** (`Spend`, `Impressions`, `Clicks`, `Conversions`, `CTR`, `CPA`, `Ad Sets / Ads`); chọn từng chiến dịch trong ô **Meta Ads Campaign** để lọc số liệu chi tiết.
- **Kiểm tra hệ thống & Gửi Feedback cho System Admin**:
  - Người dùng bấm nút **Troubleshooting** / **Chẩn đoán & Troubleshooting** trên thanh header → chạy kiểm tra tự động hoặc tạo checklist riêng → nếu phát hiện lỗi, điền mô tả và bấm gửi báo cáo.
  - **System Admin** vào mục **Phản hồi người dùng** trên sidebar để xem danh sách lỗi, lọc trạng thái, nhập ghi chú xử lý và bấm **Lưu xử lý** / **Đánh dấu đã xử lý**.
