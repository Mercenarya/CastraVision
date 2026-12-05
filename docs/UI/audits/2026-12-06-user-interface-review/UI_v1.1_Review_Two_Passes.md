# Báo cáo rà soát User Interface v1.1 — hai lượt

Ngày rà soát: 06/12/2026. Đối tượng: 07_C2SE.05_User_Interface_v1.1.docx. Giữ nguyên bản gốc.

Đã rà soát hai lượt liên tiếp: toàn bộ 51 trang PDF xuất bằng Microsoft Word, 25 hình gốc và 25 bảng đặc tả (27 bảng XML nếu tính hai bảng thông tin/lịch sử). Tổng hợp 48 điểm: 26 mức Cao, 22 mức Vừa. Đây là số nhóm vấn đề cần xử lý, không phải số lỗi phần mềm đã tái hiện.

Lượt 1: đọc nội dung, bảng, caption và kiểm tra trực quan từng ảnh gốc. Lượt 2: đọc lại và đối chiếu hình–bảng–role–workflow, kiểm tra bố cục của toàn bộ bản xuất, đối chiếu các điểm liên quan với mã frontend. Không chạy luồng nghiệp vụ trên trình duyệt hay ghi lên Supabase trong lần rà soát này.

Kết luận: chưa nên dùng tài liệu này làm bằng chứng as-built hoàn chỉnh. Vấn đề ưu tiên là ảnh sai màn/sai role, ảnh preview/placeholder được mô tả như triển khai thật, đặc tả quyền chưa nhất quán và chỉ số thiếu nguồn/công thức. Các phát hiện có điều kiện được ghi rõ để tránh coi ảnh mock là lỗi hệ thống.

Quy ước vị trí: Figure/Table là số caption trong file Word; PDF là số trang vật lý tính từ trang bìa, không phải số footer đang bị cắt. Các ảnh của tài liệu này là ảnh giao diện; không áp tiêu chí đường nối của sơ đồ ERD cho chúng.



## 1. Những việc nên sửa trước khi nộp



1. Chốt tài liệu là thiết kế dự kiến hay giao diện đã triển khai; thay hình sai/preview trước khi chỉnh câu chữ.

2. Thay ngay Figures 15, 17, 18, 19, 23, 24, 25; chụp lại Figure 2 khi phiên hợp lệ.

3. Đồng bộ role, phạm vi dữ liệu, điều kiện duyệt, import và vòng sửa nội dung.

4. Sửa công thức/nguồn chỉ số; không dùng số mô phỏng như kết quả quảng cáo thật.

5. Cập nhật revision, mục lục, footer, bảng và xuất kiểm tra lần cuối.



## 2. Phát hiện chi tiết



### UI-01 · Cao · Phạm vi loại trừ preview nhưng lại dùng preview làm bằng chứng giao diện hiện hành

**Vị trí:** §1.2, §2; Figures 7–15, 19, 24

**Bằng chứng/ảnh hưởng:** §1.2 loại /dashboard-preview; §2 khẳng định ảnh thật và đặc tả đầy đủ. Nhiều hình có DEV PREVIEW, FIGMA PREVIEW, bộ chọn fixture. DashboardPreviewPage.jsx cũng khai báo Development-Only, mock datasets và các trang Preview.

**Cách sửa:** Chọn rõ tài liệu thiết kế dự kiến hay tài liệu as-built. Nếu as-built, chụp lại route nghiệp vụ đã đăng nhập; ghi ngày, phiên bản code, role và workspace; chuyển hình preview sang phụ lục có nhãn mẫu.



### UI-02 · Vừa · Thiếu lịch sử phiên bản v1.1 và còn tên template không giải thích

**Vị trí:** Revision History; trang thông tin

**Bằng chứng/ảnh hưởng:** Tên file là v1.1, ngày báo cáo 01/12/2026; lịch sử chỉ tới v1.0 Draft 25/11. Cụm “following FFMS template” không được giải thích.

**Cách sửa:** Thêm hàng v1.1 với thay đổi thực tế và người kiểm duyệt; xác minh hoặc bỏ tên FFMS. Không tự đổi ngày cũ nếu không có bằng chứng.



### UI-03 · Cao · Chưa đủ màn hình để gọi là exhaustive

**Vị trí:** §1.1–1.2; toàn bộ danh mục

**Bằng chứng/ảnh hưởng:** Phạm vi có approved strategy references nhưng không có mục chi tiết tương ứng. Cũng thiếu đặc tả riêng My Submissions/My Proposals, Assigned Campaigns, Notifications, chi tiết công ty và các bước mời/nhận lời mời. Menu hiện trong ảnh có nhiều mục không được mô tả.

**Cách sửa:** Lập inventory toàn bộ màn hình theo role; mỗi màn ghi route, quyền, FR/US, trạng thái triển khai và hình. Tách phạm vi không làm thay vì khẳng định bao phủ toàn bộ.



### UI-04 · Vừa · Thiếu tiêu chí có thể kiểm thử và truy vết

**Vị trí:** Tất cả bảng đặc tả

**Bằng chứng/ảnh hưởng:** Các cột Type/Require/Target chủ yếu mô tả hình thức; thiếu điều kiện trước, đầu vào hợp lệ, lỗi, kết quả lưu, nơi xuất hiện và FR/US cụ thể.

