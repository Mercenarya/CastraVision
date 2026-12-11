# KẾT QUẢ PHÂN TÍCH VÀ HƯỚNG DẪN CHẠY KỊCH BẢN DEMO CASTRAVISION
**Kịch bản: GREENSTEP DEMO (SUPABASE HOSTED)**  
**Tài liệu tham chiếu gốc:** `docs/CASTRAVISION_KICHBAN.docx`  
**Môi trường thực thi:** Supabase Hosted (`oviqgptccjjdaaqxabwv`) & Local Stack (Django Backend 8000 + Vite Frontend 5173)  
**Thời gian cập nhật:** 23/11/2026

---

## I. TỔNG QUAN KỊCH BẢN & MỤC TIÊU DEMO

Kịch bản **GreenStep Demo** được xây dựng để kiểm chứng và trình diễn toàn diện năng lực của nền tảng **CastraVision**:
1. **Kiểm soát phân quyền chặt chẽ (RBAC / RLS / RPC):** Tách biệt ranh giới thẩm quyền giữa 4 vai trò: *System Admin* (Platform-level), *Marketing Manager* (Company-level), *Leader* (Team/Squad-level), và *Employee* (Task/Execution-level).
2. **Quy trình phối hợp khép kín (Collaboration Loop):** Giao việc $\rightarrow$ Soạn thảo nội dung $\rightarrow$ Kiểm tra an toàn thương hiệu (Brand Safety) $\rightarrow$ Gửi duyệt $\rightarrow$ Phản hồi/Yêu cầu chỉnh sửa $\rightarrow$ Duyệt đề xuất.
3. **Cơ chế An toàn Thương hiệu Nội bộ (Brand Safety Rules):** Rà soát từ cấm, cụm từ bắt buộc, cảnh báo cam kết quá mức ngay trên bộ nhớ (in-memory) theo cấu hình doanh nghiệp mà không phụ thuộc AI trả phí.
4. **Bảo mật đa khách thuê (Tenant Isolation):** Đảm bảo System Admin quản trị doanh nghiệp nhưng tuyệt đối không xâm phạm nội dung chiến dịch nội bộ của doanh nghiệp.

### Bảng Thông Tin Doanh Nghiệp & Tài Khoản Demo

| Vai trò | Email đăng nhập | Mật khẩu | Phạm vi thẩm quyền chính |
| :--- | :--- | :--- | :--- |
| **System Admin** | `tritran0932523321@gmail.com` | *(Tài khoản Admin đã cấp)* | Quản trị nền tảng SaaS, tạo/khóa công ty, mời Marketing Manager, theo dõi trạng thái Active/Suspended. |
| **Marketing Manager** | `greenstep.manager.20261121@castravision.test` | `nB9JCznwpOFqDFOI3Sor5DOciJJ25QaA1!` | Quản lý toàn doanh nghiệp, duyệt/mời nhân sự, phân chia Team, cấu hình bộ quy tắc Brand Safety chung. |
| **Team Leader** | `greenstep.leader.20261121@castravision.test` | `dpsX68YGi_zzZrFzwDos-LKqlrgNUgaA1!` | Điều phối chiến dịch thuộc Team, giao nhiệm vụ, xét duyệt/phản hồi các đề xuất nội dung của nhân viên. |
| **Employee** | `greenstep.employee.20261121@castravision.test` | `2IcO9gR1Pzcd-udCVk1UPGVe_yewZwaA1!` | Nhận nhiệm vụ được giao, soạn nội dung, chạy kiểm tra Brand Safety, gửi duyệt nội dung cho Leader. |

*Thông tin định danh hệ thống:*
- **Doanh nghiệp:** GreenStep Việt Nam — Demo
- **Workspace ID:** `42f901f0-39d5-443b-a951-a10f55e9cddc`
- **Team phụ trách:** Team Nội dung & Sáng tạo (`6bfd2764-f0e9-4195-8fcd-6f8b63959308`)
- **Chiến dịch thử nghiệm:** Ra mắt giày GreenStep Eco — Demo (`27d8154d-3271-4abb-b508-68e8b689fa41`)

---

## II. HƯỚNG DẪN KHỞI ĐỘNG HỆ THỐNG TRƯỚC KHI DEMO

### 1. Khởi động nhanh bằng script tích hợp
Tại thư mục gốc dự án, mở terminal chạy:
```cmd
.\scripts\run.bat
```
Script sẽ tự động:
- Kiểm tra môi trường ảo Python (`.venv`) và các thư viện cần thiết (`requirements.txt`).
- Kiểm tra và cài đặt thư viện frontend (`CastraView`).
- Chạy migrate database Supabase.
- Khởi động đồng thời:
  - Backend: `http://localhost:8000/`
  - Frontend: `http://localhost:5173/`

