# Rà soát ba tài liệu CastraVision

Ngày rà soát: 06/12/2026. Bản báo cáo độc lập, không sửa ba file Word gốc.

Kết luận: ba tài liệu chưa nên được coi là một bộ baseline nhất quán để nộp hoặc nghiệm thu. Phát hiện 67 điểm cần sửa/làm rõ: 28 mức Cao và 39 mức Vừa. Đây là các nhóm phát hiện, không phải 67 lỗi chạy phần mềm độc lập; một số liên quan nhau và được dẫn chéo để sửa đồng bộ.

| Tài liệu | Phạm vi kiểm tra | Phát hiện |
| --- | --- | --- |
| User Stories v1.1 | 78 trang PDF; 34 stories; 42 caption bảng; 1 hình | 27 |
| Product Backlog v1.2 | 33 trang PDF; 14 PB; 8 caption bảng; 1 hình | 15 |
| Architecture Design v1.1 | 35 trang PDF; 27 caption bảng; 4 hình | 20 |
| Đối chiếu liên tài liệu | FR, C1–C8, WBS, chỉ tiêu, quyền và scope | 5 |

Ưu tiên cao nhất: A01/A02 sai định nghĩa FR và C1–C8; B02/B03 lệch WBS và phân chia Sprint; S07/S08/S23 mâu thuẫn quyền duyệt/xem; S13/B07 chốt an toàn chưa có đủ tiêu chí kiểm thử; A06–A13 thiếu hoặc sai đường Supabase, danh tính và ranh giới trong các bản vẽ.

## Cách kiểm tra và giới hạn

Mỗi file được đọc hai lượt: lượt 1 kiểm nội dung theo thứ tự, metadata, bảng, flow và acceptance criteria; lượt 2 đọc lại bản Word xuất PDF, đối chiếu flow–AC–matrix–nguồn, kiểm mã và số liệu, mở riêng ảnh gốc để đọc nhãn/đường nối. Đã xem đủ 146 trang xuất từ Microsoft Word và cả sáu ảnh nhúng. Hai lượt là rà soát tài liệu; không có nghĩa đã chạy toàn bộ chức năng của hệ thống hai lần.

Vị trí PDF trong báo cáo là số trang vật lý, đếm từ trang đầu, vì số trang in trong file bị cắt ở nhiều trang hai chữ số. Table trong phát hiện dùng số caption hiển thị, không dùng chỉ số table XML. Chỉ số XML gồm cả metadata/revision: lần lượt 44, 10 và 29 bảng.

Đối chiếu thêm bản Proposal v1.4 và Project Plan đã rà soát trước đó trong cùng ngày. Một số khẳng định implementation được kiểm đọc mã hiện tại: authentication.py, identity.py, rag.py, strategy.py, campaign_api.py, manager_tools_api.py, Dockerfile và SQL migrations. Không thay code, không gọi Meta/AI, không đọc token, không chạy migration hoặc ghi Supabase trong lượt rà tài liệu này. Không khẳng định schema hosted hiện tại đã được kiểm trực tiếp.

Mức Cao: sai định nghĩa, quyền, workflow, ranh giới bảo mật hoặc baseline có thể dẫn tới xây/test sai. Mức Vừa: thiếu điều kiện nghiệm thu, nguồn chưa đủ, trạng thái chưa chốt, lỗi phiên bản/bố cục. Proposed và benchmark target không được tự coi là implemented/verified.

## User Stories — kết quả hai lượt

### S01 — Phiên bản User Stories không khớp (Vừa)

**Vị trí:** Trang đầu; Revision History, PDF 1–2

**Bằng chứng / ảnh hưởng:** Tên file và trang đầu là v1.1 nhưng revision mới nhất là 1.0; mô tả dòng 1.0 còn dẫn Backlog v1.1 trong khi §1.1 dẫn v1.2.

**Hướng sửa:** Bổ sung dòng phát hành v1.1, ngày/người thực hiện và đúng baseline Backlog v1.2.

### S02 — Ghi nhầm trường đại học (Cao)

**Vị trí:** §1.4, Table 1, PDF 8

**Bằng chứng / ảnh hưởng:** Ba tham chiếu Proposal, Project Plan và template ghi FPT University; Architecture §6 ghi Duy Tan University International School.

**Hướng sửa:** Xác minh tên đơn vị theo mẫu chính thức rồi thay đồng bộ, không giữ thông tin trường từ template khác.

### S03 — Sai số bảng nguồn có tính hệ thống (Cao)

**Vị trí:** Source Authority Reference của 34 story; §4.1

**Bằng chứng / ảnh hưởng:** C1–C8 được dẫn thành Proposal Table 21 và permission rows thành Table 22. Trong Proposal đã đối chiếu: conditions là Table 19, permission matrix Table 20, routing Table 21, FR traceability Table 22. FR03 còn dẫn Table 7 thay vì Table 6; FR06 dẫn Table 11 thay vì Table 9.

**Hướng sửa:** Rà toàn bộ 34 ô Source Authority theo số caption hiển thị; không lấy chỉ số XML table làm số bảng. Xem bảng ánh xạ nguồn ở cuối báo cáo.

### S04 — Tham chiếu WBS không còn khớp Plan (Vừa)

**Vị trí:** §1.4, §6 Table 39, US-FR08-02

**Bằng chứng / ảnh hưởng:** Dẫn WBS 1.1–4.9, 2.3, 4.1, 4.4, 4.7, 3.6… theo hệ WBS cũ; Plan hiện dùng 3.1.*, 3.2.*, 3.3.* cho ba Sprint.

**Hướng sửa:** Đổi sang mã công việc thực tế và dẫn đúng Table 5 của Plan; ghi rõ bản Plan và ngày baseline.

### S05 — Dẫn sai số bảng ngay trong chính file (Vừa)

**Vị trí:** §1.4, §3.2, §3.3, §4.1, §6–9

**Bằng chứng / ảnh hưởng:** §1.4 nói Table 3 nhưng caption là Table 1; §3.2 nói Table 4 nhưng caption Table 2; §6 nói Table 41 nhưng caption Table 39; tiếp tục lệch +2 ở các bảng cuối.

**Hướng sửa:** Dùng cross-reference tự động theo caption rồi cập nhật toàn bộ trường tham chiếu.

### S06 — Bản vẽ bị xoay, cắt phần dưới và không có đường quan hệ (Cao)

**Vị trí:** Figure 1, PDF 10, ảnh gốc stories/image1.png

**Bằng chứng / ảnh hưởng:** Ảnh gốc 1200×680 chứa thanh cuộn; phần Platform Administration bị cắt ngay trong ảnh. Trong Word ảnh còn xoay 90°. Các actor và module chỉ là các khối không có association; khó gọi là complete use-case mapping.