**Cách sửa:** Thêm trường bắt buộc, giới hạn, trigger, thông báo lỗi, kết quả sau lưu, nguồn dữ liệu và mã test. Có thể đưa bảng truy vết ở phụ lục để tránh lặp.



### UI-05 · Cao · Thiếu trạng thái lỗi và trạng thái chuyển tiếp

**Vị trí:** Luồng xác thực, import, approval, export

**Bằng chứng/ảnh hưởng:** Không có bộ ảnh/đặc tả đầy đủ cho loading, empty, lỗi API, 403, hết phiên, mất mạng, lưu thất bại và thao tác lặp. Ảnh lỗi hết phiên ở Figure 2 không được giải thích.

**Cách sửa:** Bổ sung trạng thái theo từng luồng quan trọng; quy định giữ dữ liệu nhập khi lỗi, khóa gửi lặp, retry và phản hồi thành công. Không dùng ảnh tĩnh để kết luận chức năng chạy được.



### UI-06 · Vừa · Chưa chứng minh responsive và khả năng sử dụng bằng bàn phím

**Vị trí:** Toàn bộ hình và quy ước UI

**Bằng chứng/ảnh hưởng:** Chủ yếu ảnh desktop. Hai hình hẹp 18/23 là ảnh Dashboard sai chức năng, không kiểm chứng responsive cho các form tương ứng. Chưa có tiêu chí focus, label, lỗi đọc được hay tương phản.

**Cách sửa:** Thêm bộ kiểm tra desktop/tablet/mobile, tab order, Enter/Escape, focus modal, label và thông báo lỗi. Đây là thiếu bằng chứng, chưa phải kết luận vi phạm tiêu chuẩn.



### UI-07 · Cao · Tên role và quyền cấp role mâu thuẫn

**Vị trí:** Tables 8–9, §2.3.2–2.3.3

**Bằng chứng/ảnh hưởng:** Văn bản dùng Admin/Leader/Member; dropdown lại Admin/Manager/Member; ma trận dùng Admin/Manager/Member. Dễ nhầm System Admin nền tảng với Marketing Manager doanh nghiệp.

**Cách sửa:** Dùng thống nhất System Admin, Marketing Manager, Leader, Employee; ghi alias kỹ thuật riêng. Không mô tả Manager tự cấp System Admin/Marketing Manager tại màn phân công nếu hợp đồng quyền không cho phép.



### UI-08 · Vừa · Ảnh còn thông tin tài khoản cá nhân và công cụ kiểm thử

**Vị trí:** Figures 1–2 và các header preview

**Bằng chứng/ảnh hưởng:** Có email cá nhân, bộ chọn tài khoản demo và thanh chuyển role/fixture. Đây không phải ảnh xuất bản sạch.

**Cách sửa:** Ẩn thông tin cá nhân bằng tài khoản minh họa đã chuẩn bị, bỏ thanh dev/fixture khỏi ảnh nghiệp vụ; không trình bày chuyển role preview như cơ chế phân quyền thật.



### UI-09 · Vừa · Chưa thống nhất tìm kiếm bằng Enter

**Vị trí:** Tables 2, 4, 8, 10, 13, 25

**Bằng chứng/ảnh hưởng:** Có mô tả “dynamically”, “instant”, “real-time search” nhưng không nêu lúc áp dụng từ khóa, trái mong muốn nhập xong rồi Enter.

**Cách sửa:** Quy định gõ chỉ cập nhật ô nhập; Enter áp dụng tìm kiếm và về trang 1; giữ focus, không thay toàn bộ form bằng loading. Bộ lọc chọn có thể áp dụng ngay nếu đã thống nhất; không cần nút Search.



### UI-10 · Vừa · Bộ chọn demo không khớp số role

**Vị trí:** Figure/Table 1

**Bằng chứng/ảnh hưởng:** Hình có bốn tài khoản test gồm System Admin; Table 1 ghi ba nút Employee, Leader, Manager. Placeholder email trong bảng cũng khác hình.

**Cách sửa:** Đồng bộ số role, nhãn và placeholder; mô tả bật/tắt demo theo môi trường. Chụp riêng login/signup/magic-link nếu đều thuộc phạm vi.



### UI-11 · Cao · Ảnh Company Join đang ở phiên hết hạn

**Vị trí:** Figure/Table 2; PDF 11–12

**Bằng chứng/ảnh hưởng:** Hình hiển thị “Phiên Supabase đã hết hạn. Vui lòng đăng nhập lại”, trong khi đoạn mô tả coi là trạng thái người dùng đã xác thực bình thường.

**Cách sửa:** Chụp lại phiên hợp lệ; giữ ảnh cũ thành trường hợp lỗi riêng, mô tả nút đăng nhập lại, trạng thái lời mời/yêu cầu và việc không tự cấp quyền sau xác thực email.



### UI-12 · Vừa · Thiếu trạng thái và phạm vi danh bạ công ty

**Vị trí:** Table 2

