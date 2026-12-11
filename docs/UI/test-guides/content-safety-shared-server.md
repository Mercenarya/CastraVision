# Chạy bộ chặn nội dung dùng chung cho cả nhóm

Ngày cập nhật: 11/12/2026.

## Trạng thái hiện tại

- Supabase thật `oviqgptccjjdaaqxabwv` đã có migration `20261211104714_content_safety_fail_closed`, luật văn bản `1.1.0`.
- Worker ảnh dùng chung **chưa triển khai**. Người dùng chọn chạy trên máy chủ khác, chỉ bàn giao hướng dẫn. Không có thông tin đăng nhập worker mới được tạo trên máy phát triển.
- Nhóm phải lấy bản cập nhật trên nhánh `Dat` chứa đầy đủ code, migration, worker và test của đợt siết chốt nội dung. Khởi động lại frontend/backend sau khi cập nhật.

## 1. Những điều phải thống nhất

Cùng phiên bản code, cùng Supabase project và có một worker trung tâm đang chạy. Backend của các bạn phải nối đúng Supabase này; frontend gọi backend bản mới. Không trộn máy dùng database local với máy dùng hosted rồi so sánh kết quả.

Chỉ một nơi cần chạy ClamAV, OCR và model. Máy thành viên không cần cài model riêng. Pull code không tự tạo secret, không tự khởi động container, không thay thế việc triển khai worker trên máy chủ.

## 2. Người vận hành máy chủ chuẩn bị

Docker Engine và Compose, máy có đủ tài nguyên cho ClamAV + decoder + worker; theo giới hạn trong Compose riêng các container đã cần khoảng 3 GB RAM, nên phải chừa thêm RAM cho hệ điều hành và quá trình build. Cho phép kết nối đi tới Supabase và nơi cập nhật chữ ký ClamAV; không mở cổng ClamAV ra Internet.

