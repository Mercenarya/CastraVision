# GreenStep — hồ sơ đối thủ công khai, 04/12/2026

## Phạm vi đã được duyệt

Người dùng yêu cầu dữ liệu công ty có thật, có nguồn công khai, lưu database và xác nhận áp dụng cho **cả hai Workspace** GreenStep. Không thay schema, tài khoản, mật khẩu, role hoặc cấu hình môi trường. Không gọi API quảng cáo hoặc gửi email.

## Nguyên nhân dữ liệu trống có thể đối chiếu

Trước khi bổ sung, catalog dữ liệu cho thấy:

| Workspace | UUID | Registry | Có hồ sơ nguồn |
|---|---|---:|---:|
| GreenStep Việt Nam | `947b469d-5355-42ed-9867-b1c4b4a4851a` | 0 | 0 |
| GreenStep Việt Nam — Demo | `42f901f0-39d5-443b-a951-a10f55e9cddc` | 6 | 3 |

Danh sách được API giới hạn theo Workspace đang chọn. Điều này giải thích được trường hợp người dùng chọn bản GreenStep không có hậu tố Demo. Chưa quan sát phiên trình duyệt gốc của người dùng để khẳng định đó là nguyên nhân duy nhất; lỗi API hoặc bộ lọc cũng phải được phân biệt nếu triệu chứng còn tồn tại.

`App.jsx` đang nối màn hình thật qua `LiveManagerCompetitors`, không dùng danh sách minh họa của trang preview cho phiên Manager thật. Backend đọc `public.competitor_insights` theo Workspace xác thực. `summary` được giải mã bằng `validate_research` / `decode_research`; hồ sơ sai cấu trúc được đánh dấu legacy thay vì coi là nghiên cứu có nguồn.

## Kết quả lưu hosted

| Workspace | Hồ sơ công khai sau lưu | Tổng registry sau lưu |
|---|---:|---:|
| GreenStep Việt Nam | 4 | 4 |
| GreenStep Việt Nam — Demo | 4 | 7 |

Tổng cộng 8 hồ sơ theo Workspace: thêm 5 dòng mới và cập nhật 3 hồ sơ đã có, không tạo bản sao trùng tên trong cùng Workspace. Ba tên đối thủ giả định cũ trong Demo được giữ nguyên, chưa xóa hoặc chuyển thành dữ liệu thật.

Nơi lưu:

- `public.competitor_insights.workspace_id`: tách phạm vi doanh nghiệp.
- `keyword`: tên thương hiệu.
- `summary`: JSON văn bản có `schemaVersion=1`, `observedOn`, `website`, `market`, `positioning`, `products`, `findings`, `opportunities`.
- Mỗi hồ sơ có 1 sản phẩm mẫu, 3 quan sát có nguồn và 1 nhận định nghiên cứu. Bốn công ty tương ứng 12 quan sát; do lưu riêng ở hai Workspace nên có 24 bản quan sát theo Workspace.
- Tác vụ được seed qua kết nối quản trị CLI theo yêu cầu người dùng. Dòng mới dùng `created_by=NULL`, không gán giả một Marketing Manager là người đã thực hiện thao tác; dòng cập nhật giữ nguyên ID, thời điểm tạo và người tạo trước đó.
- Backup trạng thái trước ghi nằm ở `before-approved-refresh.json`; không chứa credential, mật khẩu hoặc token.
- Thao tác SQL có transaction, khóa phạm vi hai Workspace theo UUID và tên, unique index chống trùng tên và postcondition so sánh đủ 8 JSON trước commit. Đọc lại sau commit được ghi vào `hosted-readback.json`.

## Công ty và nguồn đã đối chiếu

| Công ty | Sản phẩm / giá mẫu | Dữ liệu tham khảo |
|---|---|---|
| Biti's Hunter | Hunter EZ Fit HSM014700DEN, 930.000 VND gồm VAT | Thông số hãng công bố, giá và tái định vị thời trang trẻ |
| Ananas | Basas Evergreen Low Top AV00142, 580.000 VND | Canvas NE, đế cao su, size và điều kiện đổi/bảo hành do hãng công bố |
| Allbirds | Men's Cruiser Medium Grey, 105 USD | Vật liệu hãng công bố và điều kiện final sale trên website Hoa Kỳ |
| Rothy's | Ivy Sneaker ReVelvet Evergreen, 145 USD | Vật liệu hãng công bố và hướng dẫn giặt/bảo quản |

Nguồn:

