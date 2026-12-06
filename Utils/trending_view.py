from __future__ import annotations

from datetime import date, timedelta
import os
from typing import Any

import pandas as pd
from pytrends.request import TrendReq

# Liên kết với Strategy
'''
1. Sáng tạo nội dung & Angle quảng cáo (Từ related_queries)

Thuật toán Meta hiện nay (đặc biệt là Advantage+) ưu tiên Creative là công cụ Targeting chính. Dữ liệu từ khóa liên quan giúp bạn đánh trúng "ngôn ngữ tự nhiên" của khách hàng:
• Dùng nhóm rising (Tăng trưởng đột biến) để làm Hook & Angle bắt trend:
	• Cách làm: Lọc các từ khóa có mức tăng trưởng cao (Breakout hoặc > 200%). Đây là những nỗi đau mới, thắc mắc mới hoặc xu hướng mới nổi.
	• Ứng dụng Meta Ads: Đưa chính xác cụm từ khóa đó vào 3 giây đầu video hoặc dòng tiêu đề (Headline/Primary Text) để dừng ngón tay người lướt (Thumb-stopping).
	• Ví dụ: Nếu pytrends báo từ khóa "peel da bị sạm" đang rising, thay vì chạy quảng cáo bán sản phẩm chung chung, hãy làm video góc tiếp cận: "Đừng vội peel da nếu chưa biết lý do khiến da sạm đi...".
• Dùng nhóm top (Tìm kiếm nhiều nhất) để làm Nội dung giải đáp (Retargeting):
	• Cách làm: Các từ khóa top thường là câu hỏi về giá, review, so sánh (ví dụ: "serum X có tốt không", "giá peel da").
	• Ứng dụng Meta Ads: Dùng làm nội dung cho tệp Retargeting (tiếp thị lại) những người đã xem video nhưng chưa mua hàng, tập trung vào feedback thực tế, bảng so sánh hoặc ưu đãi giá.

2. Phân bổ ngân sách theo điểm rơi mùa vụ (Từ interest_over_time)

Thay vì chia đều ngân sách quanh năm, bạn dùng biểu đồ chuỗi thời gian của pytrends để đón đầu sóng nhu cầu:
• Giai đoạn Tiền xu hướng (Pre-trend - Đường biểu đồ bắt đầu nhích lên):
	• Chiến lược: Chạy chiến dịch Traffic / Engagement / Video Views với chi phí rẻ để làm ấm tệp khách hàng (Warm-up) và thu thập dữ liệu Pixel trước khi đối thủ nhảy vào đấu giá.
• Giai đoạn Đỉnh sóng (Peak - Điểm số từ 70–100):
	• Chiến lược: Chuyển toàn bộ ngân sách sang chiến dịch Sales (Chuyển đổi), tung các mẫu Creative mạnh nhất và ưu đãi giới hạn thời gian để tối đa hóa ROAS.
• Giai đoạn Thoái trào (Decline - Biểu đồ đi xuống):
	• Chiến lược: Giảm ngân sách tìm khách mới (Prospecting), chuyển sang chiến dịch Retargeting để vét cạn tệp khách đã tương tác ở giai đoạn đỉnh.

3. Tối ưu Target địa lý & Cá nhân hóa thông điệp (Từ interest_by_region)

Dữ liệu mức độ quan tâm theo tỉnh/thành phố giúp bạn tránh đốt tiền vào những khu vực chưa có nhu cầu:
• Tách nhóm quảng cáo (Ad Set) theo khu vực trọng điểm:
	• Lấy Top 5–10 tỉnh/thành phố có điểm số cao nhất từ interest_by_region() để gom thành một nhóm quảng cáo riêng với ngân sách cao hơn (hoặc chạy thầu cao hơn).
• Địa phương hóa nội dung (Localize Creative):
	• Nếu dữ liệu cho thấy khu vực miền Bắc (Hà Nội, Hải Phòng...) đang tìm kiếm mạnh từ khóa "dưỡng ẩm phục hồi" vào mùa hanh khô, trong khi miền Nam (TP.HCM, Cần Thơ...) tìm "kiềm dầu chống nắng", bạn hãy chia 2 bộ banner/video khác nhau cho từng vùng miền. Tỷ lệ CTR sẽ tăng rõ rệt.
'''


def build_timeframe(months: int) -> str:
    """Chuyển đổi số tháng (1..12) sang chuỗi timeframe hợp lệ của Google Trends."""
    if not isinstance(months, int) or months < 1 or months > 12:
        raise ValueError("Số tháng phải nằm trong khoảng từ 1 đến 12.")
    if months in (1, 3, 12):
        return f"today {months}-m"
    end_dt = date.today()
    start_dt = end_dt - timedelta(days=30 * months)
    return f"{start_dt.isoformat()} {end_dt.isoformat()}"


