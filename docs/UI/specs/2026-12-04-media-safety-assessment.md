# Đề xuất kiểm soát file, OCR và nội dung ảnh/video

Trạng thái: **người dùng đã duyệt bản 1 ngày 04/12/2026**, bao gồm ngoại lệ backend, Supabase local, worker/container và dependencies cần thiết. **Chưa triển khai subsystem media**; kế hoạch thực thi nằm tại docs/UI/plans/2026-12-04-media-safety-implementation.md. Schema media trên hosted vẫn cần duyệt riêng. Người dùng đã chọn chạy nội bộ, không dùng AI cloud có phí. Phần chốt văn bản đã được triển khai hosted độc lập; xem `docs/UI/audits/2026-12-04/content-policy-hosted/`.

## 1. Mục tiêu và hiện trạng

Mục tiêu người dùng: cả nhóm dùng chung Supabase thật và có chốt kiểm tra mã độc, chữ trong file/ảnh và nội dung nhạy cảm trong ảnh/video. Không được chỉ hiển thị cảnh báo frontend trong khi file vẫn được dùng.

Repo hiện có import CSV/XLSX tối đa 5 MB và các URL media/avatar; chưa có subsystem upload media, bucket Storage, worker quét hoặc kết quả kiểm duyệt media. Hosted có 0 bucket tại thời điểm preflight. Docker engine đã được khởi động; bộ kiểm thử text policy local vừa chạy lại đạt 20 file, 382 test. Đây chưa phải kiểm thử media.

Đây là subsystem mới, không phải thêm một vài biểu thức từ khóa vào bảng hiện tại. Không thể tuyên bố OCR hoặc antivirus tự phân loại đầy đủ nội dung hình ảnh; không thể tuyên bố kiểm tra vài frame là xem hết mọi khung hình video.

## 2. Ba lựa chọn

| Lựa chọn | Thành phần | Ưu/nhược và điều kiện |
|---|---|---|
| Nội bộ | ClamAV + Tesseract + FFmpeg + mô hình phân loại ảnh đã chọn/kiểm chứng | Không gửi nội dung đến AI cloud; cần worker, cập nhật signature, tải model và tài nguyên xử lý. Mô hình/nhóm nhãn và giấy phép chưa được chốt |
| Kết hợp | ClamAV và tiền xử lý nội bộ; nhận diện media qua provider cloud | Giữ bước antivirus riêng; trả phí API và cần chấp thuận truyền ảnh/frame/video ra provider |
| Managed | Dịch vụ quét và OCR/moderation có quản trị | Ít tự vận hành hơn nhưng thêm chi phí, IAM, nơi lưu/retention và ràng buộc nhà cung cấp; không tự tạo tài khoản cloud hoặc chi tiền |

Đã chốt lựa chọn nội bộ theo câu trả lời người dùng. Không dùng API cloud trả phí, không gửi nội dung tenant sang dịch vụ AI ngoài. Supabase hosted vẫn là nơi lưu file private và metadata theo yêu cầu dùng chung; nội dung được tải về worker của nhóm để xử lý.

### 2.1. Thành phần đề xuất cho bản 1

- ClamAV daemon và signature cập nhật: kiểm tra mã độc trước khi parse/giải mã.
- Tesseract 5 với dữ liệu tiếng Việt/Anh: OCR ảnh và trang PDF, sau đó gọi bộ chính sách văn bản đang có trên Supabase.
- FFmpeg/ffprobe: đọc thông số và giải mã video bằng process bị giới hạn tài nguyên, không phải tự nó nhận diện nội dung.
- NudeNet 320n/ONNX: ứng viên nhẹ cho phát hiện một số vùng cơ thể lộ/khỏa thân. Repository công bố giấy phép AGPL-3.0; cần giữ notice và rà nghĩa vụ phân phối trước sử dụng. Bản 1 phải pin package/model/hash, chạy thử độ chính xác rồi mới bật quyết định tự động. Mô hình này không được coi là nhận diện đầy đủ bạo lực, máu me, thù ghét, tự hại hay ngữ cảnh y khoa/nghệ thuật.
- Phát hiện nghi ngờ khỏa thân chuyển sang chặn sử dụng/chờ người có quyền xem xét theo chính sách đã chốt. Không mặc định vùng bụng, bàn chân, khuôn mặt hoặc ngực nam là vi phạm; không tự chọn threshold rồi gọi là bảo đảm chính xác.
- Giữ các loại nhạy cảm ngoài khả năng model ở trạng thái chưa hỗ trợ/cần xem xét; không trình bày là đã có AI nhận diện tất cả nội dung nhạy cảm.

