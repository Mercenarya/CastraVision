# Triển khai chốt văn bản dùng chung trên Supabase thật

Ngày: 04/12/2026. Project: `oviqgptccjjdaaqxabwv`.

## Đã thực hiện

Người dùng yêu cầu chuyển từ bản local sang dùng chung Supabase thật. Đã áp dụng riêng migration đã review `20261202060000_content_policy_enforcement.sql`, không chạy toàn bộ các migration thiếu trong history hosted và không sửa schema Meta.

1. Preflight: schema/hai RPC/13 trigger chưa tồn tại; đủ prerequisite; membership Manager dùng thử hợp lệ.
2. Lưu backup metadata trước cutover trong `preflight-metadata-backup.json`. Không sao chép dòng nghiệp vụ, credential hoặc .env.
3. Chạy toàn bộ migration trong transaction, kiểm tra privilege, rule sạch/vi phạm/biến thể/phản hồi, thử RPC SECURITY DEFINER và rollback cả schema. Trạng thái được xác nhận trở về trước triển khai.
4. Áp dụng lại cùng source có hash trong `deployment-result.json`; smoke assertions phải đạt trước commit. Ghi version/name/statements vào history trong cùng transaction, rồi reload schema PostgREST.
5. Sau commit: đủ 13 trigger, `assess_content_policy`, `save_business_profile` và một history entry.

## Kiểm chứng bằng tài khoản thật

- JWT do Supabase Auth thật cấp cho Employee, Leader, Marketing Manager và System Admin demo.
- Với mỗi role: nội dung sạch không block; hai mẫu vi phạm/biến thể đúng corpus đều block. System Admin dùng assessment platform, không được cấp quyền tenant chỉ để thử.
- Marketing Manager gọi Django HTTP thật tạo Team có từ cấm: `422 CONTENT_POLICY_BLOCKED`. GET danh sách Team trước/sau giống nhau.
- Tất cả create hợp lệ dùng để rehearsal đều rollback trong subtransaction; không để lại Team/audit thử được commit.
- Security advisors ở mức error trả “No issues found”. Đây không phải xác nhận không có cảnh báo ở mức khác hay mọi rủi ro đều được xử lý.

Evidence: `real-jwt-api-verification.json`, `deployment-result.json`. Những file SQL do helper tạo chỉ là bằng chứng triển khai; không chạy lại `approved-deploy.sql` vì đối tượng đã tồn tại.

## Giới hạn

- Sau cutover đã chạy lại toàn bộ pgTAP trên stack local riêng: 20 file, 382/382 test PASS. Có rehearsal và smoke hosted độc lập; không gọi local regression là kiểm thử toàn bộ dữ liệu hosted.
- Chưa chạy browser E2E cho cả bốn role sau cutover. HTTP thật/Data API thật và SQL/RPC được báo riêng.
- Các quy tắc chỉ bao phủ corpus đã nêu; không có quét mã độc, OCR hoặc nhận diện ảnh/video trong migration này.
- Không sửa/xóa nội dung lịch sử. Trigger kiểm tra các thao tác thuộc phạm vi; không phải batch tự kiểm duyệt toàn bộ dữ liệu cũ.
- Rollback DDL có tại `docs/UI/demo/content-policy-rollback-review.sql`. Cần khôi phục code tương thích trước khi gỡ RPC; không gỡ bảo vệ tùy tiện hoặc đánh dấu history đã rollback mà schema chưa đổi.

## Cả nhóm chạy thế nào

Kéo code nhánh Dat đã có chốt, cài dependencies, cấu hình backend và frontend cùng trỏ đúng project này, rồi khởi động bình thường. Không cần mỗi máy bật stack Supabase local hoặc tự áp dụng lại migration đã triển khai. Bộ local riêng vẫn dùng được để thử dữ liệu mà không tác động hosted.
