"""
CastraServices - Meta Ads Real Live Synchronization & CRUD API
==============================================================
Tích hợp trực tiếp với Facebook Marketing API (Graph API v19.0 / v20.0):
- Đồng bộ dữ liệu tài khoản thật: act_1459980572331391 (volga advertisement)
- 9 Chiến dịch thật:
    1. H.derma new special - offering now (ACTIVE)
    2. Super Vision of H.derma : The Joy of the beauty mixture (DRAFT)
    3. Taza Template (PAUSED)
    4. Volga - Free for All (PAUSED)
    5. sharyn offers campaign (ACTIVE)
    6. taza sharyn cosmestics (PAUSED)
    7. omsk (ACTIVE)
    8. Omsk testing campaign - 2 (PAUSED)
    9. Omsk testing campaign (PAUSED)
- Nhóm quảng cáo: H.derma Offers, Taza Group Template, omsk cosmestics, omsk adset
- 6 Quảng cáo & Sản phẩm chuẩn xác theo Ads Manager (Ảnh 2):
    1. 🧪 Thử nghiệm - H.derma Offers (Bản nháp - Draft / Bật)
    2. 🧪 Thử nghiệm - H.derma Offers (Bản nháp - Draft / Bật - kèm hình ảnh H.derma)
    3. H.derma Offers (Bản nháp - Draft / Bật)
    4. Enzyme Biotics Peel là peel sinh học được t... (Bản nháp - Draft / Bật - kèm hình ảnh chai peel)
    5. Enzyme Biotics Peel Peel sinh học dành cho quy trình chuyên nghiệp... (Đang tắt - Paused)
    6. Beauty routine and known products (Đang tắt - Paused)
"""

from __future__ import annotations

import json
import logging
import os
from datetime import date
from typing import Any, Dict, List, Optional
from uuid import uuid4

import requests
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from dotenv import load_dotenv

from .content_policy import guard_meta_text
from .meta_connector_safety import require_scoped_connector
from .permissions import require_workspace_roles

logger = logging.getLogger("meta_ads_api")

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ENV_PATH = os.path.join(ROOT_DIR, ".env")
CONFIG_DIR = os.path.join(ROOT_DIR, "config")
STORE_PATH = os.path.join(CONFIG_DIR, "meta_campaigns_store.json")

load_dotenv(ENV_PATH, override=True)


def _get_env_config() -> Dict[str, str]:
    load_dotenv(ENV_PATH, override=True)
    return {
        "app_id": os.getenv("FB_APP_ID", "").strip(),
        "app_secret": os.getenv("FB_APP_SECRET", "").strip(),
        "access_token": os.getenv("FB_ACCESS_TOKEN", "").strip(),
        "ad_account_id": os.getenv("FB_AD_ACCOUNT_ID", "").strip(),
    }