**Bằng chứng/ảnh hưởng:** Tracker chỉ liệt kê Pending/Approved; chưa chỉ rõ rejected/cancelled, chống gửi trùng, lời mời hết hạn hay chỉ công ty đang bật nhận yêu cầu mới được tìm.

**Cách sửa:** Bổ sung đầy đủ trạng thái được API hỗ trợ, điều kiện công khai và đang hoạt động, chống gửi lặp, nhận lời mời và chọn workspace đã có quyền.



### UI-13 · Vừa · Hai dấu cộng trên nút tạo công ty

**Vị trí:** Figures 3–4

**Bằng chứng/ảnh hưởng:** Figure 3 có “+ + Register Company”; Figure 4 có “+ + Create Company”.

**Cách sửa:** Chỉ giữ một icon Plus hoặc một ký tự + rồi chụp lại. Xác nhận trên bản đang chạy để phân biệt ảnh cũ với lỗi còn tồn tại.



### UI-14 · Cao · Đánh đồng tỷ lệ công ty Active với sức khỏe hạ tầng

**Vị trí:** Figure/Table 3; Table 6

**Bằng chứng/ảnh hưởng:** Active/Total = 11/15 ≈ 73,3% là tỷ lệ doanh nghiệp được bật, không phải uptime. “All platform nodes nominal” và refresh company list không chứng minh giám sát node.

**Cách sửa:** Đổi nhãn thành tỷ lệ doanh nghiệp Active; telemetry cần nguồn, thời điểm đo, trạng thái unavailable khi chưa cấu hình. Không khẳng định hạ tầng bình thường chỉ từ danh bạ.



### UI-15 · Vừa · Cột danh bạ và quota không thống nhất

**Vị trí:** Figures/Tables 3–4

**Bằng chứng/ảnh hưởng:** Hình dùng Account Email, bảng ghi Domain. Figure 4 có Allocated Total Seats trong khi yêu cầu hiện tại chỉ hiển thị số thành viên.

**Cách sửa:** Chốt cột đúng dữ liệu thực; dùng tổng membership và giải thích khác số user duy nhất. Bỏ quota/seat allocation nếu không triển khai; không so sánh seats với headcount như hai đại lượng đồng nhất.



### UI-16 · Cao · Hình provisioning chứa mô phỏng hạ tầng dễ gây hiểu nhầm

**Vị trí:** Figure/Table 5

**Bằng chứng/ảnh hưởng:** DEV ONLY QA PREVIEW và chỉ số Simulated xuất hiện cùng Cluster Placement, partition, memory, NVMe/AES-256 và DNS chưa xác minh. Không chứng minh mỗi tenant có tài nguyên vật lý riêng.

**Cách sửa:** Thay bằng form tạo doanh nghiệp thật; mô tả cách ly theo workspace/RLS đúng kiến trúc. Chỉ giữ thông tin cluster/DNS khi có triển khai và phép đo xác nhận.



### UI-17 · Cao · Thiếu màn chi tiết và xử lý lỗi onboarding

**Vị trí:** Table 5; mục company lifecycle

**Bằng chứng/ảnh hưởng:** Tài liệu nói full lifecycle nhưng chưa mô tả màn chi tiết, khóa/mở, lý do, lời mời Manager, gửi lại/hết hạn và lỗi email. Active được viết là immediate access, bỏ qua điều kiện lời mời/membership.

**Cách sửa:** Bổ sung điều kiện quyền truy cập gồm Active và membership hợp lệ; đặc tả trùng slug/email, chuẩn hóa domain, tạo thành công nhưng gửi thư lỗi, retry an toàn và nhật ký. Domain suy từ email không chứng minh sở hữu domain.



### UI-18 · Vừa · Settings chưa đủ hành vi và dùng sai nghĩa notification

**Vị trí:** Figure/Table 6

**Bằng chứng/ảnh hưởng:** Hình có lưu/hủy hồ sơ nhưng bảng không mô tả; bảng gọi checkbox Email/System Alerts là cấu hình alerting thresholds dù không có giá trị ngưỡng.

**Cách sửa:** Thêm lưu/hủy và dữ liệu lưu; đổi target thành bật/tắt kênh thông báo. Mô tả mật khẩu hiện tại sai, xác nhận không khớp, lỗi dịch vụ và kết quả đổi thành công theo Auth thực tế.



### UI-19 · Cao · Ảnh Manager Dashboard không minh họa bảng đặc tả

**Vị trí:** Figure/Table 7

**Bằng chứng/ảnh hưởng:** Hình là Cross-Channel Campaign Overview với spend/ROAS/CPA/reach/conversions và quota AI; bảng lại ghi Total Members, Pending Approvals, Invite Member, ba approval và ba audit mới nhất.

**Cách sửa:** Chọn đúng Dashboard hiện hành rồi sửa bảng theo ảnh; nếu có hai dashboard, tách mục, route và nguồn dữ liệu. Bỏ quota/Upgrade Plan khỏi as-built khi chưa có dịch vụ tương ứng.



### UI-20 · Vừa · Đặc tả Workspace Members bỏ sót các luồng nhân sự

**Vị trí:** Figure/Table 8

**Bằng chứng/ảnh hưởng:** Ảnh preview và bảng ngắn không bao quát chờ duyệt, lời mời, team, cấu hình công khai và giao nhiệm vụ; export trên hình không được giải thích. “Verified email” cũng chưa có bằng chứng trên hình.

