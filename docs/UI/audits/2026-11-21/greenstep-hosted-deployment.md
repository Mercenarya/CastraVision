# Supabase hosted: tương thích và bộ demo GreenStep — 21/11/2026

## Phê duyệt và môi trường
Người dùng chọn Supabase thật, duyệt 6 migration, sau đó duyệt phần tương thích phát sinh. Project: oviqgptccjjdaaqxabwv. Không đọc/sửa .env, không commit/push trong lượt này.

## Nguyên nhân và sửa
Hosted còn helper is_workspace_member không có alias wm; migration chèn guard trước đây chỉ khớp dạng có alias. Bổ sung nhánh nhận dạng chính xác dạng không alias, giữ predicate auth.uid, chữ ký, thuộc tính và grants. Mẫu lạ vẫn dừng, không bỏ qua lỗi.
admin_workspace_overview không có trên baseline hosted; bước hardening nay chỉ chạy khi hàm tồn tại, không tạo endpoint hoặc mở quyền mới. Với hàm tồn tại, thay guard thất bại vẫn báo lỗi.
Migration mới 20261121013422 chỉ xác minh identity/business/Active guards và prerequisites, không cấp thêm quyền.
Hai migration được chỉnh chưa từng áp dụng trên hosted trước triển khai này; không sửa hay đánh dấu giả các migration cũ còn lệch giữa local và hosted.

## Backup và triển khai
Schema SQL, data SQL (public/Auth/history/private workflows), định nghĩa trigger Auth tùy biến và manifest SHA256 được lưu ngoài Git tại Documents/CastraVision-backups/2026-11-21-platform. Không đưa giá trị Auth/password/hash vào báo cáo. Đây là logical backup; chưa diễn tập phục hồi toàn bộ dữ liệu thật hoặc chứng nhận PITR.
Bản dump schema mặc định thiếu trigger tùy biến trên auth.users. Đã đối chiếu catalog hosted và thêm đúng trigger vào bản sao local. Lượt test trước bổ sung trigger có lỗi PASSWORD_SETUP_REQUIRED; sau khi phục hồi đúng fixture schema, các test đều đạt.
Toàn bộ 7 migration áp dụng trong một transaction qua CLI Management API, lock_timeout 5s và statement_timeout 60s. Lịch sử từng file được ghi cùng transaction. Không dùng db push --include-all hoặc replay các migration cũ khác. Các số lượng user/workspace/membership trước và ngay sau triển khai không đổi (trước tạo demo).
Nếu cần khôi phục: không tự drop private schema/audit hoặc mở lại policy rộng; ưu tiên forward fix có test. Phục hồi toàn DB từ backup cần quyết định riêng vì có thể làm mất write mới.

## Kiểm chứng
- Bản sao schema hosted vào stack trống riêng CastraVision-hosted-compatibility-test: 7 migration chạy thành công; 5 file SQL liên quan, 87/87 assertions PASS.
- Schema chuẩn local: toàn bộ 19 file, 331/331 assertions PASS.
- Security advisor hosted mức Error trước/sau triển khai: không có phát hiện ở mức này; không suy ra không có warning hoặc mọi rủi ro.
- Bộ tạo demo: 15/15 kiểm tra thực Auth/API, dùng JWT từng người cho business mutation.
- Smoke hosted độc lập: 21/21, gồm đăng nhập mới cả 4 vai trò, Brand Safety nội bộ, Inactive chặn JWT cũ ở API/RLS/RPC và phục hồi Active. Chỉ thử khóa doanh nghiệp demo mới.
- Ruff script mới PASS; npm run lint 0 lỗi (16 cảnh báo cũ), npm run build PASS (bundle >500 kB còn cảnh báo); git diff --check PASS (cảnh báo LF/CRLF).
- Không gọi AI trả phí, gửi email demo ra ngoài, tạo số liệu hiệu suất giả, hoặc dùng service role để bỏ qua business RLS. Service role chỉ dùng Admin Auth API tạo đúng 3 tài khoản demo mới đã duyệt.

## Dữ liệu demo
GreenStep Việt Nam — Demo: workspace 42f901f0-39d5-443b-a951-a10f55e9cddc, trạng thái cuối Active.
Ba tài khoản mới chỉ có membership doanh nghiệp demo: Marketing Manager, Leader, Employee. System Admin dùng tài khoản demo sẵn có, không được thêm membership doanh nghiệp.
Có Default Team do acceptance tạo và Team Nội dung & Sáng tạo. Leader/Employee được phân Team Nội dung & Sáng tạo; Marketing Manager quản lý toàn doanh nghiệp.
Chiến dịch Ra mắt giày GreenStep Eco — Demo, ngân sách dự kiến 75.000.000 VND, Meta/Google Ads (không phải chi tiêu thật).
Hai nhiệm vụ của Employee được Leader giao, có deadline 28/11/2026; một in_progress liên kết draft, một completed liên kết pending. Completed task không tự duyệt proposal.
Hai nội dung: bản nháp để chỉnh sửa/gửi duyệt; bản pending để Leader review. Chưa duyệt thay người trình bày. Nội dung có nhãn minh họa đồ án.
MM lưu Brand Safety: cụm từ tránh, cụm từ bắt buộc và hai cảnh báo tùy chọn. Employee kiểm tra bản nháp nhận no_findings theo các quy tắc đang bật, không phải chứng nhận pháp lý.

## Đăng nhập và demo
Thông tin đăng nhập nằm trong Documents/CastraVision-demo-GreenStep-20261121.txt ngoài Git; JSON state cũng riêng ngoài Git. Không upload hai file này.
Dùng ứng dụng phiên bản Dat có API/schema tương ứng. Không tuyên bố frontend đã deploy lên website công khai hay đã test trình duyệt trong lượt này.
Thứ tự: System Admin xem doanh nghiệp → MM xem nhân sự/Team/quy tắc → Leader xem campaign/task → Employee sửa draft/kiểm tra/gửi duyệt → Leader review pending.
Script seed dùng --confirm-project và state file ngoài repo, lưu request ID để retry không tạo trùng campaign/proposal/task. Không chạy lại sau khi người dùng đã thay đổi trạng thái demo vì script kiểm tra các trạng thái ban đầu.
