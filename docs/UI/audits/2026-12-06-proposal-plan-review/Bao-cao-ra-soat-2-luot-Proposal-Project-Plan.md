# Rà soát hai lượt Proposal và Project Plan — CastraVision

Ngày: 06/12/2026. Hai file gốc được mở chỉ đọc, không sửa nội dung hoặc lưu đè.

Kết quả: 50 mục cần xử lý/làm rõ, gồm 26 ưu tiên cao, 23 ưu tiên vừa, 1 ưu tiên thấp. Đây không phải 50 lỗi phần mềm: có lỗi tài liệu, khoảng trống định nghĩa, yêu cầu bằng chứng và khác biệt baseline. Một chủ đề có thể xuất hiện ở từng file và bảng đối chiếu để chỉ đúng nơi cần sửa.

## Cách đọc vị trí

“PDF n” là thứ tự trang trong bản xuất chỉ đọc bằng Word: Proposal 55 trang, Plan 22 trang. Số footer của bản gốc bị cắt ở nhiều trang hai chữ số nên không dùng riêng footer làm locator. Mục/FR/caption và mã WBS vẫn là vị trí chính. Các PDF trung gian dùng nội bộ để kiểm tra bố cục.

## Biên bản hai lượt rà soát

- **Proposal, lượt 1:** Đọc nội dung theo thứ tự: 263 paragraph thân tài liệu, 33 bảng XML; kiểm tra bìa, metadata, 12 FR, 6 NFR, C1–C8, ma trận role, kiến trúc và hình.
- **Proposal, lượt 2:** Đọc lại contract FR/NFR, quyền/routing; đối chiếu với Plan và quyết định đã duyệt; kiểm tra 55 trang PDF xuất từ Word, 4 hình kiến trúc và comment XML.
- **Project Plan, lượt 1:** Đọc 127 paragraph và 13 bảng XML; duyệt toàn bộ WBS, vai trò, communication, Scrum, cost, risk và milestone.
- **Project Plan, lượt 2:** Duyệt lại 103 leaf task; cộng giờ độc lập; đối chiếu FR/NFR/milestone với Proposal; kiểm tra 22 trang PDF xuất từ Word và hình Scrum.

## Các kết quả đúng cần giữ

- Tổng giờ trong file mới khớp: Initial 30 + Start-Up 46 + Sprint 1 182 + Sprint 2 230 + Sprint 3 184 = 672 person-hours. Development = 596 giờ.
- Chi phí theo effort khớp: 672 × 2 USD = 1.344 USD; cộng 150 USD = 1.494 USD. Chênh lệch 670 giờ ở báo cáo từ ảnh trước không áp dụng cho file hiện tại: 3.3.24 hiện là 6 giờ, không phải 4 giờ.
- WBS có 103 leaf task, trong đó 87 thuộc Development. Các mã leaf không trùng; số “32 Tasks” là nội dung cần sửa, không phải lỗi tổng giờ.
- Bốn thành viên, Student ID và phân công FR chính nhất quán giữa hai tài liệu: Đạt FR01/FR09, Minh FR02/FR03, Trí FR04/FR06/FR10/FR11, Phúc FR05/FR07/FR08/FR12.
- Plan mới đã có Supabase Auth–Django, reset/session/logout, join-request/invite/task, Inactive tenant, revision loop, trigger audit, RLS, Vietnamese PDF/history và hồ sơ đối thủ có nguồn. Không tiếp tục đánh dấu các tên chức năng này là thiếu hoàn toàn.
- Quyền FR07 hiện phân biệt rõ: Marketing Manager/Leader export theo scope; chỉ người yêu cầu được tải; Employee bị Denied. Không còn lỗi “Employee tải own report” trong hai file được kiểm tra.
- Không thấy tracked insertion/deletion trong document.xml của hai file. Proposal có 1 comment; Plan không có comment part. Không thấy chuỗi Error! tham chiếu hỏng trong nội dung XML.
- React 19/Vite 8 đúng major version theo package hiện tại. KnowledgeChunk là model có thật trong CastraServices/models.py; không được kết luận tên đó là bảng bịa hoặc tự thay toàn bộ bằng embeddings.

## Các phát hiện trong Proposal

### P01 — Ngày dự án và ngày phiên bản không khớp

**Ưu tiên:** Cao. **Phân loại:** Sai nội bộ.

**Vị trí:** Proposal: bìa, Project Information, Revision History; PDF 1–4.

**Phát hiện:** Project Information ghi 27 Aug 2026 → 28 August 2026, trong khi mục 8 dự kiến 14–16 tuần. Bìa v1.4 đề ngày 29/09 nhưng Revision History ghi v1.4 ngày 24/10/2026.

**Cách xử lý:** Xác nhận ngày bắt đầu/kết thúc chính thức; đồng bộ bìa và lịch sử phiên bản. Không tự đoán ngày kết thúc. Phân biệt ngày tạo ban đầu và ngày phát hành v1.4.

### P02 — Ngoại lệ Marketing Manager tự duyệt chưa nhất quán

**Ưu tiên:** Cao. **Phân loại:** Mâu thuẫn nghiệp vụ.

**Vị trí:** Proposal: FR01 Main Flow; FR04 Preconditions; C5; Table 20; PDF 12,16,26,28–30.

**Phát hiện:** FR01 cho chiến lược do Marketing Manager tạo được tự duyệt và ghi log, nhưng FR04/C5 viết không ai được tự duyệt. Các ô Marketing Manager lại chỉ ghi Allowed, không giới hạn ngoại lệ theo loại đề xuất.

**Cách xử lý:** Ghi rõ ngoại lệ chỉ cho chiến lược do Marketing Manager tạo như quyết định đã duyệt; còn content/budget phải có quy tắc riêng. Áp dụng cùng một quy tắc ở flow, C5, matrix và routing; test ngoại lệ và ca bị cấm.

### P03 — Ngưỡng 20% chưa có công thức và đơn vị rõ

**Ưu tiên:** Cao. **Phân loại:** Thiếu định nghĩa.

**Vị trí:** Proposal: C3; FR01; FR03; FR04; Table 21; PDF 12,14,16,26,35.

