# Kịch bản demo CastraVision — GreenStep

**Ngày trình bày dự kiến: 29/11/2026. Thời lượng chính: 15–20 phút. Bắt đầu từ Employee.**

Tài liệu này hướng dẫn bạn tự thao tác. Khi soạn tài liệu, không tạo thêm dữ liệu, gửi duyệt hay đổi quyền trên Supabase. Danh tính, bản ghi và bằng chứng kiểm thử được đối chiếu từ mã hiện tại và báo cáo ngày 28/11; bạn cần diễn tập lại trước buổi trình bày để xác nhận trạng thái mới nhất.

## 1. Câu chuyện trình bày

> “Em sẽ đóng vai một nhân viên nội dung tại GreenStep, nhận nhiệm vụ viết nội dung cho chiến dịch GreenStep Eco. Em soạn nội dung, kiểm tra quy tắc thương hiệu và gửi Leader duyệt. Leader yêu cầu sửa, nhân viên sửa rồi gửi lại. Sau khi Leader duyệt, Marketing Manager kiểm tra hoạt động của doanh nghiệp và nhật ký. Cuối cùng em quay lại tài khoản nhân viên để chứng minh kết quả đã được lưu.”

Giữ một đề xuất xuyên suốt. Không đổi sang một đề xuất khác để minh họa bước sau.

Chuỗi dữ liệu:

```text
GreenStep Việt Nam — Demo
  → Team Nội dung & Sáng tạo
    → Chiến dịch GreenStep Eco — Employee QA DEMO 20261128
      → Nhiệm vụ của Lê Thu Hà
        → Đề xuất nội dung do chính Lê Thu Hà tạo
          → Leader yêu cầu sửa / duyệt
            → Lịch sử phiên bản, thông báo và nhật ký
```

## 2. Chuẩn bị trước khi chiếu màn hình

### Khởi động

Tại PowerShell:

```powershell
cd 'C:\Users\Admin\Documents\DocCapston2\CastraVision-main'
.\scripts\run.bat
```

Nếu dự án đang chạy bình thường, dùng phiên đang chạy; không chạy thêm nhiều bản backend/frontend. Giữ cửa sổ backend và frontend mở trong suốt buổi demo.

Mở **http://localhost:5173/**. Kiểm tra **http://127.0.0.1:8000/api/health/** trả về phản hồi thành công. Nếu Vite báo một cổng khác, kiểm tra nguyên nhân và dùng đúng địa chỉ đang phục vụ; đừng tiếp tục với một trang cũ ở cổng khác.

`scripts/run.bat` có bước `manage.py migrate --noinput`, không chỉ mở hai server. Hãy chạy và kiểm tra trước buổi trình bày, không chờ đến lúc đứng trước thầy mới xử lý môi trường.

### Tài khoản

| Vai trò | Tên hiển thị | Email |
| --- | --- | --- |
| Employee | Lê Thu Hà — GreenStep | `greenstep.employee.20261121@castravision.test` |
| Leader | Trần Hoàng Nam — GreenStep | `greenstep.leader.20261121@castravision.test` |
| Marketing Manager | Nguyễn Minh Anh — GreenStep | `greenstep.manager.20261121@castravision.test` |

Mật khẩu nằm trong ghi chú riêng trên máy: `C:\Users\Admin\Documents\CastraVision-demo-GreenStep-20261121.txt`. Không đưa ghi chú này vào slide, Git hoặc màn hình chiếu. Đây là tài khoản demo có sẵn; không cần đăng ký hay nhận email xác nhận khi trình bày.

Mở **ba hồ sơ trình duyệt tách biệt**, hoặc ba trình duyệt khác nhau, rồi đăng nhập mỗi nơi một vai trò. Ví dụ: Chrome hồ sơ Employee, Edge hồ sơ Leader, Firefox hồ sơ Marketing Manager. Nếu máy chỉ có hai trình duyệt, có thể dùng một cửa sổ thường và một cửa sổ ẩn danh cho hai vai trò, trình duyệt còn lại cho vai trò thứ ba.

**Ba tab thường trong cùng một hồ sơ không tách phiên đăng nhập. Nhiều cửa sổ ẩn danh của cùng một trình duyệt cũng thường dùng chung phiên ẩn danh.** Đăng nhập vai trò khác có thể làm các tab còn lại đổi phiên.

