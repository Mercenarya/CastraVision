# Chạy chốt kiểm soát nội dung trên máy thành viên

## Cập nhật triển khai hosted ngày 04/12/2026

Sau khi người dùng yêu cầu cả nhóm dùng chung Supabase thật, migration `20261202060000_content_policy_enforcement.sql` đã được triển khai riêng lên project `oviqgptccjjdaaqxabwv`, sau rehearsal có rollback và kiểm tra prerequisite. Đã xác nhận 13 trigger, hai RPC và history; kiểm chứng JWT thật của cả 4 role, API Django trả 422 khi ghi nội dung vi phạm và không để lại Team thử.

Vì vậy thành viên dùng nhánh Dat đã có backend/frontend tương thích và cùng project Supabase này không cần tự áp dụng migration chốt một lần nữa. Vẫn phải có cấu hình môi trường riêng, không lấy service-role để đưa vào frontend. Mỗi Supabase project khác phải được kiểm tra/triển khai riêng; không suy rằng mọi project đều đã cập nhật.

Báo cáo: `docs/UI/audits/2026-12-04/content-policy-hosted/`. Các đoạn “chưa deployed” bên dưới mô tả trạng thái tại lần bàn giao ban đầu trước cutover; không phải trạng thái mới nhất. Chốt media/mã độc/OCR chưa được triển khai trong cutover văn bản này.

## Trả lời trực tiếp

Code có thể chia sẻ bằng Git, nhưng schema database không tự đổi theo Git. Để chạy giống bản chốt đã kiểm thử, thành viên cần cả frontend, backend, migration `20261202060000_content_policy_enforcement.sql` và database đích đã áp dụng đủ các migration trước nó.

Ở thời điểm bàn giao 04/12/2026, migration này chỉ được kiểm thử trên stack Supabase local riêng. Không được coi việc push nhánh Dat là đã triển khai lên Supabase hosted. Không tự chạy `db push` hoặc `db reset` vào project thật.

Backend mới gọi `assess_content_policy` và luồng lưu hồ sơ dùng `save_business_profile`. Nếu vẫn trỏ Supabase thật chưa có các RPC này, thao tác liên quan có thể báo lỗi; không chỉ đơn giản là thiếu thông báo chặn từ xấu. Đừng bỏ kiểm tra hoặc đổi sang service-role để che lỗi schema.

`scripts/run.bat` chỉ khởi động môi trường web và chạy Django migrations. Nó không thay thế việc áp dụng Supabase SQL migrations và không tự chuyển cả ứng dụng sang stack kiểm thử riêng.

## Phương án A — cùng thử bản local đã cô lập

Điều kiện: Python tương thích requirements, Node/npm, Docker Desktop đang chạy với Linux containers. Cài dependencies theo tài liệu dự án; không gửi .env hoặc credential cho nhau qua Git.

Trong thư mục repo:

```powershell
.\.venv\Scripts\python.exe docs/UI/demo/prepare_content_policy_local.py
npx --yes supabase@2.121.0 start --workdir .tmp/content-policy-test
npx --yes supabase@2.121.0 migration up --local --workdir .tmp/content-policy-test
npx --yes supabase@2.121.0 test db --workdir .tmp/content-policy-test
.\.venv\Scripts\python.exe docs/UI/demo/start_content_policy_local.py
```

Truy cập `http://127.0.0.1:56300`, không phải bản hosted ở cổng 5173. Backend riêng ở 5800; Supabase local ở 56321/56322. Launcher truyền cấu hình qua biến môi trường process; không ghi key local vào .env trỏ hosted.

Mở terminal khác, tạo tài khoản/fixture local:

```powershell
.\.venv\Scripts\python.exe docs/UI/demo/verify_content_policy_local.py --prepare-demo
```

Script hỏi mật khẩu demo qua nhập ẩn, in email local tương ứng các role; không ghi password/token ra file. Tài khoản và dữ liệu trên Supabase thật không tự xuất hiện trong database local. Chỉ dùng tài khoản local vừa tạo cho trang 56300.

Không chạy reset database cũ để thử. Nếu các cổng trên đang bị chiếm, xử lý xung đột trước, không tự đổi host thành URL Supabase thật.

## Phương án B — cả nhóm dùng chung Supabase hosted

DB Owner cần đối chiếu schema/migration hiện có, kiểm tra prerequisite, backup và dữ liệu ảnh hưởng, review migration chốt rồi áp dụng có duyệt lên đúng project. Sau đó xác minh RPC, 13 trigger bảo vệ, quyền EXECUTE, JWT thật và các ca lưu/chặn/rollback theo từng role.

Hosted đang có schema Meta chưa được tái lập đầy đủ trong migrations main. Không được giả định mọi thứ trên hosted đều trùng một lần reset local; phải đối chiếu trước triển khai. Không đánh dấu sửa xong chỉ vì migration được ghi vào history.

Phép kiểm tra tồn tại RPC (chỉ đọc, tự nó chưa chứng minh hiệu lực bảo vệ):

```sql
select
  to_regprocedure('public.assess_content_policy(uuid,jsonb,text)') is not null
    as assessment_rpc_exists,
  exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='save_business_profile'
  ) as profile_rpc_exists,
  to_regnamespace('content_policy_private') is not null
    as private_policy_schema_exists;
```

Chưa có duyệt deploy hosted trong tác vụ commit/push này, nên không áp dụng migration lên project thật.

## Demo đúng phạm vi

- Cụm chặn nền tảng hiện có: `đồ ngu`, `đồ khốn`, `fuck you`, cùng một số dạng viết đã quy định. Không bảo đảm nhận diện mọi lời xúc phạm.
- Lưu mới/chỉnh sửa/gửi/duyệt nội dung thuộc phạm vi bảo vệ phải bị chặn ở database, không phụ thuộc nút kiểm tra tự nguyện.
- Nội dung hợp lệ lưu được; draft bị từ chối vẫn giữ trên giao diện; dữ liệu không lưu một nửa.
- Phản hồi xét duyệt được phép trích dẫn vi phạm theo quy tắc cảnh báo để người viết sửa.
- Chưa có quét mã độc/OCR/nhận diện nội dung nhạy cảm trong ảnh/video.
- Kịch bản chi tiết: `docs/UI/demo/2026-12-02-content-policy-demo.md`. Báo cáo ngày 02/12 là kết quả lần kiểm thử đó, không phải chứng nhận đã chạy lại trên mọi máy hay hosted.
