# Lộ trình Xây dựng Hệ thống Phân tích Đối thủ & Xu hướng Thị trường với Nemotron và VectorDB

Tài liệu này tổng hợp kiến trúc, cấu trúc dataset cho VectorDB và lộ trình triển khai hệ thống phân tích đối thủ cạnh tranh cũng như xu hướng thị trường sử dụng dòng model **NVIDIA Nemotron**.

---

## 1. Kiến trúc Model Nemotron đề xuất theo từng tác vụ

| Phiên bản Model | Đặc điểm nổi bật | Vai trò trong hệ thống |
| :--- | :--- | :--- |
| **Nemotron 3 Ultra (550B)** | Suy luận phức tạp, độ chính xác cao nhất dòng Nemotron. | Tổng hợp bức tranh toàn cảnh, đối chiếu điểm mạnh/yếu đối thủ, đề xuất chiến lược. |
| **Nemotron 3.5 Super VL (120B)** | Cân bằng tốc độ và trí thông minh, hỗ trợ đa phương thức (nhìn được hình ảnh). | Phân tích cả nội dung chữ lẫn hình ảnh/banner quảng cáo, điều phối Multi-Agent. |
| **Nemotron 3.5 Lightning / Nano (30B)** | Tốc độ cực nhanh, chi phí thấp, cửa sổ ngữ cảnh 1M token. | Lọc dữ liệu thô số lượng lớn, phân loại cảm xúc bình luận, trích xuất từ khóa & gắn thẻ metadata. |
| **Nemotron Retriever (NV-Embed-v2)** | Chuyên đọc PDF, bảng biểu, tạo embedding và rerank dữ liệu. | Xây dựng kho dữ liệu VectorDB/RAG và xếp hạng kết quả truy xuất chính xác. |

---

## 2. Giai đoạn 1: Chuẩn bị Dataset cho VectorDB (Data Ingestion)

Dữ liệu nạp vào VectorDB cần được phân tách thành các **Collections / Namespaces** chuyên biệt để Agent dễ dàng truy vấn chéo:

### 2.1. Dataset Quảng cáo & Nội dung đối thủ (`competitor_ads`)
* **Nguồn thu thập:** Meta Ad Library, TikTok Creative Center, fanpage/kênh truyền thông đối thủ.
* **Trường dữ liệu chính:**
  * Nội dung quảng cáo (tiêu đề, văn bản chính, CTA).
  * Kịch bản video (chuyển đổi từ âm thanh sang văn bản).
  * Mô tả hình ảnh/banner (trích xuất qua model đa phương thức).
  * Định dạng quảng cáo (video, ảnh đơn, carousel).
  * Thời gian hoạt động (`ad_duration_days` — quảng cáo chạy càng lâu thường có tỷ lệ chuyển đổi càng cao).

### 2.2. Dataset Phản hồi & Nỗi đau khách hàng (`voice_of_customer`)
* **Nguồn thu thập:** Đánh giá trên sàn TMĐT (Shopee, Lazada, TikTok Shop), bình luận dưới bài quảng cáo đối thủ, hội nhóm/diễn đàn chuyên ngành.
* **Trường dữ liệu chính:**
  * Nội dung đánh giá / bình luận.
  * Điểm xếp hạng (số sao).
  * Vấn đề, nỗi đau hoặc kỳ vọng chưa được đáp ứng.
  * Thành phần, tính năng hoặc điểm trải nghiệm được khen/chê.

### 2.3. Dataset Xu hướng tìm kiếm & Thị trường (`market_trends`)
* **Nguồn thu thập:** Google Trends (từ khóa liên quan, từ khóa tăng trưởng đột phá), báo cáo nghiên cứu thị trường (PDF), bảng giá và thông số sản phẩm đối thủ.
* **Trường dữ liệu chính:**
  * Từ khóa, mức độ quan tâm tương đối, tốc độ tăng trưởng.
  * Dữ liệu định lượng, bảng biểu từ báo cáo ngành.
  * Cơ cấu giá và ưu đãi theo từng thời điểm của đối thủ.

---

## 3. Giai đoạn 2: Tiền xử lý & Thiết kế Schema VectorDB

Để đảm bảo hệ thống truy xuất chính xác ngữ cảnh theo từng thương hiệu và mốc thời gian, mỗi bản ghi (chunk) trong VectorDB (Qdrant, Milvus, ChromaDB hoặc pgvector) cần được cấu hình chặt chẽ:

### 3.1. Model Embedding & Reranking
* **Embedding:** `NV-Embed-v2` (Nemotron Retriever) hoặc `BAAI/bge-m3` (tối ưu tốt cho tiếng Việt và đa ngôn ngữ).
* **Reranker:** `nvidia/nv-rerankqa-mistral-4b-v3` hoặc `BAAI/bge-reranker-v2-m3` để sắp xếp lại top kết quả sát nhất trước khi đưa vào LLM.