Ở cả ba nơi:

1. Chọn **GreenStep Việt Nam — Demo**.
2. Kiểm tra đúng tên người dùng và vai trò ở góc màn hình.
3. Dùng cùng một ngôn ngữ trong cả ba phiên. Tài liệu ghi tên nút tiếng Việt kèm tiếng Anh ở các thao tác chính.
4. Vào ứng dụng thật, không vào `/dashboard-preview` hoặc “Xem trước giao diện phát triển”. Preview dùng để đối chiếu thiết kế, không chứng minh dữ liệu đã lưu.

### Bản ghi sẽ sử dụng

| Mục đích | Bản ghi |
| --- | --- |
| Workspace | GreenStep Việt Nam — Demo |
| Team | Nội dung & Sáng tạo |
| Chiến dịch cho luồng nội dung | **GreenStep Eco — Employee QA DEMO 20261128** — ngân sách 45.000.000 VND |
| Nhiệm vụ mẫu | **DEMO-EMPLOYEE-GREENSTEP-20261128 — Nhiệm vụ 1** |
| Tên đề xuất sẽ tạo khi demo | **DEMO29 — Nội dung GreenStep Eco — Lê Thu Hà** |
| Chiến dịch có dữ liệu hiệu suất | **DEMO-LEADER-GREENSTEP-20261127 — Eco đa kênh** — ngân sách 90.000.000 VND |

Đề xuất đã có sẵn để dự phòng: **DEMO-EMPLOYEE-GREENSTEP-20261128 — UI QA bản nháp**, ID `2830f48d-8dae-4516-ae39-0cfe0aa2c4ad`. Bằng chứng cuối ngày 28/11 ghi nhận bản này đang `draft`, version 1. Kiểm tra lại trước khi dùng vì thao tác diễn tập có thể đã thay đổi nó.

Khi tập tối nay, đặt tên `REHEARSAL28 — Nội dung GreenStep Eco — Lê Thu Hà`. Khi trình bày dùng `DEMO29 — ...`. Tránh dùng lại một đề xuất đã được duyệt vì nó không còn ở trạng thái đầu của quy trình.

## 3. Mở đầu — 45 giây

**Màn hình:** Employee → Overview / My Dashboard.

**Nói:**

> “CastraVision là web app hỗ trợ doanh nghiệp nhỏ và vừa quản lý hoạt động marketing: tổ chức nhân sự theo Team, quản lý chiến dịch, soạn nội dung, xét duyệt và theo dõi hiệu suất. Phần em trình bày hôm nay tập trung vào luồng phối hợp giữa nhân viên, Leader và Marketing Manager. System Admin quản trị nền tảng ở một phạm vi riêng.”

> “GreenStep là doanh nghiệp demo. Các bản ghi được lưu trên Supabase thật của dự án; nội dung và số liệu quảng cáo minh họa là dữ liệu demo, không phải kết quả kinh doanh thực tế.”

Chỉ vào tên nhân viên, Team và các thống kê công việc. Không đọc hết mọi con số; chúng thay đổi sau mỗi thao tác.

## 4. Employee nhận nhiệm vụ — 1 phút

**Làm:**

1. Mở **My Tasks / Nhiệm vụ của tôi**.
2. Tìm `DEMO-EMPLOYEE-GREENSTEP-20261128 — Nhiệm vụ 1`.
3. Mở chi tiết nhiệm vụ, chỉ vào chiến dịch, người được giao và trạng thái.
4. Chuyển trạng thái sang **In progress / Đang thực hiện**.
5. Bấm **Lưu nhiệm vụ / Save task**.
6. Quay lại danh sách rồi mở lại để kiểm tra trạng thái đã giữ nguyên.

**Phải thấy:** nhiệm vụ thuộc tài khoản Lê Thu Hà; chiến dịch là chiến dịch Employee QA; trạng thái vừa lưu được giữ lại. Nếu không tìm thấy, bỏ bộ lọc trạng thái/chiến dịch rồi tìm lại.

**Nói:**

> “Nhân viên làm việc trên nhiệm vụ được giao trong Team của mình. Em cập nhật tiến độ công việc; thao tác này chưa có nghĩa là nội dung đã được duyệt.”

## 5. Employee soạn nội dung và kiểm tra thương hiệu — 3 phút

