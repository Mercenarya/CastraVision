# Kết quả sửa và kiểm thử chốt nội dung

Ngày: 11/12/2026. Dự án: CastraVision. Supabase: `oviqgptccjjdaaqxabwv`.

## 1. Vì sao nội dung lọt

| Điểm phát hiện | Hành vi trước sửa | Hành vi sau sửa |
|---|---|---|
| Backend tải file | Thiếu RPC/mất kết nối Supabase có thể tạo ID giả, trả `allowed`, `local_validation_only: true` | Trả lỗi; không phê duyệt giả |
| Frontend | Đổi `queued/scanning` thành `allowed`; thiếu state cũng mặc định allowed | Giữ trạng thái thật, polling kết quả máy chủ; chỉ gọi callback cho phép khi thực sự allowed |
| Ảnh xem trước | Có thể nhúng data URL vào payload dù chưa có ID file được phép dùng | Không gửi ảnh gốc dưới dạng data URL; DB chặn đường lách bằng preview/metadata |
| Model ảnh | Danh sách bảo vệ chưa có ngực nam để trần | Thêm `MALE_BREAST_EXPOSED`, phát hiện đủ ngưỡng trả blocked |
| Văn bản Supabase | Chỉ 3 mẫu câu nền tảng; chuỗi `đmm ngu cc` thực tế được allow | Luật 1.1.0 bổ sung từ/viết tắt; feedback cũng bị chặn |
| Lý do xét duyệt | Thiếu trigger cho reject_reason/note | Có guard trên approvals và proposal_revisions |
| Phản hồi lỗi | Lưu SQLite chưa kiểm tra nội dung; danh sách GET chưa giới hạn người gửi/workspace | Kiểm tra chính sách trước lưu, giới hạn GET theo cả user và workspace |
| Bàn giao Git | Nhiều bản sửa còn staged/unstaged | Bản cập nhật Dat gom cả sửa phân quyền và chốt nội dung; loại trừ secret, phiên QA và ảnh cá nhân |

Một test frontend cũ còn yêu cầu duyệt file queued ngay lập tức. Test này đã được đổi thành kiểm tra cách ly; bổ sung cả trường hợp thiếu trạng thái, response legacy và kết quả polling.

## 2. Ảnh được gửi trong cuộc trò chuyện

Ảnh có người để trần phần thân trên; được kiểm tra theo quy tắc **lộ ngực của dự án**, không gán nhãn đó là nội dung tình dục chỉ vì cởi trần.

Đã chạy model NudeNet thật, OCR thật trong container. Hai phát hiện `MALE_BREAST_EXPOSED` có confidence khoảng 0.759 và 0.726. Kết quả sau sửa: `blocked / VISUAL_POLICY_BLOCKED`.

Đã thử tiếp qua API Django, Storage local, hàng đợi và worker thật với JWT của cả Employee, Leader, Manager: đều blocked; xin link sử dụng đều HTTP 409. Không tải ảnh cá nhân này lên Supabase hosted. Ảnh không được đưa vào repository/gói bàn giao.

## 3. Quyền dữ liệu và kiểm soát nội dung là hai lớp

Role/team/workspace quyết định ai được làm gì và ở dữ liệu nào. Chốt nội dung kiểm tra phần dữ liệu người đó được phép ghi. Role cao không miễn kiểm tra từ cấm. System Admin không được cấp quyền tải nội dung tenant để thử nghiệm; đã thử chặn tên công ty qua RPC platform đúng quyền của role này.

Database guard kiểm tra các đường lưu được bảo vệ, không chỉ nút trên giao diện. Đã thử RPC submit, revise, direct table write, hồ sơ doanh nghiệp, tên nhóm, mô tả nhiệm vụ, xét duyệt và thông tin platform. Kiểm tra nguyên tử chứng minh các lần bị chặn không để lại target/revision/notification mới.

## 4. Bằng chứng kiểm thử

| Lớp kiểm thử | Kết quả | Bằng chứng |
|---|---|---|
| Backend API/chốt nội dung/media/phản hồi | 28 đạt | Các module test_media_api, test_media_consumption, test_content_policy, test_troubleshooting_safety |
| Toàn bộ CastraServices trước publish Dat | 155 đạt | Chạy với CastraVision.test_settings; test chiến lược đã tách khỏi API key NVIDIA thật |
| Worker unit | 16 đạt | test_preflight, test_visual_policy, test_scanners, test_worker |
| Engine thật | 6 đạt, không skip | ClamAV sạch/EICAR, OCR Việt/Anh, model, PDF và video trong container |
| SQL local | 225 đạt | local-pgtap.json và ba log SQL |
| SQL hosted | 223 đạt, transaction rollback | hosted-rollout-result.json và hosted-17/18/19*.json |
| HTTP end-to-end local | Đạt | real-integration.json |
| Frontend | 204 đạt, 0 lỗi, 0 skip | frontend-results.json |
| Lint | Exit 0 | Còn cảnh báo hiện hữu trong repository; không có lỗi lint |
| Build | Exit 0 | Còn cảnh báo bundle lớn |

