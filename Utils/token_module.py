import requests
import json
from typing import Dict, List, Optional
import os,sys

CURRENT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(CURRENT,"..")
sys.path.append(ROOT)

from Utils.access_token_refresh import FacebookTokenManager
# from Utils.access_token_refresh import APP_ID,APP_SECRET,SHORT_LIVED_TOKEN


APP_ID = os.getenv("FB_APP_ID")
APP_SECRET = os.getenv("FB_APP_SECRET")
SHORT_LIVED_TOKEN = os.getenv("FB_ACCESS_TOKEN")

print("App id: ",APP_ID)
print("App Secret: ",APP_SECRET)
print("Access token: ",SHORT_LIVED_TOKEN)


fb_management = FacebookTokenManager(
    app_id=APP_ID,
    app_secret=APP_SECRET,
    short_lived_token=SHORT_LIVED_TOKEN
)

def main():
    try:
        # chuyển đổi token ngắn hạn sang token dài hạn (60d)
        user_res_long_term = fb_management.exchange_for_long_lived_user_token(
            SHORT_LIVED_TOKEN
        )
        # lất kết quả
        result_long_term_token = user_res_long_term['access_token']
        print("Long term token: ",result_long_term_token)
        return {
            "message":"New Long-term Access token has beend generated.",
            "remain":60,
            "long_access_token":result_long_term_token
            
        }
    except Exception as error:
        return {
            "message":str(error)
        }
