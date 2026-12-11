import requests
import json
from typing import Dict, List, Optional

class FacebookTokenManager:
    def __init__(self, app_id: str, app_secret: str, api_version: str = "v26.0"):
        """
        Khởi tạo trình quản lý Token Facebook Graph API.
        :param app_id: App ID trên Meta for Developers
        :param app_secret: App Secret trên Meta for Developers
        :param api_version: Phiên bản Graph API (mặc định v26.0)
        """
        self.app_id = app_id
        self.app_secret = app_secret
        self.base_url = f"https://graph.facebook.com/{api_version}"

    def exchange_for_long_lived_user_token(self, short_lived_token: str) -> Dict:
        """
        Bước 1: Đổi Short-lived User Token (1 giờ) sang Long-lived User Token (60 ngày).
        """
        url = f"{self.base_url}/oauth/access_token"
        params = {
            "grant_type": "fb_exchange_token",
            "client_id": self.app_id,
            "client_secret": self.app_secret,
            "fb_exchange_token": short_lived_token
        }
        
        response = requests.get(url, params=params, timeout=15)
        data = response.json()
        
        if "error" in data:
            raise Exception(f"Lỗi đổi Long-lived Token: {data['error'].get('message')}")
            
        return {
            "access_token": data.get("access_token"),
            "token_type": data.get("token_type"),
            "expires_in": data.get("expires_in")  # Thường ~5184000 giây (60 ngày)
        }

    def get_permanent_page_tokens(self, long_lived_user_token: str) -> List[Dict]:
        """
        Bước 2: Dùng Long-lived User Token gọi /me/accounts để lấy Page Token vô thời hạn.
        """
        url = f"{self.base_url}/me/accounts"
        params = {
            "access_token": long_lived_user_token,
            "fields": "id,name,access_token,category,tasks"
        }
        
        response = requests.get(url, params=params, timeout=15)
        data = response.json()
        
        if "error" in data:
            raise Exception(f"Lỗi lấy danh sách Page: {data['error'].get('message')}")
            
        pages = []
        for page in data.get("data", []):
            pages.append({
                "page_id": page.get("id"),
                "page_name": page.get("name"),
                "permanent_page_token": page.get("access_token"),
                "tasks": page.get("tasks", [])
            })
        return pages

    def debug_token(self, input_token: str) -> Dict:
        """
        Bước 3: Kiểm tra thông tin, quyền hạn và thời hạn (expires_at = 0 là vô thời hạn).
        """
        url = f"{self.base_url}/debug_token"
        app_token = f"{self.app_id}|{self.app_secret}"
        params = {
            "input_token": input_token,
            "access_token": app_token
        }
        
        response = requests.get(url, params=params, timeout=15)
        data = response.json()
        
        if "error" in data:
            raise Exception(f"Lỗi Debug Token: {data['error'].get('message')}")
            
        token_info = data.get("data", {})
        return {
            "is_valid": token_info.get("is_valid"),
            "type": token_info.get("type"),
            "expires_at": token_info.get("expires_at"),  # 0 nghĩa là Never Expires
            "scopes": token_info.get("scopes", [])
        }


# ================= VÍ DỤ SỬ DỤNG =================
if __name__ == "__main__":
    APP_ID = "YOUR_APP_ID"
    APP_SECRET = "YOUR_APP_SECRET"
    SHORT_LIVED_TOKEN = "YOUR_SHORT_LIVED_USER_TOKEN"  # Lấy từ Graph API Explorer

    fb_manager = FacebookTokenManager(app_id=APP_ID, app_secret=APP_SECRET)

    try:
        # 1. Đổi sang Long-lived User Token (60 ngày)
        long_user_res = fb_manager.exchange_for_long_lived_user_token(SHORT_LIVED_TOKEN)
        long_user_token = long_user_res["access_token"]
        print(f"[+] Long-lived User Token: {long_user_token[:25]}... (Hết hạn sau: {long_user_res['expires_in']}s)")

        # 2. Lấy danh sách Page Access Token vô thời hạn
        pages = fb_manager.get_permanent_page_tokens(long_user_token)
        for p in pages:
            print(f"\n[+] Page: {p['page_name']} (ID: {p['page_id']})")
            print(f"    Token: {p['permanent_page_token'][:25]}...")
            
            # 3. Kiểm tra xác nhận token vô thời hạn
            debug_info = fb_manager.debug_token(p['permanent_page_token'])
            is_never_expire = "Vô thời hạn (Never)" if debug_info["expires_at"] == 0 else debug_info["expires_at"]
            print(f"    Trạng thái: Hợp lệ={debug_info['is_valid']} | Hết hạn={is_never_expire}")
            print(f"    Quyền (Scopes): {', '.join(debug_info['scopes'])}")

    except Exception as e:
        print(f"[!] Lỗi: {e}")