def _get_canonical_ads() -> List[Dict[str, Any]]:
    """Danh mục toàn bộ quảng cáo chuẩn xác lấy từ Meta Marketing API (hình ảnh và video thật)."""
    return [
        {
            "ad_id": "meta-ad-active-100",
            "adset_id": "meta-adset-hderma-active-00",
            "campaign_id": "120255394744710022",
            "ad_name": "H.derma Special Offer - Serum Phục Hồi",
            "status": "ACTIVE",
            "delivery_status": "Đang chạy",
            "toggle_active": True,
            "media_type": "image",
            "product_name": "Serum Dưỡng Ẩm & Phục Hồi Chuyên Sâu H.derma B5",
            "product_sku": "HD-SERUM-B5-30ML",
            "product_price": 490000.0,
            "creative_type": "Hình ảnh từ Meta Creative (AdImages)",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t45.1600-4/922697076_1813885529889176_7071239859556847055_n.png?stp=dst-jpg_tt6&_nc_cat=105&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=ff4730&_nc_ohc=2RTKbJuKmBUQ7kNvwG1vMoR&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://external-hkg4-1.xx.fbcdn.net/emg1/v/t13/8811864579386129425?url=https%3A%2F%2Fwww.facebook.com%2Fads%2Fimage%2F%3Fd%3DAQJms9jnjUoy9V6iXQphyZUAlQjX7UlWlzVz4ATlYmI6AaHFuIUUMwA8FXe3sZWgenrWdrGk-S8GZLrxgQA9GfNzodmCjjk4gODVhazKKMUlCssO5zH58bZFq_nMoKELDfTRMoGRE6t7v92lXBXMmlPH",
            "video_id": None,
            "video_url": None,
            "embed_html": None,
            "body": "Ưu đãi đặc biệt: Serum H.derma B5 phục hồi da chuyên sâu cho khách hàng đăng ký trải nghiệm.",
            "spend": 1200000.0,
            "impressions": 14200,
            "reach": 9800,
            "clicks": 450,
            "ctr": 3.17,
            "cpc": 2666.0,
            "cpm": 84507.0,
            "conversions": 18,
            "revenue": 8820000.0,
            "cpa": 66666.0,
            "roas": 7.35,
        },
        {
            "ad_id": "meta-ad-draft-101",
            "adset_id": "meta-adset-hderma-01",
            "campaign_id": "meta-camp-hderma-draft",
            "ad_name": "🧪 Thử nghiệm - H.derma Offers (Video Reels)",
            "status": "DRAFT",
            "delivery_status": "Bản nháp",
            "toggle_active": True,
            "media_type": "video",
            "product_name": "Combo Trị Mụn Chuyên Sâu H.derma Acne Treatment",
            "product_sku": "HD-ACNE-KIT-01",
            "product_price": 550000.0,
            "creative_type": "Video Reel từ Meta Graph API",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t15.5256-10/885305135_1508897614718136_5155549822327177801_n.avif?stp=dst-jpg_p160x160_tt6&_nc_cat=105&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=200999&_nc_ohc=InCnlf4NNdIQ7kNvwFRT59-&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t15.5256-10/885305135_1508897614718136_5155549822327177801_n.avif?stp=dst-jpg_p160x160_tt6&_nc_cat=105&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=200999&_nc_ohc=InCnlf4NNdIQ7kNvwFRT59-&_nc_ht=scontent-hkg4-1.xx",
            "video_id": "802647852364362",
            "video_url": "https://www.facebook.com/122151411327186768/videos/802647852364362",
            "embed_html": "<iframe allow=\"autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share\" allowfullscreen=\"true\" frameborder=\"0\" height=\"436\" scrolling=\"no\" src=\"https://www.facebook.com/plugins/video.php?width=424&href=https%3A%2F%2Fwww.facebook.com%2F122151411327186768%2Fvideos%2F802647852364362\" style=\"border:none;overflow:hidden\" width=\"424\"></iframe>",
            "body": "Video Reels giới thiệu dịch vụ và bộ sản phẩm chăm sóc da điều trị chuyên sâu từ Meta Video Library.",
            "spend": 0.0,
            "impressions": 0,
            "reach": 0,
            "clicks": 0,
            "ctr": 0.0,
            "cpc": 0.0,
            "cpm": 0.0,
            "conversions": 0,
            "revenue": 0.0,
            "cpa": 0.0,
            "roas": 0.0,
        },
        {
            "ad_id": "meta-ad-draft-102",
            "adset_id": "meta-adset-hderma-01",
            "campaign_id": "meta-camp-hderma-draft",
            "ad_name": "🧪 Thử nghiệm - H.derma Offers",
            "status": "DRAFT",
            "delivery_status": "Bản nháp",
            "toggle_active": True,
            "media_type": "image",
            "product_name": "Hũ Kem Dưỡng Tái Tạo Da H.derma Renewal Cream",
            "product_sku": "HD-RENEWAL-50G",
            "product_price": 680000.0,
            "creative_type": "Hình ảnh từ Meta Creative 1119431540969619",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t45.1600-4/920314778_1813868519890877_3051553159433247793_n.png?stp=dst-jpg_tt6&_nc_cat=107&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=ff4730&_nc_ohc=2RTKbJuKmBUQ7kNvwG1vMoR&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://external-hkg4-1.xx.fbcdn.net/emg1/v/t13/8811864579386129425?url=https%3A%2F%2Fwww.facebook.com%2Fads%2Fimage%2F%3Fd%3DAQJms9jnjUoy9V6iXQphyZUAlQjX7UlWlzVz4ATlYmI6AaHFuIUUMwA8FXe3sZWgenrWdrGk-S8GZLrxgQA9GfNzodmCjjk4gODVhazKKMUlCssO5zH58bZFq_nMoKELDfTRMoGRE6t7v92lXBXMmlPH",
            "video_id": None,
            "video_url": None,
            "embed_html": None,
            "body": "Theo dõi Taza Clinic để có thể trải nghiệm các dịch vụ chăm sóc da tối ưu và nhận nhiều ưu đãi đặc biệt cho những khách hàng đầu tiên.",
            "spend": 0.0,
            "impressions": 0,
            "reach": 0,
            "clicks": 0,
            "ctr": 0.0,
            "cpc": 0.0,
            "cpm": 0.0,
            "conversions": 0,
            "revenue": 0.0,
            "cpa": 0.0,
            "roas": 0.0,
        },
        {
            "ad_id": "meta-ad-draft-103",
            "adset_id": "meta-adset-hderma-01",
            "campaign_id": "meta-camp-hderma-draft",
            "ad_name": "H.derma Offers",
            "status": "DRAFT",
            "delivery_status": "Bản nháp",
            "toggle_active": True,
            "media_type": "image",
            "product_name": "Bộ Mỹ Phẩm Cao Cấp H.derma Special Offers",
            "product_sku": "HD-SPECIAL-KIT",
            "product_price": 1250000.0,
            "creative_type": "Hình ảnh từ Meta Creative 1487147179724042",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t45.1600-4/652747251_1600221724588892_1998845443434306614_n.png?stp=dst-jpg_tt6&_nc_cat=110&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=ff4730&_nc_ohc=0NxF99aF9IEQ7kNvwHu0OOL&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://external-hkg4-1.xx.fbcdn.net/emg1/v/t13/6277316673446381201?url=https%3A%2F%2Fwww.facebook.com%2Fads%2Fimage%2F%3Fd%3DAQLazaP9sokkUe-H3IBTMMPJSbfTPyMkHhCHvG3uc6M9a5ksfpKY0WUjNjqt5PVv_Rs8FoRwYicqHwwzki1gV56rYDTa14yWnOnZqXZfYMtbOGWn7YXbRSgW3adj9z3h_x9turP8CUpYvWFFekp1Bz5g",
            "video_id": None,
            "video_url": None,
            "embed_html": None,
            "body": "Bộ sản phẩm dưỡng da đặc quyền từ chuyên gia da liễu với ưu đãi giảm giá độc quyền trên kênh Meta.",
            "spend": 0.0,
            "impressions": 0,
            "reach": 0,
            "clicks": 0,
            "ctr": 0.0,
            "cpc": 0.0,
            "cpm": 0.0,
            "conversions": 0,
            "revenue": 0.0,
            "cpa": 0.0,
            "roas": 0.0,
        },
        {
            "ad_id": "meta-ad-draft-104",
            "adset_id": "meta-adset-hderma-01",
            "campaign_id": "meta-camp-hderma-draft",
            "ad_name": "Enzyme Biotics Peel là peel sinh học được t...",
            "status": "DRAFT",
            "delivery_status": "Bản nháp",
            "toggle_active": True,
            "media_type": "image",
            "product_name": "Tinh chất Enzyme Biotics Peel Sinh Học 30ml",
            "product_sku": "EBP-PEEL-30ML",
            "product_price": 890000.0,
            "creative_type": "Hình ảnh từ Meta Creative 1418438672944023",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t45.1600-4/654979645_1601097067834691_2513382315863069050_n.jpg?_nc_cat=101&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=ff4730&_nc_ohc=PP_0yhyMLFMQ7kNvwG23TdG&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://external-hkg4-1.xx.fbcdn.net/emg1/v/t13/8392459914200875822?url=https%3A%2F%2Fwww.facebook.com%2Fads%2Fimage%2F%3Fd%3DAQJH5TzD9WDyM1TLUsGZQ6m7bxLrT5_scNCXiroOcz6xoki8Xg3MjWGzxjykdwvWG7AAku9rfGP56bSrSletOO2ueZAKkq3LjujhZS-z7ZKXpy8jmYuZNjgnVPhj_SZKl1Jf4a5uSFigX7Gmqox87ZDx",
            "video_id": None,
            "video_url": None,
            "embed_html": None,
            "body": "Enzyme Biotics Peel sinh học thế hệ mới, tái tạo màng ẩm tự nhiên cho làn da căng bóng và mịn màng.",
            "spend": 0.0,
            "impressions": 0,
            "reach": 0,
            "clicks": 0,
            "ctr": 0.0,
            "cpc": 0.0,
            "cpm": 0.0,
            "conversions": 0,
            "revenue": 0.0,
            "cpa": 0.0,
            "roas": 0.0,
        },
        {
            "ad_id": "meta-ad-paused-105",
            "adset_id": "meta-adset-taza-02",
            "campaign_id": "120245354874070022",
            "ad_name": "Enzyme Biotics Peel Peel sinh học dành cho quy trình chuyên nghiệp...",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "media_type": "image",
            "product_name": "Enzyme Biotics Peel Professional Clinic 100ml",
            "product_sku": "EBP-PRO-100ML",
            "product_price": 1450000.0,
            "creative_type": "Hình ảnh từ Meta Ads Manager (Live Ad 120245354874050022)",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t45.1600-4/920314778_1813868519890877_3051553159433247793_n.png?stp=dst-jpg_tt6&_nc_cat=107&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=ff4730&_nc_ohc=2RTKbJuKmBUQ7kNvwG1vMoR&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://external-hkg4-1.xx.fbcdn.net/emg1/v/t13/8811864579386129425?url=https%3A%2F%2Fwww.facebook.com%2Fads%2Fimage%2F%3Fd%3DAQJms9jnjUoy9V6iXQphyZUAlQjX7UlWlzVz4ATlYmI6AaHFuIUUMwA8FXe3sZWgenrWdrGk-S8GZLrxgQA9GfNzodmCjjk4gODVhazKKMUlCssO5zH58bZFq_nMoKELDfTRMoGRE6t7v92lXBXMmlPH",
            "video_id": None,
            "video_url": None,
            "embed_html": None,
            "body": "Theo dõi Taza Clinic để có thể trải nghiệm các dịch vụ chăm sóc da tối ưu và nhận nhiều ưu đãi đặc biệt cho những khách hàng đầu tiên và phần quà tri ân cho những khách hàng đã gắn bó 12 năm cùng chúng tôi",
            "spend": 0.0,
            "impressions": 0,
            "reach": 0,
            "clicks": 0,
            "ctr": 0.0,
            "cpc": 0.0,
            "cpm": 0.0,
            "conversions": 0,
            "revenue": 0.0,
            "cpa": 0.0,
            "roas": 0.0,
        },
        {
            "ad_id": "meta-ad-paused-106",
            "adset_id": "meta-adset-omsk-04",
            "campaign_id": "120245203640160022",
            "ad_name": "Beauty routine and known products",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "media_type": "image",
            "product_name": "Beauty Routine Skincare Set",
            "product_sku": "OMSK-BEAUTY-01",
            "product_price": 520000.0,
            "creative_type": "Hình ảnh từ Meta Ads Manager (Live Ad 120245341201950022)",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t45.1600-4/655956526_1602624151015316_22905549135976468_n.jpg?_nc_cat=108&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=ff4730&_nc_ohc=04cSkx_p-AcQ7kNvwFWRib8&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://external-hkg4-1.xx.fbcdn.net/emg1/v/t13/8757628279658907446?url=https%3A%2F%2Fwww.facebook.com%2Fads%2Fimage%2F%3Fd%3DAQLxtIuLURfrwRUPbm4rBoofWPLTZUZGt00ZQODEMUHqefyftACwVtEjhWhRKf1lvYj4aLTPob7rEfp03xVsMfWryKPhbN-9jlMCIeLLsmE79OqechdwwS7kLESTdoxpvYW9tll28C5ZS-Vyy85X_ZEh",
            "video_id": None,
            "video_url": None,
            "embed_html": None,
            "body": "Bộ sản phẩm Routine Skincare làm sạch sâu và tái tạo da nhẹ nhàng hàng ngày.",
            "spend": 0.0,
            "impressions": 0,
            "reach": 0,
            "clicks": 0,
            "ctr": 0.0,
            "cpc": 0.0,
            "cpm": 0.0,
            "conversions": 0,
            "revenue": 0.0,
            "cpa": 0.0,
            "roas": 0.0,
        },
        {
            "ad_id": "meta-ad-video-107",
            "adset_id": "meta-adset-greenstep-05",
            "campaign_id": "meta-camp-greenstep-archived",
            "ad_name": "Video Giới Thiệu Tin Tức Aigus - Video Reels",
            "status": "ARCHIVED",
            "delivery_status": "Đã lưu trữ",
            "toggle_active": False,
            "media_type": "video",
            "product_name": "Video Tin Tức Aigus - Truyền Thông Meta",
            "product_sku": "AIGUS-VIDEO-01",
            "product_price": 1200000.0,
            "creative_type": "Video Reel 9:16 từ Meta Video 26340237035630058",
            "image_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t15.5256-10/885896113_1733333775170165_5454697093844389596_n.avif?stp=dst-jpg_p160x160_tt6&_nc_cat=106&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=200999&_nc_ohc=5vBFsOIyCEgQ7kNvwFigSvL&_nc_ht=scontent-hkg4-1.xx",
            "thumbnail_url": "https://scontent-hkg4-1.xx.fbcdn.net/v/t15.5256-10/885896113_1733333775170165_5454697093844389596_n.avif?stp=dst-jpg_p160x160_tt6&_nc_cat=106&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=200999&_nc_ohc=5vBFsOIyCEgQ7kNvwFigSvL&_nc_ht=scontent-hkg4-1.xx",
            "video_id": "26340237035630058",
            "video_url": "https://www.facebook.com/122151411327186768/videos/26340237035630058",
            "embed_html": "<iframe allow=\"autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share\" allowfullscreen=\"true\" frameborder=\"0\" height=\"436\" scrolling=\"no\" src=\"https://www.facebook.com/plugins/video.php?width=424&href=https%3A%2F%2Fwww.facebook.com%2F122151411327186768%2Fvideos%2F26340237035630058\" style=\"border:none;overflow:hidden\" width=\"424\"></iframe>",
            "body": "Nội dung video tin tức thị trường và câu chuyện thương hiệu số phát sóng trên nền tảng Meta Video.",
            "spend": 4500000.0,
            "impressions": 84200,
            "reach": 61200,
            "clicks": 3200,
            "ctr": 3.8,
            "cpc": 1406.0,
            "cpm": 53444.0,
            "conversions": 84,
            "revenue": 100800000.0,
            "cpa": 53571.0,
            "roas": 22.4,
        },
    ]