**Làm:**

1. Mở **Strategy Reference / Chiến lược tham khảo**.
2. Mở một chiến lược đã duyệt thuộc chiến dịch Employee QA để cho thấy định hướng có sẵn. Chỉ xem, không tạo chiến lược mới ở bước này.
3. Vào **Content Studio / Content Gen**.
4. Nếu dùng mẫu: chọn chiến lược đã duyệt của đúng chiến dịch → **Tạo template từ chiến lược / Use approved strategy template**. Sau đó thay các trường bằng nội dung dưới đây. Chọn lại chiến dịch nếu cần.
5. Kiểm tra chiến dịch là **GreenStep Eco — Employee QA DEMO 20261128**; kênh là **Meta**.
6. Điền các trường:

| Trường | Nội dung dùng lúc trình bày |
| --- | --- |
| Tên đề xuất | DEMO29 — Nội dung GreenStep Eco — Lê Thu Hà |
| Hook | Khám phá nhịp sống mới cùng GreenStep Eco. |
| Headline | GreenStep Eco — Bắt đầu hành trình mới |
| Body | GreenStep Eco đồng hành cùng những bước chân mỗi ngày. Khám phá thông tin sản phẩm và lựa chọn phù hợp với nhu cầu của bạn. Điều kiện áp dụng: nội dung minh họa cho đồ án, chưa phát hành quảng cáo. |
| CTA | Tìm hiểu thêm |

7. Bấm nút **kiểm tra nội dung / Check content** trong phần Brand Safety.
8. Đọc kết quả thực tế. Nếu có cụm từ bắt buộc hoặc từ bị cấm trong cấu hình GreenStep, sửa theo đúng thông báo rồi kiểm tra lại. Không giả định câu mẫu luôn đạt mọi cấu hình được thay đổi sau ngày soạn tài liệu.
9. Bấm **Lưu bản nháp / Save draft** đúng một lần, chờ mở chi tiết đề xuất.

**Phải thấy:** đề xuất có tên mới, trạng thái `draft`, ID và nội dung đã nhập. Ghi lại ID hoặc tám ký tự đầu vào một ghi chú không chứa mật khẩu để đối chiếu ở phần nhật ký.

**Nói:**

> “Nhân viên có thể dựa trên chiến lược đã được duyệt để soạn nội dung. Bộ kiểm tra Brand Safety hiện chạy theo quy tắc nội bộ do doanh nghiệp cấu hình. Kết quả này hỗ trợ rà soát nội dung; không thay thế đánh giá pháp lý và không phải một lần gọi AI trả phí.”

> “Lưu bản nháp và gửi duyệt là hai thao tác riêng. Hiện đề xuất vẫn thuộc bản nháp của nhân viên.”

**Minh chứng lưu thật:** vào **My Submissions**, tìm đúng tên vừa tạo, mở lại. Nếu muốn tải lại trang, chỉ thực hiện sau khi đã lưu thành công; không tải lại khi còn nội dung chưa lưu.

## 6. Liên kết nhiệm vụ và gửi duyệt — 1 phút

**Làm:**

1. Trở lại **My Tasks** → lọc chiến dịch **GreenStep Eco — Employee QA DEMO 20261128** → tìm và mở đúng **DEMO-EMPLOYEE-GREENSTEP-20261128 — Nhiệm vụ 1** (ID `258c99a7-7c7b-4c1e-9c95-d8820cc0afca`). Đây không phải nhiệm vụ **DEMO 1 — Chuẩn bị nội dung GreenStep** thuộc chiến dịch **Ra mắt giày GreenStep Eco — Demo**.
2. Kiểm tra dòng **Campaign** của nhiệm vụ và chiến dịch của đề xuất `DEMO29` phải cùng là **GreenStep Eco — Employee QA DEMO 20261128**. Sau đó ở **Liên kết đề xuất của tôi / Link my proposal**, chọn đề xuất `DEMO29 — ...` vừa tạo. Danh sách chỉ gồm đề xuất của chính người đăng nhập và cùng chiến dịch với nhiệm vụ; cùng Team chưa đủ.
3. Bấm **Lưu nhiệm vụ**. Việc này thay liên kết mẫu trước đó bằng đề xuất của buổi demo; không xóa đề xuất cũ.
4. Bấm **Open linked proposal / Mở đề xuất liên kết**, hoặc mở lại từ **My Submissions**.
5. Bấm **Gửi duyệt / Submit for review** → **Xác nhận / Confirm**.