**Hướng sửa:** Xuất lại từ nguồn vẽ, đủ toàn bộ khung và bỏ thanh cuộn; đặt ngang đúng chiều, chia tổng quan/quyền theo role nếu cần; thêm liên kết actor–use case và legend cho quyền có điều kiện.

### S07 — Cấm tự duyệt nhưng lại cho Manager tự duyệt (Cao)

**Vị trí:** §4.1–4.2 C5; US-FR01-04 AC, PDF 25

**Bằng chứng / ảnh hưởng:** C5 cấm mọi role duyệt nội dung do mình tạo; AC US-FR01-04 cho Marketing Manager self-approve workspace strategy. Actor của story lại chỉ ghi Leader/Employee.

**Hướng sửa:** Chốt một chính sách; nếu giữ ngoại lệ Manager cho strategy thì ghi rõ loại bản ghi, điều kiện và audit trong C5, actor, routing và test.

### S08 — Quyền xem draft của cả Team quá rộng (Cao)

**Vị trí:** US-FR01-02 postconditions/AC, PDF 22

**Bằng chứng / ảnh hưởng:** Story cho strategy Draft hiển thị với mọi thành viên cùng Team; C1/C8 chỉ cho Employee xem bản của mình hoặc bản Team đã Approved.

**Hướng sửa:** Nêu rõ Leader/Manager được xem team draft, Employee chỉ own draft hoặc approved snapshot; thêm test Employee khác cùng Team bị từ chối.

### S09 — Trạng thái chưa được chuẩn hóa (Vừa)

**Vị trí:** US-FR01-01; US-FR01-03; US-FR02-03; US-FR04-01/04

**Bằng chứng / ảnh hưởng:** Có Active Workspace Strategy, Draft, immutable Draft, Pending, Pending_Approval, Revision_Requested, Revision_Saved, Escalated và Escalated_To_Manager; chưa có bảng ánh xạ. US-FR01-01 flow cho publish Active nhưng AC chỉ save Draft.

**Hướng sửa:** Lập một state machine dùng chung: mã lưu DB, nhãn UI, hành động, role, điều kiện, kết quả; tách trạng thái duyệt và thông tin người nhận xử lý.

### S10 — Ngưỡng cấu hình được nhưng luồng duyệt cố định 20% (Cao)

**Vị trí:** §4.3; US-FR06-03 đối chiếu US-FR04-02/04

**Bằng chứng / ảnh hưởng:** US-FR06-03 cho Manager đổi ngưỡng thành 15% (range 0–100), nhưng nhiều precondition/flow/AC vẫn hard-code 20%. Một số đoạn chỉ cấm tăng tổng ngân sách, C3 lại cấm mọi thay đổi tổng.

**Hướng sửa:** Dùng delegated_threshold đang hiệu lực, mặc định 20%; định nghĩa công thức tỷ lệ, mẫu số, làm tròn và các test đúng ngưỡng/vượt ngưỡng/thay đổi tổng/cross-team.

### S11 — Hành vi khi thiếu dữ liệu trái Proposal (Cao)

**Vị trí:** US-FR03-01 E1, PDF 32; Proposal FR03 Exceptions

**Bằng chứng / ảnh hưởng:** User Stories cho dữ liệu <7 ngày vẫn chạy conservative fallback weighting; Proposal yêu cầu báo insufficient data và không tạo recommendation.

**Hướng sửa:** Chọn chính sách được duyệt, định nghĩa số quan sát/ngày tối thiểu và phân biệt rule-based fallback với dự báo có chứng cứ.

### S12 — Thiếu điều kiện toán học và cơ sở dự báo (Vừa)

**Vị trí:** US-FR03-01 AC; US-FR03-02 flow, PDF 32–33

**Bằng chứng / ảnh hưởng:** Flow kiểm min<=max và sum(min)<=100 nhưng chưa kiểm sum(max)>=100. AC yêu cầu predicted CPA/ROAS improvement nhưng không định nghĩa mô hình hay công thức.

**Hướng sửa:** Bổ sung 0<=min<=max<=100, tổng max đủ 100%, tổng phân bổ/tiền sau làm tròn; chỉ hiển thị dự báo khi có provider/mô hình và nhãn nguồn, không suy doanh thu tương lai từ tỷ trọng ngân sách.

### S13 — Chốt kiểm soát nội dung chưa có bộ AC xuyên suốt (Cao)

**Vị trí:** US-FR02-01/03; US-FR04-03; US-FR08-01

**Bằng chứng / ảnh hưởng:** AC hiện chủ yếu chặn từ cấm ở prompt trước gọi LLM. Chưa mô tả đầy đủ đầu ra LLM, sửa tay, nội dung reviewer sửa, upload, API gọi trực tiếp, OCR/ảnh/video và trường hợp scanner lỗi.

**Hướng sửa:** Đưa phạm vi chốt chặn đã thống nhất vào US/AC: kiểm phía server trước lưu/gửi duyệt, normalize, kết quả block/review/allow, quarantine, log, test theo từng role; nội dung chưa quét không được coi là sạch.

### S14 — Giới hạn nền tảng thiếu loại quảng cáo và nguồn (Vừa)

**Vị trí:** US-FR02-01/02 AC, PDF 27–29

**Bằng chứng / ảnh hưởng:** 125/40 ký tự Facebook, 100 TikTok, tỷ lệ 1:1/16:9/9:16 được mô tả như quy tắc tuyệt đối cho cả nền tảng; chưa có format, phiên bản hoặc link specification tương ứng.

**Hướng sửa:** Gắn từng giới hạn với đúng ad format và ngày xác minh từ tài liệu chính thức; phân biệt giới hạn kỹ thuật với khuyến nghị. Không kết luận mọi format dùng chung một bộ số.

### S15 — Tạo Workspace và cấp Manager không khớp mô hình vận hành (Cao)

**Vị trí:** US-FR06-01, PDF 45–46; US-FR06-04

**Bằng chứng / ảnh hưởng:** AC cho bất kỳ newly registered user tạo Workspace rồi trở thành Manager; luồng System Admin tạo công ty/cấp lời mời Manager đang dùng không được mô tả tương ứng.

**Hướng sửa:** Chốt self-service hay operator provisioning; tách đăng ký Auth, xác minh email, gia nhập và cấp role; không ngầm tự cấp Manager chỉ từ email đã xác minh.

### S16 — Lời mời và bảo vệ thành viên chưa đủ ca kiểm thử (Vừa)

**Vị trí:** US-FR06-02, PDF 47–48

**Bằng chứng / ảnh hưởng:** Có token expiration và last Manager protection nhưng không có TTL cụ thể, email không khớp, dùng lại token, lời mời thu hồi, lời mời hết hạn, đồng thời xóa/hạ quyền Manager cuối.

**Hướng sửa:** Thêm AC cho từng nhánh; quy định reassign Leader hay fallback Manager, quyền bị thu hồi có tác dụng thế nào với phiên và liên kết cũ.