**Cách sửa:** Thêm ảnh/dialog từng luồng, bảo vệ tài khoản quản lý cuối cùng ở API, lỗi phân công, xác nhận thu hồi và trạng thái sau thao tác; phân biệt email hiển thị với email đã xác minh.



### UI-21 · Cao · Hình role cards không chứng minh ma trận 14 quyền

**Vị trí:** Figure/Table 9

**Bằng chứng/ảnh hưởng:** Ảnh chủ yếu hiển thị ba role cards; bảng mô tả category tabs và ma trận 14 capabilities chưa nhìn thấy trong khung chụp.

**Cách sửa:** Chụp đầy đủ ma trận hoặc ghi rõ ảnh chỉ phần tổng quan; lập danh sách capabilities với Own/Team/Workspace và điều kiện C1–C8. Kiểm tra quyền trên server, không chỉ ẩn nút.



### UI-22 · Cao · Queue thiếu đối chiếu trạng thái, cột và điều kiện phê duyệt

**Vị trí:** Figure/Table 10

**Bằng chứng/ảnh hưởng:** Hình fixture có Content/Budget, cột khác bảng (bảng có Strategy/Campaign/Channel). Tổng 6 nhưng pending 2 + approved 2 + rejected 1 = 5; có thể còn trạng thái khác chưa giải thích.

**Cách sửa:** Đồng bộ các loại/cột, định nghĩa scope và bộ lọc của từng counter; bổ sung Changes requested và điều kiện không tự duyệt, readonly sau duyệt, version conflict, yêu cầu sửa có lý do. Không gọi đây là lỗi đếm của ứng dụng khi chưa chạy dữ liệu thật.



### UI-23 · Cao · Leader bị mô tả chỉ chuyển mọi đề xuất lên Manager

**Vị trí:** Tables 18–19; workflow chung

**Bằng chứng/ảnh hưởng:** §2.4.4 và Endorse & Forward chỉ nói chuyển cấp; bỏ khả năng duyệt trong phạm vi được ủy quyền và ngưỡng thay đổi ngân sách.

**Cách sửa:** Đối chiếu chính sách C3/C5: Leader xử lý đúng phạm vi Team, đề xuất vượt ngưỡng/đổi tổng ngân sách hoặc của chính mình chuyển cấp phù hợp; mô tả Approve/Request revision/Reject khi được phép và nơi Employee xem lý do.



### UI-24 · Cao · Mức tăng ROAS +18,4% không khớp số trong hình

**Vị trí:** Figure/Table 11

**Bằng chứng/ảnh hưởng:** Hình thể hiện current 3,42× và projected 4,65×. Chênh tuyệt đối = 1,23×; tăng tương đối ≈ 35,96%, không phải +18,4% của Table 11.

**Cách sửa:** Chọn một bộ số nhất quán; ghi rõ tăng tuyệt đối hay tương đối, công thức và dữ liệu đầu vào. Dán nhãn synthetic nếu chỉ là minh họa.



### UI-25 · Cao · Chỉ số tài chính thiếu định nghĩa và nguồn

**Vị trí:** Figure 11; Figure/Table 21

**Bằng chứng/ảnh hưởng:** Projected Net Uplift 153.750 bằng 125.000 × (4,65−3,42), là chênh doanh thu ước tính nếu dùng cùng mức chi, chưa chứng minh lợi nhuận ròng. Ngân sách kế hoạch không mặc nhiên bằng spend thực tế. Table 21 mô tả ROAS như revenue và stacked bar.

**Cách sửa:** Định nghĩa ROAS = tổng revenue/tổng spend, CPA = tổng spend/tổng conversions, CTR = tổng clicks/tổng impressions. Không lấy trung bình tỷ số; không cộng chồng ROAS. Đổi Net Uplift hoặc thêm mô hình chi phí phù hợp; luôn hiện campaign/kỳ/currency/source.



### UI-26 · Cao · Các tuyên bố AI/live/model chưa có cơ sở trong đặc tả

**Vị trí:** Figures 11, 13, 16–17, 20–21

**Bằng chứng/ảnh hưởng:** Có confidence 94,2%, share of voice, conversion potential, dự báo CPA, quota bid ops, model CASTRA-MARKOV v4.2 và dữ liệu đồng bộ trực tiếp. Tài liệu không chỉ nguồn/provider, thời điểm và trường hợp chưa cấu hình.

**Cách sửa:** Gắn nhãn demo, rule-based hoặc model thật theo triển khai; có provenance, thời điểm và fallback. Không trình bày số dự báo/ước tính như kết quả quảng cáo đã đo hoặc tự động tối ưu đã thực thi.



### UI-27 · Vừa · Taxonomy kênh và nơi lưu draft chưa rõ

**Vị trí:** Table 11

**Bằng chứng/ảnh hưởng:** Bảng ghi bốn cards, trong đó Retargeting/Display đứng ngang Meta/Google/TikTok; các nhóm có thể chồng nhau. “Preserves locally” không nói có lưu database hay chỉ bộ nhớ trình duyệt.

