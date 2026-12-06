# Demo chốt kiểm soát nội dung — CastraVision

## Phạm vi phải nói rõ

Bản này đã kiểm thử trên Supabase local riêng. Chưa áp dụng migration lên GreenStep/Supabase thật. Không demo chốt mới trên trang đang nối hosted rồi kết luận nó đã được bảo vệ.

Ba cụm từ nền tảng dùng để thử: `đồ ngu`, `đồ khốn`, `fuck you`. Đây là tập quy tắc có giới hạn, không phải bộ lọc hiểu mọi lời xúc phạm.

## Chuẩn bị local

Stack: `CastraVision-content-policy-test`; Supabase API 56321, DB 56322, Studio 56323, email local 56324. Trang demo riêng: **http://127.0.0.1:56300**, backend 5800. Dự án cũ ở 5173/8000 không bị đổi .env.

Tại thư mục repo:

```powershell
.\.venv\Scripts\python.exe docs/UI/demo/prepare_content_policy_local.py
npx --yes supabase@2.121.0 start --workdir .tmp/content-policy-test
npx --yes supabase@2.121.0 migration up --local --workdir .tmp/content-policy-test
.\.venv\Scripts\python.exe docs/UI/demo/start_content_policy_local.py
```

Giữ terminal launcher mở. Nó truyền cấu hình local vào process, không sửa .env. Ctrl+C dừng launcher. Script chuẩn bị sao chép config/migration/test/seed vào stack riêng, không sao chép .env. Đừng thay `--workdir` bằng project thật.

Ở terminal khác, tạo bộ tài khoản demo local:

```powershell
.\.venv\Scripts\python.exe docs/UI/demo/verify_content_policy_local.py --prepare-demo
```

Bạn tự nhập một mật khẩu demo ít nhất 12 ký tự khi được hỏi; ký tự không hiện trên màn hình. Script tạo tài khoản local, hoàn tất bước đặt mật khẩu qua Auth, chạy kiểm chứng rồi in email tương ứng từng role. Mật khẩu và token không được ghi ra file. Metadata không nhạy cảm được lưu ở `.tmp/content-policy-demo-<workspace UUID>.json`.

| Nhãn script | Vai trò giao diện |
|---|---|
| member | Employee |
| manager | Leader |
| admin | Marketing Manager |
| system_admin | System Admin |

Đăng nhập ở cổng **56300** bằng email vừa in và mật khẩu bạn vừa nhập. Mở các phiên trình duyệt/profile riêng cho từng role; không dùng tài khoản GreenStep thật. Campaign để thử là **GreenStep local policy test**, Team **Content**.

## 1. Employee: nhập sai, giữ bản nháp, sửa và lưu

1. Vào Content Gen, chọn campaign local.
2. Tên đề xuất: `DEMO — GreenStep kiểm tra nội dung`.
3. Hook: `Đôi giày nhẹ cho một ngày di chuyển thoải mái.`
4. Headline: `GreenStep Eco cho ngày làm việc`.
5. Body: `Thông điệp thử có cụm đồ ngu.`
6. CTA: `Tìm hiểu thêm`.
7. Bấm **Lưu bản nháp** trực tiếp, không cần bấm Brand Safety trước.

Mong đợi: lỗi chính sách, đánh dấu ô Body; nội dung vẫn còn để sửa; không có thông báo lưu thành công và không có đề xuất mới tương ứng trong DB. Rule có thể hiện `PLATFORM_ABUSE_001`.

Sửa Body thành `GreenStep Eco đồng hành cùng những bước chân hằng ngày. Khám phá thông tin sản phẩm và chọn mẫu phù hợp.` rồi lưu lại. Mong đợi: lưu thành công.

Nói với thầy: “Kiểm tra không phụ thuộc việc người dùng có bấm nút rà soát hay không. Backend/database từ chối thao tác, nhưng giữ nội dung trên giao diện để người dùng sửa.”

## 2. Leader: cùng quy tắc, không được bỏ qua bằng role

Trong phiên Leader, mở luồng tạo nội dung của chính mình và thử Body `F.U.C.K Y.O.U`, các trường còn lại hợp lệ. Lưu bản nháp.

Mong đợi: bị chặn bởi `PLATFORM_ABUSE_003`. Thử `fuuuck you` cũng bị chặn trong phạm vi biến thể đã định nghĩa. Sửa thành nội dung bình thường để lưu thành công.

Khi duyệt nội dung, người duyệt vẫn được ghi nhận xét như `Bỏ cụm đồ ngu khỏi bản thảo và viết lại theo thông điệp thương hiệu.` để yêu cầu sửa. Không nên chặn thao tác sửa sai chỉ vì nó trích dẫn vi phạm.