### 2. Khởi động thủ công (nếu chạy 2 terminal riêng)
- **Terminal 1 (Backend Django):**
  ```powershell
  python manage.py runserver 0.0.0.0:8000
  ```
- **Terminal 2 (Frontend React/Vite):**
  ```powershell
  cd CastraView
  npm run dev
  ```

---

## III. KỊCH BẢN THAO TÁC & LỜI TRÌNH BÀY CHI TIẾT (4 PHÂN CẢNH)

### PHÂN CẢNH 1: NHÂN VIÊN (EMPLOYEE) — THỰC THI & BRAND SAFETY
*Mục tiêu: Thể hiện tính minh bạch của công việc được giao, khả năng liên kết dữ liệu mượt mà, và tính năng Brand Safety bảo vệ thương hiệu.*

1. **Đăng nhập:**
   - Email: `greenstep.employee.20261121@castravision.test`
   - Mật khẩu: `2IcO9gR1Pzcd-udCVk1UPGVe_yewZwaA1!`
2. **Xem tổng quan công việc:**
   - Mở màn hình **Overview** hoặc **My Tasks**.
   - *Lời trình bày:* *"Nhân viên nhìn thấy công việc được giao trong phạm vi doanh nghiệp và Team của mình."*
3. **Mở nhiệm vụ cụ thể:**
   - Chọn nhiệm vụ **"Soạn nội dung GreenStep Eco"**.
   - *Lời trình bày:* *"Nhiệm vụ có đầy đủ thông tin: người giao việc (Leader), chiến dịch liên quan, thời hạn hoàn thành (deadline) và trạng thái thực hiện."*
4. **Mở đề xuất bản nháp liên kết:**
   - Bấm vào đề xuất bản nháp được liên kết trực tiếp trong nhiệm vụ.
   - *Lời trình bày:* *"Nhân viên có thể đi từ nhiệm vụ đến đúng nội dung đang làm, thay vì phải tìm lại ở một màn hình khác."*
5. **Chỉnh sửa & Kiểm tra lưu trữ Supabase:**
   - Chỉnh sửa tiêu đề hoặc nội dung bản nháp, sau đó bấm **Lưu nháp**.
   - Tải lại trang (F5) hoặc mở lại bản nháp để chứng minh dữ liệu đã được lưu trữ thực sự trên Supabase Hosted.
   - *Lời trình bày:* *"Lưu nháp giúp nhân viên tiếp tục chỉnh sửa trước khi gửi duyệt. Dữ liệu được lưu trữ trên Supabase."*
6. **Thử nghiệm tính năng Brand Safety (Rà soát vi phạm):**
   - Tạm thời nhập một câu chứa cam kết tuyệt đối:
     > `"Guaranteed results — hiệu quả được bảo đảm."`
   - Bấm nút **Kiểm tra nội dung**. Hệ thống sẽ phát hiện và hiển thị cảnh báo vi phạm quy tắc.
   - *Lời trình bày:* *"Hệ thống dùng bộ quy tắc nội bộ do doanh nghiệp cấu hình để cảnh báo nội dung cần xem lại. Ví dụ ở đây là cam kết tuyệt đối hoặc thiếu cụm từ bắt buộc. Kết quả này hỗ trợ rà soát, không phải kết luận tuân thủ pháp lý."*
7. **Khắc phục nội dung & Kiểm tra lại:**
   - Sửa lại nội dung, xóa bỏ cụm từ cam kết tuyệt đối và bổ sung cụm:
     > `"Điều kiện áp dụng"`
   - Bấm **Kiểm tra nội dung** lần nữa. Kết quả hiển thị hợp lệ (no findings).
   - *Lời trình bày:* *"Khi nội dung thay đổi, kết quả kiểm tra cũ không còn được sử dụng. Nhân viên cần chạy lại kiểm tra cho phiên bản mới."*
8. **Gửi duyệt đề xuất:**
   - Bấm nút **Gửi duyệt**. Đề xuất chuyển trạng thái sang `Pending Review` (Chờ duyệt).
   - *Lời trình bày:* *"Sau khi hoàn thành bản soạn, nhân viên gửi đề xuất. Đề xuất chuyển sang trạng thái chờ duyệt; nhân viên không có quyền tự phê duyệt nội dung của mình."*
   - Cập nhật trạng thái nhiệm vụ (nếu cần) và giải thích: *"Trạng thái nhiệm vụ và trạng thái phê duyệt là hai việc riêng biệt. Hoàn thành nhiệm vụ không đồng nghĩa nội dung đã được duyệt."*