**Phải thấy:** trạng thái chuyển từ `draft` sang `pending`; nhiệm vụ liên kết đúng ID đề xuất mới. Employee không có quyền tự phê duyệt đề xuất này.

**Nếu chưa thấy DEMO29:** mở **My Submissions**, tìm đúng tên và kiểm tra đề xuất đã lưu thành công, đúng tác giả và đúng chiến dịch. Nếu tạo ở chiến dịch khác, mở nhiệm vụ tương ứng chiến dịch đó hoặc tạo lại bản nháp ở chiến dịch được chọn cho kịch bản; không ép liên kết chéo chiến dịch. Sau khi kiểm tra, quay về danh sách nhiệm vụ rồi mở lại đúng nhiệm vụ để nạp danh sách đề xuất mới. Không chọn một đề xuất khác chỉ vì tên gần giống.

**Nói:**

> “Em gắn sản phẩm công việc vào nhiệm vụ để truy vết từ công việc đến nội dung. Sau khi gửi, đề xuất chờ người có quyền trong Team xem xét.”

## 7. Leader yêu cầu sửa — 2 phút

**Chuyển sang phiên Leader**, không đăng xuất Employee.

**Làm:**

1. Kiểm tra người dùng **Trần Hoàng Nam — GreenStep**, vai trò Leader.
2. Mở **Approvals / Phê duyệt**.
3. Nhập đầy đủ `DEMO29`, rồi nhấn **Enter** hoặc nút **Tìm kiếm / Search**; việc gõ chữ chưa thực hiện tìm kiếm. Chọn loại nội dung và trạng thái chờ duyệt nếu cần. Nếu chưa thấy bản ghi, quay lại Employee → **My Submissions** → mở đúng `DEMO29`, kiểm tra đã bấm **Gửi duyệt → Xác nhận** và trạng thái là `pending`. Lưu bản nháp hoặc liên kết vào nhiệm vụ chưa phải gửi duyệt. Sau đó trở lại Leader và nhấn Enter/Tìm kiếm lần nữa để nạp lại kết quả.
4. Bấm **Review / Xem xét**, đối chiếu tác giả Lê Thu Hà và chiến dịch Employee QA.
5. Đọc nội dung rồi bấm **Yêu cầu sửa / Request revision**.
6. Nhập lý do:

> Bổ sung câu “Xem thông tin sản phẩm trước khi lựa chọn” để thông điệp rõ ràng hơn. Giữ phần điều kiện áp dụng và không thêm cam kết tuyệt đối.

7. Bấm **Xác nhận / Confirm**.

**Phải thấy:** đúng đề xuất chuyển sang `revision_requested` và có lý do đã nhập. Nếu xuất hiện lỗi quyền hoặc lỗi phiên bản, không chuyển sang một tài khoản quản trị để lách; mở lại bản ghi và kiểm tra phiên đang dùng.

**Nói:**

> “Leader kiểm tra nội dung của Team được giao. Ở đây em yêu cầu sửa có lý do, thay vì phê duyệt ngay. Nhân viên nhận được phản hồi để biết chính xác cần thay đổi gì.”

## 8. Employee nhận phản hồi, sửa và gửi lại — 2 phút

**Quay lại phiên Employee.**

**Làm:**

1. Mở **Notifications / Thông báo**, làm mới nếu cần.
2. Mở thông báo yêu cầu sửa liên quan đúng đề xuất `DEMO29` → **Open proposal / Mở đề xuất**. Nếu không tìm được thông báo, vào **My Submissions** tìm tên đề xuất; không cần chờ để tiếp tục.
3. Đọc khung **Lý do yêu cầu sửa / Reason for requested changes** ngay dưới trạng thái đề xuất. Khung hiển thị lời nhắn, người yêu cầu và thời gian nếu có trong lịch sử đã lưu; không cần mở Audit history. Nút lịch sử vẫn dùng để xem các phiên bản trước.
4. Bấm **Sửa nội dung / Edit copy**.
5. Thêm vào Body câu: **Xem thông tin sản phẩm trước khi lựa chọn.** Giữ nguyên phần điều kiện áp dụng.
6. Bấm **Lưu thay đổi / Save changes**.
7. Mở **Audit history / Lịch sử** để xem phiên bản, người thực hiện và lý do của lần yêu cầu sửa.
8. Bấm **Gửi duyệt / Submit for review** → **Xác nhận / Confirm**.

