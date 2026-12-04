# Báo cáo kiểm thử 4 role — 04/12/2026

**Kết quả: 18 PASS / 7 PARTIAL / 2 WAIT_EXTERNAL / 1 FAIL, tổng 28 mục.**

[Checklist giữ nguyên nội dung gốc và có đánh dấu từng mục](../../../test-guides/2026-12-04-role-functions-and-e2e-checklist-TESTED.md).

## Phạm vi và độ tin cậy

Chạy main `b9543b4` với file untracked có sẵn, không sửa source app. Stack mới `CastraVision-role-checklist-test`: Supabase CLI 2.121.0, API loopback 47321, DB 47322, Mailpit 47324; frontend 4874 và backend 4881. Tạo dữ liệu thử tổng hợp riêng. Auth cấp JWT thật; HTTP qua Django, RPC và RLS chạy trên DB local thật. Chỉ fixture setup sử dụng quản trị local; các thao tác nghiệp vụ dùng JWT người dùng tương ứng.

Không đọc `.env`, không gọi Meta/AI bên ngoài, không ghi hosted, không commit/push. Provider bị chặn kết nối non-loopback trong backend QA. Chưa xác nhận Gmail/custom SMTP, chất lượng AI, quảng cáo thật, tải nặng hoặc mọi kích thước màn hình.

Baseline không sạch: 28 migration main + 1 migration content-policy untracked, 19 SQL files tracked + 1 untracked. Vì thế 382 assertion PASS mô tả local hiện tại, không phải chứng nhận main sạch hoặc hosted. Các migration hosted đang chờ reconciliation trong công việc riêng; không tự áp dụng ở lượt test này. Media safety đã làm trên Dat không được suy ra là hoạt động trên main.

## Lỗi/khác biệt đã xác minh

### 1. Assigned Campaigns Employee hiển thị thông tin cố định khi API lỗi

Mở Chiến dịch được phân công bằng Employee trên môi trường ngắt provider. API trả 500 và danh sách rỗng nhưng UI vẫn hiện `volga advertisement (1459980572331391)`; All 11, Active 3, Draft 1, Paused 5, Archived 1, Completed 1. Đây không phải dữ liệu của fixture hay kết quả Meta. Code nguồn `CastraView/src/member/screens/EmployeeCampaigns.jsx` dòng 161, 187, 223 chứa giá trị fallback. Giá trị zero còn bị thay bằng 11 bởi `|| 11`.

Mong đợi: lỗi/empty phải hiển thị đúng trạng thái; không hiển thị tài khoản hoặc số lượng mẫu. API outage trong phép thử bị trả 500 chung thay vì lỗi provider có kiểm soát. Phép thử cố ý chặn mạng không chứng minh token Meta của bạn sai.

### 2. Employee có thêm khả năng tạo strategy draft

Strategy Reference có nút tạo bản nháp. Gọi `POST /api/leader/submit/` bằng JWT Employee với loại strategy/submit false trả 200 và tạo draft. Khác bảng vai trò trong checklist vốn mô tả Strategy Reference chỉ đọc. Cần chốt quyền nghiệp vụ trước khi sửa; chưa có bằng chứng tự duyệt hoặc chiếm quyền MM. Bằng chứng `employee-strategy-capability.json`.

## Những phần chưa đủ bằng chứng

- MM-06, LD-06: chưa có Workspace/act_ID cấu hình Meta test để thử CRUD, ACTIVE, budget, delete, creative và pull-sync. User đã xác nhận có tài khoản test; không dùng token cũ trong chat, không kích hoạt quảng cáo tùy tiện.
- LD-03, LD-04, EM-03, EM-04: workflow nhập tay/revision/Brand Safety chạy; AI provider thật, 5 tiêu chí, exact 300 chars và không lặp hook chưa được thử.
- MM-02: mã hóa/masked reload và UI save chạy với giá trị giả; không thử nạp file `.env`.
- EM-01: scope task/campaign nội bộ chạy, nhưng không dùng kết quả đó để kết luận Meta hierarchy giới hạn Team đúng.
- SEC-04: chỉ quan sát một số UI save và thông điệp chung, chưa bao phủ toàn bộ write/error branch.
- LD-05 đã thử CSV; XLSX chưa có phép thử riêng. Competitor dùng fixture có nhãn, không phải kết quả tìm kiếm công ty thật.

## Hồi quy

| Kiểm tra | Kết quả | Diễn giải |
|---|---:|---|
| Supabase db test | 20 file / 382 assertion PASS | Bao gồm 1 test và migration content-policy untracked |
| Django existing suite | 101/107 PASS; 6 fail/error | Cả 6 nằm trong test_content_policy.py untracked cũ, contract/import không còn khớp main |
| Frontend Vitest | 150/163 PASS; 13 fail trong 9 file | Có assertion/test wrapper cũ; không coi mọi failure là bug UI đã xác minh |
| IDOR matrix | 65/65 bị 403 đúng | Business methods trong ma trận, không tuyên bố mọi URL |
| npm run lint | Exit 0, 21 warning | Fast refresh, unused imports, setState-in-effect |
| npm run build | Exit 0 | Cảnh báo bundle JS khoảng 1,25 MB, gzip 327 KB |
| Ruff helper kiểm thử | PASS | Chỉ helper mới trong docs/UI/demo/, không phải toàn backend |
| git diff --check | PASS | Tracked diff không có lỗi whitespace; tài liệu mới được kiểm tra riêng |
| Quét credential fixture trong đầu ra | PASS | 11 file, không chứa password/access/refresh token của fixture; không thay thế quét toàn lịch sử |

Test NotificationPreferences (3), LeaderDailyChart hover/axis (1), ContentPolicy transport (backend 6/frontend 2) cần điều tra tiếp; không bỏ qua để báo suite xanh. Tên file/nhóm lỗi nằm trong frontend-unit.json và backend-unit.json.

Redaction dùng marker GIẢ qua service → DB thật → GET endpoint; DB lưu marker redact, endpoint chỉ trả metadata. Zero-denominator chạy code thật với batch Meta stub số zero, CPA/ROAS null. Không phải bằng chứng live Meta. Helper ban đầu có hai assertion sai (action ngoài CHECK, kỳ vọng API trả payload bị ẩn), đã sửa helper và chạy lại PASS.

## Bằng chứng lưu kèm

- [local-http-evidence.json](local-http-evidence.json): HTTP status, role, path, thời gian; không chứa request secret.
- [idor-matrix.json](idor-matrix.json): 65 business cases.
- [meta-redaction-zero.json](meta-redaction-zero.json): redact và mẫu số zero.
- [browser-evidence.json](browser-evidence.json): quan sát UI thực, export CSV thực.
- [backend-unit.json](backend-unit.json), [frontend-unit.json](frontend-unit.json): các failure hiện có.
- [summary.json](summary.json): trạng thái từng mục và tổng số máy đọc được.

Không lưu screenshot: plugin không cho xuất ảnh vào đường dẫn yêu cầu; báo cáo không tuyên bố pixel-perfect/a11y. Không lưu token, password hay private log trong thư mục bằng chứng. Các tiến trình UI/API QA và bridge được dừng sau kiểm thử; dữ liệu tổng hợp local được giữ để đối chiếu, không đụng app thường trên 5173/8000.