---

### PHÂN CẢNH 2: TRƯỞNG NHÓM (LEADER) — ĐIỀU PHỐI & PHÊ DUYỆT
*Mục tiêu: Trình diễn vai trò điều phối chiến dịch theo Team, theo dõi tiến độ và vòng lặp phản hồi/duyệt nội dung.*

1. **Đăng nhập:**
   - Đăng xuất tài khoản Employee, đăng nhập:
   - Email: `greenstep.leader.20261121@castravision.test`
   - Mật khẩu: `dpsX68YGi_zzZrFzwDos-LKqlrgNUgaA1!`
2. **Theo dõi chiến dịch:**
   - Vào mục **Campaigns**, chọn chiến dịch **"Ra mắt giày GreenStep Eco — Demo"**.
   - *Lời trình bày:* *"Leader điều phối chiến dịch trong các Team được phân công."*
3. **Kiểm tra tiến độ nhiệm vụ:**
   - Mở nhiệm vụ của Employee vừa thực hiện để theo dõi tiến độ và xem liên kết đề xuất.
   - *Lời trình bày:* *"Leader theo dõi ai đang làm, tiến độ đến đâu và đề xuất nào được liên kết."*
4. **Xem xét đề xuất chờ duyệt:**
   - Vào mục **Approvals**, chọn đề xuất nhân viên vừa gửi lên.
   - *Lời trình bày:* *"Nội dung Employee gửi lên xuất hiện trong phạm vi xét duyệt của Leader."*
5. **Yêu cầu chỉnh sửa (Request Revision):**
   - Bấm **Yêu cầu chỉnh sửa** và nhập phản hồi cụ thể:
     > `"Điều chỉnh tiêu đề để làm rõ lợi ích sử dụng hằng ngày; tránh các cam kết chưa có căn cứ."`
   - *Lời trình bày:* *"Leader có thể phản hồi cụ thể để nhân viên biết cần sửa điều gì."*
6. **Vòng lặp chỉnh sửa & Phê duyệt cuối cùng:**
   - *(Tùy chọn minh họa)* Chuyển nhanh lại Employee để sửa, gửi lại; sau đó Leader duyệt nội dung (`Approve`).
   - *Lời trình bày:* *"Đây là vòng phối hợp chính: nhân viên thực hiện, Leader phản hồi, nhân viên chỉnh sửa rồi gửi lại. Các lần thay đổi và quyết định được ghi nhận để có thể đối chiếu."*
   - *Lưu ý quan trọng:* **Tuyệt đối không nói** *"duyệt xong quảng cáo tự chạy lên Meta hay Google"*, vì đây là quy trình phê duyệt nội bộ của doanh nghiệp.

---

### PHÂN CẢNH 3: MARKETING MANAGER — QUẢN TRỊ DOANH NGHIỆP & BRAND SAFETY
*Mục tiêu: Khẳng định vai trò quản trị bao quát toàn doanh nghiệp, quản lý nhân sự, phân bổ Team và thiết lập chuẩn mực an toàn.*

1. **Đăng nhập:**
   - Email: `greenstep.manager.20261121@castravision.test`
   - Mật khẩu: `nB9JCznwpOFqDFOI3Sor5DOciJJ25QaA1!`
   - *Lời mở đầu:* *"Nếu Employee thực hiện và Leader điều phối Team, thì Marketing Manager tổ chức hoạt động marketing ở cấp doanh nghiệp."*
2. **Quản trị thành viên (Workspace Members):**
   - Vào mục **Members**: Xem danh sách nhân sự doanh nghiệp, cơ chế mời và xét duyệt.
   - *Lời trình bày:* *"Marketing Manager tiếp nhận, mời hoặc xét duyệt nhân sự gia nhập doanh nghiệp."*
3. **Phân bổ cấu trúc Team:**
   - Vào mục **Team Nội dung & Sáng tạo**: Thấy rõ sự phân bổ nhân sự (Leader và Employee) vào đúng Team chuyên trách.
   - *Lời trình bày:* *"Nhân sự được phân Team trước khi tham gia công việc thuộc Team đó."*
4. **Chiến dịch và nhiệm vụ toàn công ty:**
   - Xem tổng quan chiến dịch GreenStep và các nhiệm vụ đang chạy.
   - *Lời trình bày:* *"Marketing Manager có phạm vi quản lý toàn doanh nghiệp, còn Leader làm việc trong phạm vi Team được giao."*