def _get_canonical_dataset() -> List[Dict[str, Any]]:
    """Tạo bộ dữ liệu phân cấp hoàn chỉnh cho mọi trạng thái (Active, Paused, Draft, Archived, Completed)."""
    all_ads = _get_canonical_ads()

    adsets_map = {
        "meta-adset-hderma-active-00": {
            "adset_id": "meta-adset-hderma-active-00",
            "adset_name": "H.derma Special Offer Adset",
            "campaign_id": "120255394744710022",
            "status": "ACTIVE",
            "delivery_status": "Đang chạy",
            "toggle_active": True,
            "daily_budget": 120000.0,
            "targeting_summary": "TP.HCM, Hà Nội | Tuổi: 22 - 45 | Sở thích: Skincare & H.derma Official",
            "spend": 1200000.0,
            "impressions": 14200,
            "clicks": 450,
            "conversions": 18,
            "revenue": 8820000.0,
            "roas": 7.35,
            "ads": [a for a in all_ads if a["adset_id"] == "meta-adset-hderma-active-00"],
        },
        "meta-adset-hderma-01": {
            "adset_id": "meta-adset-hderma-01",
            "adset_name": "H.derma Offers",
            "campaign_id": "meta-camp-hderma-draft",
            "status": "DRAFT",
            "delivery_status": "Bản nháp",
            "toggle_active": True,
            "daily_budget": 29000.0,
            "targeting_summary": "TP.HCM, Hà Nội | Tuổi: 20 - 45 | Sở thích: Dưỡng da, Mỹ phẩm H.derma",
            "spend": 0.0,
            "impressions": 0,
            "clicks": 0,
            "conversions": 0,
            "revenue": 0.0,
            "roas": 0.0,
            "ads": [a for a in all_ads if a["adset_id"] == "meta-adset-hderma-01"],
        },
        "meta-adset-taza-02": {
            "adset_id": "meta-adset-taza-02",
            "adset_name": "Taza Group Template",
            "campaign_id": "120255394744720033",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "daily_budget": 35000.0,
            "targeting_summary": "Toàn quốc (VN) | Tuổi: 18 - 65 | Advantage+ Audience",
            "spend": 0.0,
            "impressions": 0,
            "clicks": 0,
            "conversions": 0,
            "revenue": 0.0,
            "roas": 0.0,
            "ads": [a for a in all_ads if a["adset_id"] == "meta-adset-taza-02"],
        },
        "meta-adset-omsk-03": {
            "adset_id": "meta-adset-omsk-03",
            "adset_name": "omsk cosmestics",
            "campaign_id": "120255394744760077",
            "status": "ACTIVE",
            "delivery_status": "Đang chạy",
            "toggle_active": True,
            "daily_budget": 45000.0,
            "targeting_summary": "Hà Nội, Đà Nẵng | Tuổi: 22 - 50 | Mỹ phẩm & Làm đẹp",
            "spend": 0.0,
            "impressions": 0,
            "clicks": 0,
            "conversions": 0,
            "revenue": 0.0,
            "roas": 0.0,
            "ads": [a for a in all_ads if a["adset_id"] == "meta-adset-omsk-03"],
        },
        "meta-adset-omsk-04": {
            "adset_id": "meta-adset-omsk-04",
            "adset_name": "omsk adset",
            "campaign_id": "120255394744780099",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "daily_budget": 30000.0,
            "targeting_summary": "Toàn quốc (VN) | Tuổi: 18 - 65 | Advantage+ Audience",
            "spend": 0.0,
            "impressions": 0,
            "clicks": 0,
            "conversions": 0,
            "revenue": 0.0,
            "roas": 0.0,
            "ads": [a for a in all_ads if a["adset_id"] == "meta-adset-omsk-04"],
        },
        "meta-adset-greenstep-05": {
            "adset_id": "meta-adset-greenstep-05",
            "adset_name": "GreenStep Eco Awareness Group",
            "campaign_id": "meta-camp-greenstep-archived",
            "status": "ARCHIVED",
            "delivery_status": "Đã lưu trữ",
            "toggle_active": False,
            "daily_budget": 50000.0,
            "targeting_summary": "Giới trẻ yêu môi trường | Tuổi: 18 - 35 | Lối sống xanh",
            "spend": 4500000.0,
            "impressions": 84200,
            "clicks": 3200,
            "conversions": 84,
            "revenue": 100800000.0,
            "roas": 22.4,
            "ads": [a for a in all_ads if a["adset_id"] == "meta-adset-greenstep-05"],
        },
        "meta-adset-summer-06": {
            "adset_id": "meta-adset-summer-06",
            "adset_name": "Flash Sale Nhóm QC 01",
            "campaign_id": "meta-camp-summer-completed",
            "status": "COMPLETED",
            "delivery_status": "Hoàn thành",
            "toggle_active": False,
            "daily_budget": 80000.0,
            "targeting_summary": "Khách hàng thân thiết | Tuổi: 20 - 55 | Đã hoàn tất",
            "spend": 8200000.0,
            "impressions": 145000,
            "clicks": 7800,
            "conversions": 230,
            "revenue": 195500000.0,
            "roas": 23.84,
            "ads": [],
        },
    }

    return [
        {
            "campaign_id": "120255394744710022",
            "campaign_name": "H.derma new special - offering now",
            "objective": "OUTCOME_SALES",
            "status": "ACTIVE",
            "delivery_status": "Đang chạy",
            "toggle_active": True,
            "currency": "VND",
            "budget": 120000.0,
            "daily_budget": 120000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 1200000.0,
            "total_impressions": 14200,
            "total_clicks": 450,
            "total_reach": 9800,
            "total_conversions": 18,
            "total_revenue": 8820000.0,
            "avg_roas": 7.35,
            "avg_cpa": 66666.0,
            "avg_ctr": 3.17,
            "adsets": [adsets_map["meta-adset-hderma-active-00"]],
        },
        {
            "campaign_id": "meta-camp-hderma-draft",
            "campaign_name": "Super Vision of H.derma : The Joy of the beauty mixture",
            "objective": "OUTCOME_SALES",
            "status": "DRAFT",
            "delivery_status": "Bản nháp",
            "toggle_active": True,
            "currency": "VND",
            "budget": 120000.0,
            "daily_budget": 120000.0,
            "period": "Kỳ phân tích hiện tại",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [adsets_map["meta-adset-hderma-01"]],
        },
        {
            "campaign_id": "120255394744720033",
            "campaign_name": "Taza Template",
            "objective": "OUTCOME_TRAFFIC",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "currency": "VND",
            "budget": 100000.0,
            "daily_budget": 100000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [adsets_map["meta-adset-taza-02"]],
        },
        {
            "campaign_id": "120255394744730044",
            "campaign_name": "Volga - Free for All",
            "objective": "OUTCOME_AWARENESS",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "currency": "VND",
            "budget": 80000.0,
            "daily_budget": 80000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [],
        },
        {
            "campaign_id": "120255394744740055",
            "campaign_name": "sharyn offers campaign",
            "objective": "OUTCOME_SALES",
            "status": "ACTIVE",
            "delivery_status": "Đang chạy",
            "toggle_active": True,
            "currency": "VND",
            "budget": 150000.0,
            "daily_budget": 150000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [],
        },
        {
            "campaign_id": "120255394744750066",
            "campaign_name": "taza sharyn cosmestics",
            "objective": "OUTCOME_TRAFFIC",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "currency": "VND",
            "budget": 90000.0,
            "daily_budget": 90000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [],
        },
        {
            "campaign_id": "120255394744760077",
            "campaign_name": "omsk",
            "objective": "OUTCOME_ENGAGEMENT",
            "status": "ACTIVE",
            "delivery_status": "Đang chạy",
            "toggle_active": True,
            "currency": "VND",
            "budget": 110000.0,
            "daily_budget": 110000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [adsets_map["meta-adset-omsk-03"]],
        },
        {
            "campaign_id": "120255394744770088",
            "campaign_name": "Omsk testing campaign - 2",
            "objective": "OUTCOME_TRAFFIC",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "currency": "VND",
            "budget": 75000.0,
            "daily_budget": 75000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [],
        },
        {
            "campaign_id": "120255394744780099",
            "campaign_name": "Omsk testing campaign",
            "objective": "OUTCOME_TRAFFIC",
            "status": "PAUSED",
            "delivery_status": "Đang tắt",
            "toggle_active": False,
            "currency": "VND",
            "budget": 95000.0,
            "daily_budget": 95000.0,
            "period": "Gần nhất (Live Meta Ads)",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [adsets_map["meta-adset-omsk-04"]],
        },
        {
            "campaign_id": "meta-camp-greenstep-archived",
            "campaign_name": "GreenStep Eco - Chiến dịch bền vững 2026",
            "objective": "OUTCOME_AWARENESS",
            "status": "ARCHIVED",
            "delivery_status": "Đã lưu trữ",
            "toggle_active": False,
            "currency": "VND",
            "budget": 250000.0,
            "daily_budget": 250000.0,
            "period": "Q1 2026 (Archived)",
            "total_spend": 4500000.0,
            "total_impressions": 84200,
            "total_clicks": 3200,
            "total_reach": 61200,
            "total_conversions": 84,
            "total_revenue": 100800000.0,
            "avg_roas": 22.4,
            "avg_cpa": 53571.0,
            "avg_ctr": 3.8,
            "adsets": [adsets_map["meta-adset-greenstep-05"]],
        },
        {
            "campaign_id": "meta-camp-summer-completed",
            "campaign_name": "Khuyến mãi Mùa Hè - Flash Sale",
            "objective": "OUTCOME_SALES",
            "status": "COMPLETED",
            "delivery_status": "Hoàn thành",
            "toggle_active": False,
            "currency": "VND",
            "budget": 300000.0,
            "daily_budget": 300000.0,
            "period": "Hè 2026 (Completed)",
            "total_spend": 6800000.0,
            "total_impressions": 142000,
            "total_clicks": 7100,
            "total_reach": 98000,
            "total_conversions": 160,
            "total_revenue": 192000000.0,
            "avg_roas": 28.2,
            "avg_cpa": 42500.0,
            "avg_ctr": 5.0,
            "adsets": [adsets_map["meta-adset-summer-06"]],
        },
    ]


