"""Meta Marketing API Client (Graph API v26.0+ / v27.0) with Batching, Rate-Limit Backoff & Token Guard."""

from __future__ import annotations

import json
import logging
import os
import random
import time
from typing import Any
from urllib.parse import urlencode

import requests
from requests.adapters import HTTPAdapter

logger = logging.getLogger("meta_client")

_SHARED_META_SESSION: requests.Session | None = None


def _get_shared_meta_session() -> requests.Session:
    global _SHARED_META_SESSION
    if _SHARED_META_SESSION is None:
        sess = requests.Session()
        adapter = HTTPAdapter(pool_connections=20, pool_maxsize=50)
        sess.mount("https://", adapter)
        sess.mount("http://", adapter)
        _SHARED_META_SESSION = sess
    return _SHARED_META_SESSION

DEFAULT_GRAPH_VERSION = os.getenv("META_GRAPH_API_VERSION", "v26.0").strip() or "v26.0"
DEPRECATED_QUERY_PARAMS = frozenset({"date_format", "pretty", "debug", "ids"})
RATE_LIMIT_ERROR_CODES = frozenset({4, 17, 32, 613, 80000, 80001, 80002, 80003, 80004, 80005, 80006})
TOKEN_EXPIRED_CODES = frozenset({190, 102})