**Phát hiện:** C3 nói tái phân bổ tối đa 20% ngân sách Team; FR01 lại dùng planned budget trong threshold. Chưa xác định mẫu số, tổng tiền dịch chuyển, cách tránh đếm hai lần và xử lý ngân sách gốc bằng 0.

**Cách xử lý:** Định nghĩa riêng điều kiện duyệt strategy và budget. Chốt công thức, currency, baseline, precision, biên đúng 20% và trường hợp vượt/ngân sách 0. Ví dụ chuyển 20 từ A sang B có bị tính 20 hay 40 phải được quy định, không tự suy.

### P04 — C6 Active tồn tại nhưng chưa gắn vào các hành động

**Ưu tiên:** Cao. **Phân loại:** Thiếu quy tắc thực thi.

**Vị trí:** Proposal: C6 và toàn Table 20; PDF 26–34.

**Phát hiện:** C6 yêu cầu Workspace Active, nhưng permission matrix không chỉ ra nó là điều kiện toàn cục cho tất cả thao tác tenant. Không rõ tenant Inactive còn đọc, export, xử lý job và accept invite được không.

**Cách xử lý:** Thêm quy tắc toàn cục C6 cho đường truy cập tenant, nêu ngoại lệ cần thiết như đăng xuất và reactivation từ platform. Test bằng JWT cũ, URL file và job đã xếp hàng. Đây là khoảng trống đặc tả, chưa phải bằng chứng vượt quyền DB.

### P05 — Mọi record đều thuộc Workspace không đúng với mô hình platform

**Ưu tiên:** Cao. **Phân loại:** Mâu thuẫn phạm vi.

**Vị trí:** Proposal: FR06; 7.2; Table 17/20; PDF 17,24–25,31–32.

**Phát hiện:** FR06 và 7.2 viết every record thuộc đúng một Workspace, nhưng System Admin và platform security log được đặt ngoài Workspace. Auth/account cũng có vòng đời độc lập với membership.

**Cách xử lý:** Giới hạn phát biểu cho dữ liệu nghiệp vụ tenant; liệt kê rõ account/profile, platform role/audit và các record toàn cục. Một user có thể có membership ở nhiều Workspace, không đồng nghĩa record marketing được dùng chung.

### P06 — Đường cấp Marketing Manager/System Admin chưa được mô tả chặt

**Ưu tiên:** Cao. **Phân loại:** Thiếu ranh giới quyền.

**Vị trí:** Proposal: FR06 Description và Table 20; PDF 17,31–32.

**Phát hiện:** FR06 nói Marketing Manager assign Marketing Manager/Leader/Employee, nhưng flow lời mời chỉ nêu Leader/Employee. Matrix gom invite/remove/change role mà không nêu role nào được cấp. System Admin được tạo ban đầu bằng cách nào cũng chưa rõ.

**Cách xử lý:** Tách quyền cấp từng role; mô tả operator/platform provisioning, chốt không tự nâng quyền từ đăng ký hoặc metadata. Nếu Marketing Manager không được cấp thêm Marketing Manager thì sửa Description/matrix. Luồng cuối cùng cần theo quyết định nghiệp vụ đã chốt.

### P07 — FR09 cho Leader/Employee toàn Workspace nhưng định nghĩa role hẹp hơn

**Ưu tiên:** Cao. **Phân loại:** Mâu thuẫn quyền dữ liệu.

**Vị trí:** Proposal: Table 17, Table 20 FR09, Table 22; PDF 25–26,31,35.

**Phát hiện:** Role Definitions giới hạn Leader ở Team, Employee own/approved Team; FR09 lại cho cả hai Allowed và phạm vi Workspace. Chưa nói hồ sơ đối thủ nào là công khai nội bộ và ai được sửa dữ liệu chung.

**Cách xử lý:** Tách quyền xem nguồn công khai dùng chung khỏi tạo/sửa/xóa hồ sơ, giới hạn rõ tenant. Nếu đây là ngoại lệ được duyệt thì ghi rõ ngoại lệ trong định nghĩa role, không coi Allowed là toàn quyền.

### P08 — Một dòng đang gộp nhiều hành động có quyền khác nhau

**Ưu tiên:** Cao. **Phân loại:** Gộp quyền không an toàn về đặc tả.

**Vị trí:** Proposal: Table 20 FR04 và NFR03; PDF 30,34.

**Phát hiện:** Request revision / resubmit chung một dòng có Employee Conditional(C1), dễ hiểu thành Employee được yêu cầu sửa. Dòng Read campaigns, approval, or employee personal data gộp ba loại dữ liệu có chính sách khác nhau.

**Cách xử lý:** Tách request revision và resubmit; tách marketing content, approval data và hồ sơ cá nhân. Ghi rõ own records, approved Team items và tối thiểu trường hồ sơ được phép đọc. Đây là sửa đặc tả, không suy ra code đang mở quyền.

### P09 — Trạng thái Edited và thao tác edit chưa được phân biệt

**Ưu tiên:** Vừa. **Phân loại:** Thiếu state machine.

**Vị trí:** Proposal: FR04 Output/Main Flow; Table 20; PDF 16,28–30.

**Phát hiện:** FR04 Output liệt kê Edited như một trạng thái, nhưng Main Flow lại nói edit tạo version mới rồi approve hoặc gửi review. Chưa có tập trạng thái và transition hợp lệ đầy đủ.

**Cách xử lý:** Chốt state machine draft/submitted/changes_requested/approved/rejected/archived theo tên thật của hệ thống. Edit là event/version hay status phải rõ; quy định khóa phiên bản, stale update và gửi lại sau chỉnh sửa.

### P10 — Tất cả budget proposal gán creator System làm mờ người khởi tạo

**Ưu tiên:** Cao. **Phân loại:** Thiếu provenance.

**Vị trí:** Proposal: FR03 Main Flow; C5; Table 21; PDF 14,26,35.

**Phát hiện:** FR03 cho Leader/Manager bấm chạy nhưng bước 5 luôn ghi creator System; Table 21 lại liệt kê System và Leader. C5 dựa vào người submitted nên cần phân biệt người bấm, tác nhân tính và người gửi.

**Cách xử lý:** Lưu/tài liệu hóa initiator, generator, submitter và actor audit. Scheduled proposal có system actor hợp lệ; thao tác Leader không được mất provenance để né quy tắc tự duyệt. Chưa kết luận có bypass thực tế.