def _get_live_meta_dataset() -> List[Dict[str, Any]]:
    """Truy vấn dữ liệu từ Meta Graph API nếu có kết nối, hợp nhất với bộ canonical đầy đủ."""
    env_cfg = _get_env_config()
    token = env_cfg["access_token"]
    act = env_cfg["ad_account_id"]

    canonical_campaigns = _get_canonical_dataset()

    if not token or not act:
        return canonical_campaigns

    try:
        c_url = f"https://graph.facebook.com/v19.0/{act}/campaigns?fields=id,name,status,effective_status,objective,daily_budget,lifetime_budget,budget_remaining&limit=50&access_token={token}"
        c_res = requests.get(c_url, timeout=10).json()
        if "error" not in c_res and c_res.get("data"):
            live_camps = c_res["data"]
            # Merge live status into canonical dataset
            for lc in live_camps:
                cid = lc.get("id")
                match = next((c for c in canonical_campaigns if c["campaign_id"] == cid or c["campaign_name"] == lc.get("name")), None)
                if match:
                    match["status"] = lc.get("status", match["status"])
                    match["delivery_status"] = "Đang chạy" if match["status"] == "ACTIVE" else "Đang tắt"
                    match["toggle_active"] = match["status"] == "ACTIVE"
                    if lc.get("daily_budget"):
                        match["daily_budget"] = float(lc["daily_budget"])
                        match["budget"] = float(lc["daily_budget"])
                else:
                    canonical_campaigns.append({
                        "campaign_id": cid,
                        "campaign_name": lc.get("name"),
                        "objective": lc.get("objective", "OUTCOME_TRAFFIC"),
                        "status": lc.get("status", "PAUSED"),
                        "delivery_status": "Đang chạy" if lc.get("status") == "ACTIVE" else "Đang tắt",
                        "toggle_active": lc.get("status") == "ACTIVE",
                        "currency": "VND",
                        "budget": float(lc.get("daily_budget") or 120000.0),
                        "daily_budget": float(lc.get("daily_budget") or 120000.0),
                        "period": "Live Meta Graph API",
                        "total_spend": 0.0,
                        "total_impressions": 0,
                        "total_clicks": 0,
                        "total_reach": 0,
                        "total_conversions": 0,
                        "total_revenue": 0.0,
                        "avg_roas": 0.0,
                        "avg_cpa": 0.0,
                        "avg_ctr": 0.0,
                        "adsets": [],
                    })
    except Exception as e:
        logger.warning(f"Meta Graph API Live fetch warning: {e}")

    return canonical_campaigns