### S17 — Metadata-only đang mâu thuẫn với email/IP và user identity (Cao)

**Vị trí:** US-FR06-04; US-FR11-03; US-FR12-03

**Bằng chứng / ảnh hưởng:** C7/glossary cấm employee PII tuyệt đối nhưng stories cho System Admin thấy owner email, email danh sách user và user ID/IP security log. Không định nghĩa ngoại lệ metadata bảo mật.

**Hướng sửa:** Lập allowlist field theo mục đích: contact doanh nghiệp, định danh kỹ thuật, IP đã giới hạn; phân biệt personal profile bị cấm và security metadata được phép, kèm retention/masking.

### S18 — Phạm vi khi Workspace bị khóa chưa nhất quán (Vừa)

**Vị trí:** C6; US-FR06-04 flow/AC; Table 40

**Bằng chứng / ảnh hưởng:** Flow nói all user actions blocked, C6 chỉ liệt kê create/edit/approval, AC nói create/approve. Matrix còn thiếu C6 ở nhiều thao tác nghiệp vụ.

**Hướng sửa:** Định nghĩa read/export/download/background job/invite khi suspended; áp điều kiện toàn cục thay vì chỉ gắn rời ở vài story; thêm kiểm thử trực tiếp API.

### S19 — Chưa chốt vòng đời báo cáo và xử lý báo cáo lớn (Vừa)

**Vị trí:** US-FR07-01/02, PDF 51–53

**Bằng chứng / ảnh hưởng:** Retention window chưa có thời hạn; lẫn dữ liệu lịch sử được query với thời gian tồn tại file. Chưa thể hiện guard 512 KiB đã có trong Plan/code hoặc cách xử lý quá giới hạn.

**Hướng sửa:** Bổ sung format, snapshot, quyền người yêu cầu, hết hạn/thu hồi quyền, đồng bộ hay nền, giới hạn và thông báo lỗi; đồng bộ D-02 với Plan.

### S20 — Schema import và nơi lưu chưa chính xác (Vừa)

**Vị trí:** US-FR08-01, PDF 54–55

**Bằng chứng / ảnh hưởng:** Ghi commit vào campaign_metrics, nhưng migration/code import hiện dùng campaign_performance. Chưa liệt kê đủ raw columns, campaign được chọn, tiền tệ, UTC, 5 MB/2.000 dòng và lặp batch.

**Hướng sửa:** Ghi đúng bảng/field thực; Team/currency lấy từ campaign được cấp quyền; định nghĩa duplicate/idempotency và toàn bộ validation, giữ nguyên nguyên tắc atomic đã nêu rõ.

### S21 — Competitor research thiếu điều kiện bắt buộc về nguồn thật (Cao)

**Vị trí:** US-FR09-01, PDF 57–58

**Bằng chứng / ảnh hưởng:** Flow cho web search hoặc simulated dataset; AC chỉ BrandX/organic skincare và estimated ad frequency, không bắt buộc URL/ngày thu thập/nguồn từng nhận định.

**Hướng sửa:** Bổ sung persisted source URL, ngày truy cập, bằng chứng công khai, facts tách insight, nhãn demo; không tự suy spend/CPA/ROAS/frequency nếu nguồn không cung cấp. Đồng bộ Plan 3.3.9–12.

### S22 — Own-record và quyền audit cần đúng theo loại bản ghi (Vừa)

**Vị trí:** C1; US-FR10-01/02; US-FR11-01

**Bằng chứng / ảnh hưởng:** C1 định nghĩa created-by nhưng notification phải theo recipient; US-FR11-01 AC ghi any user/all roles trong khi Employee không được mở workspace audit. Dispatcher chưa có nhánh Team thiếu Leader.

**Hướng sửa:** Tách created_by, recipient_id, requested_by theo entity; giới hạn audit AC đúng Manager/Leader, kiểm DB/API bất biến và nhánh fallback Manager khi không có người duyệt.

### S23 — Approved item không đồng nghĩa mọi version đều được công khai (Cao)

**Vị trí:** US-FR11-02 AC, PDF 63

**Bằng chứng / ảnh hưởng:** Employee xem bản Team đã duyệt được cho đọc version 1 original draft và version 2 approved edit; có thể lộ nội dung draft vốn bị C8 cấm.

**Hướng sửa:** Chốt quyền trên từng snapshot; chỉ cho xem versions được duyệt/công khai hoặc ghi rõ ngoại lệ lịch sử và hạn chế trường dữ liệu; thêm test draft nhạy cảm trong lịch sử.

### S24 — Mật khẩu và khóa tài khoản thiếu chi tiết kiểm chứng (Vừa)

**Vị trí:** US-FR12-01/03, PDF 65, 68

**Bằng chứng / ảnh hưởng:** Story nói hệ thống tự re-hash bcrypt/update user record nhưng danh tính do Supabase Auth quản lý; khóa tài khoản đòi revoke session ngay mà chưa phân biệt access JWT/refresh token và API đang chạy.

**Hướng sửa:** Mô tả đúng gọi Supabase Auth, xác minh current password, password policy, logout/reset/session revoke; test token cũ sau lock, không sửa hash ở bảng nghiệp vụ.

### S25 — Bao phủ mã FR chưa chứng minh bao phủ chức năng (Vừa)

**Vị trí:** §6 Table 39; §7 Tables 40–41; §8

**Bằng chứng / ảnh hưởng:** Có đủ 34 IDs và đủ FR01–12 nhưng còn khẳng định 100%/zero omissions dù nhiều AC thiếu nhánh và [PROPOSED] chưa duyệt. NFR usability chỉ 5 người, khác Backlog 10.

**Hướng sửa:** Đổi thành mapped coverage; thêm requirement/AC/test ID, kết quả/evidence và trạng thái proposed/approved/implemented/verified; không gọi mapping là test pass.

### S26 — Lỗi template và dàn trang (Vừa)

**Vị trí:** Header; footer từ PDF 16 trở đi; PDF 78

**Bằng chứng / ảnh hưởng:** Header vẫn Capstone 2 Project plan Document. Số trang hai chữ số bị cắt còn 1/2/3…; PDF 78 gần như trắng chỉ còn header/footer. Một số cột Conditions/Priority tách từ và bảng kéo quá nhiều trang.

**Hướng sửa:** Đổi tên header, chỉnh khung số trang đủ rộng, bỏ trang trắng cuối, cân cột và cho hàng dài chia trang hợp lý; cập nhật TOC/LOT sau cùng.

### S27 — Hiệu quả và usability không có bằng chứng tương ứng (Vừa)

**Vị trí:** §2.4; §6 NFR02

**Bằng chứng / ảnh hưởng:** Văn bản khẳng định giảm turnaround >70%; workflow Employee trong NFR02 gồm tạo strategy nhưng cần C4 bật. Không mô tả baseline, bộ người dùng hoặc cách đo.