**Cách sửa:** Dùng ba kênh hoặc phân cấp channel/objective rõ ràng; tổng phân bổ đúng 100%. Nêu draft lưu ở đâu, tải lại có còn không và gửi duyệt tạo bản ghi nào; không hứa lưu Supabase nếu chỉ local.



### UI-28 · Vừa · Bộ lọc Reports và tập metric không khớp

**Vị trí:** Figure/Table 12

**Bằng chứng/ảnh hưởng:** Ảnh có checkbox chọn campaigns và preset 7/14/30/This Quarter; bảng ghi dropdown và 7/30/Month-to-Date/Previous Month. Intro có Revenue nhưng metric pills trong bảng bỏ Revenue.

**Cách sửa:** Đồng bộ loại chọn đơn/đa, preset và metric; phân biệt ISO truyền API với định dạng ngày hiển thị theo locale. Mô tả khoảng ngày sai, không dữ liệu, export lỗi/quá giới hạn và link tải hết hạn.



### UI-29 · Cao · Competitor thiếu nguồn cho dữ kiện và xếp hạng

**Vị trí:** Figure/Table 13

**Bằng chứng/ảnh hưởng:** Hình preview dùng thương hiệu minh họa và số share of voice/volume/potential; bảng chỉ Name/Domain/Channels/Notes, không bắt nguồn URL, ngày thu thập hay phân biệt quan sát và suy luận.

**Cách sửa:** Thêm tên đối thủ có thật, URL nguồn công khai, ngày thu thập, dữ kiện sản phẩm/giá kèm currency/thị trường, nhận định riêng và hạn chế. Không tự suy ra ad spend, CPA, ROAS hoặc thị phần từ tên thương hiệu.



### UI-30 · Cao · Audit Log đặc tả sai dữ liệu và phân trang hiện tại

**Vị trí:** Figure/Table 14; mã LiveAuditLog.jsx

**Bằng chứng/ảnh hưởng:** Table 14 ghi 15 items/page và JSON before/after payload diff. LiveAuditLog.jsx hiển thị 20 sự kiện/trang, dialog metadata chỉ đọc, ghi rõ không chứa payload nhạy cảm. Giới hạn export 10.000 có trong code nên không coi là lỗi.

**Cách sửa:** Sửa mô tả theo metadata thực tế; nêu giờ hiển thị địa phương và timestamp UTC, scope workspace, redaction, quyền xem/xuất. Chụp bảng sự kiện và dialog thật thay header preview.



### UI-31 · Cao · Settings dùng placeholder và có thông tin lưu sai

**Vị trí:** Figure/Table 15; businessProfileService.js

**Bằng chứng/ảnh hưởng:** Figure 15 chỉ là Company Profile & Settings Preview. Bảng nói USD/VND/EUR và cập nhật workspace record; service hiện normalize USD hoặc VND và đọc/ghi business_profiles.

**Cách sửa:** Thay hình bằng form thật; bỏ EUR nếu chưa hỗ trợ, ghi đúng business_profiles theo workspace_id; mô tả quyền chỉ Manager sửa hồ sơ chung, những role khác readonly và lỗi lưu.



### UI-32 · Vừa · Thiếu đặc tả tài khoản, avatar và an toàn nội dung

**Vị trí:** Figures/Tables 6, 15 và Settings các role

**Bằng chứng/ảnh hưởng:** Chưa mô tả đầy đủ lưu avatar URL hợp lệ/lỗi ảnh, preference, đổi mật khẩu của từng role; Brand Safety chỉ kể cảnh báo, chưa phân biệt warn/block/quarantine hoặc quy trình kiểm tra file.

**Cách sửa:** Bổ sung luồng theo tính năng thực sự triển khai: đổi mật khẩu có xác minh, avatar lưu rồi tải lại, trường không được đổi, điểm chặn nội dung, thông báo lỗi và trạng thái file. Không khẳng định OCR/AV/video đều được kiểm tra nếu chưa có kết quả.



### UI-33 · Vừa · Dashboard Leader có chỉ số và nút không được đặc tả

**Vị trí:** Figure/Table 16

**Bằng chứng/ảnh hưởng:** Ảnh có quota, overdues, ROAS, sync và pending content 4; bảng nêu Create Campaign shortcut nhưng hình không minh họa rõ. Badge Approvals 3 khác pending 4 có thể do scope nhưng chưa giải thích.

**Cách sửa:** Đồng bộ cards/actions, định nghĩa mỗi counter theo thời gian/trạng thái/Team; chỉ hiển thị quota/live nếu có nguồn. Không kết luận lỗi số đếm nếu chưa biết bộ lọc.



### UI-34 · Cao · Sai hình Strategy Studio

**Vị trí:** Figure/Table 17; PDF 37–38

**Bằng chứng/ảnh hưởng:** Figure 17 là Leader Overview cuộn xuống Assigned Campaigns và AI Campaign Insights, không phải form goal/audience/budget/channels của Table 17. Trong bảng Overview, cột LIVE ROAS lại chứa badge Meta Video/Google Search/TikTok Feed.

**Cách sửa:** Thay ảnh Strategy Studio đúng route; tách phần tham chiếu chiến lược đã duyệt; sửa header/cell kênh và ROAS ở ảnh Dashboard hoặc gắn nhãn concept nếu chưa sửa ứng dụng.