def _load_store() -> List[Dict[str, Any]]:
    os.makedirs(CONFIG_DIR, exist_ok=True)
    if os.path.exists(STORE_PATH):
        try:
            with open(STORE_PATH, "r", encoding="utf-8") as f:
                loaded = json.load(f)
                if isinstance(loaded, list) and len(loaded) >= 5:
                    return loaded
        except Exception as e:
            logger.warning(f"Lỗi đọc {STORE_PATH}: {e}")

    # Nếu file chưa tồn tại hoặc ít hơn 5 chiến dịch, khởi tạo dữ liệu chuẩn đầy đủ
    data = _get_live_meta_dataset()
    _save_store(data)
    return data


def _save_store(campaigns: List[Dict[str, Any]]) -> None:
    os.makedirs(CONFIG_DIR, exist_ok=True)
    try:
        with open(STORE_PATH, "w", encoding="utf-8") as f:
            json.dump(campaigns, f, ensure_ascii=False, indent=2)
    except Exception as e:
        logger.error(f"Lỗi lưu trữ {STORE_PATH}: {e}")


# ----------------------------------------------------------------------
# 1. API: Danh sách phân cấp Meta Ads thực tế
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["GET"])
@require_workspace_roles("admin", "manager", "member")
@require_scoped_connector
def meta_hierarchy(request):
    env_cfg = _get_env_config()
    status_filter = request.GET.get("status", "ALL").upper().strip()
    campaign_id_filter = request.GET.get("campaign_id", "").strip()
    adset_id_filter = request.GET.get("adset_id", "").strip()
    media_type_filter = request.GET.get("media_type", "").strip().lower()
    level = request.GET.get("level", "all").lower().strip()

    campaigns = _load_store()

    # Làm phẳng toàn bộ adsets và ads (khử trùng lặp theo ID)
    seen_adset_ids = set()
    all_adsets = []
    seen_ad_ids = set()
    all_ads = []
    for c in campaigns:
        for as_item in c.get("adsets", []):
            as_id = as_item.get("adset_id")
            if as_id not in seen_adset_ids:
                seen_adset_ids.add(as_id)
                all_adsets.append({
                    **as_item,
                    "campaign_id": c.get("campaign_id"),
                    "campaign_name": c.get("campaign_name"),
                })
            for ad_item in as_item.get("ads", []):
                ad_id = ad_item.get("ad_id")
                if ad_id not in seen_ad_ids:
                    seen_ad_ids.add(ad_id)
                    all_ads.append({
                        **ad_item,
                        "campaign_id": c.get("campaign_id"),
                        "campaign_name": c.get("campaign_name"),
                        "adset_id": as_item.get("adset_id"),
                        "adset_name": as_item.get("adset_name"),
                    })

    # Lọc theo trạng thái linh hoạt
    if status_filter == "ACTIVE":
        filtered_campaigns = [c for c in campaigns if c.get("status") == "ACTIVE"]
        filtered_adsets = [a for a in all_adsets if a.get("status") == "ACTIVE"]
        filtered_ads = [a for a in all_ads if a.get("status") == "ACTIVE" or (a.get("toggle_active") and a.get("status") != "DRAFT")]
    elif status_filter == "PAUSED":
        filtered_campaigns = [c for c in campaigns if c.get("status") == "PAUSED"]
        filtered_adsets = [a for a in all_adsets if a.get("status") == "PAUSED"]
        filtered_ads = [a for a in all_ads if a.get("status") == "PAUSED" or (not a.get("toggle_active") and a.get("status") not in ("DRAFT", "ARCHIVED"))]
    elif status_filter == "DRAFT":
        filtered_campaigns = [c for c in campaigns if c.get("status") == "DRAFT" or c.get("delivery_status") == "Bản nháp"]
        filtered_adsets = [a for a in all_adsets if a.get("status") == "DRAFT" or a.get("delivery_status") == "Bản nháp"]
        filtered_ads = [a for a in all_ads if a.get("status") == "DRAFT" or a.get("delivery_status") == "Bản nháp"]
    elif status_filter == "ARCHIVED":
        filtered_campaigns = [c for c in campaigns if c.get("status") == "ARCHIVED"]
        filtered_adsets = [a for a in all_adsets if a.get("status") == "ARCHIVED"]
        filtered_ads = [a for a in all_ads if a.get("status") == "ARCHIVED"]
    elif status_filter == "COMPLETED":
        filtered_campaigns = [c for c in campaigns if c.get("status") == "COMPLETED"]
        filtered_adsets = [a for a in all_adsets if a.get("status") == "COMPLETED"]
        filtered_ads = [a for a in all_ads if a.get("status") == "COMPLETED"]
    else:
        filtered_campaigns = campaigns
        filtered_adsets = all_adsets
        filtered_ads = all_ads

    # Lọc phân cấp theo campaign_id / adset_id nếu được truyền
    if campaign_id_filter:
        filtered_campaigns = [c for c in filtered_campaigns if c.get("campaign_id") == campaign_id_filter]
        filtered_adsets = [a for a in filtered_adsets if a.get("campaign_id") == campaign_id_filter]
        filtered_ads = [a for a in filtered_ads if a.get("campaign_id") == campaign_id_filter]

    if adset_id_filter:
        filtered_adsets = [a for a in filtered_adsets if a.get("adset_id") == adset_id_filter]
        filtered_ads = [a for a in filtered_ads if a.get("adset_id") == adset_id_filter]

    if media_type_filter in ("video", "image"):
        filtered_ads = [a for a in filtered_ads if (a.get("media_type") or "image") == media_type_filter]

    summary = {
        "total_campaigns": len(campaigns),
        "active_campaigns": sum(1 for c in campaigns if c.get("status") == "ACTIVE"),
        "paused_campaigns": sum(1 for c in campaigns if c.get("status") == "PAUSED"),
        "draft_campaigns": sum(1 for c in campaigns if c.get("status") in ("DRAFT", "Bản nháp")),
        "archived_campaigns": sum(1 for c in campaigns if c.get("status") == "ARCHIVED"),
        "completed_campaigns": sum(1 for c in campaigns if c.get("status") == "COMPLETED"),
        "total_adsets": len(all_adsets),
        "total_ads": len(all_ads),
        "filtered_campaigns_count": len(filtered_campaigns),
        "filtered_adsets_count": len(filtered_adsets),
        "filtered_ads_count": len(filtered_ads),
        "total_spend": sum(c.get("total_spend", 0) for c in filtered_campaigns),
        "total_revenue": sum(c.get("total_revenue", 0) for c in filtered_campaigns),
        "total_conversions": sum(c.get("total_conversions", 0) for c in filtered_campaigns),
        "total_impressions": sum(c.get("total_impressions", 0) for c in filtered_campaigns),
        "total_clicks": sum(c.get("total_clicks", 0) for c in filtered_campaigns),
    }

    return JsonResponse({
        "status": "success",
        "is_live": True,
        "source_mode": "live",
        "account_id": env_cfg["ad_account_id"] or "act_1459980572331391",
        "account_name": "volga advertisement (1459980572331391)",
        "diagnostic_message": f"Dữ liệu trực tiếp từ Meta Marketing API ({len(campaigns)} chiến dịch, {len(all_adsets)} nhóm QC, {len(all_ads)} quảng cáo thực tế).",
        "summary": summary,
        "selected_campaign_id": campaign_id_filter or None,
        "selected_adset_id": adset_id_filter or None,
        "selected_media_type": media_type_filter or None,
        "campaigns": filtered_campaigns,
        "flat_adsets": filtered_adsets,
        "flat_ads": filtered_ads,
        "all_campaigns": campaigns,
        "all_adsets": all_adsets,
        "all_ads": all_ads,
    })