**Hướng sửa:** Ghi đây là mục tiêu/giả thuyết khi chưa đo; chuẩn bị brief, dữ liệu, C4, thời gian và tỷ lệ hoàn thành theo test protocol thống nhất.

## Product Backlog — kết quả hai lượt

### B01 — Metadata và niên biểu đáng ngờ (Vừa)

**Vị trí:** Trang đầu và Revision History, PDF 1–2

**Bằng chứng / ảnh hưởng:** Trang đầu thiếu v1.2 trong filename. Lịch sử tháng 3/4-2026 nói đã dựa Proposal v1.4/Plan v1.1, trong khi baseline Proposal ghi cập nhật tháng 10-2026.

**Hướng sửa:** Đối chiếu lịch sử thực, không tự đặt ngày thay thế; ghi ngày phát hành/baseline đúng và tên file có version.

### B02 — WBS sai hệ và sai bảng nguồn Project Plan (Cao)

**Vị trí:** §2.4 Table 3, PDF 17–21; §7 Table 8

**Bằng chứng / ảnh hưởng:** Các dòng gắn 2.1=FR12, 2.2=FR08, 3.1=FR03, 4.*=Sprint 3. Plan hiện có 2.1 Kick-off, 2.2 Create Document và 3.1/3.2/3.3 là các Sprint; Table 6 là cost person/hours, không phải schedule.

**Hướng sửa:** Xây lại mapping tới Plan Table 5 và leaf codes 3.1.*,3.2.*,3.3.*. Chỉ giữ bảng tổng hợp cũ nếu có bảng quy đổi rõ ràng.

### B03 — Phân chia Sprint 1 khác Plan dù tổng 672 đúng (Cao)

**Vị trí:** §2.4 Table 3

**Bằng chứng / ảnh hưởng:** Cộng các dòng: Sprint 1=258 giờ (76 inception +182 development), Sprint 2=230, Sprint 3=184. Plan tách Initial30+Startup46 và Sprint1=182. Tổng cả hai vẫn672.

**Hướng sửa:** Tách Initial/Startup thành phase trước Development hoặc giải thích envelope 258; không đồng thời gọi 258 và182 là cùng effort Sprint1. Tổng phần trăm đang100,5% do làm tròn, thêm chú thích.

### B04 — Nguồn Proposal bị trỏ nhầm (Vừa)

**Vị trí:** Table 1 Source Authority; §5 Table 6

**Bằng chứng / ảnh hưởng:** PB05 dẫn Table 21 cho C3/C5; PB07 dẫn Table 11 thay vì FR06 Table 9; PB09 dẫn Table 15 thay vì FR07 Table 13; PB10 dẫn Table 16 thay vì FR08 Table 14; PB11 dẫn Table 9 thay vì 7; PB12 dẫn Table 12 thay vì 10; PB13 dẫn Table 13 thay vì 11; PB14 dẫn Table 17 thay vì 15; mọi NFR dẫn Table 14 thay vì 16.

**Hướng sửa:** Sửa từng nguồn theo caption thực và version nguồn, dùng cross-reference hoặc danh mục kiểm soát.

### B05 — Actor bảng khác phạm vi được mô tả (Vừa)

**Vị trí:** PB06; Figure 1

**Bằng chứng / ảnh hưởng:** PB06 As a/an chỉ Manager/Leader nhưng So that và hình có Employee read-only. Hình PB13 không ghi Employee version history, trong khi bảng PB13 có.

**Hướng sửa:** Liệt kê actor theo từng hành động và điều kiện C1/C2/C8; không gom quyền audit và version history thành một quyền chung.

### B06 — Đang trộn tính năng đề xuất với baseline đã có (Cao)

**Vị trí:** PB08; Figure 1; §4 System Admin

**Bằng chứng / ảnh hưởng:** Bảng PB08 đánh dấu nhiều mục [PROPOSED], hình lại trình bày quota/global config/account locks/security log như chức năng sẵn có; thiếu trọng tâm create company/invite Manager của luồng vận hành hiện tại.

**Hướng sửa:** Ghi rõ trạng thái từng capability, thêm AC và quyền metadata; chỉ số thành viên không được đổi thành hạn mức/quota bắt buộc khi chưa được duyệt.

### B07 — Không thể chứng minh an toàn chung bằng keyword pre-screen (Cao)

**Vị trí:** §3 CST-05; §6 Table 7 AI Safety

**Bằng chứng / ảnh hưởng:** Mục tiêu 100% rejection of prohibited terms chỉ có dictionary/regex trước gọi LLM. Không có tập kiểm thử hay kiểm đầu ra/sửa tay/upload; CST-05 diễn đạt như bảo đảm tuân thủ ad-network policies.

**Hướng sửa:** Giới hạn100% vào tập kiểm thử xác định; nêu false-positive/false-negative, normalization, quét output và upload, trạng thái review, kiểm phía server; không coi keyword filter là chứng nhận tuân thủ toàn bộ.

### B08 — Tự thêm SLA/cam kết nhưng ghi là nguồn Proposal (Cao)

**Vị trí:** §5 NFR01, NFR03–05; §6

**Bằng chứng / ảnh hưởng:** Các mức FR02 p95 ≤ 5 giây, 100.000 records, 50 concurrent users, bcrypt cost ≥ 12, 99% uptime, daily backup/PITR, RPO 24 giờ và coverage 75% chưa được chứng minh chỉ bằng tham chiếu NFR của Proposal hiện có.

**Hướng sửa:** Đánh dấu proposed target có chủ sở hữu/điều kiện đo/phê duyệt; nếu đã thực hiện thì đính kèm benchmark/coverage/restore evidence. Không mô tả PITR là đã có khi chưa xác minh môi trường.

### B09 — Chuẩn UI và mẫu usability không đồng bộ (Vừa)

**Vị trí:** §5 NFR02; §6 User Task Efficiency

**Bằng chứng / ảnh hưởng:** Backlog yêu cầu Material Design 3 và 10 SME testers; User Stories dùng Tailwind 4/shadcn và ít nhất 5 người. Breakpoints chỉ có dấu ≥ mà chưa nêu ma trận màn hình.

**Hướng sửa:** Chốt design system theo repo/UI mẫu, protocol người dùng thống nhất và thiết bị/viewport cụ thể; tách framework CSS với tiêu chí accessibility.

### B10 — Rollback nội dung chưa có story/điều kiện đi kèm (Vừa)

**Vị trí:** Table 3 Audit; PB13; User Stories FR11

**Bằng chứng / ảnh hưởng:** Bảng Sprint ghi content version rollback, PB13 chỉ inspect immutable history và stories chỉ view diff; chưa có ai được restore và có ghi đè audit không.