Hai kiểm tra lấy job/tranh chấp worker chạy ở local. Khi chạy trên hosted có hàng đợi chung, fixture kiểm thử chỉ tạo lease cho đúng file QA trong transaction, không dùng dispatcher để nhận file của người khác. Vì thế số kiểm tra hosted là 223 thay vì 225. Một giả định của bài test cũ rằng “worker thứ hai luôn không có job” đã được sửa: worker thứ hai có thể nhận **job khác**, nhưng không được nhận cùng lease đang sống.

Kết quả HTTP thật gồm:

- CSV sạch: allowed, xem trước HTTP 200, nhập HTTP 201.
- EICAR: blocked/MALWARE_FOUND; không có link sử dụng.
- Ảnh chứa chữ cấm: blocked/CONTENT_POLICY_BLOCKED; không có link sử dụng.
- Ảnh người dùng: blocked/VISUAL_POLICY_BLOCKED ở cả ba role tenant.
- `đmm`, `ngu`, `cc`: HTTP 422 ở cả ba role tenant.
- Ảnh sạch nhưng chưa hiệu chỉnh: review_required; chưa được sử dụng.
- Người ngoài/System Admin vào media tenant: HTTP 403.

Đây là kiểm thử HTTP thực và component frontend. Không gọi kết quả này là đã thao tác thủ công toàn bộ trình duyệt ở mọi màn hình trong lượt này.

## 5. Supabase thật đã cập nhật

Đã được người dùng duyệt và áp dụng đúng migration `20261211104714_content_safety_fail_closed.sql`; lịch sử migration đã ghi nhận. Đọc lại xác nhận luật 1.1.0 và hai trigger feedback. Các kết quả quét theo revision cũ không tiếp tục được dùng; file cũ cần quét lại.

Kiểm tra cuối: fixture user/workspace còn lại bằng 0; xem `hosted-final-cleanup.json`. Không sửa tài khoản, mật khẩu hay role thành viên thật; không gửi email, gọi AI trả phí hoặc sửa quảng cáo Meta.

## 6. Còn việc triển khai trên máy chủ khác

Người dùng chọn chỉ chuẩn bị hướng dẫn worker trên máy chủ khác. **Chưa có worker hosted trung tâm được cấu hình/chạy/kiểm thử trong lượt này.** Văn bản trên database chung đã có luật mới; ảnh chỉ được quét tự động khi worker bản mới đã được người vận hành triển khai.

Hướng dẫn: [content-safety-shared-server.md](../../test-guides/content-safety-shared-server.md).

Pull code phải đi kèm code đã được người phụ trách Git phát hành, backend/frontend khởi động lại, đúng Supabase project, secret server hợp lệ và worker đang chạy. Thiếu worker thì file phải ở cách ly, không tự chuyển allowed.

## 7. Giới hạn phải nói đúng khi demo

- Không hứa nhận diện 100% nội dung xấu. Có corpus và quy tắc cụ thể, không hiểu mọi tiếng lóng/cách nói mới.
- `cc` và `ngu` là từ độc lập bị cấm theo yêu cầu này; tránh dùng chúng trong nội dung công việc. Từ gần giống như “nguồn”, “ngủ”, “đội ngũ”, “các” được kiểm tra không chặn nhầm.
- HTTP 202 chỉ là đã nhận vào **khu cách ly**, không phải phê duyệt. Nội dung vi phạm không được đính kèm/cấp link; dữ liệu cách ly có quy trình dọn riêng.
- Ảnh/video chưa có corpus hiệu chỉnh để tự allow. Không phát hiện vẫn review_required. Chưa có màn hình mở khóa thủ công trong bản này; âm thanh video chưa kiểm tra.
- Kiểm thử hosted chứng minh guard database; không thay thế nghiệm thu worker trên máy chủ triển khai.

## 8. File cần có trong bản phát hành của nhóm

Các thay đổi của lượt này: CastraServices/media_api.py, supabase_client.py, troubleshooting_api.py và test liên quan; MediaUpload/MediaStatus, WorkflowComposer, LeaderProposalReview và test frontend; workers/media/scanners.py, main.py, repository.py, preflight.py và test; compose.media.yml; migration mới, test SQL và tài liệu hướng dẫn.

Bản cập nhật còn gồm các thay đổi chốt nội dung từ lượt trước (content_policy.py, agent_api.py, views.py, Meta guard, v.v.). Cần nhận đầy đủ commit thay vì chỉ sao chép những file mới của hôm nay. Không đưa .env, key hoặc dữ liệu session QA vào Git.