### P11 — FR02/FR03 không phải nguồn kết quả quảng cáo đã đo

**Ưu tiên:** Cao. **Phân loại:** Sai nguồn dữ liệu.

**Vị trí:** Proposal: FR05 Preconditions; PDF 20.

**Phát hiện:** FR05 cho performance data đến từ FR08 hoặc generated by FR02/FR03. FR02 tạo nội dung, FR03 tạo khuyến nghị; hai đầu ra này không tự tạo spend/revenue/conversions thực đo.

**Cách xử lý:** Nguồn đo là CSV/Excel hoặc connector đã đồng bộ và có provenance. Tách dữ liệu quan sát, ngân sách kế hoạch và dự báo; dữ liệu mô phỏng phải có nhãn. Không lấy proposal làm kết quả quảng cáo.

### P12 — Import còn để hai chính sách loại trừ nhau

**Ưu tiên:** Cao. **Phân loại:** Chưa chốt giao dịch.

**Vị trí:** Proposal: FR08 Exceptions/Main Flow; PDF 21.

**Phát hiện:** Exceptions ghi reject entire file OR import valid rows. Chưa chốt all-or-nothing, giới hạn file/dòng, duplicate, currency, ngày UTC và rollback dữ liệu đã bị downstream sử dụng.

**Cách xử lý:** Chọn chính sách chính thức; ghi schema cột thô, validation, khóa chống nhập trùng, transaction và lịch sử batch. Nếu hệ thống đang chỉ lưu khi toàn bộ dòng hợp lệ thì phản ánh đúng; rollback phải nêu tác động tới dashboard/report.

### P13 — Retention vẫn còn X hours và chưa rõ vòng đời file

**Ưu tiên:** Vừa. **Phân loại:** Thiếu tiêu chí báo cáo.

**Vị trí:** Proposal: FR07 Main Flow/Exceptions; Table 20; PDF 20,31.

**Phát hiện:** FR07 giữ placeholder X hours; chưa nêu tham số giới hạn export, cleanup, link hết hạn, job retry/idempotency và quyền tải khi membership bị thu hồi.

**Cách xử lý:** Chốt retention hoặc nói rõ chưa có auto-expiry; tách tạo/export và tải file. Giữ quyền Employee không export/download trong matrix hiện tại; kiểm tra lại quyền khi tải, không chỉ lúc tạo.

### P14 — 80% segmentation, giảm CPA 15% và latency chưa có thiết kế nghiệm thu

**Ưu tiên:** Cao. **Phân loại:** Thiếu phương pháp đo.

**Vị trí:** Proposal: SMART; NFR01/NFR02; PDF 10,23–24.

**Phát hiện:** Chưa chỉ ra bộ dữ liệu có nhãn, ground truth/metric segmentation; baseline manual và mô hình thực nghiệm CPA; normal load, cỡ dữ liệu, cache hit/miss và điểm bắt đầu/kết thúc phép đo p95.

**Cách xử lý:** Bổ sung protocol và evidence cho từng chỉ tiêu. CPA giảm từ dữ liệu giả không được trình bày là hiệu quả quảng cáo thật; dự báo không cấu hình thì để unavailable. NFR02 cần task, 5 người đại diện, cách đếm ít nhất 4/5 hoàn thành và điều kiện Employee được tạo strategy.

### P15 — All API endpoints require JWT thiếu ngoại lệ public

**Ưu tiên:** Cao. **Phân loại:** Phát biểu tuyệt đối không khả thi.

**Vị trí:** Proposal: NFR03; PDF 23–24.

**Phát hiện:** Đăng ký/đăng nhập và các callback xác thực phải truy cập được trước khi có JWT; health/public directory cũng cần phân loại nếu có.

**Cách xử lý:** Đổi thành mọi endpoint được bảo vệ yêu cầu token hợp lệ. Liệt kê allowlist endpoint public, cơ chế xác minh callback, rate limit và dữ liệu được phép trả; không áp dụng một mệnh đề tuyệt đối cho mọi route.

### P16 — Approved-only chưa định nghĩa cho metric và lịch sử

**Ưu tiên:** Vừa. **Phân loại:** Thiếu ngữ nghĩa C8.

**Vị trí:** Proposal: Table 20 FR05/FR11; Table 17; PDF 25–26,30,33.

**Phát hiện:** C8 Approved items được gắn cho dashboard Team và version history. Quan sát spend/revenue không có nghĩa approval tương tự proposal; chưa rõ Employee có được xem các version nháp cũ của người khác sau khi bản cuối được duyệt.

**Cách xử lý:** Định nghĩa dữ liệu metric được xem và nguyên tắc snapshot/version nào được chia sẻ. Tránh dùng C8 như một điều kiện chung cho những bảng không có trạng thái duyệt.

### P17 — Kiến trúc thiếu vai trò Supabase Auth và đường dữ liệu Supabase

**Ưu tiên:** Cao. **Phân loại:** Mô hình dữ liệu cần làm rõ.

**Vị trí:** Proposal: 12.1–12.4, Figures 1–4; PDF 42–52.

**Phát hiện:** Hình mô tả browser → Django → SQL và worker, nhưng không biểu diễn Supabase Auth cấp/refresh JWT, xác minh JWT và REST/RPC/RLS. Allocation gộp nhãn Supabase vào PostgreSQL container mà không nêu local hay hosted.

**Cách xử lý:** Vẽ riêng dev-local và hosted; thêm Auth, public key phía browser, JWT user qua Django/SupabaseDataClient tới REST/RPC, quyền service-role chỉ backend nếu thực sự cần. Đây là đối chiếu mô hình với Plan có task Supabase Auth, không yêu cầu loại bỏ Django.

### P18 — 28 bảng, 26 SQL migration và 25 screens không có baseline

**Ưu tiên:** Vừa. **Phân loại:** Thông tin kỹ thuật bị đóng cứng.

**Vị trí:** Proposal: 12.2/12.3, Figures 2–4; PDF 44–51.

**Phát hiện:** Tài liệu dùng số đếm cố định mà không ghi commit/schema snapshot. Kiểm kê read-only workspace hiện tại có 29 file SQL trong supabase/migrations và 2 file Python migration trong CastraServices/migrations (không tính __init__).

