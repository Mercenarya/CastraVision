# Báo cáo Phân tích & Khắc phục Feedback (2026-12-04)

Tài liệu này tổng hợp kết quả rà soát 10 hạng mục chưa tick trong [Summary.md](./Summary.md), đối chiếu với [2026-12-04-role-functions-and-e2e-checklist-TESTED (2).md](./2026-12-04-role-functions-and-e2e-checklist-TESTED%20(2).md) và [README.md](./README.md), phân tách rõ:
1. Các lỗi code/UI/API **đã sửa trực tiếp**.
2. Các hạng mục **phụ thuộc cấu hình `.env` hoặc nhà cung cấp bên ngoài (Meta / AI)** — giữ nguyên `.env` và phản hồi lại để cấu hình khi kiểm thử E2E thật.

---

## 1. Các lỗi code / UI / API đã sửa

### 1.1. `EM-02` — Lỗi fallback dữ liệu giả lập khi Meta Ads lỗi hoặc chưa cấu hình (FAIL → Đã sửa)
- **Nguyên nhân gốc rễ:**
  - Frontend tại `CastraView/src/member/screens/EmployeeCampaigns.jsx` dùng fallback cứng `'volga advertisement (1459980572331391)'` và các số giả lập `11 / 3 / 5 / 1` (kèm toán tử `||` khiến giá trị `0` hợp lệ cũng bị ghi đè thành `11`, `3`, `5`, `1`).
  - Tình trạng tương tự cũng xuất hiện ở `CastraView/src/leader/screens/LeaderCampaigns.jsx` và `CastraView/src/company-admin/screens/ManagerCampaigns.jsx`.
  - Ở backend, `CastraServices/meta_client.py` (`_request` và `batch_request`) chưa bắt `requests.RequestException`, nên khi mất kết nối / timeout tới Meta Graph API sẽ ném lỗi chưa xử lý (`500`) thay vì `MetaAPIError(..., code="META_UPSTREAM_UNAVAILABLE", status=503)`.
- **Nội dung đã sửa:**
  - `CastraView/src/member/screens/EmployeeCampaigns.jsx`, `CastraView/src/leader/screens/LeaderCampaigns.jsx`, `CastraView/src/company-admin/screens/ManagerCampaigns.jsx`:
    - Loại bỏ toàn bộ chuỗi cứng `'volga advertisement (1459980572331391)'` và các số fallback `11 / 3 / 5 / 1`.
    - Thay bằng `?? 0` cho các bộ đếm và trạng thái trung tính (`error ? 'Chưa kết nối Meta Ads' : 'Chưa cấu hình tài khoản Meta Ads'`).
  - `CastraServices/meta_client.py`:
    - Bọc `self.session.request(...)` (có retry) và `self.session.post(...)` trong `try ... except requests.RequestException`, chuyển đổi thành `MetaAPIError(..., code="META_UPSTREAM_UNAVAILABLE", status=503)`.
  - `CastraServices/test_meta_two_way_sync.py`:
    - Bổ sung unit test `test_request_exception_maps_to_503_meta_api_error` xác nhận lỗi mạng/timeout trả về HTTP `503` với mã `META_UPSTREAM_UNAVAILABLE`.

### 1.2. `SEC-04` — Global Loading Dialog thiếu nhãn ngữ cảnh cho luồng cấu hình/hồ sơ/gửi duyệt (PARTIAL → Đã bổ sung & kiểm thử)
- **Nguyên nhân gốc rễ:**
  - `resolveLoadingLabel()` trong `CastraView/src/lib/loadingBus.js` chưa có nhánh mô tả riêng cho `workspace/env-settings`, `business-profile`, `leader/submit`, `leader/revise`, `leader/campaigns`, `manager/reports`, `manager/competitors`, khiến dialog hiển thị nhãn chung `"Đang xử lý yêu cầu..."`.
- **Nội dung đã sửa:**
  - `CastraView/src/lib/loadingBus.js`: Bổ sung các thông điệp tiếng Việt theo ngữ cảnh cho các nhóm endpoint trên.
  - `CastraView/src/components/GlobalLoadingDialog.test.jsx`: Bổ sung test xác minh nhãn `"Đang lưu cấu hình tích hợp Workspace..."` cho `workspace/env-settings/` và xác minh dialog tự động đóng lại khi request thất bại (reject).

---

## 2. Các hạng mục phụ thuộc `.env` / môi trường ngoài (cần bạn cấu hình để test E2E)

| Mã | Trạng thái trong Summary | Nguyên nhân & Hành động cần thực hiện từ phía cấu hình |
| :--- | :--- | :--- |
| **MM-02** | `PARTIAL` | Cần điền đầy đủ khóa thật trong `.env` (`NVIDIA_API_KEY`, `FB_ACCESS_TOKEN`, `FB_AD_ACCOUNT_ID`, `FB_PAGE_ID`) và bấm **Nạp từ .env & Lưu Supabase** trên giao diện Cài đặt Workspace để kiểm tra lưu/đọc cấu hình mã hóa. |
| **MM-06** | `WAIT_EXTERNAL` | Cần Workspace có `FB_ACCESS_TOKEN` hợp lệ và tài khoản quảng cáo test (`act_ID`) để xác minh thao tác CRUD 2 chiều (tạo/sửa/tạm dừng/bật/lưu trữ/xóa) lên Meta Graph API. |
| **LD-06** | `WAIT_EXTERNAL` | Tương tự `MM-06`, cần `FB_ACCESS_TOKEN` + `act_ID` test thật để kiểm thử CRUD Meta Ads ở vai trò Leader. |
| **LD-03**, **LD-04** | `PARTIAL` | Các nút và payload API đã nối, nhưng cần `NVIDIA_API_KEY` hợp lệ và kết nối tới AI provider để kiểm thử sinh chiến lược / kịch bản thực tế. |
| **EM-03** (phần AI), **EM-04** | `PARTIAL` | Cần `NVIDIA_API_KEY` hợp lệ để chạy AI validation/scoring thực tế. |

### Ghi chú thiết kế / sản phẩm không sửa tự ý
- **EM-01 (`PARTIAL`)**: Dữ liệu nội bộ (`campaigns`, `workspace_tasks`) phân tách theo Team, trong khi Meta Ads hierarchy đồng bộ theo Ad Account cấp Workspace — đúng với thiết kế kiến trúc hiện tại.
- **EM-03 / Mục #2 trong `README.md`**: `CastraView/src/member/screens/EmployeeReferences.jsx` hiện cung cấp nút **"Tạo bản nháp chiến lược"** (`WorkflowStudio kind="strategy"`), khớp với mô tả luồng dữ liệu trước đó; giữ nguyên để tránh xóa nhầm tính năng chủ đích nếu chưa có yêu cầu thay đổi phân quyền.

---

## 3. Kết quả kiểm thử sau chỉnh sửa

- **Backend (`CastraServices`)**:
  - Lệnh: `E:\CastraVision\CastraVision\.venv\Scripts\python.exe manage.py test CastraServices`
  - Kết quả: `Ran 102 tests in 5.634s — OK` (`0` lỗi).
- **Frontend (`CastraView`)**:
  - `npm run lint` (`oxlint`): `Found 20 warnings and 0 errors.` (`0` lỗi).
  - `npm run build` (`vite build`): `✓ built in 1.04s`.
  - `npx vitest run src/components/GlobalLoadingDialog.test.jsx src/pages/SettingsPage.leader.test.jsx`: `2 passed (2)` file test, `6 passed (6)` test case.