### 2.2. Hạn mức khởi đầu đề xuất

- CSV/XLSX: 5 MB như hiện tại; PDF tối đa 10 MB/10 trang; JPEG/PNG tối đa 10 MB/20 megapixel. Các hạn mức phải được worker xác minh từ nội dung thực.
- MP4: tối đa 20 MB, 10 giây và 300 frame giải mã. Bản 1 kiểm tra toàn bộ frame trong hạn mức; không tự hạ sampling để trả kết quả sạch. Vượt giới hạn thì từ chối hoặc yêu cầu luồng review đã định nghĩa.
- Audio chưa có mô hình chuyển lời nói thành văn bản trong bản 1. Video có audio phải hiện rõ audio chưa được kiểm tra và vào review_required, không tự được coi toàn bộ video đã an toàn.
- Một job media CPU tại một thời điểm để khởi đầu; xử lý nền và hiển thị tiến độ. Thời gian phải được đo trên máy worker; không hứa quét video trong vài giây. File không quét được vẫn ở vùng cách ly.

Các giới hạn và phạm vi này là đề xuất thiết kế để người dùng duyệt, không phải chức năng đã có.

## 3. Luồng đề xuất chung

```mermaid
flowchart TD
    A[Người dùng có quyền trong Workspace và Team] --> B[Kiểm tra định dạng thực, kích thước và hạn mức]
    B --> C[Upload vào bucket cách ly private]
    C --> D[Tạo asset và job với hash nội dung]
    D --> E[Worker nhận job có lease]
    E --> F[ClamAV: mã độc và tình trạng quét]
    F -->|Phát hiện mã độc| G[Blocked: không phát hành file]
    F -->|Lỗi hoặc không quét được| H[Error hoặc Review required: vẫn cách ly]
    F -->|Không phát hiện mã độc| I[OCR văn bản và phân tích ảnh hoặc video]
    I --> J[Áp dụng chính sách văn bản và nhãn media]
    J --> G
    J --> H
    J -->|Đủ điều kiện theo chính sách| K[Allowed: cho phép dùng đúng phiên bản hash]
    K --> L[API kiểm tra quyền trước mỗi lần cấp quyền xem hoặc liên kết]
```

Không đồng nhất “antivirus không phát hiện” với “chứng minh file hoàn toàn vô hại”. Provider lỗi/timeout, signature quá cũ, vượt giới hạn giải nén/giải mã hoặc thiếu độ phủ kiểm tra không được tự chuyển Allowed.

## 4. Phạm vi file cần chốt

Đề xuất giai đoạn đầu: CSV/XLSX theo mẫu hiện có; ảnh JPEG/PNG; tài liệu PDF; video MP4 ngắn. EXE, script, archive và định dạng chưa hỗ trợ bị từ chối sớm. Kích thước/số trang/độ phân giải/thời lượng và concurrency là hạn mức phía server, không chỉ ở giao diện. Giữ giới hạn 5 MB cho import số liệu hiện tại cho đến khi có quyết định khác.

Video cần định nghĩa độ phủ: mọi frame hay lấy mẫu/scene change; OCR/nhận diện lời nói trong audio có thuộc phạm vi hay không. Nếu lấy mẫu, báo cáo phải ghi rõ khoảng lấy mẫu và phần không kiểm tra, không tự tuyên bố toàn video đã sạch. Khuyến nghị định tuyến trường hợp không đủ độ phủ sang chờ xem xét thay vì tự phát hành.