**Cách xử lý:** Ghi thời điểm/commit và phạm vi đếm. Sửa nơi nói CastraServices sở hữu 26 forward-only SQL migrations; phân biệt Django migration với Supabase SQL. Không suy số bảng hosted từ số file migration; 28 bảng và 25 màn hình cần kiểm kê riêng trước khẳng định.

### P19 — Nguồn role/Team từ JWT và bootstrap frontend chưa rõ

**Ưu tiên:** Vừa. **Phân loại:** Diễn giải kiến trúc cần xác minh.

**Vị trí:** Proposal: Table runtime component; Figure 3; PDF 46,48–49.

**Phát hiện:** Runtime table viết resolve role/Team from JWT; không nói các claim nào được tin và khi membership đổi có tra lại DB không. Figure 3 có Django runtime bootstrap CastraView, dễ hiểu backend khởi động mã frontend.

**Cách xử lý:** Ghi identity từ JWT đã xác minh và quyền hiện hành từ nguồn tin cậy; không suy quyền từ user_metadata. Tách server composition root và Vite/React bootstrap; frontend được serve bởi Vite theo Allocation.

### P20 — PROPOSED, Must-have và Should-have chưa có trạng thái chốt

**Ưu tiên:** Vừa. **Phân loại:** Thiếu quản lý phạm vi.

**Vị trí:** Proposal: 7.2 và Table 23 Sprint plan; PDF 24–40.

**Phát hiện:** Nhiều quyền nền tảng và strategy approval còn PROPOSED; Sprint 2 dự kiến hoàn thành FR10/FR11 nhưng Sprint 3 lại ghi làm Should-have nếu còn thời gian.

**Cách xử lý:** Lập baseline accepted/deferred/implemented/verified cho yêu cầu mở rộng. Không vừa giữ PROPOSED vừa tuyên bố triển khai chắc chắn; phụ thuộc audit/notification của flow Must-have cần được xử lý rõ.

### P21 — Số trang hai chữ số bị cắt, hàng bảng vỡ và trang cuối trắng

**Ưu tiên:** Vừa. **Phân loại:** Lỗi trình bày đã thấy.

**Vị trí:** Proposal: footer, Table 1, Table 20, trang cuối; PDF 7–8,16–34,55.

**Phát hiện:** Bản render Word chỉ thấy 1 ở nhiều trang nội dung 10–19, 2 ở 20–28. Table 1 có phần hàng thành viên rơi sang trang sau; Table 20 có dòng feedback bị tách đầu trang; PDF 55 chỉ có header/footer.

**Cách xử lý:** Sửa trường PAGE/khung footer và ký tự backtick thừa; không tách hàng có nội dung ngắn; dọn paragraph/section break tạo trang trắng. Giữ landscape cho bảng rộng, nhưng xem ảnh ở cỡ chữ thực khi in.

### P22 — Hai Table 23 và các bảng/hình chưa được lập danh mục đủ

**Ưu tiên:** Vừa. **Phân loại:** Thiếu caption và mục lục.

**Vị trí:** Proposal: List of Tables; 11.1; 12; PDF 6,40,43–54.

**Phát hiện:** Sprint plan và Team Role Assignment đều có caption Table 23; List of Tables kết thúc ở Sprint plan. Các bảng kiến trúc/risk/references chưa có caption đánh số; có 4 hình kiến trúc nhưng không thấy List of Figures.

**Cách xử lý:** Đánh số caption tự động, bổ sung các bảng/hình cần tham chiếu vào danh mục. Không coi toàn bộ 33 bảng XML là 33 bảng nội dung cần caption vì còn bảng metadata đầu tài liệu.

### P23 — Tài liệu tham khảo chưa đủ để chống đỡ nhận xét so sánh

**Ưu tiên:** Vừa. **Phân loại:** Nguồn dẫn chưa đầy đủ.

**Vị trí:** Proposal: Comparative Analysis, References; PDF 9,54.

**Phát hiện:** Các dòng web kết thúc bằng Retrieved nhưng không có ngày; liên kết Meta/Google khá chung; AdCreative AI có trong so sánh nhưng thiếu mục nguồn riêng. Nhận xét vendor chỉ/lacks được viết tuyệt đối, chưa gắn citation cụ thể.

**Cách xử lý:** Bổ sung nguồn chính thức đúng trang tính năng và ngày truy cập; trích dẫn ngay tại claim. Chuẩn hóa tên bài nghiên cứu đầy đủ và thông tin xuất bản. Chưa kiểm chứng nội dung web hiện tại trong đợt rà soát này, nên không kết luận các vendor claim đúng/sai.

### P24 — Còn comment và thông tin/biên tập chưa hoàn thiện

**Ưu tiên:** Thấp. **Phân loại:** Dấu vết biên tập.

**Vị trí:** Proposal: comment XML; metadata; PDF 2,8,53.

**Phát hiện:** Có 1 comment chưa dọn: Hình to, rõ chữ tí. Partner organization, Department/Contact mentor trống; Table 18 dùng Personal thay vì Persona; phần Deliverables có bullet rỗng.

**Cách xử lý:** Xử lý comment sau khi sửa hình; ô không áp dụng ghi N/A thay vì bỏ mơ hồ, không tự bịa email/chữ ký. Sửa typo, bullet và lặp Postman/Postman Agent. Không có tracked insertion/deletion trong document.xml.

### P25 — Audit ở service layer không đồng nhất với database trigger

**Ưu tiên:** Cao. **Phân loại:** Khác cơ chế ghi audit.

**Vị trí:** Proposal: FR11; Plan 3.2.15–3.2.16; PDF Proposal 19, Plan 15–16.

**Phát hiện:** Proposal FR11 ghi middleware/decorator tạo log cho mỗi lần ghi; Plan xác định immutable audit triggers, before/after và SECURITY DEFINER. Nếu hai lớp cùng ghi không có phân công, có thể hiểu là log trùng hoặc bỏ sót đường RPC/direct DB.

**Cách xử lý:** Mô tả trigger là nguồn log dữ liệu cho các bảng được bao phủ; service/platform audit có phạm vi riêng nếu có. Nêu actor từ auth.uid(), entity_type/entity_id, cột bị che và quyền đọc. Test log đúng một lần, đúng actor khi qua RPC, và lỗi rollback không sinh success log; không gọi đây là bug đã xảy ra.

