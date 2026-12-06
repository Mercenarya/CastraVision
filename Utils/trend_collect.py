import time
import pandas as pd
from playwright.sync_api import sync_playwright

def scrape_meta_ad_library(keyword: str, country: str = "VN", max_scrolls: int = 3):
    # Tạo URL tìm kiếm trực tiếp trên Meta Ad Library (quảng cáo đang hoạt động)
    url = (
        f"https://facebook.com"
        f"?active_status=active&ad_type=all&country={country}"
        f"&q={keyword}&search_type=keyword_unordered"
    )
    
    ads_data = []

    with sync_playwright() as p:
        # headless=False để bạn quan sát trực tiếp trình duyệt chạy demo
        browser = p.chromium.launch(headless=False)
        context = browser.new_context(locale="vi-VN")
        page = context.new_page()
        
        print(f"Đang mở Meta Ad Library cho từ khóa: '{keyword}'...")
        page.goto(url, timeout=60000)
        page.wait_for_timeout(5000)  # Chờ dữ liệu quảng cáo render

        # Cuộn trang để tải thêm nhiều mẫu quảng cáo
        for i in range(max_scrolls):
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            print(f"Đang cuộn trang lần {i + 1}/{max_scrolls}...")
            time.sleep(3)

        # Lấy toàn bộ nội dung văn bản từ các thẻ hiển thị quảng cáo
        # Lưu ý: Class CSS của Meta thay đổi thường xuyên nên ưu tiên lọc theo cấu trúc văn bản
        raw_blocks = page.locator("div[role='article'], div:has-text('Bắt đầu chạy vào')").all_inner_texts()
        
        seen_texts = set()
        for block in raw_blocks:
            lines = [line.strip() for line in block.split("\n") if line.strip()]
            # Lọc các block có chứa thông tin ngày chạy và nội dung đủ dài
            if any("Bắt đầu chạy vào" in line for line in lines) and len(lines) >= 4:
                signature = lines[0] + lines[-1]
                if signature not in seen_texts and len(block) < 2500:
                    seen_texts.add(signature)
                    start_date = next((l for l in lines if "Bắt đầu chạy vào" in l), "")
                    ads_data.append({
                        "raw_preview": " | ".join(lines[:6]),
                        "start_date": start_date,
                        "full_text": "\n".join(lines)
                    })

        browser.close()

    df = pd.DataFrame(ads_data)
    print(f"\nThu thập thành công {len(df)} mẫu quảng cáo!")
    if not df.empty:
        df.to_csv("meta_ads_skincare.csv", index=False, encoding="utf-8-sig")
        print("Đã lưu kết quả ra file: meta_ads_skincare.csv")
        print(df[["start_date", "raw_preview"]].head(5))
    return df

if __name__ == "__main__":
    scrape_meta_ad_library(keyword="serum phục hồi", country="VN", max_scrolls=3)