**Hướng sửa:** Bỏ rollback khỏi baseline nếu chưa duyệt, hoặc thêm story restore bằng phiên bản mới với quyền, workflow duyệt và audit append-only.

### B11 — Email và quota warning thiếu story xác minh (Vừa)

**Vị trí:** PB12; User Stories FR10

**Bằng chứng / ảnh hưởng:** PB12 yêu cầu email notifications và quota warnings, nhưng hai stories FR10 chủ yếu in-app/read và reviewer dispatch; chưa mô tả preference, gửi lỗi, retry, dedup và nguồn quota.

**Hướng sửa:** Tách email optional khỏi in-app mặc định; nêu provider/config/evidence, không cam kết gửi thật chỉ từ việc có danh sách notification.

### B12 — Phạm vi mock-only và campaign tasks cần cập nhật (Vừa)

**Vị trí:** §3 CST-04/CST-08; Figure 1; Architecture ADR-05

**Bằng chứng / ảnh hưởng:** Tài liệu tuyệt đối chỉ mock/test, loại general task management; hình lại nói Employee task tracking. Cần phân biệt campaign task tối thiểu với quản lý công việc tổng quát, live read Meta với thao tác chi tiêu thật.

**Hướng sửa:** Lập bảng included/excluded hiện hành, mock/read-only live/external write; ghi đúng baseline và ngoại lệ đã duyệt, không mô tả mọi connector như tương đương.

### B13 — Hình là ảnh chụp UI và thiếu đường interaction (Vừa)

**Vị trí:** Figure 1, PDF 7; ảnh backlog/image1.png

**Bằng chứng / ảnh hưởng:** Có thanh cuộn dọc/ngang trong ảnh; actor cards đứng rời không có đường nối dù tên Role Interaction. Legend dùng Must-have Very High/Should-have High trong khi bảng dùng High/Medium. PB03 thêm System Scheduled không có trong actor bảng.

**Hướng sửa:** Xuất hình sạch từ nguồn, thêm relation/legend và trạng thái proposed; dùng cùng priority High/Medium và loại actor scheduled nếu chưa có yêu cầu.

### B14 — Backlog chưa đủ dữ liệu để dùng nghiệm thu/sắp ưu tiên (Vừa)

**Vị trí:** §2.3–2.4; §7

**Bằng chứng / ảnh hưởng:** 14 IDs đầy đủ nhưng tất cả chỉ High/Medium theoFR; thiếu thứ tự thực sự, acceptance/test link, dependency, trạng thái hoàn thành và evidence. Fully Covered chỉ dựa mapping.

**Hướng sửa:** Giữ PB01–14 như feature-level backlog, liên kết 34 US, WBS/task và test. Nếu dùng làm sprint backlog triển khai, bổ sung owner/order/estimate/status mà không tự đặt story points.

### B15 — Lỗi chia bảng và số trang (Vừa)

**Vị trí:** PDF 8,17,21,24; footer từ logical10

**Bằng chứng / ảnh hưởng:** Trang8 gần như chỉ có đoạn mở đầu; các caption/table header nằm lẻ cuối trang17,21,24. Nhiều từ ở cột hẹp bị tách; footer hai chữ số bị cắt.

**Hướng sửa:** Giữ caption với hàng dữ liệu đầu, chỉnh chiều rộng cột/margins, mở rộng page-number field; cập nhật TOC/LOT sau khi dàn lại.

## Architecture Design — kết quả hai lượt

### A01 — Gán sai nội dung của FR01–FR12 (Cao)

**Vị trí:** §3.1, PDF 9–10

**Bằng chứng / ảnh hưởng:** FR03 bị mô tả thành Audience & Persona Synthesis; FR05 thành Campaign Re-evaluation; FR07–09 thành Historical Upload/Mock Adapters/Alerts; FR10–12 thành Budget Optimization/Dashboard/Export. Các mã này thực tế có nghĩa khác hoàn toàn.

**Hướng sửa:** Thay bằng danh mục FR chuẩn ở phụ lục báo cáo và đồng bộ tất cả UC, driver và cross-view mapping.

### A02 — Gán sai hầu hết C1–C8 (Cao)

**Vị trí:** §4.1 Table 19, PDF 18–19

**Bằng chứng / ảnh hưởng:** Table 19 gán C1–2 = Financial/Tenant, C3–4 = Approval/File Upload, C5–6 = SoD/Default Team, C7–8 = Notification/AI Quota. C1 thực tế là own records, C4 là policy, C6 là Workspace Active, C7 là metadata-only và C8 là approved read-only.

**Hướng sửa:** Viết đủ tám dòng đúng định nghĩa Proposal Table 19; sandbox, upload, Default Team và quota dùng mã constraint riêng, không tái sử dụng C1–C8.

### A03 — Employee được mô tả cấu hình Business Profile (Cao)

**Vị trí:** UC01, Table 6; E03 Table 4, PDF 13–14

**Bằng chứng / ảnh hưởng:** UC01 có actor Manager/Employee cùng một flow tạo hoặc gia nhập Workspace và cấu hình Business Profile ban đầu; Table 4 ghi AI strategy/file upload mà không có điều kiện C4.

**Hướng sửa:** Tách Manager/operator provisioning khỏi Employee join; Employee chỉ xem Business Profile; gắn C4 cho strategy/import, tránh một flow cấp quyền chung cho nhiều actor.

### A04 — Actor các use case không đồng bộ quyền (Cao)

**Vị trí:** UC02–04, UC07, Tables 7–9,12

**Bằng chứng / ảnh hưởng:** UC02 thiếu Leader; UC03 và UC04 thiếu Marketing Manager; UC07 ghi All Workspace Roles rồi cho export, khiến Employee được hiểu là có quyền xuất báo cáo.

**Hướng sửa:** Tách xem dashboard khỏi export; actor của import/generate phải đủ đúng role và điều kiện C1/C2/C4/C8 theo từng hành động.

### A05 — Use case/quality thiếu điều kiện đo và ngoại lệ (Vừa)

**Vị trí:** UC06; UC08; QA01–02

**Bằng chứng / ảnh hưởng:** UC06 chỉ có Approved/Rejected, thiếu revision, resubmit, C5 và C3/cross-team; UC08 nói token usage như tính năng sẵn có. QA01 yêu cầu specialist tạo profile trong 5 phút, khác quyền Employee và phép đo 80%/90%; QA02 chưa định nghĩa tải/cache.

**Hướng sửa:** Bổ sung liên kết stories/AC và test scenario có stimulus, môi trường, tải và response measure; telemetry chưa có dữ liệu phải hiển thị đúng trạng thái.

### A06 — Context thiếu actor và đối tác Auth, quyền Admin quá rộng (Cao)

**Vị trí:** Figure1 System Context, PDF11

