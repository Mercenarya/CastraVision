# CastraVision — trang nhắc nhanh khi demo

**29/11/2026 · 15–20 phút · Employee trước · Workspace: GreenStep Việt Nam — Demo**

[Kịch bản đầy đủ và cách xử lý sự cố](2026-11-29-kich-ban-demo-greenstep.md)

## Chuẩn bị

Chạy `.\scripts\run.bat` từ thư mục dự án nếu chưa chạy. Mở `http://localhost:5173/`. Dùng ba hồ sơ trình duyệt riêng; không dùng ba tab chung phiên. Mật khẩu lấy từ ghi chú riêng ngoài repo, không chiếu lên màn hình.

| Cửa sổ | Email |
| --- | --- |
| Employee | `greenstep.employee.20261121@castravision.test` |
| Leader | `greenstep.leader.20261121@castravision.test` |
| Marketing Manager | `greenstep.manager.20261121@castravision.test` |

## Thứ tự bấm

| Bước | Vai trò / thao tác | Phải thấy | Ý cần nói |
| --- | --- | --- | --- |
| 1 | Employee → Overview | Đúng Lê Thu Hà và Team | Nhân viên làm việc trong phạm vi được giao. |
| 2 | My Tasks → tìm **Nhiệm vụ 1** của run `DEMO-EMPLOYEE-GREENSTEP-20261128` → In progress → Save task | Mở lại vẫn đúng trạng thái | Tiến độ task khác trạng thái phê duyệt. |
| 3 | Content Studio → chọn **GreenStep Eco — Employee QA DEMO 20261128** → soạn `DEMO29 — Nội dung GreenStep Eco — Lê Thu Hà` → Check content → Save draft | Có ID, trạng thái draft | Lưu thật; Brand Safety là quy tắc nội bộ. |
| 4 | My Tasks → lọc **GreenStep Eco — Employee QA DEMO 20261128** → mở **DEMO-EMPLOYEE-GREENSTEP-20261128 — Nhiệm vụ 1** → Link my proposal → chọn `DEMO29` → Save task → mở đề xuất → Gửi duyệt → Confirm | pending, liên kết đúng ID; nhiệm vụ và đề xuất cùng chiến dịch | Không chọn **DEMO 1 — Chuẩn bị nội dung GreenStep** của chiến dịch cũ. Nhân viên không tự duyệt. |
| 5 | Leader → Approvals → tìm `DEMO29` → Review → Request revision → ghi lý do → Confirm | revision_requested | Leader phản hồi có lý do. |
| 6 | Employee → Notifications hoặc My Submissions → mở `DEMO29` → Edit copy → Save changes → History → Submit → Confirm | Có phiên bản mới, pending | Cùng một đề xuất, có lịch sử. |
| 7 | Leader → mở lại `DEMO29` → kiểm tra sửa → Approve → Confirm | approved | Duyệt nội bộ, chưa phát hành quảng cáo. |
| 8 | Employee → mở lại approved → Nhiệm vụ 1 → Completed → Save task | Lưu được trạng thái hoàn thành | Chứng minh kết quả qua phiên khác. |
| 9 | MM → Workspace Members → Audit Log → lọc **Nội dung** → đối chiếu ID đề xuất | Sự kiện đúng bản ghi | MM quản trị doanh nghiệp và truy vết hoạt động. |

## Nội dung chuẩn bị sẵn

**Hook:** Khám phá nhịp sống mới cùng GreenStep Eco.

**Headline:** GreenStep Eco — Bắt đầu hành trình mới

**Body:** GreenStep Eco đồng hành cùng những bước chân mỗi ngày. Khám phá thông tin sản phẩm và lựa chọn phù hợp với nhu cầu của bạn. Điều kiện áp dụng: nội dung minh họa cho đồ án, chưa phát hành quảng cáo.

**CTA:** Tìm hiểu thêm

**Leader yêu cầu:** Bổ sung câu “Xem thông tin sản phẩm trước khi lựa chọn” để thông điệp rõ ràng hơn. Giữ phần điều kiện áp dụng và không thêm cam kết tuyệt đối.

**Employee sửa:** Thêm “Xem thông tin sản phẩm trước khi lựa chọn.” vào Body.

Đọc kết quả Brand Safety thực tế; sửa theo quy tắc hiện tại nếu có cảnh báo. Không khẳng định đoạn mẫu chắc chắn đạt mọi cấu hình.

## Nếu còn thời gian

Leader → Performance & Insights → **DEMO-LEADER-GREENSTEP-20261127 — Eco đa kênh**. Dữ liệu minh họa trong **29/10–27/11/2026**; chọn bộ lọc ngày phù hợp. Chiến dịch Employee QA không có dữ liệu hiệu suất.

System Admin: chỉ trình bày danh bạ/trạng thái doanh nghiệp nếu đã kiểm tra tài khoản trước. Không chuyển GreenStep Inactive. Chưa kiểm tra được thì giải thích quyền bằng lời, không tuyên bố vừa kiểm thử trực tiếp.

## Bốn điều nhớ khi trả lời

- Dữ liệu demo **lưu thật**, số liệu quảng cáo là **mô phỏng**.
- Bản nháp → chờ duyệt → yêu cầu sửa → gửi lại → duyệt; đừng đổi sang ID khác giữa luồng.
- Hoàn thành task không tự duyệt nội dung; duyệt nội dung không tự chạy quảng cáo.
- Không coi preview là bằng chứng dữ liệu; không gọi template hay rule checker là AI sinh nội dung.

**Mất dữ liệu trên màn hình:** kiểm tra phiên, workspace, bộ lọc rồi làm mới. **Mất mạng:** chuyển sang ảnh/báo cáo lần kiểm thử trước và nói rõ nguồn. **Thiếu thời gian:** bỏ yêu cầu sửa và phần hiệu suất, giữ luồng Employee gửi → Leader duyệt → Employee đọc lại → MM nhật ký.
