# Khôi phục UI live và mở rộng GreenStep — 23/11/2026

## Phạm vi và trạng thái
Làm trên main hiện tại, không apply stash, không chỉnh worktree Dat. Chỉ sửa CastraView/ và docs/UI/. Không sửa backend, schema, policy hoặc migration. Dữ liệu demo được bổ sung trên workspace 42f901f0-39d5-443b-a951-a10f55e9cddc của project đã duyệt, qua JWT từng người. Không commit/push.

## Nguyên nhân và thay đổi
Preview mới dùng CrossChannelCampaignOverview; live dùng LiveManagerDashboard tối giản. Các màn Reports/Audit/Competitors cũng có component live riêng, không chia sẻ cấu trúc trình bày với bản mẫu.
App.css cũ có label display:grid và input width:100% không nằm trong Tailwind layer, làm checkbox xuống dòng và trải rộng dù component dùng flex. Sửa có phạm vi bằng utility important cho checkbox/label Reports, không sửa CSS toàn cục.
Sidebar desktop thiếu điều kiện hidden lg:flex, làm mobile 390px còn khoảng 130px nội dung. Sửa sidebar và min-width/header spacing. Mobile sau sửa có nội dung 386–390px, document width 390px trên cả 5 màn.
Header bỏ khẳng định All systems nominal không có nguồn xác minh, dùng nhãn Không gian làm việc. Tên dài được truncate.

| Màn | Thay đổi | Kiểm chứng và giới hạn |
|---|---|---|
| Overview | Bundle doanh nghiệp, 5 KPI analytics, bộ lọc campaign/ngày, bảng kênh và tỷ trọng chi tiêu; nhân sự/audit giữ như section phụ | Test lỗi không thành zero, ratio null/zero và navigation; analytics dùng dữ liệu thật. Không đưa AI token/quota/health giả hoặc reach suy từ impressions |
| Audit | Toolbar dạng card, badge hành động, bảng có vùng cuộn, detail có nhãn metadata rõ ràng | Dữ liệu tenant thật; không hiển thị raw before/after JSON hoặc payload nhạy cảm; actor là ID thực, chưa resolve tên người ở mọi lịch sử |
| Budget & ROAS | Bỏ padding lồng, tiêu đề manager riêng, giữ KPI/bảng/biểu mẫu/recommendation hiện hữu | Chọn campaign thật mở Đề xuất phân bổ và Insights; không alert. Không thay cách tính/đường gửi proposal |
| Reports | Lưới cấu hình trái/tóm tắt và xuất phải; đánh số nhóm, summary lựa chọn, checkbox hàng ngang đúng cỡ | Browser xuất CSV/PDF lưu thật. Unit test retry không tải file giả, giữ request ID. Tải lại file cùng bytes qua API |
| Competitor | Header/config, hai panel tracked/provider, card rõ nguồn, pagination và empty-filter | 3 thương hiệu giả định lưu thật; provider chưa cấu hình, không fake crawl/trend/CPA |

Các nút nghiệp vụ giữ API/contract cũ. Leader vẫn dùng WorkflowPerformance mặc định, chỉ MM truyền biến thể manager. Sidebar/header dùng chung đã kiểm tra trên preview và live.

## Dữ liệu thật được lưu, nội dung synthetic
3 Team nghiệp vụ (Nội dung & Sáng tạo; Quảng cáo & Hiệu suất; Nghiên cứu thị trường), giữ Default Team tự tạo trước đó.
Nhân sự: 1 MM, 1 Leader, 2 Employee. Leader được phân Team; Employee bổ sung chỉ ở hai Team còn lại, Employee chính không được mở campaign khác Team. Không tạo System Admin hoặc thêm membership doanh nghiệp cho System Admin.
3 campaign; 13 task (gồm dữ liệu có sẵn), có todo/in_progress/blocked/completed và deadline quá hạn/tương lai. Task mới liên kết proposal đúng assignee/campaign/Team.
Inventory hợp nhất quyền MM và own của các Employee: 16 proposal, gồm 14 nội dung, 1 chiến lược tham khảo approved, 1 budget pending. Trạng thái: 4 approved, 7 pending, 2 revision_requested, 1 rejected, 2 draft. Không coi list MM ẩn draft người khác là mất dữ liệu.
Nhập 60 dòng hiệu suất synthetic, 10 ngày 14–23/11/2026 trên 3 campaign, qua upload CSV chuẩn. File nguồn có DEMO_SYNTHETIC. Không phát sinh quảng cáo thật hoặc gọi API trả phí.
Có 7 report hiện tại sau hai lần xuất kiểm thử browser; các file PDF/CSV có metadata và nội dung thật. PDF đọc được GreenStep và tiếng Việt, CSV UTF-8 hợp lệ.
3 đối thủ giả định; giữ analysisAvailable=false. Không tạo insight tự động giả.
MM summary đọc lại: 7 pending, 132 audit events trong kỳ. Sự kiện/audit/notification sinh từ thao tác thật, không INSERT lịch sử giả.
Số lượng vượt mục tiêu gợi ý do giữ dữ liệu demo đã có; không xóa bớt chỉ để đạt con số.