### UI-35 · Cao · Sai hình Creative Content Review

**Vị trí:** Figure/Table 18; PDF 38–39

**Bằng chứng/ảnh hưởng:** Figure 18 chỉ là phần đầu Leader Overview ở khung hẹp, không có nội dung, editor, tone hay nút gửi duyệt.

**Cách sửa:** Chụp nội dung review thật với trạng thái editable/readonly đúng quyền, feedback và confirm; bỏ toast chuyển role che nội dung. Không dùng ảnh Dashboard làm responsive sample cho Content Review.



### UI-36 · Cao · Leader Approval dùng hình Manager

**Vị trí:** Figure/Table 19; PDF 40–41

**Bằng chứng/ảnh hưởng:** Header/sidebar trong Figure 19 là Marketing Manager với Workspace Members, Role Management, Budget & ROAS; hình còn FIGMA PREVIEW.

**Cách sửa:** Chụp queue của tài khoản Leader trong Team được gán; kèm chi tiết proposal, tác giả, campaign, lý do yêu cầu sửa và kết quả sau xác nhận; không chỉ đổi caption trên ảnh cũ.



### UI-37 · Cao · Budget Review dùng vai trò và mô hình ngoài baseline

**Vị trí:** Figure/Table 20

**Bằng chứng/ảnh hưởng:** Hình có CastraVision ENT, Marketing Lead, VP Marketing, FinOps và CASTRA-MARKOV v4.2; baseline dùng bốn role. Tổng 10.000 → 12.500 tăng 25%; phải thể hiện chuyển cấp theo ngưỡng và thay đổi tổng ngân sách.

**Cách sửa:** Thay bằng workflow hiện hành, nêu Marketing Manager duyệt theo chính sách; không cho System Admin duyệt nghiệp vụ. Đổi các tên chức danh nếu không có role tương ứng.



### UI-38 · Vừa · Checkbox sign-off không được ảnh chứng minh

**Vị trí:** Figure/Table 20

**Bằng chứng/ảnh hưởng:** Table 20 mô tả checkbox xác nhận của Leader; hình hiển thị 3 Guardrails Passed, dễ là kết quả kiểm tra tự động, không phải chữ ký/chấp thuận người dùng.

**Cách sửa:** Tách automatic checks khỏi xác nhận người duyệt; lưu người, thời điểm và version nếu có sign-off. Các tổng phân bổ và delta trong hình nhìn chung cộng đúng, không cần sửa số tùy tiện.



### UI-39 · Vừa · Bảng Performance không khớp ảnh và CTR tổng cần giải thích

**Vị trí:** Figure/Table 21

**Bằng chứng/ảnh hưởng:** Table 21 ghi Campaign/Clicks/Spend; hình là bảng Channel/CTR/CPA/ROAS. Với impressions 1,84M, 2,10M, 880K và CTR 4,15%, 3,10%, 2,45%, CTR gộp xấp xỉ 3,38%, khác 3,42% card nếu cùng phạm vi.

**Cách sửa:** Thống nhất cột và scope; tính lại từ clicks/impressions thô, giải thích làm tròn hoặc khác bộ lọc. Không lấy trung bình CTR/CPA/ROAS; không kết luận sai hệ thống từ một ảnh mock.



### UI-40 · Vừa · Tên người dùng Employee không nhất quán

**Vị trí:** Figure/Table 22

**Bằng chứng/ảnh hưởng:** Avatar là Bengin (Member) nhưng greeting là Alex; ảnh có toast đổi role và nhiều số demo.

**Cách sửa:** Dùng cùng một demo account xuyên suốt; lấy tên từ profile và nêu phạm vi task theo tuần/active/all để tránh hiểu nhầm số trên sidebar với tổng số.



### UI-41 · Cao · Sai hình Employee Content Gen và thiếu vòng đời proposal

**Vị trí:** Figure/Table 23; PDF 47–48

**Bằng chứng/ảnh hưởng:** Figure 23 là Employee My Dashboard; bảng chỉ Generate/Edit/Copy, chưa mô tả lưu draft, kiểm tra nội dung, gửi duyệt, xem yêu cầu sửa và gửi lại.

**Cách sửa:** Thay ảnh Content Gen đúng route; thêm campaign, brief, đầu vào, kết quả, lưu/submit và feedback. Phân biệt copy văn bản với xuất ảnh/video; 1080×1080, RSA, 9:16 không cùng loại thông số.



### UI-42 · Cao · Employee Import dùng hình Manager placeholder và thiếu điều kiện quyền

**Vị trí:** Figure/Table 24; PDF 48–50

**Bằng chứng/ảnh hưởng:** Hình ghi Campaign Data Import Preview trong Manager DEV PREVIEW; phần Employee lại viết managers/coordinators. Chưa nêu import của Employee mặc định tắt theo cấu hình quyền.

**Cách sửa:** Chuyển đặc tả dùng chung vào mục chung; từng role ghi điều kiện bật quyền, scope campaign/Team. Chụp form chọn file, preview lỗi, commit và lịch sử của đúng role.



