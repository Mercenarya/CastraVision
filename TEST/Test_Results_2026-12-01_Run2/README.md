# Báo Cáo Kiểm Chứng Kết Quả Test — Lần 2

- **Thời gian kiểm thử**: `2026-12-01 20:34 (UTC+7)`
- **Nhánh Git**: `main`
- **Tài liệu tham chiếu**: [`TEST/CastraVision_Test_Cases_English.xlsx`](../CastraVision_Test_Cases_English.xlsx)

---

## 1. Tổng Quan Kết Quả (Lần 2)

| Hạng mục | Lệnh thực thi | Tổng số | Đạt (PASS) | Lỗi / Thất bại | Thời gian | Trạng thái |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Backend Django Tests** | `python manage.py test CastraServices` | 86 tests | **85** | **1** (Error) | 2.030s | ⚠️ 98.8% Pass |
| **Frontend Vitest** | `npx vitest run` | 58 files (156 tests) | **51 files** (**146 tests**) | **7 files** (**10 tests**) | 41.57s | ⚠️ 93.6% Pass |
| **Frontend Linter** | `npm run lint` (`oxlint`) | 296 files | **0 errors** | 0 errors (23 warnings) | 335ms | ✅ PASS |
| **Frontend Production Build** | `npm run build` (`vite build`) | 2.435 modules | **100%** | 0 | 1.55s | ✅ PASS |

---

## 2. Xác Nhận Chi Tiết & So Sánh Với Lần 1

- **Độ ổn định**: Kết quả lần 2 khớp **100%** với lần 1 (`85/86` Backend, `146/156` Frontend, `0` lỗi lint, build thành công).
- **Backend (1 lỗi giữ nguyên)**:
  - `CastraServices.test_competitor_research.MetaConnectorSafetyTests.test_unscoped_connector_never_reads_credentials_or_returns_fake_live_success` — do test kỳ vọng khóa endpoint Meta Ads (`503`), trong khi hệ thống đang mở kết nối Meta Ads API trực tiếp.
- **Frontend (7 files / 10 tests fail giữ nguyên)**:
  - `src/member/screens/EmployeeCampaigns.test.jsx` (2 failed)
  - `src/pages/membership/PersonnelDialogs.test.jsx` (`useLanguage must be used within a LanguageProvider`)
  - `src/member/EmployeePresentation.test.jsx` (1 failed)
  - `src/App.test.jsx` (1 failed ở `ImportScreen`)
  - Cùng các test còn lại trong 7 file fail liên quan đến sự khác biệt giữa test cũ từ nhánh merge và giao diện mới.

