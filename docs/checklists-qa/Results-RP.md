
**BÁO CÁO CÁC CẬP NHẬT 04-12-2026**

---

### 1. Phân tích & Đánh giá đối chiếu (`META-01` → `META-12`)

Các báo cáo trong `docs/Reports/` được lập tại mốc commit `198538f` (trước khi triển khai Giai đoạn 2). Khi đối chiếu với trạng thái code hiện tại:

| Mã vấn đề trong Báo cáo                                                                                                                                                            | Trạng thái sau khi đối chiếu với code hiện tại                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **META-01** (Thiếu DDL/Migration trong repo)                                                                                                                                      | **Đã có đủ migration tái lập**: [20261202150000_workspace_env_settings.sql](file:///e:/CastraVision/CastraVision/supabase/migrations/20261202150000_workspace_env_settings.sql) và [20261203120000_meta_two_way_sync.sql](file:///e:/CastraVision/CastraVision/supabase/migrations/20261203120000_meta_two_way_sync.sql). |
| **META-02, META-03, META-06, META-07** (Dùng file JSON `meta_campaigns_store.json`, canonical fallback giả `is_live=true`, `_load_store >= 5`, `_save_store` nuốt lỗi) | **Đã loại bỏ hoàn toàn** trong [meta_ads_api.py](file:///e:/CastraVision/CastraVision/CastraServices/meta_ads_api.py); dùng credential mã hóa Fernet riêng theo `workspace_id`, chưa cấu hình thì fail-closed `503 META_WORKSPACE_CONNECTION_REQUIRED`.                                                        |
| **META-08** (Update giả success, tạo `ACTIVE` mặc định)                                                                                                                     | **Đã xử lý**: Tạo mới mặc định `PAUSED`, Update đẩy Meta thành công trước mới commit Supabase, lỗi đánh dấu `SYNC_FAILED`.                                                                                                                                                                              |
| **META-09** (Thiếu `conversions`, `revenue`, `roas`, `cpa`, mẫu số `0`)                                                                                               | **Còn thiếu một phần** trong `pull_sync()` của `meta_sync_service.py` (chưa trích `actions`/`action_values` để tính `conversions`/`revenue`/`roas`/`cpa` và xử lý mẫu số `0`).                                                                                                                 |
| **META-10** (Secret redaction trong `meta_sync_logs` & test `anon` / role)                                                                                                     | **Cần bổ sung** redaction `access_token`/`app_secret` trước khi ghi `meta_sync_logs` và mở rộng test `401 anon` + zero-denominator.                                                                                                                                                                              |
| **META-11** (`product_name`, `product_sku`, `product_price` chưa có bảng riêng)                                                                                          | **Giữ phạm vi theo báo cáo**: Chưa có nghiệp vụ/catalog sản phẩm chính thức trong DB, nên giữ ở mức metadata trình bày, không tự tạo cột giả vào bảng Meta.                                                                                                                                            |

---

### 2. Các phần đã hoàn thiện thêm theo yêu cầu của tài liệu

1. **Ẩn toàn bộ secret trước khi ghi `meta_sync_logs`** ([meta_sync_service.py](file:///e:/CastraVision/CastraVision/CastraServices/meta_sync_service.py#L25-L37)):
   - Thêm `_redact_payload()` để che `access_token`, `app_secret`, `token`, `secret`, `password`, `authorization` thành `***REDACTED***` cho cả `request_payload` và `response_payload`.
2. **Tổng hợp `conversions`, `revenue`, `cpa`, `roas` & An toàn mẫu số `0`** ([meta_sync_service.py](file:///e:/CastraVision/CastraVision/CastraServices/meta_sync_service.py#L746-L878)):
   - Trích xuất `actions` (`purchase`, `omni_purchase`, `offsite_conversion.fb_pixel_purchase`, `lead`) và `action_values` trong `pull_sync()`.
   - Tính `avg_roas`, `avg_cpa`, `ctr`, `cpc`, `cpm`, `cpa`, `roas` từ tổng số liệu thô; trả `None` khi mẫu số bằng `0` (đúng yêu cầu mục 9 của báo cáo).
3. **Bổ sung kiểm thử** ([test_meta_two_way_sync.py](file:///e:/CastraVision/CastraVision/CastraServices/test_meta_two_way_sync.py#L221-L250)):
   - `test_sync_logs_redact_secrets_and_zero_denominator_returns_none`
   - `test_anonymous_request_rejected_with_401`

---

### 3. Kết quả kiểm thử

- **`python manage.py test CastraServices`**: **101/101 tests PASS** (`2.105s`, `OK`).