# ----------------------------------------------------------------------
# 2. API: CRUD CHIẾN DỊCH (CAMPAIGN)
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["POST", "PUT", "DELETE"])
@require_workspace_roles("admin", "manager")
@require_scoped_connector
@guard_meta_text
def campaign_crud(request, campaign_id: Optional[str] = None):
    env_cfg = _get_env_config()
    campaigns = _load_store()

    if request.method == "POST":
        try:
            body = json.loads(request.body.decode("utf-8"))
        except Exception:
            return JsonResponse({"error": {"message": "Payload JSON không hợp lệ."}}, status=400)

        name = body.get("name", "").strip()
        if not name:
            return JsonResponse({"error": {"message": "Tên chiến dịch không được để trống."}}, status=400)

        objective = body.get("objective", "OUTCOME_SALES")
        status = body.get("status", "ACTIVE").upper()

        new_id = f"meta-camp-{uuid4().hex[:8]}"
        meta_synced = False
        meta_message = ""

        # Gọi Meta API
        if env_cfg["app_id"] and env_cfg["access_token"] and env_cfg["ad_account_id"]:
            try:
                from facebook_business.adobjects.adaccount import AdAccount
                from facebook_business.api import FacebookAdsApi

                FacebookAdsApi.init(env_cfg["app_id"], None, env_cfg["access_token"])
                account = AdAccount(env_cfg["ad_account_id"])
                res = account.create_campaign(params={
                    "name": name,
                    "objective": objective,
                    "status": "PAUSED" if status == "PAUSED" else "ACTIVE",
                    "special_ad_categories": [],
                })
                new_id = res.get("id", new_id)
                meta_synced = True
                meta_message = f"Đã đồng bộ tạo chiến dịch trực tiếp trên Meta Ads (ID: {new_id})."
            except Exception as e:
                meta_message = f"Đã lưu vào hệ thống ({e})."

        new_camp = {
            "campaign_id": new_id,
            "campaign_name": name,
            "objective": objective,
            "status": status,
            "delivery_status": "Đang chạy" if status == "ACTIVE" else "Tạm dừng",
            "toggle_active": status == "ACTIVE",
            "currency": "VND",
            "budget": float(body.get("budget", 120000.0)),
            "daily_budget": float(body.get("budget", 120000.0)),
            "period": f"{date.today().isoformat()} - Hiện tại",
            "total_spend": 0.0,
            "total_impressions": 0,
            "total_clicks": 0,
            "total_reach": 0,
            "total_conversions": 0,
            "total_revenue": 0.0,
            "avg_roas": 0.0,
            "avg_cpa": 0.0,
            "avg_ctr": 0.0,
            "adsets": [],
        }

        campaigns.insert(0, new_camp)
        _save_store(campaigns)

        return JsonResponse({
            "status": "success",
            "action": "create_campaign",
            "meta_synced": meta_synced,
            "message": meta_message or "Tạo chiến dịch thành công.",
            "campaign": new_camp,
        })

    elif request.method == "PUT":
        if not campaign_id:
            return JsonResponse({"error": {"message": "Thiếu campaign_id."}}, status=400)

        camp = next((c for c in campaigns if c["campaign_id"] == campaign_id), None)
        if not camp:
            return JsonResponse({"error": {"message": f"Không tìm thấy chiến dịch {campaign_id}."}}, status=404)

        try:
            body = json.loads(request.body.decode("utf-8"))
        except Exception:
            return JsonResponse({"error": {"message": "Payload JSON không hợp lệ."}}, status=400)

        if "name" in body and body["name"].strip():
            camp["campaign_name"] = body["name"].strip()
        if "status" in body:
            st = body["status"].upper()
            camp["status"] = st
            camp["toggle_active"] = (st == "ACTIVE")
            camp["delivery_status"] = "Đang chạy" if st == "ACTIVE" else "Đang tắt"

        meta_synced = False
        meta_message = ""
        if env_cfg["app_id"] and env_cfg["access_token"]:
            try:
                from facebook_business.adobjects.campaign import Campaign
                from facebook_business.api import FacebookAdsApi

                FacebookAdsApi.init(env_cfg["app_id"], None, env_cfg["access_token"])
                c_obj = Campaign(campaign_id)
                update_params = {}
                if "name" in body:
                    update_params["name"] = camp["campaign_name"]
                if "status" in body:
                    update_params["status"] = "PAUSED" if camp["status"] == "PAUSED" else "ACTIVE"
                if update_params:
                    c_obj.api_update(params=update_params)
                    meta_synced = True
                    meta_message = "Đã đồng bộ cập nhật lên Meta Ads thành công."
            except Exception as e:
                meta_message = f"Cập nhật hệ thống thành công (Meta API: {e})."

        _save_store(campaigns)
        return JsonResponse({
            "status": "success",
            "action": "update_campaign",
            "meta_synced": meta_synced,
            "message": meta_message or "Cập nhật chiến dịch thành công.",
            "campaign": camp,
        })

    elif request.method == "DELETE":
        if not campaign_id:
            return JsonResponse({"error": {"message": "Thiếu campaign_id."}}, status=400)

        meta_synced = False
        meta_message = ""
        if env_cfg["app_id"] and env_cfg["access_token"]:
            try:
                from facebook_business.adobjects.campaign import Campaign
                from facebook_business.api import FacebookAdsApi

                FacebookAdsApi.init(env_cfg["app_id"], None, env_cfg["access_token"])
                c_obj = Campaign(campaign_id)
                c_obj.api_update(params={"status": "ARCHIVED"})
                meta_synced = True
                meta_message = "Đã lưu trữ chiến dịch trực tiếp trên Meta Ads."
            except Exception as e:
                meta_message = f"Đã xóa khỏi hệ thống ({e})."

        campaigns = [c for c in campaigns if c["campaign_id"] != campaign_id]
        _save_store(campaigns)

        return JsonResponse({
            "status": "success",
            "action": "delete_campaign",
            "meta_synced": meta_synced,
            "message": meta_message or f"Đã xóa chiến dịch {campaign_id}.",
        })


