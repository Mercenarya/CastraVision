# Bản sửa chốt nội dung — kế hoạch cập nhật Supabase thật

Ngày: 11/12/2026. Trạng thái: CHƯA áp dụng hosted.

## Phạm vi cần duyệt riêng

Áp dụng duy nhất migration `20261211104714_content_safety_fail_closed.sql` lên project `oviqgptccjjdaaqxabwv`, sau khi đối chiếu migration đã có. Không chạy toàn bộ migration chưa rõ nguồn; không đổi user, mật khẩu, role thành viên, quảng cáo Meta hoặc gửi email.

Migration thực hiện:

1. Giữ luật marketing đang có và bổ sung lớp từ cấm nền tảng, phiên bản `1.1.0`: đmm/dmm, ngu, cc và các câu/từ trong corpus kiểm thử. Cấm cả nội dung, tên/mô tả và phản hồi; không hạ xuống cảnh báo theo role.
2. Thêm trigger kiểm tra `approvals.reject_reason` và `proposal_revisions.note`.
3. Chặn `previewDataUrl` và metadata ảnh không có ID đã được máy chủ cho phép dùng. URL nguồn nghiên cứu thông thường vẫn được giữ.
4. Đổi revision quét: kết quả quét cũ không tiếp tục được dùng; file cũ phải được quét lại. Không xóa hoặc sửa nội dung kinh doanh lịch sử.
5. Thêm RPC chỉ đọc `media_worker_readiness()`, chỉ role kỹ thuật `media_worker` được gọi. Không cấp thêm quyền cho Employee/Leader/Manager/System Admin.

## Bằng chứng local

- `local-pgtap.json` và ba log SQL: 225 kiểm tra đạt, các transaction kiểm thử rollback.
- `real-integration.json`: JWT thật, API Django thật, Storage local, worker/ClamAV/OCR/NudeNet thật. Ảnh người dùng bị chặn ở cả ba role tenant; link sử dụng trả 409; văn bản mẫu trả 422. CSV sạch nhập thành công 201.
- System Admin được thử chốt văn bản bằng RPC platform trong pgTAP, không tạo quyền upload nội dung tenant cho role này.

## Sau khi duyệt migration

1. Kiểm tra project đích và phiên bản trước khi chạy. Áp dụng đúng file migration, lưu log không chứa secret.
2. Đọc lại hàm/trigger/grant và kết quả đánh giá các chuỗi kiểm thử trên hosted.
3. Tạo fixture QA trong transaction để thử write ở các role rồi rollback. Không đẩy ảnh người dùng lên hosted để thử nếu chưa được yêu cầu riêng.
4. Khởi động worker bản mới trên máy trung tâm với cấu hình server riêng. Hiện process môi trường local chưa có `MEDIA_WORKER_DSN`, `MEDIA_SUPABASE_URL`, `MEDIA_STORAGE_KEY`; không tự suy đoán hoặc đưa key vào Git/frontend.
5. Chạy preflight và thử một file QA sạch, một ảnh QA có chữ vi phạm. Chỉ kết luận dùng chung hoạt động sau khi file đi hết hàng đợi và kết quả đọc lại từ database thật.

## Điều kiện hoàn tất dùng chung

Migration hosted + backend/frontend mới đã được phát hành + worker trung tâm bản mới đang hoạt động. Chỉ kéo Git không tạo được database, credential hay tiến trình quét. Khi worker thiếu/lỗi: giữ cách ly, không có đường tự động chuyển sang allowed.

Không rollback bằng cách bật lại nhánh tự duyệt. Nếu rollout có vấn đề, dừng nhận/sử dụng media, giữ cách ly và xử lý theo log. Không tự gỡ chốt đã triển khai.