def _normalize_keywords(keywords: list[str] | str) -> list[str]:
    if isinstance(keywords, str):
        raw_items = [part.strip() for part in keywords.split(",")]
    elif isinstance(keywords, list):
        raw_items = [str(part).strip() for part in keywords]
    else:
        raise ValueError("Danh sách từ khóa không hợp lệ.")

    cleaned: list[str] = []
    for item in raw_items:
        if item and item not in cleaned:
            cleaned.append(item[:80])
    if not cleaned:
        raise ValueError("Vui lòng nhập ít nhất 1 từ khóa để tìm kiếm.")
    return cleaned[:5]


def _extract_query_rows(
    related_map: dict[str, Any],
    keywords: list[str],
    queries_type: str,
    head: int,
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for kw in keywords:
        kw_bucket = related_map.get(kw) if isinstance(related_map, dict) else None
        if not isinstance(kw_bucket, dict):
            continue
        df_part = kw_bucket.get(queries_type)
        if df_part is None or getattr(df_part, "empty", True):
            continue
        sliced = df_part.head(head)
        for _, record in sliced.iterrows():
            query_text = str(record.get("query", "")).strip()
            raw_val = record.get("value", 0)
            try:
                val_num = int(float(raw_val))
            except (TypeError, ValueError):
                val_num = 0
            if query_text:
                rows.append(
                    {
                        "keyword": kw,
                        "query": query_text,
                        "value": val_num,
                        "type": queries_type,
                    }
                )
    rows.sort(key=lambda item: item["value"], reverse=True)
    return rows[:head]


def search_trending_keywords(
    keywords: list[str] | str,
    *,
    months: int = 12,
    head: int = 10,
    geo: str = "VN",
    trend_client: Any = None,
) -> dict[str, Any]:
    """Truy vấn Google Trends related_queries theo bộ lọc tháng (1-12) và số lượng Head (1-10)."""
    clean_keywords = _normalize_keywords(keywords)
    if not isinstance(months, int) or months < 1 or months > 12:
        raise ValueError("Bộ lọc tháng phải nằm trong khoảng 1 đến 12.")
    if not isinstance(head, int) or head < 1 or head > 10:
        raise ValueError("Bộ lọc Head phải nằm trong khoảng 1 đến 10.")

    timeframe = build_timeframe(months)
    client = trend_client or TrendReq(hl="vi-VN", tz=420, timeout=(10, 25))
    client.build_payload(
        kw_list=clean_keywords,
        cat=0,
        timeframe=timeframe,
        geo=(geo or "VN").strip().upper() or "VN",
    )
    related_map = client.related_queries() or {}

    top_items = _extract_query_rows(related_map, clean_keywords, "top", head)
    rising_items = _extract_query_rows(related_map, clean_keywords, "rising", head)

    return {
        "keywords": clean_keywords,
        "months": months,
        "head": head,
        "geo": (geo or "VN").strip().upper() or "VN",
        "timeframe": timeframe,
        "top": top_items,
        "rising": rising_items,
    }


def queries_kw(
    data: list[str],
    *,
    months: int = 12,
    head: int = 10,
    geo: str = "VN",
) -> list[pd.DataFrame]:
    """Hàm tương thích CLI: trả về danh sách DataFrame cho top & rising."""
    try:
        res = search_trending_keywords(data, months=months, head=head, geo=geo)
        frames: list[pd.DataFrame] = []
        for bucket_name in ("top", "rising"):
            items = res.get(bucket_name) or []
            if items:
                frames.append(pd.DataFrame(items))
        return frames
    except Exception as error:
        print(error)
        return []


def indexing_datasheet(filename: str, total_sheet: list[pd.DataFrame]) -> dict[str, str]:
    """Gộp các DataFrame kết quả và lưu ra tệp CSV."""
    try:
        if not total_sheet:
            return {"message": "No trending rows to save."}
        parent = os.path.dirname(filename)
        if parent:
            os.makedirs(parent, exist_ok=True)
        data_sheet_combined = pd.concat(total_sheet, ignore_index=True)
        data_sheet_combined.to_csv(filename, sep=",", index=False, encoding="utf-8-sig")
        return {"message": "All sheet have been loaded."}
    except Exception as error:
        return {"message": str(error)}


if __name__ == "__main__":
    sample_keywords = ["Serum", "peel"]
    sheet = queries_kw(sample_keywords, months=12, head=10)
    print(f"Loaded {len(sheet)} trending frames.")