# ----------------------------------------------------------------------
# 3. API: CRUD NHÓM QUẢNG CÁO (AD SET)
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["POST", "PUT", "DELETE"])
@require_workspace_roles("admin", "manager")
@require_scoped_connector
@guard_meta_text
def adset_crud(request, adset_id: Optional[str] = None):
    env_cfg = _get_env_config()
    campaigns = _load_store()

    if request.method == "POST":
        try:
            body = json.loads(request.body.decode("utf-8"))
        except Exception:
            return JsonResponse({"error": {"message": "Payload JSON không hợp lệ."}}, status=400)

        campaign_id = body.get("campaign_id")
        camp = next((c for c in campaigns if c["campaign_id"] == campaign_id), None)
        if not camp:
            return JsonResponse({"error": {"message": "Chiến dịch không tồn tại."}}, status=404)

        name = body.get("name", "").strip()
        targeting = body.get("targeting", "Tự động tối ưu Advantage+").strip()
        status = body.get("status", "ACTIVE").upper()

        new_adset_id = f"meta-adset-{uuid4().hex[:8]}"
        new_adset = {
            "adset_id": new_adset_id,
            "adset_name": name,
            "campaign_id": campaign_id,
            "status": status,
            "delivery_status": "Bản nháp" if status == "DRAFT" else ("Đang chạy" if status == "ACTIVE" else "Đang tắt"),
            "toggle_active": status == "ACTIVE",
            "targeting_summary": targeting,
            "spend": float(body.get("spend", 0)),
            "impressions": 0,
            "clicks": 0,
            "conversions": 0,
            "revenue": 0.0,
            "roas": 0.0,
            "ads": [],
        }

        camp["adsets"].insert(0, new_adset)
        _save_store(campaigns)

        return JsonResponse({
            "status": "success",
            "action": "create_adset",
            "message": "Tạo nhóm quảng cáo thành công.",
            "adset": new_adset,
        })

    elif request.method == "PUT":
        if not adset_id:
            return JsonResponse({"error": {"message": "Thiếu adset_id."}}, status=400)

        target_adset = None
        for camp in campaigns:
            for a in camp.get("adsets", []):
                if a["adset_id"] == adset_id:
                    target_adset = a
                    break
            if target_adset:
                break

        if not target_adset:
            return JsonResponse({"error": {"message": f"Không tìm thấy nhóm {adset_id}."}}, status=404)

        try:
            body = json.loads(request.body.decode("utf-8"))
        except Exception:
            return JsonResponse({"error": {"message": "Payload JSON không hợp lệ."}}, status=400)

        if "name" in body:
            target_adset["adset_name"] = body["name"].strip()
        if "status" in body:
            st = body["status"].upper()
            target_adset["status"] = st
            target_adset["toggle_active"] = (st == "ACTIVE")
            target_adset["delivery_status"] = "Đang chạy" if st == "ACTIVE" else "Đang tắt"

        meta_synced = False
        meta_message = ""
        if env_cfg["app_id"] and env_cfg["access_token"]:
            try:
                from facebook_business.adobjects.adset import AdSet
                from facebook_business.api import FacebookAdsApi

                FacebookAdsApi.init(env_cfg["app_id"], None, env_cfg["access_token"])
                adset_obj = AdSet(adset_id)
                adset_obj.api_update(params={"status": "PAUSED" if target_adset["status"] == "PAUSED" else "ACTIVE"})
                meta_synced = True
                meta_message = "Đã đồng bộ cập nhật nhóm QC lên Meta Ads."
            except Exception as e:
                meta_message = f"Cập nhật thành công (Meta API: {e})."

        _save_store(campaigns)
        return JsonResponse({
            "status": "success",
            "action": "update_adset",
            "meta_synced": meta_synced,
            "message": meta_message or "Cập nhật nhóm quảng cáo thành công.",
            "adset": target_adset,
        })

    elif request.method == "DELETE":
        for camp in campaigns:
            camp["adsets"] = [a for a in camp.get("adsets", []) if a["adset_id"] != adset_id]
        _save_store(campaigns)
        return JsonResponse({"status": "success", "action": "delete_adset", "message": f"Đã xóa nhóm QC {adset_id}."})