### UI-43 · Cao · Import thiếu ràng buộc dữ liệu và tính toàn vẹn

**Vị trí:** Table 24

**Bằng chứng/ảnh hưởng:** Chưa nêu đầy đủ giới hạn file/dòng, schema, ngày/currency, số âm, duplicate, atomic commit, scan trạng thái và kết quả sau lưu. Template có headers không đồng nghĩa tệp mẫu có dữ liệu.

**Cách sửa:** Chép giới hạn đúng hợp đồng API; thêm ví dụ tệp có bản ghi hợp lệ, thông báo lỗi theo hàng/cột, chống nạp lặp và rollback khi lỗi. Chỉ cho commit khi kiểm tra và quyền hợp lệ; liên kết dữ liệu sang Performance/Reports.



### UI-44 · Cao · My Tasks là placeholder và trạng thái khác code

**Vị trí:** Figure/Table 25; employeeTasks.js

**Bằng chứng/ảnh hưởng:** Hình chỉ có My Tasks và nút điều hướng, không có task cards/filter/detail. Table 25 liệt kê Revision Required, bỏ Blocked; TASK_STATUSES trong code là todo, in_progress, blocked, completed, operator có cancelled. “Assign In Team” trộn màn quản lý với Employee.

**Cách sửa:** Chụp My Tasks và Task Detail thật; tách màn giao việc của Leader/Manager. Phân biệt trạng thái task với changes_requested của proposal; mô tả liên kết proposal của chính mình, cùng campaign và xem lý do Leader.



### UI-45 · Vừa · Mục lục bị tràn một dòng sang trang gần trống

**Vị trí:** TOC; PDF 3–4

**Bằng chứng/ảnh hưởng:** Mục 2.5.4 đứng riêng trên PDF 4, làm tăng trang không cần thiết.

**Cách sửa:** Điều chỉnh spacing/mục lục, cập nhật field sau thay ảnh; rà lại toàn bộ số trang TOC/List of Figures/List of Tables khi xuất cuối.



### UI-46 · Vừa · Số trang hai chữ số bị cắt

**Vị trí:** Bố cục PDF 16–51

**Bằng chứng/ảnh hưởng:** Footer thể hiện phần đầu số trang nhưng chữ số cuối bị cắt ở nhiều trang hai chữ số; không nên dùng footer này làm locator duy nhất.

**Cách sửa:** Mở rộng khung số trang/tab stop, bỏ shape hoặc vùng có width quá hẹp; xuất lại kiểm tra 10, 29, 30, 44, 45. Báo cáo này dùng số trang PDF tính từ bìa để tránh nhầm.



### UI-47 · Vừa · Bảng lấn lề và một số header/caption tách khỏi dữ liệu

**Vị trí:** Các bảng tiếp trang, ví dụ PDF 33–35, 45–51

**Bằng chứng/ảnh hưởng:** Một số bảng đặt xa sang phải so với body; Figure/Table 16 để header cuối trang, dữ liệu sang trang sau. Hình 20 nằm một trang riêng, chữ vẫn nhỏ.

**Cách sửa:** Đặt bảng đúng available width, align left, repeat header; Keep with next cho caption/header và ít nhất hàng dữ liệu đầu. Cho hình nhiều chi tiết trang ngang hoặc chia các vùng có đánh số.



### UI-48 · Vừa · Chưa thống nhất ngôn ngữ, theme và bộ hình

**Vị trí:** Toàn bộ quy chuẩn visual

**Bằng chứng/ảnh hưởng:** Ảnh trộn tiếng Việt/Anh, nhiều shell khác nhau; bảng hard-code hex và mô tả primary/secondary không có bảng ánh xạ theme/component. Đây là thiếu quy chuẩn tài liệu, không tự động là lỗi code.

**Cách sửa:** Chọn ngôn ngữ UI chính; ghi bảng thuật ngữ, theme tokens, component variants và trạng thái; dùng cùng phiên bản shell/role/campaign trong bộ hình as-built.



## 3. Kiểm kê đủ 25 hình — đã đối chiếu ở cả hai lượt