1. [Biti's Hunter EZ Fit](https://bitis.com.vn/products/giay-the-thao-biti-s-hunter-nam-ez-fit-mau-den-hsm014700den).
2. [Biti's corporate](https://bitis.com.vn/pages/corporate/).
3. [Ananas AV00142](https://ananas.vn/product-detail/av00142/).
4. [Allbirds Cruiser](https://www.allbirds.com/products/mens-cruiser-medium-grey).
5. [Rothy's Ivy Sneaker](https://rothys.com/products/womens-ivy-sneaker-revelvet-evergreen).

Giá là quan sát tại lần đối chiếu 04/12/2026 từ nội dung công khai truy xuất được; không cam kết tồn kho, mọi size hoặc giá tại bước thanh toán. Không tự quy đổi USD/VND. Thông tin vật liệu là tuyên bố của hãng, chưa kiểm chứng độc lập. Các nhận định GreenStep được đặt riêng trong `opportunities`, không gắn nhãn dữ kiện thị trường.

Allbirds và Rothy's là thương hiệu tham chiếu quốc tế, không mặc định là đối thủ trực tiếp tại thị trường Việt Nam. Không nhập doanh thu, thị phần, chi phí quảng cáo, ROAS hoặc CPA không có nguồn. Nguồn báo cáo tài chính Allbirds thử truy cập trong lượt này không truy xuất được, nên không đưa số liệu tìm kiếm chưa đối chiếu vào hồ sơ.

## Kiểm chứng

- Toàn bộ 4 fixture qua validator hiện có; 8 hồ sơ đọc lại từ hosted và khớp đầy đủ JSON.
- Bản Demo được kiểm tra bằng đăng nhập Supabase Auth của Marketing Manager demo, chuyển tiếp JWT thật tới Django đang chạy và đọc Supabase Data API. Endpoint `/api/manager/competitors/` trả HTTP 200, đủ 4 hồ sơ đúng ngày và nguồn. Evidence: `demo-live-api-readback.json`.
- Bản GreenStep không hậu tố Demo có phép kiểm tra SELECT với database role `authenticated` và JWT claims giả lập của membership Admin hiện có. Đây là kiểm tra RLS visibility, không phải đăng nhập Auth thật hoặc kiểm thử trình duyệt cho tài khoản đó. SQL nằm ở `verify-original-workspace-rls.sql`.
- Hai test giao diện hiện có cho hồ sơ nguồn, lọc bằng Enter và xử lý lỗi lưu đều PASS; các test này dùng service mock, không được coi là browser E2E.
- `npm run lint`, `npm run build` thành công, còn cảnh báo sẵn có. Không sửa frontend sản phẩm/backend trong tác vụ này.

## Cách xem

Đăng nhập Marketing Manager → chọn một trong hai Workspace GreenStep → Competitor Insights → Làm mới. Xóa bộ lọc đang nhập nếu chỉ thấy một phần danh sách. Trong mỗi hồ sơ, mở “Xem 3 quan sát có nguồn” để xem chi tiết và bấm “Xem nguồn” để đối chiếu.

Đây là danh sách nghiên cứu được lưu thật và cập nhật thủ công, chưa phải dịch vụ tự động theo dõi biến động hằng ngày.

## Bổ sung theo ảnh phiên đang dùng

Ảnh người dùng gửi sau đó xác định Workspace thứ ba: **CastraVision Demo 4 Roles d45251**, UUID `484517cd-6487-4bc9-9808-390033672e49`. Workspace này có 0 đối thủ, không phải một trong hai Workspace GreenStep đã duyệt trước đó. Yêu cầu khắc phục trên ảnh được thực hiện đúng Workspace này, không đổi lựa chọn Workspace trong phiên của người dùng.

Đã tạo 4 hồ sơ qua API sản phẩm bằng JWT thật của `marketing.manager.demo@castravision.test`, kiểm tra identity và membership Marketing Manager trước khi ghi. API tự gắn người tạo thực tế; không dùng seed quản trị gán tác giả NULL ở bước bổ sung này. Sau tạo, GET `/api/manager/competitors/` trả đủ Biti's Hunter, Ananas, Allbirds và Rothy's, khớp toàn bộ nội dung fixture. Evidence: `current-demo-workspace/live-api-readback.json`; trạng thái trước ghi: `current-demo-workspace/before.json`.

Màn hình này vì vậy đã có 4 hồ sơ có nguồn và 12 quan sát. Phép kiểm chứng là Auth thật → Django đang chạy → Supabase Data API; chưa chụp lại trình duyệt của người dùng sau khi người dùng bấm Làm mới. Không cần xóa cache hoặc đăng ký lại tài khoản.