Để chứng minh nội dung cũ không vượt được nút gửi/duyệt, dùng pgTAP mục 17; nó tạo dữ liệu lịch sử trong transaction rồi rollback. Không tự tắt trigger hoặc sửa dữ liệu thật trước hội đồng.

## 3. Marketing Manager: quyền quản lý không miễn kiểm tra

Thử cùng Body `đồ ngu` trong bản nháp của Marketing Manager. Mong đợi: cũng bị chặn.

Ở Business Profile, đổi tên doanh nghiệp thành một tên hợp lệ mới, đồng thời nhập `đồ ngu` vào phần khách hàng mục tiêu rồi lưu. Mong đợi: bị chặn và **cả tên doanh nghiệp lẫn hồ sơ đều không bị lưu một nửa**. Sửa khách hàng mục tiêu thành nội dung hợp lệ rồi lưu lại.

Việc bỏ hết cụm từ thương hiệu do doanh nghiệp cấu hình không xóa ba quy tắc nền tảng cố định.

## 4. System Admin: thử đúng chức năng nền tảng

Vào tạo doanh nghiệp. Dùng tên `fuck you`, email thử `manager@example.test`, slug duy nhất, các trường còn lại hợp lệ.

Mong đợi: bị chặn ở tên doanh nghiệp, không tạo workspace/lời mời/audit thành công một phần. Không yêu cầu System Admin mở dữ liệu nội dung tenant để thử.

## 5. Chứng minh không chặn nhầm mọi thứ

| Nội dung | Kết quả mong đợi |
|---|---|
| `Giày nhẹ cho ngày mới` | Cho phép |
| `fuck younger` | Không khớp cụm `fuck you` |
| `100% guaranteed` | Cảnh báo cam kết; không coi đó là cùng loại từ cấm |
| `Liên hệ contact@example.test` | Cảnh báo mẫu liên hệ nếu quy tắc bật, không mặc định là dữ liệu cá nhân thật |
| Phản hồi yêu cầu sửa có trích dẫn vi phạm | Cho phép sửa sai theo workflow |

Không gõ một từ bất kỳ ngoài tập quy tắc rồi tuyên bố hệ thống phải nhận diện được. Với trường hợp chưa hỗ trợ, nói rõ đó là giới hạn cần mở rộng corpus/quy tắc hoặc provider trong tương lai.

## 6. File import

CSV/XLSX hiện chỉ hỗ trợ cột chỉ số theo mẫu: channel, period, spend, clicks, impressions, conversions, revenue. Thêm một cột `private_notes` thì tệp bị từ chối vì sai schema; nội dung cột không được echo ra lỗi.

Một dòng chỉ số không hợp lệ trong batch khiến không dòng nào được commit. Lỗi dòng chỉ ra row/column và lý do đã chuẩn hóa. Đây không phải quét mã độc hoặc nhận diện nội dung ảnh/PDF/video.

## 7. Bằng chứng tự động để mở trước hội đồng

```powershell
.\.venv\Scripts\python.exe docs/UI/demo/verify_content_policy_local.py
npx --yes supabase@2.121.0 test db --workdir .tmp/content-policy-test
```

Lệnh đầu dùng tài khoản mới, JWT thật của local, đi qua authentication Django và DB; không mock lớp lưu dữ liệu. Nó tự dọn tài khoản sau khi chạy và không ảnh hưởng bộ demo đã tạo bằng `--prepare-demo`.

Lệnh sau gồm test RPC/table trực tiếp bằng `authenticated`, rollback khi bị block, sửa/gửi/duyệt và cách ly tenant. Bản nghiệm thu có 51 ca chính sách mới, tổng 382 ca DB.

## 8. Truy vấn chỉ đọc để đối chiếu

Chỉ chạy trong Studio local **56323**, thay workspace UUID bằng metadata của bộ demo:

```sql
select id, title, status, version, created_at
from public.approvals
where workspace_id = '<workspace UUID local>'::uuid
order by created_at desc;

select a.id, a.version, count(r.id) as revision_count
from public.approvals a
left join public.proposal_revisions r on r.approval_id = a.id
where a.workspace_id = '<workspace UUID local>'::uuid
group by a.id, a.version;

select count(*) as notification_count
from public.notifications
where workspace_id = '<workspace UUID local>'::uuid;
```

Chụp số dòng/version/count trước và sau thao tác bị chặn. Không hiển thị mật khẩu, token, toàn bộ nội dung nhạy cảm hoặc thông tin cá nhân thật.

## Dọn dữ liệu demo

Dừng launcher rồi reset **đúng stack test riêng**:

```powershell
npx --yes supabase@2.121.0 db reset --local --workdir .tmp/content-policy-test
```

Lệnh này xóa dữ liệu demo trên stack test, không phải project hosted. Không chạy reset ở thư mục Supabase local cũ đang có dữ liệu cần giữ. Có thể giữ metadata UUID/email để đối chiếu; nó không chứa thông tin đăng nhập.