|Hình|Mục|PDF|Nội dung dự kiến|Kết quả|
|---|---|---|---|---|
|1|2.1.1|9|Login|Đúng nhóm chức năng; sửa 4/3 demo accounts và vệ sinh thông tin.|
|2|2.1.2|11|Company Join|Đúng nhóm; đang hết phiên, cần ảnh trạng thái hợp lệ.|
|3|2.2.1|13|System Admin Dashboard|Đúng nhóm; double +, telemetry và số liệu cần nguồn.|
|4|2.2.2|15|Company Management|Đúng nhóm; double +, seats và cột không khớp.|
|5|2.2.3|16|Create Company|QA preview/hạ tầng mô phỏng; thay ảnh nghiệp vụ.|
|6|2.2.4|18|Admin Settings|Đúng nhóm; bổ sung lưu/hủy và lỗi đổi mật khẩu.|
|7|2.3.1|20|Manager Dashboard|Preview marketing metrics, khác bảng member/approval/audit.|
|8|2.3.2|22|Workspace Members|Preview; chuẩn hóa role và bổ sung dialog/luồng còn thiếu.|
|9|2.3.3|23|Role Management|Role cards; chưa thể hiện matrix/capabilities đã mô tả.|
|10|2.3.4|25|Manager Approvals|Fixture; cột, loại và tổng trạng thái chưa đồng bộ.|
|11|2.3.5|27|Budget|Preview; sửa công thức/lift, nguồn và nhãn net uplift.|
|12|2.3.6|29|Reports|Sample data; filter/preset/metric khác bảng.|
|13|2.3.7|30|Competitor|Preview thiếu nguồn; số ước tính không dùng làm dữ kiện thật.|
|14|2.3.8|32|Audit|Preview; chưa có ảnh event/detail; đặc tả khác live code.|
|15|2.3.9|33|Business Settings|Placeholder, không phải form được mô tả.|
|16|2.4.1|35|Leader Dashboard|Đúng nhóm; mẫu dữ liệu và actions cần đồng bộ.|
|17|2.4.2|37|Strategy Studio|Sai màn: Leader Overview cuộn xuống.|
|18|2.4.3|38|Creative Review|Sai màn: Leader Overview khung hẹp.|
|19|2.4.4|40|Leader Approvals|Sai role: Manager Approval preview.|
|20|2.4.5|42|Budget Review|Concept ENT khác shell/role/model; checkbox không khớp.|
|21|2.4.6|44|Performance|Concept ENT; cột, nguồn và CTR tổng cần kiểm tra.|
|22|2.5.1|45|Employee Dashboard|Đúng nhóm; tên profile/greeting không nhất quán.|
|23|2.5.2|47|Content Gen|Sai màn: Employee Dashboard khung hẹp.|
|24|2.5.3|48|Employee Import|Sai role và placeholder Manager Import.|
|25|2.5.4|50|My Tasks|Placeholder, không minh họa bảng/task detail.|



## 4. Các điểm đúng / không nên kết luận là lỗi



- Có cấu trúc theo bốn role, caption Figure 1–25 và Table 1–25; nội dung đã liên hệ các nhóm FR ở một số mục.

- Figure 3: 11/15 ≈ 73,3% đúng nếu hiểu là tỷ lệ Active. Figure 8: 13 active + 1 pending = 14 và tổng role 3 + 4 + 7 = 14.

- Figure 20: tổng trước/sau 10.000/12.500, tổng delta 2.500 và tỷ trọng sau 100% cộng đúng; CPA 28,90 → 24,80 giảm khoảng 14,2% đúng. Vấn đề là role/ngưỡng/nguồn, không phải các phép cộng này.

- Figure 21: tổng impressions 4,82M cộng đúng. CPA/ROAS tổng không thể kiểm chứng nếu thiếu spend, conversions và revenue thô; không lấy trung bình đơn giản của các tỷ số.

- Export Audit 10.000 sự kiện có kiểm tra trong LiveAuditLog.jsx; không đánh dấu giới hạn này là lỗi.

- Không có tracked insertions/deletions hoặc comments trong bản trích xuất. Sự thiếu ảnh trạng thái không chứng minh chức năng phần mềm chưa tồn tại.



## 5. Bằng chứng mã nguồn đã đọc (không thay đổi)



- CastraView/src/preview/DashboardPreviewPage.jsx: nhãn DEV PREVIEW, mock datasets và các placeholder Company Profile/Content Studio/Campaign Data Import.

- CastraView/src/services/businessProfileService.js: normalize currency USD/VND; đọc và ghi business_profiles theo workspace_id.

- CastraView/src/company-admin/screens/LiveAuditLog.jsx: 20 sự kiện/trang, metadata dialog, không payload nhạy cảm, export guard 10.000.

- CastraView/src/services/employeeTasks.js và member/components/TaskDetail.jsx: todo/in_progress/blocked/completed; cancelled có điều kiện operator.



## 6. Cách nghiệm thu bản sửa



- Mỗi screen trong inventory có ảnh đúng route, đúng role, dữ liệu cùng workspace và ngày chụp; không thanh preview/toast dev/placeholder.

- Mỗi nút và trường trong bảng có trên ảnh hoặc ảnh bổ sung; hành vi/lỗi/persistence có tiêu chí test, không suy từ vẻ ngoài.

- Kiểm tra ít nhất một vòng draft → submit → request revision có lý do → sửa → gửi lại → approved; kiểm tra tự duyệt, sai Team, hết phiên và readonly.

- Import có tệp hợp lệ và tệp lỗi; dữ liệu xuất hiện đúng Performance/Reports; đối chiếu tổng spend/revenue và tỷ số từ dữ liệu gốc.

- Competitor có URL/ngày/dữ kiện thật, không tự suy ra kết quả quảng cáo riêng của đối thủ.

- Cập nhật mọi field Word, xuất PDF và xem toàn bộ trang: không caption lẻ, footer cắt, bảng tràn lề hoặc ảnh không đọc được.



Bản gốc SHA-256: `809c481354ccfa97a201a241319a2491fe7dbe083228689b319c7318fa3bb63e`.

Giới hạn: báo cáo chỉ ra lỗi và khoảng trống của tài liệu, không chứng nhận toàn bộ chức năng chạy thật hoặc xác nhận schema/database hiện tại.