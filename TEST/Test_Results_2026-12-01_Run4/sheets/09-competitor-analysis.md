# 9. Competitor Analysis (`FR09`)

- **Mã Module**: `FR09`
- **Yêu cầu liên kết**: `FR09 / US-FR09-01 / FR01`
- **Tổng số Test Case trong Sheet**: **7**
- **Trạng thái kiểm chứng (Lần 4)**: **PARTIAL**
- **Bằng chứng tự động (BE/FE)**: `test_manager_tools_api.py PASS; MetaConnectorSafetyTests 1 error do test kỳ vọng khóa Meta API 503`

## Danh Sách Chi Tiết Test Cases

| STT | Test Case ID | Req ID | Mô tả Test Case | Điều kiện tiên quyết | Các bước thực hiện | Dữ liệu đầu vào | Kết quả kỳ vọng | Trạng thái kiểm chứng |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `TC_FR09_001` | FR09 US-FR09-01 | Verify competitor analysis form and results [P2-High] | Marketing Manager; active Workspace; mock market dataset. | 1. Open Competitor Analysis. 2. Submit valid query. 3. Inspect fields and output. | Competitor/industry keyword; period | Keyword and period inputs work; trends, simulated spend/frequency, differentiation and Use as Context are shown. | PARTIAL |
| 2 | `TC_FR09_011` | FR09 US-FR09-01 | Analyze industry or competitor keyword [P2-High] | Marketing Manager; matching mock dataset. | 1. Enter keyword and period. 2. Run analysis. | Organic cosmetics | Results summarize popular trends, simulated ad spend/frequency and differentiation suggestions. | PARTIAL |
| 3 | `TC_FR09_012` | FR09 US-FR09-01 | Use competitor analysis as strategy context [P2-High] | Marketing Manager; saved analysis; FR01 access. | 1. Click Use as Context. 2. Generate strategy. 3. Inspect AI context. | Saved competitor result | Analysis is included in new strategy context; FR01 permissions are enforced. | PARTIAL |
| 4 | `TC_FR09_013` | FR09 US-FR09-01 | Handle competitor query with no data [P2-High] | Marketing Manager; no matching dataset. | 1. Enter unmatched keyword. 2. Run analysis. | xyzqwerty987 | Clear no-data message appears; no blank/crashed screen. | PARTIAL |
| 5 | `TC_FR09_014` | FR09 US-FR09-01 | Allow Leader and Employee competitor analysis [P3-Medium] | Leader and Employee in active Workspace. | 1. Run analysis as each role. 2. Open saved result. | Valid industry keyword | Both Workspace roles can run/view authorized competitor analysis. | PARTIAL |
| 6 | `TC_FR09_015` | FR09 US-FR09-01 | Deny System Admin competitor analysis [P1-Critical] | System Admin; Workspace A exists. | 1. Attempt competitor analysis via API in A. | Keyword=organic skincare; Workspace A | Request is denied; no analysis or A business data is returned. | PARTIAL |
| 7 | `TC_FR09_016` | FR09 US-FR09-01 | Save competitor result and enforce FR01 permission [P1-Critical] | Employee in A; drafting C4 OFF; separate Workspace B. | 1. Run/save analysis in A. 2. Click Use as Context. 3. Attempt B access. | BrandX; organic skincare | Result belongs to A; strategy creation is blocked while C4 is OFF; cross-Workspace access denied. | PARTIAL |