Lấy connection string đúng project trong Dashboard Supabase → Connect. Với máy chủ chạy lâu dài, dùng direct connection nếu mạng hỗ trợ, hoặc Session pooler. Mật khẩu trong URI phải được URL-encode. Tham khảo [hướng dẫn kết nối chính thức](https://supabase.com/docs/guides/database/connecting-to-postgres).

Role `media_worker` đã được migration tạo với quyền gọi các hàm xử lý job. Người quản trị database cần cấp thông tin đăng nhập **riêng cho role kỹ thuật này**, không dùng tài khoản `postgres` làm tài khoản chạy worker. Thực hiện trên kết nối quản trị tin cậy; không dán mật khẩu vào chat hoặc Git. Ví dụ trong psql:

```sql
alter role media_worker login;
\password media_worker
```

Lệnh `\password` hỏi mật khẩu tương tác. Đây là bước hướng dẫn cho người vận hành, chưa được agent thực hiện trên hosted. Xem [quản lý Postgres roles](https://supabase.com/docs/guides/database/postgres/roles).

## 3. Cấu hình bí mật riêng trên máy chủ

Đặt file biến môi trường ở ngoài repository, quyền đọc chỉ dành cho tài khoản vận hành. Ví dụ Linux: `/etc/castravision/media-worker.env`. Các giá trị dưới đây là mẫu, không phải thông tin đăng nhập dùng được:

```dotenv
MEDIA_SUPABASE_URL=https://oviqgptccjjdaaqxabwv.supabase.co
MEDIA_WORKER_DSN=postgresql://<worker-user>:<encoded-worker-password>@<correct-db-or-session-pooler-host>:5432/postgres?sslmode=require
MEDIA_STORAGE_KEY=<server-only-service-role-key-of-the-same-project>
MEDIA_WORKER_ID=shared-media-worker-01
```

Với direct connection, user là `media_worker`; với Session pooler, chọn đúng username cho custom role/project theo thông tin kết nối của dự án. Xác minh `select current_user` phải ra `media_worker`. Worker trong code sẽ từ chối chạy với role khác.

Không đặt key này vào biến `VITE_*`, frontend, tài liệu bàn giao hoặc Git. Root `.env` không được đổi bởi hướng dẫn này.

## 4. Build và khởi động

Chạy từ root repository của bản code mới trên máy chủ:

```sh
docker compose --env-file /etc/castravision/media-worker.env -f compose.media.yml up -d --build
docker compose --env-file /etc/castravision/media-worker.env -f compose.media.yml ps
```

Compose tạo mạng và volume riêng. Decoder không có mạng; worker có kết nối database/Storage. Đợi ClamAV tải chữ ký. Khi chữ ký đã tải nhưng daemon vẫn giữ phiên bản cũ:

```sh
docker compose --env-file /etc/castravision/media-worker.env -f compose.media.yml exec clam clamdscan --reload
docker compose --env-file /etc/castravision/media-worker.env -f compose.media.yml exec worker python -m workers.media.preflight
```

Preflight phải trả `ready: true`, `policyVersion: 1.1.0`, `visualPolicy: strict-chest-v2`. Nó kiểm tra đăng nhập worker, luật database và mẫu ClamAV sạch; **chưa thay thế kiểm thử hàng đợi/decoder thực tế**. Healthcheck worker chạy lại định kỳ. Chữ ký quá 48 giờ hoặc không đọc được tuổi chữ ký sẽ bị từ chối.

Nếu preflight lỗi, kiểm tra secret/kết nối/chữ ký; không sửa code để tự trả `allowed`. Không chạy `docker compose config` rồi chia sẻ kết quả vì lệnh có thể hiện secret.

## 5. Kiểm thử sau triển khai

Với mỗi role Employee, Leader, Manager, dùng tài khoản QA đúng nhóm/chiến dịch:

| Thao tác | Kết quả bắt buộc |
|---|---|
| Gửi bản nháp có `đmm`, `ngu`, `cc` | HTTP 422, không tạo bản nháp/thông báo mới |
| Gửi phản hồi yêu cầu sửa có từ bị cấm | Bị chặn; viết lại phản hồi bằng lời chuẩn mực |
| Tải ảnh thuộc quy tắc lộ ngực của dự án | Ban đầu cách ly; sau quét `blocked / VISUAL_POLICY_BLOCKED` |
| Tải ảnh có chữ trong danh sách cấm | `blocked / CONTENT_POLICY_BLOCKED` |
| Đính kèm file đang queued/scanning hoặc metadata tự ghi `allowed` | Không được dùng; không có link tải |
| Tải CSV sạch và đúng cấu trúc | Sau quét `allowed`, xem trước và nhập được |
| Tắt worker rồi tải file QA mới | File chờ/cách ly; không tự duyệt |

System Admin không có quyền upload nội dung tenant. Kiểm thử từ cấm ở trường tên công ty/thông tin quản trị mà role này được phép ghi; phải bị chặn tương tự. Không cấp thêm quyền tenant chỉ để làm demo.

Dùng mẫu ảnh QA đã được phép sử dụng; không cần đưa ảnh cá nhân đã gửi trong cuộc trò chuyện lên hosted. Khi cần kiểm tra EICAR, dùng container thử riêng như `workers/media/tests/test_real_engines.py`, không tạo file thử mã độc trên máy thành viên.

## 6. Khi một bạn vẫn thấy “được duyệt”

1. Xác nhận đã nhận đúng commit chứa bản sửa, cài đúng dependencies từ lockfile và khởi động lại backend/frontend.
2. Kiểm tra request đang gọi backend nào, Supabase project nào và Workspace nào.
3. `queued/scanning` là đang chờ, không phải được duyệt. Giao diện mới không đổi hai trạng thái này thành `allowed`.
4. Kết quả `local_validation_only` là nhánh cũ đã bị loại bỏ; frontend mới từ chối nó. Nếu còn thấy phản hồi này, backend đang chạy bản cũ.
5. Xem `compose ps`, preflight và thử một file QA đi hết hàng đợi. Worker tắt thì mọi ảnh vẫn bị cách ly.

## 7. Phạm vi cam kết

Quy tắc ảnh của bản này chặn cả ngực nam để trần theo yêu cầu dự án. Một ảnh không có phát hiện cũng chưa được tự cho phép dùng: ảnh/video vẫn `review_required` vì chưa có dữ liệu hiệu chỉnh đầy đủ. Hiện chưa có luồng phê duyệt thủ công để tự mở khóa ảnh này. Âm thanh video chưa được kiểm tra.

Bộ lọc văn bản là danh sách và mẫu nhận diện cụ thể, có kiểm thử Unicode/viết tắt/dấu phân cách. Không phải bộ hiểu mọi câu xúc phạm, mọi ngôn ngữ hay mọi cách né luật. Trường hợp mới phải bổ sung corpus, kiểm thử rồi triển khai luật mới. Ngân sách, quảng cáo Meta và email không bị thao tác bởi bộ kiểm thử này.