### P26 — Real-time và số liệu marketing chưa có định nghĩa đủ để kiểm thử

**Ưu tiên:** Vừa. **Phân loại:** Thiếu tiêu chí cập nhật và chuyển đổi KPI.

**Vị trí:** Proposal: FR05/FR08/FR10; NFR01; PDF 18,20–21,23.

**Phát hiện:** FR05/FR10 dùng real-time hoặc polling nhưng không nêu độ trễ làm mới. FR08 nói normalize CTR/CPA/ROAS nhưng chưa chốt tính từ raw totals, attribution window, timezone, currency hay cách xử lý missing/zero conversions.

**Cách xử lý:** Tách freshness của nguồn, thời gian đồng bộ và độ trễ API. Định nghĩa CTR = tổng clicks/tổng impressions; CPA = tổng spend/tổng conversions; ROAS = tổng revenue/tổng spend; không lấy trung bình đơn giản các tỷ lệ. Quy định mẫu số 0, đơn vị tiền và phạm vi ngày; không trộn số thật và số demo.


## Các phát hiện trong Project Plan

### L01 — 32 tasks không đúng với WBS hiện tại

**Ưu tiên:** Cao. **Phân loại:** Sai số đếm.

**Vị trí:** Project Plan: 4.1, Table 5 và List of Tables; PDF 4,13–18.

**Phát hiện:** WBS có 103 leaf tasks: Initial 7, Start-Up 9, Sprint 1 30, Sprint 2 31, Sprint 3 26. Development riêng có 87 task.

**Cách xử lý:** Sửa đoạn 4.1, caption Table 5 và danh mục tương ứng. Không đổi tổng 672 giờ: file hiện tại có Sprint 3 task 3.3.24 = 6 giờ, nên tổng 184 là đúng.

### L02 — MS1 ghi duyệt v1.4 trước khi v1.4 được tạo

**Ưu tiên:** Cao. **Phân loại:** Mâu thuẫn ngày/version.

**Vị trí:** Project Plan: Table 11; Proposal Revision History; PDF Plan 22, Proposal 4.

**Phát hiện:** MS1 ngày 11/09/2026 ghi Approved Project Proposal v1.4; Proposal Revision History đặt v1.4 ngày 24/10/2026.

**Cách xử lý:** Nếu MS1 chỉ duyệt bản ban đầu thì ghi đúng version tại thời điểm đó. Tách ngày phê duyệt baseline đầu và lần cập nhật v1.4; không dời lịch sử chỉ để làm khớp.

### L03 — Paragraph P80/P197 và Table 25/26/31 không phải tham chiếu ổn định

**Ưu tiên:** Cao. **Phân loại:** Tham chiếu sai/không định vị được.

**Vị trí:** Project Plan: 2.3, 3.3, 5.2; PDF 9,12,20.

**Phát hiện:** Plan dẫn Proposal Table 26 là Sprint plan nhưng caption hiện là Table 23; risk Table 31 không có caption tương ứng trong Proposal. P80/P197 không phải mã paragraph hiển thị được định nghĩa trong file.

**Cách xử lý:** Dùng Section 11, caption đúng sau khi đánh số lại, Section 13 hoặc bookmark/cross-reference. Tránh lấy số index bảng XML làm số bảng hiển thị. Kiểm tra lại mọi reference sau khi cập nhật caption.

### L04 — 71 ngày không giải thích được 672 person-hours

**Ưu tiên:** Cao. **Phân loại:** Chưa giải trình năng lực.

**Vị trí:** Project Plan: Table 8 và 4.2; PDF 19–20.

**Phát hiện:** 4 người × 4 giờ/ngày × 71 ngày = 1.136 giờ năng lực; effort WBS 672 giờ bằng khoảng 59,15% năng lực này. 672/16 = 42 ngày làm đủ tải, không phải 71.

**Cách xử lý:** Giữ 71 nếu là duration/capacity đã dự trù và giải thích allocation, lịch học, buffer. Ghi rõ Hours là person-hours hay elapsed duration. Không tự ép duration xuống 42 ngày khi chưa có lịch chính thức.

### L05 — WBS mới là danh sách effort, chưa đủ lịch thực thi

**Ưu tiên:** Vừa. **Phân loại:** Thiếu cấu trúc lập lịch.

**Vị trí:** Project Plan: Table 5; PDF 13–18.

**Phát hiện:** Bảng chỉ có No/Task/Hours, không có owner theo task, ngày, predecessor, output/acceptance hoặc trạng thái. Module ownership ở Table 2 không xác định đủ người làm task chung.

**Cách xử lý:** Bổ sung phụ lục/Jira crosswalk task → owner → FR/NFR → dependency → date → acceptance → evidence. Có thể giữ bảng WBS gọn và dẫn sang phụ lục, không cần làm bảng chính quá rộng.

### L06 — Budget auto-approve khác Leader có thẩm quyền duyệt

**Ưu tiên:** Cao. **Phân loại:** Mâu thuẫn quy tắc duyệt.

**Vị trí:** Project Plan: 3.2.9; Proposal FR04/C3; PDF Plan 15, Proposal 16,26.

**Phát hiện:** 3.2.9 viết Test <=20% budget auto-approve, trong khi Proposal chỉ cho Leader duyệt thủ công trong phạm vi ngưỡng và vẫn giữ human-in-the-loop.

**Cách xử lý:** Đổi thành test delegated Leader approval at/below threshold, escalation above threshold, self-approval restriction. Nêu Marketing Manager exception áp dụng strategy, không đổi thành miễn audit hoặc tự duyệt budget.

### L07 — 8 giờ cho nhiều subsystem chưa có đầu ra riêng

**Ưu tiên:** Vừa. **Phân loại:** Đầu việc quá gộp.

**Vị trí:** Project Plan: 3.2.11–3.2.12; PDF 15.

**Phát hiện:** 3.2.11 gộp join-request, invite, team và task APIs; 3.2.12 gộp Workspace/Team/System Admin UI. Chưa thấy acceptance riêng cho từng workflow.

**Cách xử lý:** Tách subtask và giờ sau khi nhóm ước lượng, hoặc giữ tổng nhưng dẫn acceptance checklist riêng. Không gọi các chức năng này là còn thiếu hoàn toàn như bảng cũ; bản file mới đã bổ sung tên.