class MetaAPIError(RuntimeError):
    def __init__(
        self,
        message: str,
        *,
        code: str = "META_API_ERROR",
        meta_code: int | None = None,
        status: int = 502,
        payload: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.meta_code = meta_code
        self.status = status
        self.payload = payload or {}


class MetaTokenExpiredError(MetaAPIError):
    def __init__(self, message: str = "Meta Access Token đã hết hạn hoặc bị thu hồi. Vui lòng kết nối lại.", **kwargs):
        super().__init__(message, code="META_TOKEN_EXPIRED", status=401, **kwargs)


class MetaRateLimitError(MetaAPIError):
    def __init__(self, message: str = "Đã chạm ngưỡng giới hạn tần suất Meta API.", **kwargs):
        super().__init__(message, code="META_RATE_LIMITED", status=429, **kwargs)


class MetaValidationError(MetaAPIError):
    def __init__(self, message: str, **kwargs):
        super().__init__(message, code="META_VALIDATION_ERROR", status=400, **kwargs)


def sanitize_targeting(targeting: dict[str, Any] | None) -> dict[str, Any]:
    """Loại bỏ các placement đã bị khai tử ở Graph API v26.0+ (ví dụ messenger_positions: ['story'])."""
    if not isinstance(targeting, dict):
        return {"geo_locations": {"countries": ["VN"]}}
    cleaned = json.loads(json.dumps(targeting))
    messenger_positions = cleaned.get("messenger_positions")
    if isinstance(messenger_positions, list):
        filtered = [pos for pos in messenger_positions if str(pos).lower() != "story"]
        if filtered:
            cleaned["messenger_positions"] = filtered
        else:
            cleaned.pop("messenger_positions", None)
    return cleaned


def _sanitize_params(params: dict[str, Any] | None) -> dict[str, Any]:
    if not isinstance(params, dict):
        return {}
    return {k: v for k, v in params.items() if k not in DEPRECATED_QUERY_PARAMS and v is not None}


def _extract_usage_percentage(headers: dict[str, str]) -> float:
    """Đọc header x-business-use-case-usage hoặc x-ad-account-usage để chủ động giảm tốc."""
    highest = 0.0
    lower_headers = {k.lower(): v for k, v in (headers or {}).items()}
    raw_ad = lower_headers.get("x-ad-account-usage")
    if raw_ad:
        try:
            parsed = json.loads(raw_ad)
            highest = max(highest, float(parsed.get("acc_id_util_pct") or 0))
        except (ValueError, TypeError):
            pass

    raw_buc = lower_headers.get("x-business-use-case-usage")
    if raw_buc:
        try:
            parsed = json.loads(raw_buc)
            for entries in parsed.values():
                if isinstance(entries, list):
                    for entry in entries:
                        for metric in ("call_count", "total_cputime", "total_time"):
                            highest = max(highest, float(entry.get(metric) or 0))
        except (ValueError, TypeError, AttributeError):
            pass
    return highest


class MetaAdsClient:
    """HTTP Client chuẩn Meta Marketing API v26.0+/v27.0."""

    def __init__(
        self,
        *,
        access_token: str,
        ad_account_id: str,
        graph_version: str = DEFAULT_GRAPH_VERSION,
        session: requests.Session | None = None,
        timeout: int = 20,
        max_retries: int = 3,
        sleep_fn=time.sleep,
    ) -> None:
        if not access_token or not ad_account_id:
            raise MetaAPIError(
                "Thiếu Meta Access Token hoặc Ad Account ID.",
                code="META_WORKSPACE_CONNECTION_REQUIRED",
                status=503,
            )
        self.access_token = access_token.strip()
        acct = ad_account_id.strip()
        self.ad_account_id = acct if acct.startswith("act_") else f"act_{acct}"
        self.graph_version = graph_version.strip() or "v26.0"
        self.base_url = f"https://graph.facebook.com/{self.graph_version}"
        self.session = session or _get_shared_meta_session()
        self.timeout = timeout
        self.max_retries = max(1, max_retries)
        self._sleep = sleep_fn
        self.last_usage_pct = 0.0

    def _request(
        self,
        method: str,
        edge: str,
        *,
        params: dict[str, Any] | None = None,
        data: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        clean_edge = edge.lstrip("/")
        url = f"{self.base_url}/{clean_edge}" if clean_edge else self.base_url
        query_params = _sanitize_params(params)
        query_params["access_token"] = self.access_token

        body_data = None
        if data is not None:
            body_data = {}
            for k, v in _sanitize_params(data).items():
                body_data[k] = json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v

        for attempt in range(self.max_retries):
            try:
                response = self.session.request(
                    method=method.upper(),
                    url=url,
                    params=query_params if method.upper() == "GET" else {"access_token": self.access_token},
                    data=body_data if method.upper() != "GET" else None,
                    timeout=self.timeout,
                )
            except requests.RequestException as exc:
                if attempt + 1 < self.max_retries:
                    delay = min(4.0, (0.5 * (2**attempt)))
                    self._sleep(delay)
                    continue
                raise MetaAPIError(
                    f"Không thể kết nối Meta Graph API: {exc}",
                    code="META_UPSTREAM_UNAVAILABLE",
                    status=503,
                ) from exc
            self.last_usage_pct = _extract_usage_percentage(getattr(response, "headers", {}))
            if self.last_usage_pct >= 85.0:
                logger.warning("Meta API usage high (%.1f%%), throttling briefly.", self.last_usage_pct)
                self._sleep(min(2.0, 0.25 * (2**attempt)))

            try:
                payload = response.json()
            except ValueError:
                payload = {"raw_text": getattr(response, "text", "")}

            if response.ok and "error" not in payload:
                return payload

            err = payload.get("error") if isinstance(payload, dict) else {}
            err = err if isinstance(err, dict) else {}
            meta_code = err.get("code")
            err_msg = err.get("error_user_msg") or err.get("message") or f"Meta API HTTP {response.status_code}"

            if meta_code in TOKEN_EXPIRED_CODES:
                raise MetaTokenExpiredError(err_msg, meta_code=meta_code, payload=payload)

            if response.status_code == 429 or meta_code in RATE_LIMIT_ERROR_CODES:
                if attempt + 1 < self.max_retries:
                    delay = min(16.0, (2**attempt) + random.uniform(0.1, 0.5))
                    self._sleep(delay)
                    continue
                raise MetaRateLimitError(err_msg, meta_code=meta_code, payload=payload)

            if response.status_code == 400 or meta_code == 100:
                raise MetaValidationError(err_msg, meta_code=meta_code, payload=payload)

            raise MetaAPIError(err_msg, meta_code=meta_code, status=response.status_code or 502, payload=payload)

        raise MetaRateLimitError()

    def batch_request(self, requests_spec: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Thực thi Meta Batch API (tối đa 50 sub-requests mỗi batch) để tối ưu số lượng call."""
        results: list[dict[str, Any]] = []
        for idx in range(0, len(requests_spec), 50):
            chunk = requests_spec[idx : idx + 50]
            batch_payload = []
            for item in chunk:
                method = str(item.get("method", "GET")).upper()
                rel_url = str(item.get("relative_url", "")).lstrip("/")
                entry: dict[str, Any] = {"method": method, "relative_url": rel_url}
                if item.get("body") is not None:
                    entry["body"] = (
                        urlencode(item["body"])
                        if isinstance(item["body"], dict)
                        else str(item["body"])
                    )
                batch_payload.append(entry)

            try:
                resp = self.session.post(
                    f"https://graph.facebook.com/{self.graph_version}/",
                    data={
                        "access_token": self.access_token,
                        "batch": json.dumps(batch_payload, ensure_ascii=False),
                    },
                    timeout=self.timeout,
                )
            except requests.RequestException as exc:
                raise MetaAPIError(
                    f"Không thể kết nối Meta Graph API (batch): {exc}",
                    code="META_UPSTREAM_UNAVAILABLE",
                    status=503,
                ) from exc
            parsed = resp.json() if resp.content else []
            if isinstance(parsed, dict) and "error" in parsed:
                err = parsed["error"]
                if err.get("code") in TOKEN_EXPIRED_CODES:
                    raise MetaTokenExpiredError(err.get("message", "Token expired"), meta_code=err.get("code"), payload=parsed)
                raise MetaAPIError(err.get("message", "Batch error"), meta_code=err.get("code"), payload=parsed)
            if not isinstance(parsed, list) or len(parsed) != len(chunk):
                raise MetaAPIError(
                    "Meta trả về batch thiếu hoặc sai cấu trúc.",
                    code="META_INVALID_RESPONSE",
                )
            for entry in parsed:
                if not isinstance(entry, dict) or not isinstance(entry.get("code"), int):
                    raise MetaAPIError(
                        "Meta trả về kết quả batch không hợp lệ.", code="META_INVALID_RESPONSE"
                    )
                raw_body = entry.get("body") or {}
                try:
                    body = json.loads(raw_body) if isinstance(raw_body, str) else raw_body
                except (TypeError, ValueError) as exc:
                    raise MetaAPIError(
                        "Meta trả về dữ liệu batch không hợp lệ.", code="META_INVALID_RESPONSE"
                    ) from exc
                if not isinstance(body, dict):
                    raise MetaAPIError(
                        "Meta trả về dữ liệu batch không hợp lệ.", code="META_INVALID_RESPONSE"
                    )
                error = body.get("error") or {}
                if not 200 <= entry["code"] < 300 or error:
                    meta_code = error.get("code") if isinstance(error, dict) else None
                    if meta_code in TOKEN_EXPIRED_CODES:
                        raise MetaTokenExpiredError(meta_code=meta_code)
                    if entry["code"] == 403 or meta_code in (10, 200):
                        raise MetaAPIError(
                            "Token Meta chưa được cấp quyền trên tài khoản quảng cáo đã chọn. "
                            "Kiểm tra quyền truy cập tài khoản quảng cáo và kết nối lại.",
                            code="META_PERMISSION_DENIED", meta_code=meta_code, status=403,
                        )
                    if meta_code in RATE_LIMIT_ERROR_CODES:
                        raise MetaRateLimitError(meta_code=meta_code)
                    raise MetaAPIError(
                        "Meta từ chối một phần yêu cầu đồng bộ. Chưa có dữ liệu hợp lệ để hiển thị.",
                        meta_code=meta_code,
                        status=entry["code"] if entry["code"] >= 400 else 502,
                    )
            results.extend(parsed)
        return results

    # ── 1. Campaign CRUD ────────────────────────────────────────────────
    def list_campaigns(self, *, limit: int = 50) -> list[dict[str, Any]]:
        res = self._request(
            "GET",
            f"{self.ad_account_id}/campaigns",
            params={
                "fields": "id,name,objective,status,effective_status,daily_budget,lifetime_budget,created_time,updated_time",
                "limit": limit,
            },
        )
        return res.get("data", [])

    def create_campaign(
        self,
        *,
        name: str,
        objective: str = "OUTCOME_SALES",
        status: str = "PAUSED",
        daily_budget: int | None = None,
        lifetime_budget: int | None = None,
        special_ad_categories: list[str] | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "name": name,
            "objective": objective,
            "status": status or "PAUSED",
            "special_ad_categories": special_ad_categories or [],
        }
        if daily_budget is not None:
            payload["daily_budget"] = int(daily_budget)
        if lifetime_budget is not None:
            payload["lifetime_budget"] = int(lifetime_budget)
        return self._request("POST", f"{self.ad_account_id}/campaigns", data=payload)

    def update_campaign(self, meta_campaign_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        return self._request("POST", meta_campaign_id, data=fields)

    def delete_campaign(self, meta_campaign_id: str, *, archive: bool = False) -> dict[str, Any]:
        return self._request("POST", meta_campaign_id, data={"status": "ARCHIVED" if archive else "DELETED"})

    # ── 2. Ad Set CRUD ──────────────────────────────────────────────────
    def list_adsets(self, *, limit: int = 100) -> list[dict[str, Any]]:
        res = self._request(
            "GET",
            f"{self.ad_account_id}/adsets",
            params={
                "fields": "id,name,campaign_id,status,effective_status,daily_budget,lifetime_budget,optimization_goal,billing_event,targeting,start_time,end_time",
                "limit": limit,
            },
        )
        return res.get("data", [])

    def create_adset(
        self,
        *,
        campaign_id: str,
        name: str,
        daily_budget: int | None = None,
        lifetime_budget: int | None = None,
        optimization_goal: str = "LINK_CLICKS",
        billing_event: str = "IMPRESSIONS",
        targeting: dict[str, Any] | None = None,
        status: str = "PAUSED",
        start_time: str | None = None,
        end_time: str | None = None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "campaign_id": campaign_id,
            "name": name,
            "optimization_goal": optimization_goal,
            "billing_event": billing_event,
            "targeting": sanitize_targeting(targeting),
            "status": status or "PAUSED",
        }
        if daily_budget is not None:
            payload["daily_budget"] = int(daily_budget)
        if lifetime_budget is not None:
            payload["lifetime_budget"] = int(lifetime_budget)
        if start_time:
            payload["start_time"] = start_time
        if end_time:
            payload["end_time"] = end_time
        return self._request("POST", f"{self.ad_account_id}/adsets", data=payload)

    def update_adset(self, meta_adset_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        payload = dict(fields)
        if "targeting" in payload:
            payload["targeting"] = sanitize_targeting(payload["targeting"])
        return self._request("POST", meta_adset_id, data=payload)

    def delete_adset(self, meta_adset_id: str, *, archive: bool = False) -> dict[str, Any]:
        return self._request("POST", meta_adset_id, data={"status": "ARCHIVED" if archive else "DELETED"})

    # ── 3. Ad Creative CRUD ─────────────────────────────────────────────
    def upload_ad_image(self, *, image_bytes_b64: str) -> str:
        res = self._request(
            "POST",
            f"{self.ad_account_id}/adimages",
            data={"bytes": image_bytes_b64},
        )
        images = res.get("images") or {}
        first = next(iter(images.values()), {}) if isinstance(images, dict) else {}
        return str(first.get("hash") or "")

    def create_ad_creative(
        self,
        *,
        name: str,
        page_id: str,
        title: str,
        body: str,
        link_url: str = "https://castravision.app",
        cta_type: str = "LEARN_MORE",
        image_hash: str | None = None,
        video_id: str | None = None,
    ) -> dict[str, Any]:
        link_data: dict[str, Any] = {
            "message": body,
            "link": link_url,
            "name": title,
            "call_to_action": {"type": cta_type, "value": {"link": link_url}},
        }
        if image_hash:
            link_data["image_hash"] = image_hash
        story_spec: dict[str, Any] = {"page_id": page_id}
        if video_id:
            story_spec["video_data"] = {
                "video_id": video_id,
                "title": title,
                "message": body,
                "call_to_action": {"type": cta_type, "value": {"link": link_url}},
            }
        else:
            story_spec["link_data"] = link_data

        return self._request(
            "POST",
            f"{self.ad_account_id}/adcreatives",
            data={"name": name, "object_story_spec": story_spec},
        )

    # ── 4. Ad CRUD ──────────────────────────────────────────────────────
    def list_ads(self, *, limit: int = 100) -> list[dict[str, Any]]:
        res = self._request(
            "GET",
            f"{self.ad_account_id}/ads",
            params={
                "fields": "id,name,adset_id,campaign_id,status,effective_status,creative{id,name,title,body,image_url,thumbnail_url,video_id}",
                "limit": limit,
            },
        )
        return res.get("data", [])

    def create_ad(
        self,
        *,
        name: str,
        adset_id: str,
        creative_id: str,
        status: str = "PAUSED",
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            f"{self.ad_account_id}/ads",
            data={
                "name": name,
                "adset_id": adset_id,
                "creative": {"creative_id": creative_id},
                "status": status or "PAUSED",
            },
        )

    def update_ad(self, meta_ad_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        return self._request("POST", meta_ad_id, data=fields)

    def delete_ad(self, meta_ad_id: str, *, archive: bool = False) -> dict[str, Any]:
        return self._request("POST", meta_ad_id, data={"status": "ARCHIVED" if archive else "DELETED"})

    # ── 5. Insights Pull Sync ───────────────────────────────────────────
    def fetch_insights(
        self,
        *,
        level: str = "ad",
        since: str,
        until: str,
        limit: int = 200,
    ) -> list[dict[str, Any]]:
        res = self._request(
            "GET",
            f"{self.ad_account_id}/insights",
            params={
                "level": level,
                "time_range": json.dumps({"since": since, "until": until}),
                "time_increment": 1,
                "fields": "campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,impressions,clicks,spend,reach,cpc,cpm,ctr,actions,action_values",
                "limit": limit,
            },
        )
        return res.get("data", [])

