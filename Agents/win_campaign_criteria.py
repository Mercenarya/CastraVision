"""Tiêu chí đánh giá Win Campaign (Mục I - Tổng quan & Ngành Skincare) từ Docs/TIÊU CHÍ ĐÁNH GIÁ MỘT CAMPAIGN WIN.docx."""

WIN_CAMPAIGN_OVERVIEW_6_PILLARS = """[TIÊU CHÍ WIN CAMPAIGN META ADS — MỤC I: TỔNG QUAN (6 YẾU TỐ CỐT LÕI)]
1. Dữ liệu & Tín hiệu (Data & Tracking):
   - Gắn Pixel & Conversions API (CAPI) đồng bộ chốt đơn (Website hoặc phần mềm quản lý tin nhắn).
   - Chọn sự kiện tối ưu có giá trị cao nhất (Purchase, Lead/Messaging Conversion, Initiate Checkout) thay vì chỉ Click/Engagement.
   - Độ dày dữ liệu: tối thiểu ~50 lượt chuyển đổi/tuần/nhóm quảng cáo để thoát Learning Phase và phân phối ổn định.
2. Nội dung quảng cáo (Creative & Copy):
   - Hook 3 giây đầu đánh trúng nỗi đau, sự tò mò hoặc lợi ích lớn nhất của khách hàng.
   - Thông điệp rõ ràng: giải pháp + bằng chứng thực tế (review, feedback, kiểm định/thành phần) + CTA cụ thể.
   - Đa dạng định dạng (Reels video ngắn, ảnh đơn, carousel) để thuật toán tự phân phối.
3. Cấu trúc chiến dịch & Ngân sách (Structure & Budget):
   - Tách biệt Test và Scale: không gộp mẫu đang test với mẫu win vào cùng nhóm ngân sách lớn.
   - Ngân sách ngày của nhóm QC nên gấp tối thiểu 3–5 lần CPA mục tiêu để đủ không gian phân phối.
   - Cơ chế phân bổ: dùng ABO (ngân sách nhóm) khi test angle mới; dùng CBO hoặc Advantage+ Shopping Campaign (ASC+) khi scale các mẫu win.
4. Đối tượng & Phân phối (Audience & Delivery):
   - Tệp đủ rộng (Broad hoặc Lookalike chất lượng cao), tránh bóp tệp quá nhỏ/chồng chéo sở thích.
   - Kiểm soát tần suất (Frequency < 2.5–3.0 với tệp lạnh) để tránh bão hòa và đội giá thầu.
5. Trải nghiệm sau nhấp chuột (Landing Page / Chốt đơn):
   - Landing Page tải nhanh trên mobile, thông điệp đồng nhất với quảng cáo, nút đặt hàng rõ ràng.
   - Quảng cáo Tin nhắn: phản hồi trong 1–3 phút đầu tiên kèm kịch bản tư vấn rõ ràng.
6. Chỉ số đo lường & Ngưỡng quyết định (KPIs & Rules):
   - Vòng ngoài (sức hút creative): CTR (Tin nhắn > 1.5%–2.5%, Chuyển đổi > 1.2%–2.0%), Hook Rate 3s (> 25%–30%), CPM.
   - Vòng trong (hiệu quả kinh doanh): CPA/CPR, tỷ lệ chốt đơn (Tin nhắn 20%–35%; Landing Page 1.5%–3%), ROAS (> 2.5–3.5)."""

SKINCARE_POLICY_AND_CREATIVE_RULES = """[QUY TẮC ĐẶC THÙ NGÀNH SKINCARE TRÊN META ADS]
- Tránh ngôn từ cam kết tuyệt đối ("trị dứt điểm", "hết nám 100%", "trắng bật tông sau 3 ngày"); dùng ngôn ngữ cải thiện ("hỗ trợ làm mờ thâm", "cải thiện tình trạng mụn", "giúp da đều màu hơn").
- Tránh ảnh Before–After cận cảnh phản cảm; ưu tiên video UGC người thật trải nghiệm (2–4 tuần), phân tích thành phần/cơ chế (Niacinamide, B5, Retinol...), hoặc Carousel ưu đãi/Combo tăng AOV."""


def get_content_gen_criteria_prompt() -> str:
    """Ngữ cảnh Mục I + Skincare cho Content Gen Agent."""
    return (
        f"{WIN_CAMPAIGN_OVERVIEW_6_PILLARS}\n"
        f"{SKINCARE_POLICY_AND_CREATIVE_RULES}\n"
        "Khi viết nội dung quảng cáo, BẮT BUỘC tối ưu Yếu tố 2 (Hook 3s đầu chạm nỗi đau/lợi ích, "
        "thông điệp kèm bằng chứng thực tế, CTA rõ ràng) và Yếu tố 5 (đồng nhất thông điệp với trang đích/tin nhắn tư vấn 1-3 phút), "
        "đồng thời tuân thủ chính sách tránh cam kết tuyệt đối."
    )


def get_strategy_studio_criteria_prompt() -> str:
    """Ngữ cảnh Mục I (6 yếu tố Win Campaign) cho Strategy Studio."""
    return (
        f"{WIN_CAMPAIGN_OVERVIEW_6_PILLARS}\n"
        f"{SKINCARE_POLICY_AND_CREATIVE_RULES}\n"
        "Khi đề xuất chiến lược (Strategy Studio), phải bao phủ đầy đủ các trụ cột: "
        "(1) Sự kiện tối ưu Pixel/CAPI & mục tiêu >= 50 chuyển đổi/tuần; "
        "(2) Định hướng Creative đa định dạng & Hook 3s; "
        "(3) Cấu trúc tách Test (ABO, ngân sách 3-5x CPA) và Scale (CBO/ASC+, tăng 20-30%/48h); "
        "(4) Tệp Broad/Lookalike + kiểm soát Frequency < 2.5-3.0; "
        "(5) Tối ưu trải nghiệm sau nhấp chuột (Landing Page/phản hồi tin nhắn 1-3 phút) & Combo tăng AOV; "
        "(6) Bộ KPI đánh giá Win Campaign (CTR, Hook Rate > 25-30%, tỷ lệ chốt, ROAS > 2.5-3.5)."
    )


def get_keyword_strategy_criteria_prompt() -> str:
    """Ngữ cảnh Mục I cho Agent tìm kiếm và phân tích từ khoá cho Strategy."""
    return (
        f"{WIN_CAMPAIGN_OVERVIEW_6_PILLARS}\n"
        "Khi phân tích từ khóa xu hướng (Top & Rising) cho Strategy, hãy gắn kết với 6 yếu tố Win Campaign: "
        "dùng từ khóa Rising làm Hook 3 giây đầu cho giai đoạn Test ABO (tệp Broad), "
        "dùng từ khóa Top làm bằng chứng/giải đáp cho Retargeting & tối ưu chốt đơn (1-3 phút / Landing Page), "
        "và đề xuất ngưỡng KPI (CTR, Hook Rate, CPA, ROAS) phù hợp."
    )