**Phải thấy:** nội dung mới được lưu, có lịch sử thay đổi và đề xuất quay lại `pending`. Không học thuộc một số version cố định: mỗi lần lưu hoặc chuyển trạng thái có thể tăng version.

**Nói:**

> “Nội dung sau khi sửa vẫn là cùng một đề xuất. Hệ thống giữ lịch sử phiên bản và phản hồi, giúp người duyệt đối chiếu quá trình xử lý.”

## 9. Leader duyệt; Employee xác nhận kết quả — 2 phút

**Ở Leader:**

1. Vào lại **Approvals**, làm mới và tìm `DEMO29`.
2. Mở đúng bản ghi, kiểm tra đã có câu vừa yêu cầu.
3. Bấm **Duyệt / Approve** → **Xác nhận / Confirm**.
4. Kiểm tra trạng thái `approved`.

**Ở Employee:**

1. Mở lại đề xuất từ **My Submissions**, làm mới nếu cần.
2. Cho thầy xem trạng thái `approved` và nội dung cuối.
3. Vào **My Tasks** → **Nhiệm vụ 1** → chuyển sang **Completed / Hoàn thành** → **Lưu nhiệm vụ**.
4. Mở lại nhiệm vụ, kiểm tra trạng thái hoàn thành và liên kết đề xuất vẫn đúng.

**Nói:**

> “Leader đã duyệt sản phẩm công việc; nhân viên cập nhật nhiệm vụ hoàn thành. Hai trạng thái này được quản lý riêng. Phê duyệt ở đây là chấp thuận nội bộ, chưa tự chạy quảng cáo trên Meta, Google hay TikTok.”

## 10. Marketing Manager kiểm tra doanh nghiệp và nhật ký — 2 phút

**Chuyển sang phiên Marketing Manager.**

**Làm:**

1. Kiểm tra người dùng **Nguyễn Minh Anh — GreenStep** và đúng workspace.
2. Vào **Workspace Members**. Chỉ ra Team **Nội dung & Sáng tạo**, Leader và Employee tương ứng. Không tạo lời mời, đổi role hoặc xóa nhân sự trong kịch bản chính.
3. Vào **Audit Log** → chọn lọc nhanh **Nội dung** (`ad_contents`).
4. Để **Tất cả hành động**, không chọn riêng `approve` vì một số sự kiện từ trigger được ghi bằng `insert` hoặc `update`.
5. Làm mới. Đối chiếu **ID bản ghi** với ID đề xuất đã ghi ở bước 5. Khi cần, bấm **Xem** để xem ID đầy đủ. Màn hình hiện ID actor; dùng tên/actor ở lịch sử đề xuất để đối chiếu, không khẳng định cột ID là tên nhân sự.
6. Chỉ vào thời điểm, hành động, tên bảng và ID người thực hiện.

**Phải thấy:** có sự kiện đúng bản ghi, trong đúng workspace. Nhật ký không nhất thiết hiển thị nguyên văn từng nút “yêu cầu sửa/gửi lại”; dùng **lịch sử đề xuất** ở bước 8 để trình bày chi tiết nghiệp vụ.

**Nói:**

> “Marketing Manager quản trị nhân sự và giám sát hoạt động trong doanh nghiệp. Nhật ký hỗ trợ truy vết ai đã tác động đến bản ghi nào; lịch sử đề xuất cho biết nội dung và quyết định ở từng phiên bản.”

## 11. Leader xem hiệu suất — phần bổ sung 1–2 phút

Chỉ thực hiện nếu còn thời gian. Quay lại phiên Leader → **Overview**, rồi **Performance & Insights**.

