# Bộ dữ liệu mới để trình bày GreenStep Eco

Nhãn tìm kiếm chung: **DEMO**. Workspace: **GreenStep Việt Nam — Demo**. Team: **Nội dung & Sáng tạo**.

Chiến dịch: **DEMO — GreenStep Eco**, ngân sách kế hoạch 60.000.000 VND. Đây là dữ liệu mô phỏng cho đồ án, được lưu thật trong Supabase; không phải quảng cáo đã được phát hành hay doanh thu kinh doanh thực tế. Không sửa hoặc xóa dữ liệu cũ.

## Tài khoản hiện có

| Vai trò | Email |
| --- | --- |
| Employee — Lê Thu Hà | greenstep.employee.20261121@castravision.test |
| Leader — Trần Hoàng Nam | greenstep.leader.20261121@castravision.test |
| Marketing Manager — Nguyễn Minh Anh | greenstep.manager.20261121@castravision.test |

Mật khẩu giữ nguyên trong ghi chú riêng ngoài repo. Dùng các phiên trình duyệt tách biệt để không ghi đè phiên của nhau.

## Employee trình bày trước

1. **My Tasks:** tìm `DEMO`, mở **T01 Soạn nội dung và gửi duyệt**. Task đã thuộc chiến dịch mới và liên kết **E01**. Chuyển sang In progress rồi lưu nếu muốn minh họa tiến độ.
2. **Assigned Campaigns:** mở chiến dịch **DEMO — GreenStep Eco**, đối chiếu Team, ngân sách và kênh.
3. **Strategy Reference:** mở **S01 Chiến lược đã duyệt để Employee tham khảo**. Dùng chiến lược này trong Content Gen; mẫu cũ thuộc chiến dịch khác sẽ không dùng được cho task mới.
4. **Content Gen:** chọn S01 → Use approved strategy template → viết nội dung mới với tên riêng, ví dụ **DEMO — Bài viết trực tiếp trước thầy** → Check content → Save draft. Nếu không cần tạo mới, dùng bản nháp **E01** để sửa và gửi.
5. **My Submissions:** mở bản vừa tạo hoặc E01 → Submit for review → Confirm. Trạng thái phải thành Awaiting review. Lưu nháp hay gắn vào task chưa phải gửi duyệt.
6. Để minh họa sửa theo phản hồi ngay trong phần Employee, mở **E04 Có phản hồi để Employee chỉnh sửa**. Đọc khung lý do, bổ sung câu “Xem thông tin sản phẩm trước khi lựa chọn” và đối tượng người đi làm tại đô thị → Save changes → Submit for review → Confirm.
7. **Notifications:** xem thông báo sinh từ workflow; không cần làm lại thao tác yêu cầu sửa từ đầu.

Nếu liên kết bài viết mới vào T01, kiểm tra bài do Lê Thu Hà tạo và cùng chiến dịch mới, sau đó Save task. Không chọn nhiệm vụ DEMO 1 hoặc nhiệm vụ của chiến dịch Employee QA cũ.

## Sau đó chuyển sang Leader

1. **Approvals:** gõ `DEMO`, nhấn Enter hoặc Search. Các bản nháp E01/E07 riêng của Employee chưa gửi sẽ không xuất hiện.
2. **E02 Chờ Leader yêu cầu sửa:** Review → Request revision → ghi lý do cụ thể → Confirm. Sau đó phải thấy Changes requested.
3. **E03 Chờ Leader phê duyệt:** Review → đọc nội dung → Approve → Confirm. Sau đó phải thấy Approved. Đây là bản khác E02.
4. **Campaigns:** mở chiến dịch mới và đối chiếu công việc trong Team. Sáu nhiệm vụ đã có đủ trạng thái để minh họa tiến độ.
5. **My Proposals:** mở **L01 Nội dung Leader gửi cấp quản lý** hoặc **S02 Chiến lược Leader gửi Marketing Manager**. Leader không tự duyệt chính đề xuất của mình.
6. **Performance & Insights:** chọn chiến dịch mới và khoảng **01/11/2026–30/11/2026** để xem dữ liệu đầy đủ. Có 30 ngày × 3 kênh = 90 quan sát mô phỏng. CPA và ROAS được tính từ dữ liệu đã lưu, không phải giá trị dự đoán AI.

## Marketing Manager nếu trình bày tiếp

- Xem **L01**, **S02** và **B01 Phân bổ ngân sách chờ Marketing Manager** theo phạm vi quyền.
- B01 giữ tổng ngân sách 60 triệu, đề xuất Meta 26 triệu / Google Ads 22 triệu / TikTok 12 triệu. Mức thay đổi có kênh vượt ngưỡng 20%; dùng để giải thích vì sao cần cấp quản lý xử lý. Phê duyệt có thể cập nhật phân bổ ngân sách nội bộ của chiến dịch, nên chỉ thao tác nếu muốn minh họa nhánh đó.
- Vào Audit Log và lọc Nội dung để đối chiếu ID đề xuất đã xử lý.

## Danh sách nội dung được chuẩn bị

| Mã | Trạng thái ban đầu | Mục đích |
| --- | --- | --- |
| E01 | Draft | Employee sửa, lưu và gửi duyệt |
| E02 | Awaiting review | Leader yêu cầu sửa |
| E03 | Awaiting review | Leader phê duyệt |
| E04 | Changes requested | Employee đọc phản hồi, sửa và gửi lại |
| E05 | Approved | Xem kết quả đã duyệt và lịch sử |
| E06 | Rejected | Xem lý do từ chối |
| E07 | Draft | Dự phòng cho lần diễn tập khác |
| E08 | Awaiting review | Dự phòng cho Leader |

Các trạng thái trên là trạng thái lúc tạo; thao tác demo sẽ thay đổi chúng. Không chạy lại script để cố trả bản ghi đã thao tác về trạng thái cũ. Nếu cần một bộ mới khác, dùng một run khác có manifest riêng.

ID bản ghi và kết quả đọc lại được lưu tại [teacher-demo-created.json](../audits/2026-11-30/teacher-demo-created.json) sau khi script hoàn tất.
