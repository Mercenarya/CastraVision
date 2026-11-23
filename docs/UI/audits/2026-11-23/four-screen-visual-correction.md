# Đối chiếu lại 4 màn Marketing Manager — 23/11/2026

Lượt trước chỉ khôi phục bố cục cơ bản, chưa đủ giống preview. Bản sửa này thay phần trình bày của bốn màn live, không chuyển chúng sang component mock của preview.

## Đối chiếu

| Màn | Bố cục đã khôi phục | Dữ liệu và giới hạn |
| --- | --- | --- |
| Audit Log | Header, 4 thẻ tổng quan, thanh lọc và lọc nhanh, bảng 6 cột, phân trang, hộp thoại chi tiết | Tổng theo bộ lọc; số người và thời điểm mới nhất ghi rõ phạm vi trang. Không suy tên người từ UUID; không đọc payload nhạy cảm. |
| Budget & ROAS | Màn riêng cho Marketing Manager; 3 KPI, phân bổ theo kênh, khuyến nghị cạnh bên, bảng sửa ngân sách | Dùng ngân sách kế hoạch và số liệu quan sát thật. Không thêm ROAS dự báo hoặc độ tin cậy giả. Gửi đề xuất qua API cũ, không tự áp ngân sách. |
| Reports | Cột cấu hình A/B/C, preset ngày, thẻ chiến dịch, chip chỉ số; cột xem trước có 4 KPI và tỷ trọng kênh; bảng lịch sử | Xem trước gọi analytics có scope của user, tối đa 3 request đồng thời. Tính lại ROAS/CPA từ tổng, không lấy trung bình các tỷ lệ. Chặn tổng hợp khác tiền tệ. Xuất/tải vẫn qua API file riêng tư. |
| Competitor Insights | 4 thẻ tổng quan, lưới thẻ đối thủ, bộ lọc, khung thị trường và cơ hội | Danh sách đã lưu dùng dữ liệu thật. Provider chưa cấu hình: các số thị phần, hoạt động quảng cáo, xu hướng và cơ hội hiển thị chưa có dữ liệu. Không sao chép chart/số giả từ preview. |

Màu thẻ xám than, nền inset và màu nút dùng các token `surface-container`, `surface-container-lowest`, `outline-variant`, `primary-container` đang có. Chỉ ánh xạ biến trong phạm vi bốn màn; không đổi theme chung của các role. Header dành thêm chỗ cho breadcrumb trên desktop.

## Ảnh sau sửa

| Màn | Desktop 1440 | Desktop 1280 | Mobile 390 |
| --- | --- | --- | --- |
| Audit | [Ảnh](screenshots/correction-audit-1440.png) | [Ảnh](screenshots/correction-audit-1280.png) | [Ảnh](screenshots/correction-audit-390.png) |
| Budget | [Ảnh](screenshots/correction-budget-1440.png) | [Ảnh](screenshots/correction-budget-1280.png) | [Ảnh](screenshots/correction-budget-390.png) |
| Reports | [Ảnh](screenshots/correction-reports-1440.png) | [Ảnh](screenshots/correction-reports-1280.png) | [Ảnh](screenshots/correction-reports-390.png) |
| Competitor | [Ảnh](screenshots/correction-competitors-1440.png) | [Ảnh](screenshots/correction-competitors-1280.png) | [Ảnh](screenshots/correction-competitors-390.png) |

Ảnh chụp sau khi hết trạng thái tải. Không có khẳng định so khớp pixel tuyệt đối: văn bản được Việt hóa, dữ liệu GreenStep khác dữ liệu mẫu, một số phần chưa có nguồn nên dùng trạng thái trống có giải thích. Bảng rộng cuộn bên trong vùng bảng; không kéo rộng trang.

## Kiểm tra

- Mở cả bốn màn bằng Marketing Manager GreenStep trên ứng dụng đang chạy. Kiểm tra kích thước 1440, 1280 và 390; chiều rộng document bằng viewport. Kiểm tra menu di động và hộp thoại nhật ký.
- Audit đọc 133 sự kiện tại thời điểm kiểm tra; lọc `update` còn 64 sự kiện, các dòng hiển thị đều đúng hành động. Hộp thoại hiện before/after status đúng dữ liệu trả về.
- Budget chiến dịch ra mắt: kế hoạch 75.000.000 VND, ROAS 4,20; chi tiêu 2.500.000 VND và doanh thu 10.500.000 VND theo 20 bản ghi. Xem và sửa form không ghi ngân sách lên hosted trong lượt kiểm tra này.
- Reports xem trước cùng chiến dịch: 2.500.000 VND, ROAS 4,20, 300 chuyển đổi, CPA 8.333 VND; Meta 40%, Google Ads 60%. Lịch sử file đọc được. Lượt sửa giao diện này không tạo thêm báo cáo hosted.
- Các test liên quan: **4 file, 7/7 PASS** (`LiveManagerReports`, `ManagerBudgetAllocation`, `managerReportPreview`, `MarketingManagerLayout`). Bao gồm giữ request ID khi retry, không mở đề xuất khi API lỗi, chặn tổng phân bổ sai, tỷ lệ có trọng số và tiền tệ khác nhau.
- Toàn bộ suite: lần chạy tuần tự gần nhất **89/90 PASS**, test debounce tìm kiếm của `MarketingManagerLayout` không tìm thấy kết quả trong thời gian chờ; chạy riêng test đó **PASS**, rồi chạy cùng ba file liên quan cũng **7/7 PASS**. Các lượt chạy đồng thời có thêm timeout. Không sửa timeout/assertion để che vấn đề; chưa coi full suite ổn định.
- `npm run lint`: PASS, 0 lỗi, 16 cảnh báo có sẵn ngoài phần mới.
- `npm run build`: PASS; còn cảnh báo bundle lớn hơn 500 kB.
- `git diff --check`: PASS.

Chỉ sửa frontend/docs; không sửa backend, migration hay `.env`, không commit/push/reset. Hai file seed Supabase untracked có sẵn được giữ nguyên.