1. Chọn chiến dịch **DEMO-LEADER-GREENSTEP-20261127 — Eco đa kênh**, không chọn chiến dịch Employee QA vừa dùng: chiến dịch Employee QA chưa có dữ liệu hiệu suất.
2. Mở bộ lọc chiến dịch/ngày. Nếu màn hình cho chọn ngày tùy chỉnh, đặt **29/10/2026–27/11/2026** để bao phủ tập dữ liệu minh họa đã nạp. Nếu chỉ dùng nút 7/14/30 ngày, đọc đúng khoảng ngày đang hiện; ngày hiện tại thay đổi thì tập dữ liệu cũng thay đổi.
3. Ở biểu đồ so sánh kênh, chọn **CPA** hoặc **ROAS**, đổi **7 → 14 → 30 ngày** và trỏ vào một cột để đọc giá trị nếu màn hình đang có tooltip.
4. Giải thích giá trị theo đơn vị đang hiển thị: CPA là chi phí trên một chuyển đổi; ROAS là doanh thu chia chi phí quảng cáo. Không đọc ROAS như phần trăm.

**Nói:**

> “Leader theo dõi hiệu suất trong phạm vi Team được giao. Các quan sát này là dữ liệu mô phỏng đã lưu thật để kiểm thử biểu đồ và phép tổng hợp. Một chiến dịch mới chưa có quan sát sẽ không tự có số liệu quảng cáo.”

Không giới thiệu projected ROAS, đề xuất AI hay quota Copilot là kết quả đã chạy nếu màn hình báo chưa cấu hình. Không tạo hoặc duyệt phân bổ ngân sách ngẫu hứng trong đoạn này: đó là một quy trình khác cần diễn tập riêng.

## 12. System Admin — phần bổ sung có điều kiện

Kịch bản chính đã thể hiện luồng doanh nghiệp bằng ba tài khoản đã có bằng chứng GreenStep. Tài khoản System Admin chưa được đăng nhập và kiểm chứng lại trong lượt soạn tài liệu này.

Nếu muốn trình bày đủ bốn role bằng giao diện, tối nay mở **một phiên trình duyệt thứ tư**, dùng tài khoản System Admin trong ghi chú tài khoản riêng đã được cấp trước đó. Chỉ đưa phần này vào demo sau khi đăng nhập thành công và thấy danh bạ doanh nghiệp thực tế.

**Thao tác đọc:** mở danh bạ doanh nghiệp → tìm GreenStep → chỉ vào tên, trạng thái hoạt động và số lượng thành viên nếu có. Không tạo/xóa doanh nghiệp, gửi email mời, cấp quyền hoặc chuyển Inactive trong buổi demo: Inactive có thể khóa chính tenant đang trình bày.

**Nói:**

> “System Admin quản trị nền tảng và có thể quản lý nhiều doanh nghiệp. Quyền này không đồng nghĩa được xem dữ liệu cá nhân và nội dung nghiệp vụ bảo mật của mọi doanh nghiệp. Marketing Manager mới là người quản trị hoạt động trong GreenStep.”

Nếu chưa chuẩn bị được tài khoản, dùng bảng vai trò dưới đây để giải thích kiến trúc. Nói rõ đây là phần mô tả quyền; không coi đó là bằng chứng kiểm thử trực tiếp System Admin.

| Vai trò | Giá trị thể hiện trong câu chuyện |
| --- | --- |
| Employee | Nhận nhiệm vụ, soạn nội dung, sửa theo phản hồi và gửi duyệt |
| Leader | Điều phối công việc và duyệt nội dung trong các Team được phân công |
| Marketing Manager | Quản trị nhân sự và giám sát nghiệp vụ trong doanh nghiệp |
| System Admin | Quản trị danh bạ/trạng thái doanh nghiệp ở cấp nền tảng theo phạm vi được phép |

## 13. Lời kết — 30 giây

> “Qua cùng một đề xuất, em đã minh họa được nhân viên nhận việc và tạo nội dung, Leader phản hồi rồi phê duyệt, Marketing Manager giám sát bằng nhật ký. Kết quả được mở lại ở các phiên đăng nhập khác nhau. Mỗi vai trò có phạm vi thao tác riêng và hệ thống giữ dấu vết thay đổi.”

Giữ màn hình cuối ở đề xuất đã duyệt hoặc lịch sử của nó, thay vì kết thúc bằng một trang danh sách không liên quan.

## 14. Câu hỏi thầy có thể hỏi

**“Có thực sự lưu database hay chỉ thay đổi giao diện?”**

