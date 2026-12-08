# Báo cáo hoàn thiện VectorDB & Tích hợp Tiêu chí Win Campaign cho Agents

**Ngày thực hiện:** 2026-12-08  
**Tài liệu nguồn:** [TIÊU CHÍ ĐÁNH GIÁ MỘT CAMPAIGN WIN.docx](file:///e:/CastraVision/CastraVision/Docs/TI%C3%8AU%20CH%C3%8D%20%C4%90%C3%81NH%20GI%C3%81%20M%E1%BB%98T%20CAMPAIGN%20WIN.docx)

---

## 1. Phân tích tài liệu & dữ liệu đầu vào

### 1.1. Tiêu chí đánh giá Win Campaign (Mục I – Tổng quan)
Chiến dịch Meta Ads thắng bền vững và mở rộng (scale) được chuẩn hóa theo 6 yếu tố cốt lõi từ Mục I của tài liệu:
1. **Dữ liệu & Tín hiệu (Data & Tracking):** Gắn Pixel + Conversions API (CAPI) đồng bộ chốt đơn; chọn sự kiện tối ưu có giá trị cao nhất (Purchase, Lead/Messaging Conversion, Initiate Checkout); đạt tối thiểu ~50 lượt chuyển đổi/tuần/nhóm quảng cáo để thoát Learning Phase.
2. **Nội dung quảng cáo (Creative & Copy):** Hook 3 giây đầu đánh trúng nỗi đau/lợi ích; thông điệp rõ ràng kèm bằng chứng thực tế (review, kiểm định, thành phần) + CTA cụ thể; đa dạng định dạng (Reels, ảnh đơn, carousel).
3. **Cấu trúc chiến dịch & Ngân sách (Structure & Budget):** Tách biệt Test (ABO) và Scale (CBO / Advantage+ Shopping Campaign); ngân sách ngày tối thiểu gấp 3–5 lần CPA mục tiêu.
4. **Đối tượng & Phân phối (Audience & Delivery):** Tệp đủ rộng (Broad hoặc Lookalike chất lượng cao); kiểm soát Frequency < 2.5–3.0 với tệp lạnh.
5. **Trải nghiệm sau nhấp chuột (Landing Page / Chốt đơn):** Trang đích tải nhanh trên mobile, thông điệp đồng nhất với quảng cáo; quảng cáo Tin nhắn phản hồi trong 1–3 phút đầu kèm kịch bản tư vấn.
6. **Chỉ số đo lường & Ngưỡng quyết định (KPIs & Rules):**
   - Vòng ngoài: CTR (Tin nhắn > 1.5%–2.5%, Chuyển đổi > 1.2%–2.0%), Hook Rate 3s (> 25%–30%), CPM.
   - Vòng trong: CPA/CPR, tỷ lệ chốt đơn (Tin nhắn 20%–35%, Landing Page 1.5%–3%), ROAS (> 2.5–3.5).
- Kết hợp **Mục II (Đặc thù ngành Skincare)**: tránh ngôn từ cam kết tuyệt đối (*trị dứt điểm*, *hết nám 100%*...), tránh ảnh Before–After cận cảnh phản cảm; ưu tiên UGC, phân tích hoạt chất/cơ chế, carousel combo tăng AOV.

### 1.2. Dữ liệu phân tích trong `Agents/`
- **Analytics:** `Agents/Analytics/global-ads-performance/global_ads_performance_dataset.parquet` (`1.800` dòng, `14` cột: `date`, `platform`, `campaign_type`, `industry`, `country`, `impressions`, `clicks`, `CTR`, `CPC`, `ad_spend`, `conversions`, `CPA`, `revenue`, `ROAS`; 0 giá trị null).
- **Creative:** Thư mục `Agents/Creative/` hiện trống trên đĩa; mẫu ad copy và kịch bản sáng tạo được khai thác từ `Agents/Strategy/ad-copy-gen/` và tài liệu Win Campaign.
- **Products:**
  - `Agents/Products/Beauty/beauty_data.csv` (`1.967` dòng): chứa thông tin sản phẩm, hoạt chất (`ingredients_simple`, `ingredients_raw`) và các cờ an toàn (`contains_fragrance`, `contains_parabens`, `contains_sulfates`, `contains_drying_alcohol`).
  - `Agents/Products/Kbeautyai/`: `topics.json` (`273` chủ đề), `answer-packs.json` (`261` gói trả lời `all_answer_packs`), `ai-commerce-claim-index.json` (`55` `brand_claims`).
- **Strategy:**
  - `Agents/Strategy/ad-copy-gen/data/` (`train` `1.000` dòng + `test` Parquet): chứa cặp Product/Description/Ad kèm thẻ instruction LLaMA (`<s>`, `[INST]`, `<<SYS>>`, `[/INST]`).
  - `Agents/Strategy/Performance-marketing/data/train-00000-of-00001.parquet` (`5` playbook tối ưu Meta/Google/TikTok).
  - `Agents/Strategy/marketing_social_media_set/marketing_social_media_dataset_v2.json` (`689` kịch bản chiến dịch).

---

## 2. Làm sạch, chuẩn hóa dữ liệu & Xây dựng VectorDB

- [win_campaign_criteria.py](file:///e:/CastraVision/CastraVision/Agents/win_campaign_criteria.py): định nghĩa bộ tiêu chí Mục I (`WIN_CAMPAIGN_OVERVIEW_6_PILLARS`), quy tắc ngành Skincare (`SKINCARE_POLICY_AND_CREATIVE_RULES`) và các hàm sinh ngữ cảnh cho từng Agent:
  - `get_content_gen_criteria_prompt()`
  - `get_strategy_studio_criteria_prompt()`
  - `get_keyword_strategy_criteria_prompt()`
- [vector_store.py](file:///e:/CastraVision/CastraVision/Agents/vector_store.py):
  - **Làm sạch:** loại bỏ thẻ `<s>`, `[INST]`, `<<SYS>>`, `<</SYS>>`, `[/INST]`, `</s>`, giá trị `nan`/`null`, khoảng trắng dư; tách sạch `Product / Description / Winning Ad Copy`; tổng hợp benchmark Analytics và lọc các campaign win (ROAS ≥ 5.0x); loại trùng theo SHA-256.
  - **Chuẩn hóa metadata:** gắn thẻ thống nhất `source`, `domain`, `skin_concern`, `active_ingredient`, `funnel_stage`, `content_type`, `platform`, `source_credibility`.
  - **Xây dựng VectorDB cục bộ:** sử dụng SQLite + `TfidfVectorizer` + `TruncatedSVD` (vector ngữ nghĩa 256 chiều chuẩn hóa L2) và hàm truy xuất `search_vectordb(query, top_k, domains, sources)`.
  - **Kết quả build (`python -m Agents.vector_store`):**
    - Tổng số tài liệu: **`3.230` documents** (`embedding_dim: 256`)
    - Phân bố theo `source`: `win_campaign_docs` (`20`), `analytics_global_ads` (`100`), `products_beauty` (`1.000`), `products_kbeauty` (`316`), `strategy_performance_marketing` (`5`), `strategy_social_media` (`689`), `creative_ad_copy` (`1.100`).
    - Phân bố theo `domain`: `win_criteria` (`20`), `analytics` (`100`), `products` (`1.316`), `strategy` (`694`), `creative` (`1.100`).
    - Tệp đầu ra: `Agents/vectordb/castravision_vectordb.sqlite`, `Agents/vectordb/embedder.pkl`, `Agents/vectordb/cleaned_corpus.jsonl`, `Agents/vectordb/stats.json`.

---

## 3. Cập nhật cho Content Gen, Strategy Studio & Keyword Agent (giữ nguyên model)

- **Content Gen & Validation:**
  - [lang_nemotron_super.py](file:///e:/CastraVision/CastraVision/Agents/lang_nemotron_super.py): giữ nguyên model `nvidia/nemotron-3.5-super-vl-120b-a12b`; cập nhật `_build_agent_messages()` để nạp `get_content_gen_criteria_prompt()` và top 4 kết quả từ `search_vectordb()`.
  - [lang_validation.py](file:///e:/CastraVision/CastraVision/Agents/lang_validation.py): cập nhật `_build_strategy_validation_messages()` và `_build_content_validation_messages()` để chấm điểm/tối ưu bám sát Mục I và tri thức từ `search_vectordb()`.
- **Strategy Studio:**
  - [prompts.py](file:///e:/CastraVision/CastraVision/CastraServices/prompts.py): bổ sung khối `WIN_CAMPAIGN_CRITERIA` từ `get_strategy_studio_criteria_prompt()` vào `build_strategy_prompt()`.
  - [strategy.py](file:///e:/CastraVision/CastraVision/CastraServices/strategy.py): giữ nguyên `OpenAIStrategyProvider` (`settings.OPENAI_MODEL`); cập nhật `generate_strategy()` kết hợp `search_knowledge()` và `search_vectordb(query, top_k=4)`, đồng thời nâng cấp `_fallback_strategy()` theo 6 yếu tố Win Campaign.
- **Keyword Search & Analysis Agent (cho Strategy):**
  - [trending_api.py](file:///e:/CastraVision/CastraVision/CastraServices/trending_api.py): giữ nguyên `run_agent()`; cập nhật `_evaluate_trending_strategy()` và `_build_fallback_recommendation()` với `get_keyword_strategy_criteria_prompt()` + `search_vectordb(..., top_k=3)`, trả về thêm `win_criteria_applied: True` và `vectordb_sources`.

---

## 4. Kết quả kiểm tra đã chạy

- `python -m Agents.vector_store`: xây dựng thành công **`3.230` documents** (`embedding_dim: 256`).
- `python -m pytest CastraServices/test_trending_api.py CastraServices/test_leader_workflow_api.py CastraServices/test_content_policy.py`: **19/19 passed**.
- Kiểm tra tích hợp Python (`search_vectordb`, `_build_agent_messages`, `build_strategy_prompt`, `_build_fallback_recommendation`): toàn bộ assertion đạt (`VectorDB hits: 3`, `Content Gen prompt OK`, `Strategy Studio prompt OK`, `Keyword Agent fallback OK`).
- Frontend (`CastraView/`): `npm run lint` thoát mã `0` (`Found 22 warnings and 0 errors`), `npm run build` thoát mã `0` (`✓ built in 1.20s`).