**Bằng chứng / ảnh hưởng:** Hình chỉ có Marketing Specialist, SME Owner và System Administrator; thiếu Leader riêng. Không vẽ Supabase Auth dù §3.2.2 mô tả cloud Auth. Mũi tên Admin ghi Manage users, roles and workspaces và Audit logs, không giới hạn platform metadata.

**Hướng sửa:** Vẽ đủ bốn role; thêm Supabase Auth/managed data; ghi rõ System Admin chỉ quản trị nền tảng và tách workspace audit khỏi platform security log.

### A07 — Ranh giới hệ thống ngoài lẫn với mock nội bộ (Vừa)

**Vị trí:** Figure1 và§3.2.2

**Bằng chứng / ảnh hưởng:** Digital Advertising Networks được gọi external cloud nhưng lại là sandboxed mock adapters. Email Service có trong hình nhưng không có trong danh sách external. LLM/RAG bị gom thành dịch vụ ngoài trong khi RAG engine nằm trong backend.

**Hướng sửa:** Tách OpenAI bên ngoài với orchestration/RAG nội bộ; đặt mock adapter trong boundary, live Meta nếu có thì ở ngoài; đánh dấu email theo trạng thái cấu hình.

### A08 — C&C chưa thể hiện Supabase và đường kiểm quyền (Cao)

**Vị trí:** Figure2 C&C, PDF20; §5.1 Table21

**Bằng chứng / ảnh hưởng:** Hình chỉ có React → Django → Strategy → RAG → local PostgreSQL/OpenAI, thiếu Supabase Auth/PostgREST/RPC/RLS trong khi prose mô tả membership qua httpx. Hình có nhãn Sprint 1 nhưng văn bản dùng để giải thích toàn hệ thống.

**Hướng sửa:** Giữ hình cũ như snapshot Sprint 1 hoặc xuất C&C hiện hành; bổ sung browser Auth, JWT, Workspace context, API → Supabase, protocol và trust boundary.

### A09 — Redis/Celery và đường embedding chưa rõ (Vừa)

**Vị trí:** Figure2 C&C

**Bằng chứng / ảnh hưởng:** Redis và Celery bị gộp một component. RAG vừa tạo embeddings vừa search nhưng không thể hiện đường RAG/worker → embedding provider, chỉ có orchestrator → OpenAI.

**Hướng sửa:** Tách broker/cache, worker, ingestion và retrieval; ghi rõ synchronous/background và task trigger thực tế; management command không đồng nghĩa tự dispatch từ API.

### A10 — Module View trộn cấu trúc mã với luồng runtime (Vừa)

**Vị trí:** Figure3 Module, PDF24; §5.2 Table22

**Bằng chứng / ảnh hưởng:** Mũi tên gọi là source-code dependency nhưng nhãn HTTP/JSON, invokes, retrieves mô tả runtime. Django bootstrap vẽ như khởi tạo React. Bảng module chưa bao phủ platform, membership, reporting, competitor và content safety.

**Hướng sửa:** Giữ quan hệ phụ thuộc package trong Module View; đưa runtime call sang C&C; React được khởi động bằng Vite/Compose, không phải Django bootstrap.

### A11 — Allocation thiếu Supabase Cloud và vai trò của hai DB (Cao)

**Vị trí:** Figure4 Allocation, PDF27; §5.3 Table23

**Bằng chứng / ảnh hưởng:** Hình đặt durable application data trong local PostgreSQL; prose lại đặt tenant relational data tại Supabase Cloud. Table 23 chỉ liệt kê local nodes, thiếu hosted Auth/PostgREST.

**Hướng sửa:** Vẽ môi trường native/Docker dev và Supabase hosted rõ ràng; ghi nơi lưu từng loại dữ liệu, HTTPS 443 với Supabase và SQL 5432 với local DB. PostgreSQL container không đại diện đầy đủ Supabase stack.

### A12 — Mạng và phiên bản triển khai chưa khớp (Vừa)

**Vị trí:** Figure4; Table23, PDF28–29; CastraView/Dockerfile:1

**Bằng chứng / ảnh hưởng:** Hình có cả browser → backend và frontend container → backend nhưng không giải thích Vite proxy. Table 23 ghi HTTPS 5173 trong môi trường Vite/runserver dev. Table ghi Node 20 nhưng CastraView/Dockerfile hiện dùng node:24-alpine.

**Hướng sửa:** Chú thích direct API hay dev proxy, host public URL và Docker DNS; ghi đúng HTTP dev và TLS termination của production; đồng bộ Node 24 theo build file.

### A13 — Nguồn danh tính và role Admin khác mã hiện tại (Cao)

**Vị trí:** §5.7 items1–2, PDF32–33; authentication.py/identity.py

**Bằng chứng / ảnh hưởng:** Tài liệu nói middleware verify bằng Supabase secret key và mọi role lấy từ workspace_members. Active authenticate_request gọi verified_identity → Auth /auth/v1/user; platform_role lấy từ Auth app_metadata và bị chặn vào Workspace API. Hàm JWKS cũng tồn tại nhưng không nên đồng nhất với đường đang gọi.

**Hướng sửa:** Mô tả đúng đường identity đang dùng, phân biệt platform role với membership role; ghi ngoại lệ public auth routes, không khẳng định mọi client request đều cần JWT.

### A14 — Kết luận RAG nhất quán trong khi cách ly vector chưa chốt (Cao)

**Vị trí:** §5.4 G03/G05; §5.7 item3; D-01

**Bằng chứng / ảnh hưởng:** G03 ghi Consistent nhưng G05/D-01 thừa nhận KnowledgeChunk và search_knowledge có phạm vi global. Stories NFR03 yêu cầu mọi vector query có scope. Mã global tồn tại chưa tự chứng minh endpoint đang dùng bị rò dữ liệu.

**Hướng sửa:** Lập trace endpoint → service → retrieval → store; chỉ ghi Consistent cho phần có bằng chứng. Chốt shared knowledge chỉ chứa dữ liệu công khai hay có tenant-private data; thêm negative test trước khi kết luận lỗi bảo mật.

### A15 — Bằng chứng implementation thiếu snapshot (Vừa)

**Vị trí:** §5.4 G07; ADR-05; §5.3

**Bằng chứng / ảnh hưởng:** G07 gọi ad integration là mock fixtures, ADR ghi Confirmed nhưng thiếu commit/ngày/môi trường. Dẫn docker-compose line 3/66 không chứng minh container đang chạy hay API ngoài hoạt động.

**Hướng sửa:** Ghim commit, môi trường và test artifact; phân biệt configured, implemented, running và verified. Cập nhật Meta connector và media worker nếu thuộc baseline hiện hành.

### A16 — Quyết định báo cáo vẫn Pending dù Plan đã chọn guard (Vừa)

**Vị trí:** D-02 Table27; §5.1 reports; Plan3.3.8

