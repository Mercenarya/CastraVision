# GreenStep: dữ liệu bổ sung và thời gian tải

Ngày thực hiện: 04/12/2026, múi giờ Asia/Bangkok.

## Mở đúng doanh nghiệp

Chọn **GreenStep Việt Nam — Demo**, Workspace `42f901f0-39d5-443b-a951-a10f55e9cddc`.

Chiến dịch mới: **DEMO — GreenStep Eco | Nội dung đa kênh 04-12**, ID `726d48c7-a2da-403e-a0e1-1703e8c2fb73`, thuộc Team **Nội dung & Sáng tạo**. Ngân sách kế hoạch 60 triệu VND. Dùng các tài khoản demo hiện có: Lê Thu Hà (Employee), Trần Hoàng Nam (Leader), Nguyễn Minh Anh (Marketing Manager). Không đổi tài khoản, mật khẩu, quyền, Team hay dữ liệu cũ.

## Các bản ghi mới để diễn tập

| Dữ liệu | Số lượng | Nơi xem |
| --- | ---: | --- |
| Campaign nội bộ | 1 | Bộ chọn campaign ở Content Gen, giao việc, Performance, Reports |
| Chiến lược đã Approved | 1 | Strategy Reference; tìm “Brief khách hàng và triển khai” |
| Nội dung Draft | 1 | Employee → My Submissions; “Bản nháp để Employee hoàn thiện” |
| Nội dung chờ Leader | 1 | Leader → Approvals; “Nội dung chờ Leader xét duyệt” |
| Nội dung Revision requested | 1 | Employee → My Submissions; “Nội dung cần bổ sung CTA”, có lý do lưu từ quyết định Leader |
| Nội dung Approved | 1 | My Submissions/Approvals; “Nội dung đã duyệt để bàn giao” |
| Task | 4 | My Tasks của Lê Thu Hà; danh sách giao việc của Leader/Manager; mỗi task đã liên kết proposal tương ứng |
| Đề xuất ngân sách pending do Leader tạo | 1 | Manager → Approvals → Budget; “Đề xuất phân bổ chờ Manager” |
| Hiệu suất minh họa | 90 dòng | Performance & Insights và Budget & ROAS, 30 ngày × 3 kênh |
| Báo cáo có file tải lại được | 2 | Manager → Reports → lịch sử, một CSV và một PDF |

Task gắn nội dung Approved đã Completed; ba task còn lại In progress. Chiến lược do Leader gửi và Manager duyệt. Phản hồi sửa/duyệt nội dung do Leader thực hiện; ghi dữ liệu qua API và RPC bằng JWT người dùng, không chèn trạng thái trực tiếp bằng service role. Workflow sinh lịch sử, audit và thông báo theo cơ chế đang có.

Chiến dịch nội bộ không tự trở thành Campaign trên Meta. Nếu Assigned Campaigns đang hiển thị hierarchy Meta, không dùng tên campaign nội bộ để tìm trên Meta. Không gọi Meta/AI, bật quảng cáo hoặc thay chi tiêu ngoài hệ thống trong tác vụ này.

## Phạm vi số liệu

- Toàn kỳ: **05/11/2026–04/12/2026**, VND.
- Tổng chi: **17.190.000 VND**; doanh thu minh họa: **72.000.000 VND**; chuyển đổi: **360**.
- ROAS tổng: **4,18848**, CPA tổng: **47.750 VND**.
- Biểu đồ 7/14/30 ngày phải dùng kỳ kết thúc 04/12/2026; chọn 7 hoặc 14 ngày sẽ có tổng khác toàn kỳ.
- Dữ liệu **minh họa**, được lưu trên Supabase thật; không phải số liệu thu được từ quảng cáo Meta hoặc khảo sát doanh nghiệp thật.
- Phân bổ đề xuất Meta/Google/TikTok là 21/27/12 triệu so với baseline 30/18/12 triệu; đây là đề xuất chờ xử lý, chưa áp dụng và chưa thực thi trên Meta.

CSV đã đi qua preview rồi commit: tên nguồn `DEMO_SYNTHETIC_GreenStep_20261204.csv`. Đã xác nhận analytics rowCount=90; API danh sách của cả ba role trả đủ task và proposal phù hợp. Báo cáo CSV 447 byte, PDF 18.437 byte; đã tải lại qua API lịch sử, kiểm tra chữ ký `%PDF-`. Đây là kiểm chứng API/DB; chưa phải thao tác lại mọi màn hình bằng trình duyệt.

## Tối ưu tải

Nguyên nhân đã quan sát: `verified_identity` và `SupabaseDataClient` dùng các lời gọi HTTPX top-level, tạo kết nối mới cho mỗi lần gọi. Mỗi API nghiệp vụ thực hiện nhiều lượt tuần tự (Auth, tenant, membership, RPC). Thêm pool kết nối TCP/TLS dùng chung theo process để giảm chi phí kết nối.

Pool không đặt Authorization/apiKey mặc định: mỗi request vẫn nhận header riêng. Cookie không được chuyển giữa người dùng; không cache identity, membership, trạng thái tenant hoặc kết quả RLS. Giữ nguyên timeout và ánh xạ lỗi.

| API | Trước | Sau, các lượt gần nhất |
| --- | --- | --- |
| Context | Khoảng 2–6,9 giây | 0,49–0,51 giây khi ấm; lượt Manager đầu 1,32 giây |
| Danh sách proposal | 3,15–6,07 giây | 0,45–0,46 giây |
| Danh sách task | 2,84–4,46 giây | 0,44–0,50 giây |
| Tải lại report | Chưa có phép đo trước tương ứng | 0,60–0,62 giây |

Đây là phép đo trên máy hiện tại, không phải SLA; dữ liệu đã tăng sau lần tạo. Lượt đầu/TLS, mạng, Meta và AI có thể vẫn chậm. Thời gian trên là API, không phải toàn bộ thời gian render trang.

## Kiểm tra và giới hạn

- 55/55 test backend liên quan pooling/Auth/session/workflow/tasks/manager/Meta đạt.
- Toàn bộ backend: 111 test, 105 đạt, 2 fail + 4 error thuộc suite content-policy cũ không tương thích baseline main, cùng nhóm lỗi đã ghi ở lần kiểm thử trước. Chưa sửa subsystem content-policy trong tác vụ này.
- Ba test mới kiểm tra tái sử dụng client, không rò token/cookie giữa request và request đồng thời, vẫn gọi Auth cho từng request.
- Ruff trên các file backend đã sửa đạt; frontend lint/build đạt với cảnh báo hiện có; git diff --check đạt.
- Backend autoreload đã áp dụng code mới; frontend và backend tiếp tục chạy. Không commit/push, không sửa schema, không xóa dữ liệu.

Manifest ID và kết quả gọi API không chứa thông tin xác thực: `greenstep-demo-added-20261204.json`. Helper thêm dữ liệu có chốt project/Workspace và request ID cố định để chạy lại không nhân đôi các bước đã hoàn tất. Không chạy helper để reset hoặc sửa dữ liệu hiện có.