### L08 — Chưa có test rõ cho segmentation 80%, CPA giảm 15%, usability

**Ưu tiên:** Cao. **Phân loại:** Thiếu công việc đo mục tiêu.

**Vị trí:** Project Plan: SMART, WBS; PDF 5–6,13–18.

**Phát hiện:** WBS có benchmark token/latency, dashboard reconcile và rounding, nhưng chưa định danh đánh giá segmentation có nhãn, thực nghiệm CPA so manual, usability ≥5 người và dashboard ≤2 giây.

**Cách xử lý:** Bổ sung task hoặc link Test Plan/evidence cụ thể cho các chỉ tiêu. 3.3.14 không nên áp 8 giây cho mọi endpoint vì NFR01 phân biệt FR01 8 giây và FR05 2 giây.

### L09 — D-01/D-02 được dùng nhưng chưa có mục giải thích chuẩn

**Ưu tiên:** Vừa. **Phân loại:** Thiếu nguồn quyết định.

**Vị trí:** Project Plan: 3.2.23, 3.3.8; PDF 16–17.

**Phát hiện:** D-01 workspace_id KnowledgeChunk và D-02 PDF 512 KiB được nêu tên mà không có bản quyết định, ngày, người duyệt và phạm vi áp dụng trong Plan.

**Cách xử lý:** Thêm Decision Register/ADR tham chiếu. Định nghĩa 512 KiB đo request/input/output gì, thời điểm kiểm tra, lỗi vượt ngưỡng và quyền tải; D-01 chỉ rõ bảng/luồng retrieval thực tế.

### L10 — Thang Seriousness không khớp phần mô tả và tiêu đề Level

**Ưu tiên:** Vừa. **Phân loại:** Risk rating thiếu định nghĩa.

**Vị trí:** Project Plan: 5.1, Tables 9–10; PDF 20–21.

**Phát hiện:** Văn bản nói Seriousness L/M/H/E, nhưng cột Seriousness trong bảng định nghĩa chỉ có E/H/NA. Risk Matrix dùng Level, chưa rõ đây là seriousness hay mức ưu tiên kết hợp likelihood.

**Cách xử lý:** Định nghĩa L/M/H/E đầy đủ, giải thích NA; đổi Level thành Impact/Seriousness nếu đó là ý nghĩa. Nếu muốn overall risk score cần quy tắc kết hợp. Không tự khẳng định đây là chuẩn trường khi chưa có nguồn/template được dẫn.

### L11 — Completed & Verified chưa có evidence và người nghiệm thu

**Ưu tiên:** Vừa. **Phân loại:** Cần bằng chứng, không kết luận sai.

**Vị trí:** Project Plan: Table 11; PDF 22.

**Phát hiện:** MS1–MS3 có trạng thái Completed & Verified nhưng không dẫn tag/commit, test report, biên bản demo hoặc người xác nhận. MS4 là Technical Target, MS5 còn Pending.

**Cách xử lý:** Thêm evidence link và ngày nghiệm thu. Không tự đổi thành Failed hoặc Completed chỉ từ lời ghi trong tài liệu. Nêu rõ đây là plan baseline hay báo cáo trạng thái được cập nhật ngày nào.

### L12 — MS5 closure nằm trong Sprint 3 nhưng ngày MS5 vẫn TBD

**Ưu tiên:** Vừa. **Phân loại:** Milestone release chưa khớp.

**Vị trí:** Project Plan: 3.3.24, Final Release, Table 11; PDF 17,22.

**Phát hiện:** 3.3.24 ghi MS4/MS5 project closure và Final Project Release (MS4 & MS5), trong khi Table 11 đặt MS5 chờ thông báo bảo vệ của khoa.

**Cách xử lý:** Tách technical freeze/MS4 khỏi defense acceptance/MS5. Việc chuẩn bị rehearsal có thể ở Sprint 3, nhưng không ghi hoàn tất MS5 trước khi biết và thực hiện lịch bảo vệ.

### L13 — Tên file/version, report date và nhãn tiền công chưa nhất quán

**Ưu tiên:** Vừa. **Phân loại:** Thiếu metadata và chi phí chi tiết.

**Vị trí:** Project Plan: Document Name; 4.2; PDF 1,19–20.

**Phát hiện:** Metadata vẫn C2SE.05_ProjectPlan_v1.0.doc, Revision History mới nhất 1.1, file thực là .docx; Date Report trống. Salary Rate được dùng cho symbolic academic effort, và Other cost 150 USD chưa chia khoản.

**Cách xử lý:** Đồng bộ version/tên file/ngày phát hành; đổi nhãn thành estimated academic labor rate nếu không phải lương. Bổ sung dự toán nhỏ cho domain/hosting/API/in ấn và giả định free tier; tổng 1.494 USD hiện tính đúng.

### L14 — Số trang bị cắt và caption bị bỏ riêng cuối trang

**Ưu tiên:** Vừa. **Phân loại:** Lỗi hình thức đã xác nhận.

**Vị trí:** Project Plan: footer, mục lục, Table 5/Table 11; PDF 14–22.

**Phát hiện:** Footer nội dung 10–18 chỉ hiển thị 1 trong PDF xuất bằng Word. Caption Table 11 nằm cuối PDF 21, bảng bắt đầu PDF 22; dòng Total Project Effort của WBS sang PDF 18 riêng. Figure 1 Scrum có chữ nhỏ khi đặt trong trang.

**Cách xử lý:** Sửa footer PAGE/khung chứa; giữ caption cùng bảng và dòng tổng cùng phần cuối WBS. Tăng độ nét/kích thước Figure 1 và dẫn nguồn. Cập nhật TOC/LOT sau bố cục cuối; không ghi nhận sai số trang mục lục cụ thể khi chưa chứng minh, vì heading và bảng có thể ở hai trang khác nhau.

### L15 — Production-ready, encrypted session storage, approved academic rate thiếu evidence

**Ưu tiên:** Vừa. **Phân loại:** Cam kết cần căn cứ.

**Vị trí:** Project Plan: 1.3, risk mitigation, 4.2; PDF 6,18,20–21.

**Phát hiện:** Plan dùng các từ mạnh như production-ready, encrypted session storage và approved symbolic academic rate nhưng không dẫn checklist triển khai, cơ chế lưu phiên hoặc nguồn phê duyệt.