> “Em mở lại cùng ID ở Employee và Leader, sau đó đối chiếu lịch sử và nhật ký của Marketing Manager. Có thể tải lại trang sau khi lưu để kiểm tra dữ liệu được đọc lại từ server.”

**“Employee có tự cấp quyền hoặc duyệt bài được không?”**

> “Quyền được kiểm tra ở backend/RPC và RLS theo người dùng, workspace, Team và nghiệp vụ, không chỉ bằng việc ẩn nút. Kiểm thử hosted ngày 28/11 đã ghi nhận Employee tự duyệt bị 403 và trạng thái không đổi.”

Không mở DevTools sửa metadata hoặc thử tấn công tùy hứng khi demo; nếu cần bằng chứng, mở [báo cáo kiểm thử](../audits/2026-11-28/employee-remediation-report.md#authorization-verification).

**“Đăng ký xong có tự vào công ty không?”**

> “Xác thực email chỉ xác thực danh tính. Việc vào công ty cần luồng lời mời hoặc yêu cầu gia nhập được người có thẩm quyền duyệt và gán phạm vi làm việc. Không tự cấp quyền quản lý từ trang đăng ký.”

Luồng đăng ký/SMTP không nằm trong bài diễn thử này; dùng tài khoản đã chuẩn bị, không hứa email đến ngay trong lúc trình bày.

**“Mật khẩu lưu ở đâu?”**

> “Supabase Auth quản lý xác thực và lưu mật khẩu dưới dạng hash. Ứng dụng không đọc lại mật khẩu gốc; quên mật khẩu thì dùng quy trình đặt lại mật khẩu.”

**“Django làm gì nếu đã có Supabase?”**

> “Supabase cung cấp Auth, PostgreSQL và RLS. Django cung cấp các API và điều phối nghiệp vụ của ứng dụng; các luồng đã triển khai chuyển tiếp danh tính người dùng để kiểm tra phạm vi dữ liệu.”

**“Phần AI nào đang chạy?”**

> “Ở luồng vừa trình bày, em soạn thủ công hoặc dùng mẫu từ chiến lược đã duyệt. Brand Safety là bộ quy tắc nội bộ. Em không giới thiệu thao tác đó là sinh nội dung bằng AI. Những provider chưa cấu hình được hiển thị đúng trạng thái.”

**“Duyệt xong đã lên quảng cáo chưa?”**

> “Chưa. Đây là bước phê duyệt nội bộ. Việc phát hành lên nền tảng quảng cáo là tác vụ riêng và cần kết nối được cấu hình.”

**“Sao Leader và Employee có tổng số khác nhau?”**

> “Các số liệu có phạm vi khác nhau. Employee thấy công việc và đề xuất của mình; Leader thấy phần được phép trong Team, không bao gồm bản nháp riêng của tác giả khác. Cần so sánh cùng phạm vi và cùng bộ lọc.”

## 15. Khi có sự cố

| Hiện tượng | Cách xử lý ngay |
| --- | --- |
| Không mở được localhost | Kiểm tra hai cửa sổ server và cổng thực tế. Không bấm run liên tục để sinh nhiều tiến trình. |
| Mất phiên / 401 | Đăng nhập lại tài khoản có sẵn trong đúng hồ sơ trình duyệt. Không đăng ký lại và không đổi mật khẩu để thử. |
| Đăng nhập Leader làm Employee đổi giao diện | Hai cửa sổ dùng chung phiên trình duyệt. Chuyển sang hồ sơ hoặc trình duyệt tách biệt. |
| Không thấy `DEMO29` | Kiểm tra đúng workspace, tác giả, bộ lọc và trạng thái; xác nhận bước lưu/gửi trước đã thành công; sau đó làm mới. |
| Leader không thấy bản nháp của Employee | Bản nháp riêng chưa gửi không phải hàng chờ duyệt. Employee cần gửi duyệt trước. |
| Bị báo phiên bản thay đổi | Mở lại bản ghi để đọc version mới; không nhấn xác nhận nhiều lần trên hộp thoại cũ. |
| Brand Safety cảnh báo | Đọc finding, sửa theo quy tắc cấu hình hiện tại rồi kiểm tra lại. Cảnh báo không phải lỗi lưu database. |
| Thông báo chưa xuất hiện | Làm mới; dùng My Submissions tìm cùng đề xuất để tiếp tục. Không khẳng định hệ thống push tức thì nếu chưa kiểm chứng. |
| Biểu đồ không có số | Chọn chiến dịch Eco đa kênh có dữ liệu và khoảng ngày chứa dữ liệu tháng 10–11/2026. |
| API lỗi / mạng chậm / Supabase không phản hồi | Dừng mutation, chờ và đọc thông báo. Kiểm tra My Submissions trước khi bấm lưu lại để tránh tạo trùng. Nếu chưa phục hồi, chuyển sang bằng chứng lưu từ lần kiểm thử; nói rõ đang xem bằng chứng trước đó. |
| Mở email xác nhận bằng điện thoại không vào được localhost | Localhost trên điện thoại chỉ chính điện thoại. Buổi demo này dùng tài khoản có sẵn trên máy tính, không dùng luồng email trên điện thoại. |

### Bản rút gọn 5–7 phút

Nếu thầy giới hạn thời gian: bỏ đoạn yêu cầu sửa và phần hiệu suất. Employee mở nhiệm vụ → tạo nội dung/lưu nháp → gửi duyệt → Leader duyệt → Employee mở lại approved và hoàn thành task → Marketing Manager mở nhật ký. Nếu muốn dùng bản nháp sẵn, kiểm tra trạng thái và tác giả trước rồi gửi đúng bản đó; không giả vờ đó là nội dung vừa tạo.

Nếu mất mạng hoàn toàn, sử dụng [ảnh chụp live](../audits/2026-11-28/screenshots/) và [báo cáo ngày 28/11](../audits/2026-11-28/employee-remediation-report.md). Giải thích đây là bằng chứng từ lần kiểm thử trước, không phải một lần thao tác trực tiếp vừa thành công.

## 16. Checklist diễn tập

### Tối 28/11

- [ ] Chạy dự án và đăng nhập thành công cả ba vai trò trong ba phiên riêng.
- [ ] Kiểm tra đúng workspace, Team và Nhiệm vụ 1; xác nhận các nút sửa/gửi/duyệt đang hiển thị theo quyền.
- [ ] Chạy trọn luồng với đề xuất tên `REHEARSAL28 — ...`, kể cả mở lại dữ liệu sau lưu.
- [ ] Xác nhận Leader thấy bản đã gửi, Employee nhận được lý do và có thể sửa/gửi lại.
- [ ] Xác nhận Marketing Manager tìm được nhật ký đúng ID bản ghi.
- [ ] Kiểm tra chiến dịch hiệu suất và khoảng ngày; bỏ phần nào chưa diễn tập thành công.
- [ ] Nếu trình bày System Admin, đăng nhập và kiểm tra các màn hình đọc trước.
- [ ] Giữ riêng tài liệu mật khẩu, tắt thông báo cá nhân và đóng các trang chứa key.

### Trước giờ demo

- [ ] Kiểm tra internet, frontend và backend; đăng nhập lại nếu phiên hết hạn.
- [ ] Dùng tên đề xuất mới `DEMO29 — ...`; để sẵn đoạn nội dung mẫu và lý do yêu cầu sửa trong ghi chú.
- [ ] Đưa Nhiệm vụ 1 về trạng thái phù hợp trước khi bắt đầu; giữ liên kết cũ cho đến khi đề xuất mới được tạo thành công.
- [ ] Sắp xếp ba cửa sổ theo thứ tự Employee → Leader → Marketing Manager.
- [ ] Mở [trang nhắc nhanh](2026-11-29-demo-cheat-sheet.md) ở màn hình riêng.
- [ ] Không pull code, reset DB, chạy lại seed hoặc cài thêm thư viện ngay trước buổi trình bày.

## Nguồn đối chiếu

- [Kiểm thử và giới hạn của Employee](../audits/2026-11-28/employee-remediation-report.md).
- [Danh sách ID dữ liệu demo đã tạo](../audits/2026-11-28/employee-hosted-seed.json).
- [Bằng chứng bản nháp tạo qua giao diện và đọc lại](../audits/2026-11-28/employee-ui-create-readback.json).
- Các nút và trạng thái đối chiếu với `EmployeeTasks`, `WorkflowComposer`, `LeaderProposalReview`, `LeaderApprovalQueue`, `LiveAuditLog` và từ điển EN/VI hiện tại.