5. **Cấu hình bộ quy tắc Brand Safety:**
   - Mở **Settings** $\rightarrow$ **Hồ sơ doanh nghiệp** $\rightarrow$ Cuộn xuống mục **Brand Safety Rules**.
   - Trình bày danh sách cụm từ cấm, cụm từ bắt buộc, các cảnh báo cam kết tùy chọn.
   - *Lời trình bày:* *"Các quy tắc nhân viên vừa sử dụng được cấu hình tại đây và lưu dùng chung theo doanh nghiệp."*
6. **Nhấn mạnh luồng gia nhập bảo mật:**
   - *Lời trình bày:* *"Xác thực email chỉ xác nhận tài khoản. Người dùng vẫn cần được tiếp nhận vào doanh nghiệp và phân quyền phù hợp trước khi truy cập công việc."*

---

### PHÂN CẢNH 4: SYSTEM ADMIN — QUẢN TRỊ NỀN TẢNG & TENANT ISOLATION
*Mục tiêu: Làm nổi bật tính năng Multi-tenant SaaS và cơ chế bảo mật cách ly dữ liệu giữa các doanh nghiệp.*

1. **Đăng nhập:**
   - Email: `tritran0932523321@gmail.com`
   - *Lời trình bày:* *"System Admin quản lý các doanh nghiệp sử dụng nền tảng: tạo doanh nghiệp, mời Marketing Manager và theo dõi trạng thái quản trị tổng hợp. Vai trò này không mặc nhiên được đọc hồ sơ nội bộ hay nội dung chiến dịch của doanh nghiệp."*
2. **Quản lý danh sách doanh nghiệp:**
   - Mở màn hình **Platform Overview** / **Company Management**.
   - Định vị doanh nghiệp **GreenStep Việt Nam — Demo** đang ở trạng thái **Active**.
3. **Bảo mật Tenant Isolation (Điểm nhấn kiến trúc):**
   - Trình bày thông tin tổng hợp ở cấp độ nền tảng (số lượng workspace, ngày tạo, trạng thái tài khoản).
   - Chứng minh System Admin không có quyền truy cập vào danh sách bài viết, chiến dịch hay hồ sơ chi tiêu riêng tư của GreenStep.

---

## IV. BẢNG TỔNG KẾT NHỮNG ĐIỀU NÊN VÀ TRÁNH KHI THUYẾT TRÌNH

| Nội dung | NÊN nói (Khuyến nghị chuẩn) | TRÁNH nói (Dễ gây hiểu nhầm) |
| :--- | :--- | :--- |
| **Phê duyệt nội dung** | *"Phê duyệt nội dung chuyển trạng thái đề xuất sang Đã duyệt trong quy trình nội bộ của doanh nghiệp."* | ❌ *"Duyệt xong hệ thống tự động đẩy quảng cáo lên chạy trên Meta/Google."* |
| **Brand Safety** | *"Hệ thống sử dụng bộ quy tắc nội bộ (từ khóa cấm, cam kết quá mức, cụm từ bắt buộc) do doanh nghiệp cấu hình để hỗ trợ rà soát nhanh."* | ❌ *"Hệ thống dùng AI pháp lý chứng nhận 100% tuân thủ luật quảng cáo."* |
| **Trạng thái nhiệm vụ** | *"Trạng thái hoàn thành nhiệm vụ và trạng thái duyệt nội dung là hai quy trình độc lập."* | ❌ *"Nhiệm vụ xong tức là bài viết đã được duyệt xong."* |
| **System Admin** | *"System Admin quản trị nền tảng SaaS, đảm bảo Tenant Isolation không xâm phạm dữ liệu nội bộ doanh nghiệp."* | ❌ *"System Admin có thể vào xem và sửa bài viết của bất kỳ công ty nào."* |
| **Đăng ký tài khoản** | *"Đăng ký và xác thực email chỉ tạo danh tính; người dùng phải được mời và duyệt vào Workspace mới có quyền làm việc."* | ❌ *"Ai đăng ký xong cũng tự động vào được công ty."* |

---

## V. KẾT QUẢ KIỂM TRA HỆ THỐNG TRƯỚC DEMO
- **Lint:** `Found 0 errors` (kiểm tra bằng oxlint).
- **Build:** `✓ built in 1.42s` (biên dịch Vite production đạt chuẩn).
- **Trạng thái Git:** Sạch sẽ, không còn bất kỳ conflict marker nào.
- **Dữ liệu Hosted Supabase:** Toàn bộ 21/21 chỉ mục smoke test trên project `oviqgptccjjdaaqxabwv` đều đạt trạng thái `PASS`.