## Bằng chứng
- Frontend: 34 file / 85 test PASS. Sau chỉnh checkbox, chạy lại 2 file liên quan / 3 test PASS.
- npm run lint: 0 lỗi, 16 warning cũ; npm run build PASS, bundle khoảng 1.07 MB còn cảnh báo kích thước.
- Ruff script mới PASS; git diff --check PASS.
- greenstep-workflow-evidence.json: Employee khác Team bị chặn; chu trình submit → revision → revise → resubmit → approved; Brand Safety đọc quy tắc thật, đều true.
- report-file-verification.json: PDF 1 trang, có GreenStep và tiếng Việt, CSV UTF-8 hợp lệ.
- Browser MM: đăng nhập thật, dữ liệu đã tải; Reports xuất CSV/PDF nhận ID lưu từ server. Console cuối không error/warning.
- Browser mobile cả 5 màn: document không rộng hơn 390px; Budget chọn campaign và hiện biểu mẫu/insights, không alert.
- Ảnh trong screenshots/: preview/live 1440/1280, ảnh mobile trước/sau sửa sidebar. Một số ảnh chụp ở giai đoạn loading cũng giữ để không che trạng thái thật. Không coi ảnh loading là chứng nhận visual hoàn chỉnh.
- Công cụ lưu ảnh trực tiếp bị từ chối đường dẫn; dùng cầu ghi ảnh loopback giới hạn origin và tên file. Một batch chụp mobile kéo dài bị dừng, sau đó kiểm tra DOM và chụp bổ sung riêng.

## Giới hạn cần nói đúng
Đã khôi phục cấu trúc chính và sửa xung đột cụ thể, chưa chứng nhận pixel-perfect toàn bộ 5 màn hoặc full visual regression/a11y. Preview có text EN và fixture, live có nhãn VI và dữ liệu thật; ảnh dùng để đối chiếu bố cục, không phải phép so ảnh cùng toàn bộ locale.
Không sao chép biểu đồ thời gian hoặc chỉ số AI không có nguồn vào live. Không cấu hình provider đối thủ, email dispatch hoặc dịch vụ AI trả phí.
Chưa thử bằng browser đồ họa tất cả thao tác của Leader/Employee/System Admin; kiểm chứng chu trình và cô lập Team ở API thật cùng unit tests, không đánh đồng hai lớp.
Các thao tác MM/account/platform ngoài 5 màn giữ nguyên, không tuyên bố mọi màn của ứng dụng đồng nhất EN/VI.
Không chạy fixture test DB trên hosted.

## Tài khoản và trình bày
Thông tin đăng nhập mới tổng hợp ở Documents/CastraVision-GreenStep-all-demo-logins-20261123.txt ngoài Git. Không upload file này hoặc JSON state riêng.
Employee chính → My Tasks → mở task/đề xuất draft; kiểm tra Brand Safety, lưu/gửi duyệt.
Leader → Approvals → chọn pending → yêu cầu sửa/duyệt.
Employee → phản hồi → sửa/gửi lại.
MM → Overview/Audit/Budget/Reports/Competitor: chọn kỳ có dữ liệu 14–23/11/2026, kiểm tra role và scope.
Employee nghiên cứu dùng để minh họa Team khác; System Admin dùng tài khoản demo cũ đã được cấp riêng.
Script expand_greenstep_demo.py có confirm-workspace cố định, manifest/request IDs ngoài Git; không chạy cùng ứng dụng và không nên rerun sau khi chủ dự án đã tự thay đổi các trạng thái demo.

Final hygiene: gitleaks on export of 18 changed source/docs files: 0 findings (no env/history scan). Browser session signed out locally; private handoff listeners stopped. No commit/push.