**Cách xử lý:** Dùng academic prototype/release candidate nếu chưa đạt production checklist. Chỉ ghi mã hóa phiên khi có cơ chế chứng minh; JWT ký không tự chứng minh storage đã mã hóa. Tỷ giá 2 USD/giờ ghi giả định do nhóm chọn nếu chưa có duyệt chính thức.


## Đối chiếu hai file và quyết định đã duyệt

### X01 — Luồng tự tạo Workspace/MM chưa theo quyết định operator cấp

**Ưu tiên:** Cao. **Phân loại:** Lệch quyết định đã duyệt trong hội thoại.

**Vị trí:** Proposal FR06/FR12, persona, Table 20; Plan 3.2.11–3.2.12; PDF Proposal 17,22,26,31.

**Phát hiện:** Proposal cho registered user tự tạo Workspace và thành Marketing Manager; quyết định trước đây của người dùng giữ cấp Marketing Manager qua người vận hành, người mới đăng ký chờ được mời/duyệt vào công ty. Plan có join-request nhưng Proposal chưa mô tả.

**Cách xử lý:** Cập nhật baseline chính thức: xác thực/đặt mật khẩu không cấp membership; user chọn công ty đã mở nhận yêu cầu; Manager duyệt/gán Team; operator/platform tạo doanh nghiệp/cấp MM. Đây là khác quyết định hội thoại, không phải mâu thuẫn tự thân nếu vẫn giữ proposal cũ.

### X02 — Task management bị loại trong Proposal nhưng có trong Plan

**Ưu tiên:** Cao. **Phân loại:** Lệch phạm vi.

**Vị trí:** Proposal 6; Plan 3.2.11; PDF Proposal 10, Plan 15.

**Phát hiện:** Proposal Outside scope loại task/project management và HR management; Plan thêm team & task assignment APIs và hệ thống đã dùng task gắn campaign.

**Cách xử lý:** Giới hạn rõ campaign task assignment tối thiểu thuộc phạm vi; general project/HR/payroll vẫn ngoài phạm vi. Thêm yêu cầu/acceptance cho task hoặc ghi extension được duyệt; không gán toàn bộ thành FR06 mà không giải thích.

### X03 — Celery async đối lập synchronous PDF guard

**Ưu tiên:** Cao. **Phân loại:** Hai cơ chế báo cáo khác nhau.

**Vị trí:** Proposal FR07; Plan Table 2 và 3.3.6–3.3.8; PDF Proposal 20, Plan 8,17.

**Phát hiện:** Proposal yêu cầu Celery job + notification + file tạm; Plan 3.3.8 nêu synchronous PDF export guard, còn responsibility của Phuc vẫn ghi Celery PDF/CSV.

**Cách xử lý:** Chốt thiết kế đang bàn giao: sync có giới hạn hay async. Nếu cả hai có thật thì mô tả ngưỡng chuyển, trạng thái job và test riêng. Không giữ hai mô tả như cùng một luồng đã triển khai.

### X04 — AI trends/ước lượng spend khác hồ sơ nguồn công khai

**Ưu tiên:** Cao. **Phân loại:** Hai sản phẩm FR09 khác nhau.

**Vị trí:** Proposal FR09; Plan 3.3.9–3.3.12; PDF Proposal 15, Plan 17.

**Phát hiện:** Proposal hứa AI tự tìm/tóm tắt xu hướng, estimated spend/frequency và Use as context; Plan chỉ rõ lưu hồ sơ nguồn, ngày thu thập, facts vs insights và UI links.

**Cách xử lý:** Tách core verified public research khỏi optional AI/provider. Không suy chi tiêu/CPA/ROAS riêng từ dữ liệu công khai. Nếu chưa có provider, ghi chưa cấu hình và không hứa tự động nghiên cứu; quyền Leader/Employee cũng phải chốt theo P07.

### X05 — Mock/sandbox chưa phản ánh đường Meta thật đã được trao đổi

**Ưu tiên:** Cao. **Phân loại:** Khác baseline triển khai cần chốt.

**Vị trí:** Proposal 8/10/12; Plan 1.3 và 3.2.17–3.2.20; PDF Proposal 36,38,42–52, Plan 6,16.

**Phát hiện:** Hai file cùng mô tả mock-only; trong phiên làm việc trước đã có kết nối Meta thật và lỗi quyền/token. Đây không phải mâu thuẫn giữa hai file, mà là khác hiện trạng được trao đổi.

**Cách xử lý:** Ghi ma trận provider: Meta live read/test được phép ở đâu, mock dùng khi nào, Google/TikTok mức nào, thao tác ghi/tốn tiền bị giới hạn ra sao. Không đổi thành live-complete nếu chưa kiểm chứng, không dùng tài khoản thật trong demo khi baseline cấm.

### X06 — Redis được mô tả như đang chạy nhưng Plan vẫn planned

**Ưu tiên:** Vừa. **Phân loại:** Chưa đồng nhất mức hoàn thành.

**Vị trí:** Proposal 10/12 và NFR01; Plan 2.1.2/3.3.13; PDF Proposal 23–24,38,44–51, Plan 13,17.

**Phát hiện:** Proposal kiến trúc ghi Redis cache/Celery là runtime; Plan mới evaluate/configure planned Redis. NFR01 còn là mục tiêu, không phải benchmark đã đạt.

**Cách xử lý:** Phân biệt planned architecture và deployed architecture. Nếu Redis có thật, dẫn cấu hình/test; nếu chưa, không vẽ thành thành phần bắt buộc đang dùng. Cache key phải gắn tenant/quyền, có invalidation; bổ sung kiểm thử không lộ dữ liệu chéo.

### X07 — Kiểm soát nội dung và System Admin chưa theo quyết định mới

**Ưu tiên:** Vừa. **Phân loại:** Thiếu baseline scope.

**Vị trí:** Proposal FR02/constraints/SA; Plan 3.2.24–3.2.26; PDF Proposal 13,25,34,36, Plan 16.

**Phát hiện:** Proposal chỉ nêu prohibited keyword, platform AI usage/quota/config; Plan thêm backend/RPC upload guard. Quyết định mới là rules nội bộ theo doanh nghiệp, chưa cloud trả phí; System Admin chỉ hiển thị membership, không áp quota.