URL avatar/creative bên ngoài không được coi là đã quét chỉ vì là HTTPS. Nếu cho nhập URL, cần một importer có giới hạn tải và chống SSRF, DNS rebinding, redirect sang IP nội bộ. Nếu chưa có importer, chỉ cho dùng asset đã quét hoặc nguồn được quản lý; không tự tải mọi URL mà người dùng gửi.

## 5. Dữ liệu và quyền đề xuất

- `media_assets`: UUID, workspace/team/campaign khi phù hợp, uploader, tên file, MIME khai báo và phát hiện, kích thước, hash, đường dẫn object private, trạng thái và phiên bản. Mỗi lần thay nội dung là phiên bản mới và phải quét lại.
- `media_scan_jobs`: asset/hash, policy version, loại scanner, trạng thái, retry, lease, deadline và worker identifier; claim job cần atomic để hai worker không cùng hoàn tất một phiên bản.
- `media_scan_findings`: loại phát hiện, severity, rule/model version, confidence khi có, số trang/timecode, coverage và thời điểm quét; tránh lưu toàn bộ OCR hoặc payload nhạy cảm không cần thiết.
- Lịch sử xử lý dùng audit có chủ thể người yêu cầu và worker riêng; không gán giả worker thành một Employee hoặc Marketing Manager.
- Client không được sửa `scan_status`, findings, hash đã xác minh hoặc kết quả phát hành. Worker cần quyền hẹp riêng, không đưa service-role vào frontend.
- Bucket cách ly private không cho người dùng khác đọc; quyền dùng asset và cấp URL xem phải kiểm tra membership/Team hiện tại và trạng thái Allowed. Signed URL có thời hạn vẫn có giới hạn thu hồi trước khi hết hạn; cần ghi rõ TTL và xử lý khi tài khoản bị thu hồi quyền.
- Không dùng tên file làm đường dẫn và không công khai bucket. Không chỉ kiểm tra extension hoặc MIME do trình duyệt khai báo.
- Copy object và transaction Postgres không phải một transaction chung; cần trạng thái trung gian, idempotency và dọn object mồ côi nếu một bước thất bại.

Supabase lưu dữ liệu và phối hợp job, không tự thay thế daemon antivirus, OCR engine hoặc mô hình nhận diện.

## 6. Worker và triển khai dùng chung

Worker chạy ngoài request Django để tránh làm chậm trang và timeout web; máy chạy Django không mặc định cũng đủ tài nguyên cho nhận diện video. Các thành viên có thể dùng chung database và một worker được vận hành tập trung, không bắt mỗi người tự chạy scanner để gọi được dữ liệu đã quét.

ClamAV chỉ ở mạng nội bộ; không mở cổng clamd ra Internet. Signature phải được cập nhật và ghi phiên bản vào kết quả. Decoder/OCR chạy trong môi trường hạn chế, không có shell interpolation từ tên file; hạn CPU/RAM/thời gian/egress và tổng số byte giải nén.

Nếu chọn cloud, cần chốt nhà cung cấp, nhóm nhãn hỗ trợ, hạn mức chi tiêu, nơi xử lý/lưu dữ liệu, retention và credential bằng kênh cấu hình riêng. Chưa gọi thử cloud hoặc gửi nội dung tenant trong giai đoạn đề xuất.

## 7. Bộ kiểm thử nghiệm thu đề xuất

