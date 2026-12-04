Un-checked: 10

**1. MM-02 | Cấu hình `.env` & Token (Mã hóa Fernet → Supabase)**: Vào `Settings` → tab `Cấu hình .env & Token` → bấm **Nạp từ .env & Lưu Supabase** (đảm bảo có `NVIDIA_API_KEY`, `FB_ACCESS_TOKEN`, `FB_AD_ACCOUNT_ID`, `FB_PAGE_ID`) → reload trang kiểm tra trạng thái `Supabase (Đã mã hóa)` và các secret đều bị che (`•••••`).

**Kết quả 04/12/2026: PARTIAL.** Giá trị giả được mã hóa Fernet, lưu DB, đọc lại che khóa; UI reload đúng nguồn Supabase và input secret rỗng. Đã bấm lưu trên UI. Chưa thử nút nạp .env; không đọc .env và không xác nhận khóa Meta/AI hợp lệ.


---



**2. MM-06 | Meta Ads Full CRUD & Soft-Delete**:

**Kết quả 04/12/2026: WAIT_EXTERNAL.** Chưa chạy CREATE/ACTIVE/đổi ngân sách/DELETE lên Meta thật. Bạn xác nhận có tài khoản test nhưng chưa cung cấp Workspace, act_ID và cấu hình an toàn để xác định đích. Không dùng token cũ trong chat.

- Tạo Campaign/AdSet/Ad mới → kiểm tra mặc định **`PAUSED`**.
- Bật `ACTIVE` hoặc sửa ngân sách → kiểm tra `meta_sync_logs` ghi `SUCCESS` (không lộ token).
- Xóa (`DELETE`) một test Ad/Campaign trên Meta → kiểm tra Meta nhận `DELETED` và DB soft-delete (`sync_status = DELETED`).

---

**3. LD-03 | Strategy Studio + AI Validation**: Nhập Mục tiêu & Đối tượng → bấm **Phân tích & Đánh giá AI** → áp dụng đề xuất cải thiện → tạo nháp chiến lược và gửi Manager duyệt (không tự approve bài mình).
**Kết quả 04/12/2026: PARTIAL.** Tạo chiến lược nhập tay, gửi/duyệt và chặn tự duyệt đã kiểm chứng. Chưa gọi provider AI thật để xác nhận phân tích và áp dụng cải thiện.

---



**4. LD-04 | Duyệt Proposal của Employee**:
**Kết quả 04/12/2026: PARTIAL.** Request revision có lý do, thông báo, Employee sửa/gửi lại và Leader approve đều chạy qua API/DB thật. Chưa kiểm chứng AI chấm đủ 5 tiêu chí với provider thật.

- Bấm **Phân tích & Đánh giá AI** ngay trong `LeaderProposalReview` để xem điểm 5 tiêu chí.
- Thử nhánh **Request revision** (nhập lý do) → xác nhận Employee nhận thông báo & thấy lý do.
- Sau khi Employee sửa & Submit lại → bấm **Approve** (`ad_contents.status = approved`).

---

**5. LD-06 | Meta Ads Publish & Quyền hạn**:

**Kết quả 04/12/2026: WAIT_EXTERNAL.** Chưa publish creative/ad hoặc Pull Sync thành công với Meta test thật; không đánh dấu đạt chỉ dựa vào mock.

- Đẩy `ad_contents` đã `approved` lên Meta (`POST /creative/`) → kiểm tra tạo `AdCreative` + `Ad` ở trạng thái **`PAUSED`**.
- Chạy `Pull Sync` → kiểm tra hiển thị đủ số **Nhóm QC** và **Quảng cáo** trong từng chiến dịch.

---

**6. EM-01 | My Tasks & Assigned Campaigns**: Đăng nhập → kiểm tra chỉ thấy Task giao cho mình và Campaign thuộc Team của mình.
**Kết quả 04/12/2026: PARTIAL.** My Tasks và API campaign nội bộ đã chứng minh giới hạn theo người/Team, foreign-Team detail bị chặn. Nhưng Assigned Campaigns UI hiện là Meta hierarchy, chưa xác minh danh sách live Meta theo Team; không coi API nội bộ là bằng chứng cho màn Meta.

---



**7.EM-02 | Meta Ads Read-only (Kế thừa kết nối của Manager)**: Mở màn hình Meta Ads của Employee → xác nhận tải thành công danh sách Campaign, số **Nhóm QC (`adsets.length`)**, số **Quảng cáo (`ads.length`)** và Insights; gọi `POST/PUT/DELETE` vào Meta phải trả `403`.
**Kết quả 04/12/2026: FAIL.** Tái hiện thật: khi Meta API lỗi, màn Assigned Campaigns vẫn hiện tài khoản volga advertisement và số đếm 11/3/1/5/1/1 dù danh sách rỗng. Backend bị ngắt mạng provider trong môi trường QA trả 500 chung. Employee POST/PUT/DELETE/SYNC bị 403 đúng; phần read/live counts chưa đạt.

---

**8. EM-03 | Strategy Reference → Content Gen 5 phần**:
**Kết quả 04/12/2026: PARTIAL.** UI có chọn chiến dịch, approved strategy và đủ 5 ô biên tập. Chưa gọi AI thật để kiểm chứng body đúng 300 ký tự, không lặp hook, áp dụng toàn bộ và loading của lần sinh. Ngoài ra Employee UI/API cho tạo strategy draft, khác mô tả Strategy Reference chỉ đọc; cần chốt nghiệp vụ, chưa chứng minh leo thang quyền duyệt.

- Chọn **Campaign** + **Approved Strategy**.
- Dùng **AI Agent Content Studio** nhập yêu cầu + số ký tự (VD: `300`) → kiểm tra **Global Loading Dialog** (icon 12 vạch tròn) hiển thị và kết quả tách đủ 5 phần (`Proposal Title`, `Hook (0–3s)`, `Headline`, `Body copy`, `Call to action`).
- Bấm **Áp dụng toàn bộ** → kiểm tra Body đúng số ký tự, Hook không bị lặp trong Body.

---



**9. EM-04 | AI Validation & Brand Safety**: Bấm **Phân tích & Đánh giá AI** để xem điểm/đề xuất → áp dụng cải thiện → chạy **Content Safety Check** kiểm tra từ khóa cấm của Manager.
**Kết quả 04/12/2026: PARTIAL.** Quy tắc Brand Safety doanh nghiệp lưu thật và phát hiện cụm từ đã cấu hình. Chưa kiểm chứng điểm/cải thiện từ AI thật. Check quy tắc không phải bằng chứng có chốt chặn mọi đường ghi.

---

**10. SEC-04 | UX Global Loading Dialog**: Xác nhận mọi thao tác ghi (`POST/PUT/PATCH/DELETE`) đều bật `GlobalLoadingDialog` với thông điệp đúng ngữ cảnh và tự đóng khi hoàn tất hoặc báo lỗi.