**Cách xử lý:** Ghi core text guard, file quarantine/OCR/malware nếu thuộc bản bàn giao, phạm vi hạn chế của bộ quét và hành vi fail-closed. Tách platform defaults/tenant rules và quyền sửa. Bỏ cam kết quota enforcement khi chưa được chọn; không coi chỉ số kết nối là uptime hạ tầng.

### X08 — Hai tuần/sprint, block 5–5–4 tuần và Sprint 3 một tuần

**Ưu tiên:** Vừa. **Phân loại:** Cadence và lịch chưa thống nhất.

**Vị trí:** Proposal 11; Plan 3.3/Table 5/Table 11; PDF Proposal 39–40, Plan 12–18,22.

**Phát hiện:** Proposal nói sprint hai tuần nhưng đặt tên Sprint 1/2/3 cho 5/5/4 tuần. Plan có giải thích macro blocks nhưng chưa liệt kê các iteration hai tuần. Người dùng từng yêu cầu Sprint 3 hoàn thiện trong một tuần, khác lịch baseline 4 tuần trong hai file.

**Cách xử lý:** Chốt gọi ba khối là phases/release blocks hoặc có lịch iteration riêng; không tự đổi thành một tuần trong tài liệu lịch sử. Nếu chọn một tuần hiện tại, 184 giờ vượt capacity 112 giờ (7 ngày) hoặc 80 giờ (5 ngày) với 4 người × 4 giờ/ngày; cần rebaseline.

### X09 — Custom CSS không phản ánh stack UI đã chốt

**Ưu tiên:** Vừa. **Phân loại:** Lệch stack giao diện hiện hành.

**Vị trí:** Proposal: NFR02 và Technology Stack; PDF 23,38; repo CastraView/package.json.

**Phát hiện:** Proposal ghi responsive custom CSS. Quy tắc dự án hiện dùng Tailwind v4/shadcn JavaScript và theme tokens; package.json xác nhận tailwindcss/@tailwindcss/vite. React 19 và Vite 8 vẫn đúng major version.

**Cách xử lý:** Cập nhật mô tả UI thành React 19/Vite 8, Tailwind CSS v4, shadcn/ui và theme tokens nếu mô tả as-built. Nếu đây là baseline thiết kế cũ thì giữ lịch sử, bổ sung phần thay đổi được duyệt; không sửa version framework khi chưa có bằng chứng.

## Đối chiếu toàn bộ FR và NFR

| Yêu cầu | Công việc trong Plan | Điểm cần xử lý |
|---|---|---|
| FR01 | 3.1.13–3.1.16; 3.2.21/23 | P02–P04, P14, P18; L08–L09 |
| FR02 | 3.1.17–3.1.19; 3.2.24–3.2.26 | P08–P09; X07 |
| FR03 | 3.2.2–3.2.5; 3.2.9 | P03, P10, P14; L06/L08 |
| FR04 | 3.2.6–3.2.9; 3.2.22 | P02/P08/P09; L06 |
| FR05 | 3.3.2–3.3.5; 3.3.14–3.3.15 | P11/P14/P16/P26; L08 |
| FR06 | 3.2.10–3.2.12 | P04–P06; L07; X01/X02 |
| FR07 | 3.3.6–3.3.8 | P13; L09; X03 |
| FR08 | 3.1.9–3.1.12; 3.2.17–3.2.20 | P12/P26; X05 |
| FR09 | 3.3.9–3.3.12 | P07/P23; X04 |
| FR10 | 3.2.13–3.2.14 | P20/P26; X06 |
| FR11 | 3.2.15–3.2.16 | P16/P20/P25 |
| FR12 | 3.1.2–3.1.8 | P06/P15/P17; X01 |
| NFR01 | 3.1.20; 3.3.13–3.3.15 | P14/P26; L08; X06 |
| NFR02 | 3.3.21 nhắc Test Plan; chưa có task usability riêng | P14; L08; X09 |
| NFR03 | 3.2.10/23/24/26/27; 3.3.16–3.3.17 | P04–P08/P15/P19; L15 |
| NFR04 | 3.1.15; 3.1.21; 3.3.18–3.3.19 | Cần dẫn ca retry/fallback/idempotency trong Test Plan; P13 |
| NFR05 | 2.2.1/4; 3.1.27; 3.3.21–3.3.22 | L05/L11; P18/P22 |
| NFR06 | 2.1.3; 3.3.25–3.3.26 | P17; X06; L11 |

## Thứ tự sửa đề xuất

1. Chốt baseline nghiệp vụ: cấp Marketing Manager, self-approval, threshold, task scope, nguồn competitor và sync/async export.
2. Đồng bộ dates/version/milestone và cách gọi sprint/phases; giữ tổng giờ/chi phí đang đúng.
3. Sửa ma trận quyền thành hành động riêng; quy định Inactive, provenance, dữ liệu share và điều kiện global.
4. Cập nhật kiến trúc Auth/REST/RPC/RLS và số đếm dựa trên commit/schema cụ thể; tách mock/live/planned/deployed.
5. Bổ sung acceptance/evidence cho SMART, NFR, RLS, workflow, report và nguồn đối thủ.
6. Sửa caption/reference, footer, hàng bảng, comment, trang trắng và metadata; render lại cả hai file trước nộp.

## Giới hạn và bảo toàn nguồn

Đợt này là rà soát tài liệu, không chạy lại toàn bộ chức năng, không truy vấn Supabase hosted, không áp migration, không đọc .env và không kiểm chứng lại thông tin các website vendor. Kiểm tra repo chỉ đọc một số tên file, package versions, migration counts và API base URL để đối chiếu mô tả kiến trúc. Các khác biệt với quyết định hội thoại được ghi riêng nhóm X; chúng cần cập nhật baseline chính thức, không được lặng lẽ sửa lịch sử phê duyệt.

- CastraVision_Proposal_v1.4.docx: SHA-256 438962df264056efcc4348015be1f36c4861cd093eb0fcef029f58de43b37b00; xác nhận không đổi sau rà soát.
- 02_C2SE.05_Project_Plan.docx: SHA-256 9e26029d0034d94260bfdb29cee72a834cf7e08ec0afca262ea4b2fba6a37d35; xác nhận không đổi sau rà soát.