1. File hợp lệ: pending → scanning → Allowed; chỉ phiên bản/hash đúng được liên kết và xem.
2. EICAR được dùng trong container kiểm thử antivirus theo cách an toàn; không dùng mẫu mã độc thật và không tải vào thư mục người dùng. Kiểm thử mock không được gọi là quét ClamAV thật.
3. Ảnh tự tạo có chữ thuộc tập từ cấm: OCR thật lấy được chữ và quy tắc thật chặn; chữ mờ/không đọc được phải phản ánh giới hạn/độ tin cậy.
4. Dữ liệu đánh giá media có nguồn/quyền sử dụng phù hợp; đo false positive/false negative theo từng nhóm nhãn. Không chỉ mock provider rồi tuyên bố nhận diện ảnh thật đã hoạt động.
5. Video có nội dung tại frame/timecode xác định: kiểm tra độ phủ thực tế và không coi lấy mẫu thưa là quét đầy đủ. Trường hợp audio ngoài phạm vi phải ghi rõ.
6. MIME giả, double extension, archive bomb, PDF nhiều trang, ảnh quá lớn, video quá dài, timeout và worker chết: không tự phát hành asset.
7. Cross-tenant/Team, IDOR, URL hết hạn, ghi đè object sau khi quét, sửa trạng thái trực tiếp từ client và retry/concurrency đều phải được thử.
8. Import CSV/XLSX không parse/commit dữ liệu trước khi bước quét bắt buộc hoàn tất; tệp bị chặn không sinh dữ liệu hiệu suất một phần.
9. Scanner hoặc model chưa cấu hình, signature quá cũ, lỗi provider và hết quota phải hiện đúng trạng thái, không dùng kết quả giả.
10. Kiểm thử UI, API, Storage/RLS, worker thật và thông lượng được báo riêng; nêu rõ local/hosted, provider/model version và hạn chế.

## 8. Phạm vi file dự kiến và điểm cần duyệt

Phần mới cần ngoại lệ ngoài frontend/docs: module API và worker trong `CastraServices/`, route/test, migration/policy Storage và bảng mới trong `supabase/`, dependencies Python và cấu hình container/worker nếu chọn chạy nội bộ. AGENTS.md hiện cấm các vùng này và yêu cầu hỏi trước khi thêm thư viện ngoài danh sách UI.

Chưa sửa các vùng đó cho subsystem media. Sau khi chốt provider, nhóm nhãn nhạy cảm và hạn mức, cần duyệt bản thiết kế cụ thể trước khi viết kế hoạch thực thi và triển khai. Việc người dùng đã duyệt đưa chốt văn bản lên hosted không tự đồng nghĩa đã duyệt schema, dữ liệu, chi phí hoặc provider của subsystem media chưa tồn tại.

## 9. Nguồn kỹ thuật chính thức

- [ClamAV scanning](https://docs.clamav.net/manual/Usage/Scanning.html): daemon, signature và giới hạn mạng.
- [Tesseract manual](https://tesseract-ocr.github.io/tessdoc/): OCR, hỗ trợ ngôn ngữ và giấy phép.
- [FFmpeg manual](https://ffmpeg.org/ffmpeg.html): giải mã/trích xuất media; không phải bộ kiểm duyệt nội dung.
- [Amazon Rekognition moderation](https://docs.aws.amazon.com/rekognition/latest/dg/moderation.html): một lựa chọn cloud cho ảnh/video, chưa chọn hoặc gọi.
- [NudeNet repository](https://github.com/notAI-tech/NudeNet): model 320n, các nhãn đầu ra và giấy phép; đã đọc README/license qua GitHub API/source, chưa tải model hoặc cài package.
- [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control): bucket private và policies.
- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html): validation, lưu trữ cách ly và phòng vệ nhiều lớp.

## Approval record

2026-12-04: Version 1 and the backend/local Supabase/worker/container/dependency scope were approved by the user. Implementation plan: docs/UI/plans/2026-12-04-media-safety-implementation.md. The user subsequently approved proceeding with that plan. Local implementation and scoped acceptance are recorded in docs/UI/audits/2026-12-04/media-safety/README.md; hosted media changes still require separate approval. Earlier sections describe the pre-implementation proposal; the acceptance report records the actual delivered versions and limits. In particular, model inference is installed and tested, but visual calibration remains unestablished and visual auto-release is disabled.