**Bằng chứng / ảnh hưởng:** D-02 nêu sync dưới 30 campaigns hoặc async Celery; Plan 3.3.8 ghi synchronous guard 512 KiB và code kiểm 524288 raw bytes sau render. Số campaign không bảo đảm kích thước file.

**Hướng sửa:** Ghi quyết định hiệu lực, guard đo raw bytes trước base64, giới hạn input và timeout; giữ async như enhancement nếu chưa duyệt.

### A17 — Ma trận cross-view chưa đủ bằng chứng (Vừa)

**Vị trí:** §5.5 Table25

**Bằng chứng / ảnh hưởng:** Table 25 chỉ có sáu elements; thiếu Supabase Auth/relational store, worker, email, ads adapters và platform registry. Nhiều dòng System Context ghi Within boundary dù hình context không phân rã nội bộ.

**Hướng sửa:** Mapping bằng element ID và node ID thực có; dùng N/A khi view không biểu diễn. Bổ sung external/runtime/security boundaries và phạm vi FR được hỗ trợ.

### A18 — Đường dẫn nguồn và bảng Risk sai (Vừa)

**Vị trí:** §1.2 Table1; §3.3 QA03/QA05

**Bằng chứng / ảnh hưởng:** Bốn đường dẫn docs/*.docx trong Table 1 không tồn tại trong checkout hiện tại; hai spec Markdown có tồn tại. QA03/QA05 dẫn Proposal Table 31 (Risk 5/2), nhưng Proposal hiện chỉ có captions tới Table 23 và không có caption Risk Table 31.

**Hướng sửa:** Ghi vị trí phát hành tài liệu thực và version/hash. Dẫn risk bằng đúng tài liệu/bảng/ID, không dùng chỉ số XML; không coi đường dẫn không tồn tại là bằng chứng đã xác minh.

### A19 — Ngoại lệ bất biến audit chưa đồng bộ (Vừa)

**Vị trí:** §5.7 audit; US-FR11-01; PB13

**Bằng chứng / ảnh hưởng:** Architecture ghi ngoại lệ cascade khi xóa Workspace; Stories/Backlog ghi vĩnh viễn không edit/delete ở mọi role. Chưa phân biệt quyền ứng dụng với chủ sở hữu DB và bảo trì dữ liệu.

**Hướng sửa:** Nêu rõ quyền ứng dụng, ngoại lệ xóa Workspace/retention và log bảo trì; chỉ khẳng định hosted policy đã kiểm thử khi có bằng chứng trực tiếp.

### A20 — Template và phạm vi bốn hình chưa đồng nhất (Vừa)

**Vị trí:** Header/footer; PDF16,21; bốnfigures

**Bằng chứng / ảnh hưởng:** Header vẫn Project plan Document; footer hai chữ số bị cắt. Một số caption/header bảng nằm lẻ cuối trang. Chữ trong hình nhỏ; ba hình có nhãn Sprint 1 nhưng file ngày 01/12 mô tả kiến trúc toàn hệ thống.

**Hướng sửa:** Đổi header/footer, giữ caption với nội dung; xuất vector hoặc ảnh đủ phân giải theo khổ ngang; ghi rõ archived Sprint 1 hay current architecture.

## Đối chiếu chung và các điểm phải thống nhất

### X01 — Chưa có baseline chung để nghiệm thu (Cao)

**Vị trí:** Cả ba file và Proposal/Project Plan

**Bằng chứng / ảnh hưởng:** Stories coi C1–C8 và 34 US là binding; Backlog thêm SLA và hệ WBS khác; Architecture đổi nghĩa FR/C. D-01/D-02/D-03 còn Pending nhưng nhiều nơi ghi Confirmed hoặc 100% aligned.

**Hướng sửa:** Chốt danh mục yêu cầu, version, ngày/commit và một decision register có chủ sở hữu; chỉ cập nhật trạng thái sau quyết định và bằng chứng.

### X02 — Chỉ tiêu và phương pháp đo chưa thống nhất (Vừa)

**Vị trí:** NFR01/NFR02 và các khẳng định quality của ba file

**Bằng chứng / ảnh hưởng:** 8 giây strategy, 5 giây copy, 2 giây dashboard, 5 phút workflow, 80% task completion, 90% positive rating, 5 và 10 testers là các phép đo khác nhau, không thay thế lẫn nhau.

**Hướng sửa:** Lập bảng metric, đơn vị, tập người dùng, số mẫu, tải, cache warm/cold, điểm bắt đầu/kết thúc đo, tiêu chí và evidence; tách mục tiêu khỏi kết quả đã đo.

### X03 — Phân quyền phải đủ entity, field và state (Cao)

**Vị trí:** NFR03, FR11/FR12 và các bản vẽ

**Bằng chứng / ảnh hưởng:** Chưa rõ quyền theo approved snapshot, recipient của notification, requester của report và platform metadata. Chỉ ẩn nút không chứng minh API/RLS từ chối.

**Hướng sửa:** Lập test matrix role × workspace × team × owner × state; test API trực tiếp, lịch sử, download link, policy toggle và phiên bị thu hồi.

### X04 — Thiếu định nghĩa chung các chỉ số marketing (Vừa)

**Vị trí:** Các story và backlog về import/analytics

**Bằng chứng / ảnh hưởng:** Raw spend/revenue/clicks/impressions/conversions chưa có quy tắc tổng hợp, chia cho 0, tiền tệ, UTC, attribution, nguồn và chống trùng. Average CPA dễ bị hiểu thành trung bình các tỷ số.

**Hướng sửa:** Định nghĩa CTR = tổng clicks / tổng impressions × 100; CPA = tổng spend / tổng conversions; ROAS = tổng revenue / tổng spend trong cùng phạm vi, kỳ và tiền tệ; trả null khi mẫu số bằng 0. Không chia theo ngân sách kế hoạch hoặc lấy trung bình ROAS các dòng.

### X05 — Phạm vi tài liệu chưa theo kịp thay đổi (Vừa)

**Vị trí:** Scope/system-admin/content-safety/competitor/media

**Bằng chứng / ảnh hưởng:** Content/media safety, nguồn công khai của đối thủ, tạo công ty và campaign task đã được yêu cầu nhưng chưa đặc tả đầy đủ trong ba file.

**Hướng sửa:** Thêm change record và story/AC theo phạm vi đã duyệt; phân biệt demo/synthetic/public-verified và planned/configured/verified; không gọi số liệu mô phỏng là kết quả quảng cáo thực.

## Bảng định nghĩa chuẩn để sửa đồng bộ

Các số bảng sau đã đối chiếu theo caption hiển thị trong bản Proposal được cung cấp trước đó. Không thay số theo thứ tự XML hoặc theo trí nhớ.

| Mã | Nội dung | Proposal Table |
| --- | --- | --- |
| FR01 | Customer Analysis & Marketing Strategy Recommendation | 4 |
| FR02 | Multi-Channel Content Generation | 5 |
| FR03 | Budget Allocation Optimization | 6 |
| FR04 | Content/Budget Approval & Editing | 8 |
| FR05 | Performance Monitoring Dashboard | 12 |
| FR06 | Workspace Management & RBAC | 9 |
| FR07 | PDF/CSV Report Export | 13 |
| FR08 | Campaign Data Import & Normalization | 14 |
| FR09 | Competitor Analysis & Market Trends | 7 |
| FR10 | Notification Center | 10 |
| FR11 | Audit Log & Version History | 11 |
| FR12 | Account & Business Profile Management | 15 |

| Nguồn | Caption đúng |
| --- | --- |
| NFR01–06 | Table 16 |
| Role definitions | Table 17 |
| Persona mapping | Table 18 |
| C1–C8 | Table 19 |
| Role permission matrix | Table 20 |
| Approval routing | Table 21 |
| Role-to-FR traceability | Table 22 |

## Định nghĩa C1–C8

| Mã | Ý nghĩa cần giữ |
| --- | --- |
| C1 | Own records. Làm rõ created_by, recipient hoặc requester theo từng entity. |
| C2 | Chỉ dữ liệu Team mà người dùng thuộc hoặc dẫn dắt. |
| C3 | Ngưỡng Manager ủy quyền; mặc định đề xuất 20%; không đổi tổng ngân sách hoặc chuyển cross-team. |
| C4 | Policy Manager bật/tắt quyền Employee; strategy draft mặc định bật, import mặc định tắt theo baseline. |
| C5 | Không tự duyệt/từ chối proposal của mình; phải chốt ngoại lệ Manager strategy. |
| C6 | Workspace Active; định nghĩa chính xác các hành động bị khóa. |
| C7 | Platform metadata/aggregate only; chốt allowlist và ngoại lệ security metadata. |
| C8 | Approved items only, read-only; cần quyền theo từng version/snapshot. |

## Đối soát số liệu và điểm không nên sửa nhầm

| Hạng mục | Kết quả đã kiểm |
| --- | --- |
| User Stories | 34 ID duy nhất, đủ mặt trong matrix; số story theo FR: 4,3,3,5,2,4,2,2,1,2,3,3. Không thiếu ID chỉ vì tổng bảng XML là44. |
| Product Backlog | PB01–PB14 đủ14 ID; FR01–FR12 đều có mapping, nhưng mapping không chứng minh đủ AC hoặc test pass. |
| Backlog effort | 258 +230 +184 =672 giờ. Trong258 đã gồm76 giờ inception. Tổng phần trăm in theo dòng100,5% là sai lệch làm tròn, không phải thêm3,36 giờ. |
| Project Plan đối chiếu | Initial30 +Startup46 +Sprint1 182 +Sprint2 230 +Sprint3 184 =672 giờ. Development596 giờ; Plan Table5 mới là schedule. |
| WBS gợi ý sửa | FR12/FR08/FR01/FR02 chủ yếu3.1.*; FR03/FR04/FR06/FR10/FR11 chủ yếu3.2.*; FR05/FR07/FR09 và final checks3.3.*. Phải map đến leaf task cụ thể, không tự gán cả Sprint cho một FR. |
| Phạm vi hình | Stories1 +Backlog1 +Architecture4 =6 ảnh. Đã xem cả ảnh gốc và vị trí đặt trong Word. |
| OOXML | Không thấy tracked insertions/deletions, comments hoặc chuỗi Error! tham chiếu hỏng trong kiểm tra cấu trúc ba file. Điều này không có nghĩa nội dung tham chiếu đúng. |
| Report implementation | Đã xác minh code render_report() chạy đồng bộ và guard524288 raw bytes; không kết luận cần Celery để mới xuất được báo cáo. |
| Legacy RAG | KnowledgeChunk và search_knowledge() có tồn tại, chưa có workspace filter trong hàm đã đọc. Không tự suy ra mọi endpoint hiện tại đều dùng hàm đó hoặc đã lộ dữ liệu. |

## Thứ tự xử lý đề xuất

1. Chốt danh mục FR/C và baseline Proposal–Plan–Stories–Backlog–ADD; giải quyết C5, ngưỡng C3, onboarding, phạm vi Admin và C8 version history trước.

2. Sửa WBS/source references và trạng thái proposed/approved/implemented/verified. Giữ tổng672 giờ, phân chia rõ76 giờ khởi tạo và182 giờ Sprint1 development.

3. Cập nhật sáu hình từ nguồn vẽ: đủ actor/đường nối, Supabase Auth/PostgREST/DB, mock versus live, broker/worker, môi trường triển khai và legend. Không phóng to ảnh chụp bị cắt rồi coi là đã đủ nội dung.

4. Bổ sung AC cho revision loop, direct API permission, safety input/output/manual/upload, import atomic/duplicates, competitor sources, report guard và session/lock.

5. Đưa benchmark/coverage/usability thành protocol có dữ liệu đo. Cuối cùng sửa header/footer, bảng bị tách, trang trắng, TOC/LOT/LOF và render kiểm lại trước phát hành.

## Nhật ký hai lượt và bảo toàn bản gốc

| File | Lượt 1 | Lượt 2 |
| --- | --- | --- |
| User Stories | Đọc toàn bộ34 stories và các mục1–9, metadata, rules, glossary. | Đọc lại AC/nguồn/matrix; kiểm34 IDs, xem78 trang và hình gốc; đối chiếu quyền/state/Proposal/Plan. |
| Product Backlog | Đọc đủPB01–14, Sprint, constraints, stakeholders, NFR vàquality. | Cộng giờ/tỷ lệ, kiểmactor/FR/WBS/nguồn; xem33 trang và hình gốc, đối chiếu vớiStories/Plan. |
| Architecture | Đọc đủmục1–6, UC/QA,4views,gap,ADR,D-01–04 vàreferences. | Đọc lại maps và prose; xem35 trang,4ảnh gốc; kiểm các claims identity/RAG/import/report/deployment bằng code đọc-only. |

CastraVision_UserStories_v1.1.docx — SHA-256 không đổi: 7a6e1683763dbe00f2bd92122a49f4280082dbb0e28e85d7592c8450edef1858

CastraVision_Product_Backlog_v1.2.docx — SHA-256 không đổi: 72c472ab9d6137a63512983d789d81f2d739976b8d700e0d963576b786aa129d

05_C2SE.05_Architecture_Design_v1.1.docx — SHA-256 không đổi: 4512f79394835cf1df5f9c217e7da09b44b09a0ec50155dd96294d03beefa4c0

Báo cáo dựa trên đúng ba bản file được cung cấp và bằng chứng đã nêu. Hai lượt kiểm không bảo đảm tuyệt đối không còn lỗi; các giới hạn chưa kiểm runtime/hosted đã được giữ rõ để tránh kết luận quá mức.