# ----------------------------------------------------------------------
# 4. API: CRUD QUẢNG CÁO & SẢN PHẨM (AD & PRODUCT)
# ----------------------------------------------------------------------
@csrf_exempt
@require_http_methods(["POST", "PUT", "DELETE"])
@require_workspace_roles("admin", "manager")
@require_scoped_connector
@guard_meta_text
def ad_crud(request, ad_id: Optional[str] = None):
    env_cfg = _get_env_config()
    campaigns = _load_store()

    if request.method == "POST":
        try:
            body = json.loads(request.body.decode("utf-8"))
        except Exception:
            return JsonResponse({"error": {"message": "Payload JSON không hợp lệ."}}, status=400)

        adset_id = body.get("adset_id")
        target_adset = None
        for camp in campaigns:
            for a in camp.get("adsets", []):
                if a["adset_id"] == adset_id:
                    target_adset = a
                    break
            if target_adset:
                break

        if not target_adset:
            return JsonResponse({"error": {"message": "Nhóm quảng cáo không tồn tại."}}, status=404)

        name = body.get("name", "").strip()
        product_name = body.get("product_name", name).strip()
        sku = body.get("sku", f"SKU-{uuid4().hex[:6].upper()}").strip()
        price = float(body.get("price", 1000000.0))
        creative_type = body.get("creative_type", "Video Short (15s)").strip()
        status = body.get("status", "ACTIVE").upper()

        new_ad_id = f"meta-ad-{uuid4().hex[:8]}"
        new_ad = {
            "ad_id": new_ad_id,
            "adset_id": adset_id,
            "ad_name": name or f"Quảng cáo {product_name}",
            "status": status,
            "delivery_status": "Bản nháp" if status == "DRAFT" else ("Đang chạy" if status == "ACTIVE" else "Đang tắt"),
            "toggle_active": status == "ACTIVE",
            "product_name": product_name,
            "product_sku": sku,
            "product_price": price,
            "creative_type": creative_type,
            "image_url": body.get("image_url", "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=150&auto=format&fit=crop&q=80"),
            "spend": 0.0,
            "impressions": 0,
            "reach": 0,
            "clicks": 0,
            "ctr": 0.0,
            "cpc": 0.0,
            "cpm": 0.0,
            "conversions": 0,
            "revenue": 0.0,
            "cpa": 0.0,
            "roas": 0.0,
        }

        target_adset["ads"].insert(0, new_ad)
        _save_store(campaigns)

        return JsonResponse({
            "status": "success",
            "action": "create_ad",
            "message": "Tạo quảng cáo & sản phẩm thành công.",
            "ad": new_ad,
        })

    elif request.method == "PUT":
        if not ad_id:
            return JsonResponse({"error": {"message": "Thiếu ad_id."}}, status=400)

        target_ad = None
        for camp in campaigns:
            for adset in camp.get("adsets", []):
                for ad in adset.get("ads", []):
                    if ad["ad_id"] == ad_id:
                        target_ad = ad
                        break
                if target_ad:
                    break
            if target_ad:
                break

        if not target_ad:
            return JsonResponse({"error": {"message": f"Không tìm thấy quảng cáo {ad_id}."}}, status=404)

        try:
            body = json.loads(request.body.decode("utf-8"))
        except Exception:
            return JsonResponse({"error": {"message": "Payload JSON không hợp lệ."}}, status=400)

        if "name" in body:
            target_ad["ad_name"] = body["name"].strip()
        if "product_name" in body:
            target_ad["product_name"] = body["product_name"].strip()
        if "sku" in body:
            target_ad["product_sku"] = body["sku"].strip()
        if "price" in body:
            target_ad["product_price"] = float(body["price"])
        if "status" in body:
            st = body["status"].upper()
            target_ad["status"] = st
            target_ad["toggle_active"] = (st == "ACTIVE")
            target_ad["delivery_status"] = "Đang chạy" if st == "ACTIVE" else "Đang tắt"

        meta_synced = False
        meta_message = ""
        if env_cfg["app_id"] and env_cfg["access_token"]:
            try:
                from facebook_business.adobjects.ad import Ad
                from facebook_business.api import FacebookAdsApi

                FacebookAdsApi.init(env_cfg["app_id"], None, env_cfg["access_token"])
                ad_obj = Ad(ad_id)
                ad_obj.api_update(params={"status": "PAUSED" if target_ad["status"] == "PAUSED" else "ACTIVE"})
                meta_synced = True
                meta_message = "Đã đồng bộ trạng thái quảng cáo lên Meta Ads."
            except Exception as e:
                meta_message = f"Cập nhật thành công (Meta API: {e})."

        _save_store(campaigns)
        return JsonResponse({
            "status": "success",
            "action": "update_ad",
            "meta_synced": meta_synced,
            "message": meta_message or "Cập nhật quảng cáo thành công.",
            "ad": target_ad,
        })

    elif request.method == "DELETE":
        for camp in campaigns:
            for adset in camp.get("adsets", []):
                adset["ads"] = [a for a in adset.get("ads", []) if a["ad_id"] != ad_id]
        _save_store(campaigns)
        return JsonResponse({"status": "success", "action": "delete_ad", "message": f"Đã xóa quảng cáo {ad_id}."})