### 3.2. Cấu trúc Metadata chuẩn
```json
{
  "brand": "Tên thương hiệu đối thủ",
  "source": "meta_ads | shopee_review | google_trends | market_report",
  "category": "Phân nhóm sản phẩm",
  "date": "2026-12-01",
  "sentiment": "positive | negative | neutral | pain_point",
  "ad_duration_days": 45,
  "hook_type": "Cảnh báo | Review thực tế | So sánh thành phần | Giải pháp nhanh",
  "tags": ["từ_khóa_1", "từ_khóa_2"]
}
```

### 3.3. Chiến lược phân mảnh dữ liệu (Chunking Strategy)
* **Review khách hàng & Ad copy ngắn:** Giữ nguyên **1 bản ghi = 1 vector** (không cắt nhỏ) để bảo toàn trọn vẹn ý nghĩa và cảm xúc.
* **Báo cáo thị trường PDF & Tài liệu dài:** Phân mảnh theo cấu trúc tiêu đề/bảng biểu với kích thước **500–800 tokens/chunk**, độ gối đầu (**overlap**) **10%**.

---

## 4. Giai đoạn 3: Luồng phân tích với hệ thống Nemotron Multi-Agent

Thay vì dùng một model duy nhất cho mọi bước, hệ thống chia thành 3 Agent phối hợp tuần tự:

1. **Agent 1 — Bộ lọc & Gắn nhãn tự động (Nemotron 3.5 Nano / Lightning):**
   * *Đầu vào:* Dữ liệu thô mới thu thập (HTML, JSON, CSV).
   * *Nhiệm vụ:* Làm sạch văn bản, tóm tắt ý chính, trích xuất từ khóa nỗi đau khách hàng và tự động điền các trường `sentiment`, `hook_type`, `tags` vào Metadata trước khi vector hóa.
2. **Agent 2 — Truy xuất ngữ cảnh thông minh (Nemotron Retriever + Hybrid Search):**
   * *Đầu vào:* Câu hỏi phân tích từ người dùng hoặc Agent chiến lược.
   * *Nhiệm vụ:* Kết hợp lọc cứng theo Metadata (`brand`, `date`, `source`) với tìm kiếm tương đồng vector, sau đó chạy Reranker để chọn ra **20–50 mẫu dữ liệu** giá trị nhất.
3. **Agent 3 — Chuyên gia tổng hợp & Đề xuất chiến lược (Nemotron 3.5 Super / Ultra):**
   * *Đầu vào:* Tập dữ liệu đã được tinh lọc (tận dụng cửa sổ ngữ cảnh lớn lên tới 1M token).
   * *Nhiệm vụ:* Đối chiếu chéo giữa **thông điệp đối thủ đang quảng cáo** và **phản hồi thực tế của khách hàng**, từ đó phát hiện lỗ hổng thị trường, xu hướng đang lên và đề xuất góc tiếp cận (angle) mới.

---

## 5. Giai đoạn 4: Lộ trình triển khai thực tế (3 Tuần)

### Tuần 1: Xây dựng hạ tầng lõi (Core Infrastructure)
* Khởi tạo VectorDB (khuyến nghị **Qdrant** qua Docker để hỗ trợ lọc Metadata tốc độ cao).
* Viết pipeline Python kết nối API NVIDIA NIM (hoặc OpenRouter / local vLLM) và mô hình Embedding.
* Nạp thử nghiệm **500 mẫu dữ liệu đầu tiên** (quảng cáo + review) và kiểm tra chất lượng truy vấn.

### Tuần 2: Tự động hóa thu thập & Gắn nhãn (Automated Ingestion)
* Thiết lập luồng thu thập định kỳ (Python script + Playwright / API) kết hợp bộ lập lịch (**Cronjob** hoặc **n8n**).
* Tích hợp **Agent 1 (Nemotron Nano)** để tự động chuẩn hóa và gắn nhãn Metadata cho toàn bộ dữ liệu mới hằng tuần.

### Tuần 3: Đánh giá, Tinh chỉnh & Báo cáo (Evaluation & Tuning)
* Xây dựng bộ câu hỏi mẫu (Prompt Templates) cho **Agent 3** để xuất báo cáo định kỳ hằng tuần/tháng.
* Bổ sung **Time-Decay Scoring** (ưu tiên trọng số cho dữ liệu có `date` mới nhất) nhằm tránh việc hệ thống đưa ra nhận định dựa trên xu hướng hoặc chiến dịch đã lỗi thời.
