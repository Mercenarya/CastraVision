"""Two-way Sync & Full CRUD Orchestrator between CastraVision (Supabase) and Meta Marketing API."""

from __future__ import annotations

import base64
import json
import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any

import requests

from .meta_client import (
    MetaAPIError,
    MetaAdsClient,
    MetaRateLimitError,
    MetaTokenExpiredError,
    sanitize_targeting,
)
from .supabase_client import SupabaseAPIError, user_client

logger = logging.getLogger("meta_sync_service")


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


SENSITIVE_LOG_KEYS = frozenset({"access_token", "app_secret", "token", "secret", "password", "authorization"})


def _redact_payload(data: Any) -> Any:
    """Ẩn toàn bộ token/secret trước khi ghi vào meta_sync_logs (META-10 / Security)."""
    if isinstance(data, dict):
        return {
            k: ("***REDACTED***" if str(k).lower() in SENSITIVE_LOG_KEYS else _redact_payload(v))
            for k, v in data.items()
        }
    if isinstance(data, list):
        return [_redact_payload(item) for item in data]
    return data


class MetaSyncService:
    """Điều phối đồng bộ 2 chiều 4 cấp (Campaign -> AdSet -> AdCreative -> Ad) + Insights + Audit Log."""

    def __init__(
        self,
        *,
        context,
        meta_client: MetaAdsClient,
        supabase=None,
    ) -> None:
        self.context = context
        self.meta = meta_client
        self.db = supabase or user_client(context.access_token)

    def _log_sync(
        self,
        *,
        action: str,
        entity_type: str,
        entity_id: str | None = None,
        meta_id: str | None = None,
        request_payload: dict[str, Any] | None = None,
        response_payload: dict[str, Any] | None = None,
        http_status: int | None = 200,
        sync_status: str = "SUCCESS",
        error_code: str | None = None,
    ) -> None:
        try:
            self.db.request(
                "POST",
                "meta_sync_logs",
                json={
                    "workspace_id": str(self.context.workspace_id),
                    "actor_id": str(self.context.user_id),
                    "action": action,
                    "entity_type": entity_type,
                    "entity_id": entity_id,
                    "meta_id": meta_id,
                    "request_payload": _redact_payload(request_payload or {}),
                    "response_payload": _redact_payload(response_payload or {}),
                    "http_status": http_status,
                    "sync_status": sync_status,
                    "error_code": error_code,
                },
            )
        except Exception as exc:
            logger.warning("Failed to record meta_sync_logs: %s", exc)

    def _handle_meta_error(
        self,
        exc: MetaAPIError,
        *,
        action: str,
        entity_type: str,
        entity_id: str | None = None,
        meta_id: str | None = None,
        request_payload: dict[str, Any] | None = None,
    ) -> None:
        sync_status = (
            "TOKEN_EXPIRED"
            if isinstance(exc, MetaTokenExpiredError)
            else ("RATE_LIMITED" if isinstance(exc, MetaRateLimitError) else "FAILED")
        )
        if isinstance(exc, MetaTokenExpiredError):
            try:
                self.db.request(
                    "PATCH",
                    "meta_ad_accounts",
                    params={
                        "workspace_id": f"eq.{self.context.workspace_id}",
                        "ad_account_id": f"eq.{self.meta.ad_account_id}",
                    },
                    json={"token_status": "expired", "updated_at": _utc_now_iso()},
                )
            except Exception:
                pass
        self._log_sync(
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            meta_id=meta_id,
            request_payload=request_payload,
            response_payload=exc.payload,
            http_status=exc.status,
            sync_status=sync_status,
            error_code=str(exc.meta_code or exc.code),
        )

    # ── 1. Campaign Two-Way CRUD ────────────────────────────────────────
    def create_campaign(self, payload: dict[str, Any]) -> dict[str, Any]:
        name = str(payload.get("name") or "").strip()
        objective = str(payload.get("objective") or "OUTCOME_SALES").strip()
        # An toàn ngân sách: mặc định tạo PAUSED trừ khi người dùng truyền ACTIVE rõ ràng ở bước update
        status = "PAUSED"
        daily_budget = payload.get("daily_budget")
        lifetime_budget = payload.get("lifetime_budget")
        internal_campaign_id = payload.get("campaign_id")

        req_data = {
            "name": name,
            "objective": objective,
            "status": status,
            "daily_budget": daily_budget,
            "lifetime_budget": lifetime_budget,
        }
        try:
            meta_res = self.meta.create_campaign(
                name=name,
                objective=objective,
                status=status,
                daily_budget=daily_budget,
                lifetime_budget=lifetime_budget,
            )
            meta_id = str(meta_res.get("id") or "")
            if internal_campaign_id:
                self.db.request(
                    "PATCH",
                    "campaigns",
                    params={
                        "id": f"eq.{internal_campaign_id}",
                        "workspace_id": f"eq.{self.context.workspace_id}",
                    },
                    json={
                        "ad_account_id": self.meta.ad_account_id,
                        "meta_campaign_id": meta_id,
                        "objective": objective,
                        "daily_budget": daily_budget,
                        "lifetime_budget": lifetime_budget,
                        "status": "paused",
                        "sync_status": "SYNCED",
                        "last_synced_at": _utc_now_iso(),
                        "sync_error_log": None,
                    },
                )
            self._log_sync(
                action="CREATE",
                entity_type="campaign",
                entity_id=str(internal_campaign_id) if internal_campaign_id else meta_id,
                meta_id=meta_id,
                request_payload=req_data,
                response_payload=meta_res,
            )
            return {
                "meta_campaign_id": meta_id,
                "name": name,
                "objective": objective,
                "status": status,
                "sync_status": "SYNCED",
            }
        except MetaAPIError as exc:
            if internal_campaign_id:
                try:
                    self.db.request(
                        "PATCH",
                        "campaigns",
                        params={
                            "id": f"eq.{internal_campaign_id}",
                            "workspace_id": f"eq.{self.context.workspace_id}",
                        },
                        json={"sync_status": "SYNC_FAILED", "sync_error_log": str(exc)},
                    )
                except Exception:
                    pass
            self._handle_meta_error(
                exc,
                action="CREATE",
                entity_type="campaign",
                entity_id=str(internal_campaign_id) if internal_campaign_id else None,
                request_payload=req_data,
            )
            raise

    def update_campaign(self, meta_campaign_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        allowed_fields: dict[str, Any] = {}
        for key in ("name", "status", "daily_budget", "lifetime_budget", "objective"):
            if key in fields and fields[key] is not None:
                allowed_fields[key] = fields[key]
        if "status" in allowed_fields:
            allowed_fields["status"] = str(allowed_fields["status"]).upper()

        try:
            # Đẩy lên Meta trước -> thành công mới commit DB
            meta_res = self.meta.update_campaign(meta_campaign_id, allowed_fields)
            db_patch: dict[str, Any] = {
                "sync_status": "SYNCED",
                "last_synced_at": _utc_now_iso(),
                "sync_error_log": None,
            }
            if "name" in allowed_fields:
                db_patch["name"] = allowed_fields["name"]
            if "daily_budget" in allowed_fields:
                db_patch["daily_budget"] = allowed_fields["daily_budget"]
            if "lifetime_budget" in allowed_fields:
                db_patch["lifetime_budget"] = allowed_fields["lifetime_budget"]
            if "status" in allowed_fields:
                st = allowed_fields["status"]
                db_patch["status"] = "active" if st == "ACTIVE" else ("paused" if st == "PAUSED" else "completed")

            self.db.request(
                "PATCH",
                "campaigns",
                params={
                    "workspace_id": f"eq.{self.context.workspace_id}",
                    "meta_campaign_id": f"eq.{meta_campaign_id}",
                },
                json=db_patch,
            )
            self._log_sync(
                action="UPDATE",
                entity_type="campaign",
                entity_id=meta_campaign_id,
                meta_id=meta_campaign_id,
                request_payload=allowed_fields,
                response_payload=meta_res,
            )
            return {"meta_campaign_id": meta_campaign_id, "sync_status": "SYNCED", **allowed_fields}
        except MetaAPIError as exc:
            try:
                self.db.request(
                    "PATCH",
                    "campaigns",
                    params={
                        "workspace_id": f"eq.{self.context.workspace_id}",
                        "meta_campaign_id": f"eq.{meta_campaign_id}",
                    },
                    json={"sync_status": "SYNC_FAILED", "sync_error_log": str(exc)},
                )
            except Exception:
                pass
            self._handle_meta_error(
                exc,
                action="UPDATE",
                entity_type="campaign",
                entity_id=meta_campaign_id,
                meta_id=meta_campaign_id,
                request_payload=allowed_fields,
            )
            raise

    def delete_campaign(self, meta_campaign_id: str, *, archive: bool = False) -> dict[str, Any]:
        try:
            meta_res = self.meta.delete_campaign(meta_campaign_id, archive=archive)
            self.db.request(
                "PATCH",
                "campaigns",
                params={
                    "workspace_id": f"eq.{self.context.workspace_id}",
                    "meta_campaign_id": f"eq.{meta_campaign_id}",
                },
                json={
                    "status": "completed",
                    "sync_status": "DELETED",
                    "deleted_at": _utc_now_iso(),
                    "last_synced_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="DELETE",
                entity_type="campaign",
                entity_id=meta_campaign_id,
                meta_id=meta_campaign_id,
                request_payload={"archive": archive},
                response_payload=meta_res,
            )
            return {"meta_campaign_id": meta_campaign_id, "status": "ARCHIVED" if archive else "DELETED", "sync_status": "DELETED"}
        except MetaAPIError as exc:
            self._handle_meta_error(
                exc,
                action="DELETE",
                entity_type="campaign",
                entity_id=meta_campaign_id,
                meta_id=meta_campaign_id,
            )
            raise

    # ── 2. Ad Set Two-Way CRUD ──────────────────────────────────────────
    def create_adset(self, payload: dict[str, Any]) -> dict[str, Any]:
        meta_campaign_id = str(payload.get("campaign_id") or "").strip()
        name = str(payload.get("name") or "").strip()
        daily_budget = payload.get("daily_budget")
        lifetime_budget = payload.get("lifetime_budget")
        optimization_goal = str(payload.get("optimization_goal") or "LINK_CLICKS").strip()
        billing_event = str(payload.get("billing_event") or "IMPRESSIONS").strip()
        targeting = sanitize_targeting(payload.get("targeting"))
        status = "PAUSED"
        start_time = payload.get("start_time")
        end_time = payload.get("end_time")

        req_data = {
            "campaign_id": meta_campaign_id,
            "name": name,
            "daily_budget": daily_budget,
            "lifetime_budget": lifetime_budget,
            "optimization_goal": optimization_goal,
            "billing_event": billing_event,
            "targeting": targeting,
            "status": status,
        }
        try:
            meta_res = self.meta.create_adset(
                campaign_id=meta_campaign_id,
                name=name,
                daily_budget=daily_budget,
                lifetime_budget=lifetime_budget,
                optimization_goal=optimization_goal,
                billing_event=billing_event,
                targeting=targeting,
                status=status,
                start_time=start_time,
                end_time=end_time,
            )
            meta_id = str(meta_res.get("id") or "")
            self.db.request(
                "POST",
                "meta_ad_sets",
                params={"on_conflict": "workspace_id,meta_adset_id"},
                prefer="resolution=merge-duplicates,return=representation",
                json={
                    "workspace_id": str(self.context.workspace_id),
                    "meta_adset_id": meta_id,
                    "meta_campaign_id": meta_campaign_id,
                    "name": name,
                    "status": status,
                    "effective_status": status,
                    "daily_budget": daily_budget,
                    "lifetime_budget": lifetime_budget,
                    "optimization_goal": optimization_goal,
                    "billing_event": billing_event,
                    "targeting": targeting,
                    "start_time": start_time,
                    "end_time": end_time,
                    "sync_status": "SYNCED",
                    "last_synced_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="CREATE",
                entity_type="adset",
                entity_id=meta_id,
                meta_id=meta_id,
                request_payload=req_data,
                response_payload=meta_res,
            )
            return {"meta_adset_id": meta_id, "name": name, "status": status, "sync_status": "SYNCED"}
        except MetaAPIError as exc:
            self._handle_meta_error(exc, action="CREATE", entity_type="adset", request_payload=req_data)
            raise

    def update_adset(self, meta_adset_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        allowed = {}
        for k in ("name", "status", "daily_budget", "lifetime_budget", "targeting", "start_time", "end_time"):
            if k in fields and fields[k] is not None:
                allowed[k] = sanitize_targeting(fields[k]) if k == "targeting" else fields[k]
        if "status" in allowed:
            allowed["status"] = str(allowed["status"]).upper()
        try:
            meta_res = self.meta.update_adset(meta_adset_id, allowed)
            self.db.request(
                "PATCH",
                "meta_ad_sets",
                params={
                    "workspace_id": f"eq.{self.context.workspace_id}",
                    "meta_adset_id": f"eq.{meta_adset_id}",
                },
                json={
                    **allowed,
                    "sync_status": "SYNCED",
                    "last_synced_at": _utc_now_iso(),
                    "sync_error_log": None,
                    "updated_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="UPDATE",
                entity_type="adset",
                entity_id=meta_adset_id,
                meta_id=meta_adset_id,
                request_payload=allowed,
                response_payload=meta_res,
            )
            return {"meta_adset_id": meta_adset_id, "sync_status": "SYNCED", **allowed}
        except MetaAPIError as exc:
            self._handle_meta_error(
                exc, action="UPDATE", entity_type="adset", entity_id=meta_adset_id, meta_id=meta_adset_id, request_payload=allowed
            )
            raise

    def delete_adset(self, meta_adset_id: str, *, archive: bool = False) -> dict[str, Any]:
        try:
            meta_res = self.meta.delete_adset(meta_adset_id, archive=archive)
            target_status = "ARCHIVED" if archive else "DELETED"
            self.db.request(
                "PATCH",
                "meta_ad_sets",
                params={
                    "workspace_id": f"eq.{self.context.workspace_id}",
                    "meta_adset_id": f"eq.{meta_adset_id}",
                },
                json={
                    "status": target_status,
                    "sync_status": "DELETED",
                    "deleted_at": _utc_now_iso(),
                    "last_synced_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="DELETE",
                entity_type="adset",
                entity_id=meta_adset_id,
                meta_id=meta_adset_id,
                request_payload={"archive": archive},
                response_payload=meta_res,
            )
            return {"meta_adset_id": meta_adset_id, "status": target_status, "sync_status": "DELETED"}
        except MetaAPIError as exc:
            self._handle_meta_error(exc, action="DELETE", entity_type="adset", entity_id=meta_adset_id, meta_id=meta_adset_id)
            raise

    # ── 3. Ad Creative & Publish Approved Content ───────────────────────
    def create_creative(self, payload: dict[str, Any]) -> dict[str, Any]:
        page_id = str(payload.get("page_id") or "").strip()
        if not page_id:
            raise MetaAPIError("Thiếu Facebook Page ID (FB_PAGE_ID) để tạo Ad Creative.", code="META_PAGE_ID_REQUIRED", status=400)
        name = str(payload.get("name") or payload.get("title") or "CastraVision Creative").strip()
        title = str(payload.get("title") or name).strip()
        body = str(payload.get("body") or "").strip()
        link_url = str(payload.get("link_url") or "https://castravision.app").strip()
        cta_type = str(payload.get("cta_type") or "LEARN_MORE").strip()
        image_hash = payload.get("image_hash")
        image_base64 = str(payload.get("image_base64") or "").strip()
        image_url = str(payload.get("image_url") or "").strip()
        video_id = payload.get("video_id")
        ad_content_id = payload.get("ad_content_id")

        try:
            if not image_hash and not video_id:
                if image_base64:
                    b64_data = image_base64.split(",", 1)[1] if "," in image_base64 else image_base64
                    image_hash = self.meta.upload_ad_image(image_bytes_b64=b64_data)
                elif image_url.startswith(("http://", "https://")):
                    resp = requests.get(image_url, timeout=15)
                    resp.raise_for_status()
                    image_hash = self.meta.upload_ad_image(
                        image_bytes_b64=base64.b64encode(resp.content).decode("ascii")
                    )

            meta_res = self.meta.create_ad_creative(
                name=name,
                page_id=page_id,
                title=title,
                body=body,
                link_url=link_url,
                cta_type=cta_type,
                image_hash=image_hash,
                video_id=video_id,
            )
            meta_creative_id = str(meta_res.get("id") or "")
            self.db.request(
                "POST",
                "meta_ad_creatives",
                params={"on_conflict": "workspace_id,meta_creative_id"},
                prefer="resolution=merge-duplicates,return=representation",
                json={
                    "workspace_id": str(self.context.workspace_id),
                    "ad_content_id": ad_content_id,
                    "meta_creative_id": meta_creative_id,
                    "page_id": page_id,
                    "name": name,
                    "title": title,
                    "body": body,
                    "cta_type": cta_type,
                    "link_url": link_url,
                    "image_hash": image_hash or "",
                    "video_id": video_id or "",
                    "sync_status": "SYNCED",
                    "last_synced_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="CREATE",
                entity_type="creative",
                entity_id=str(ad_content_id or meta_creative_id),
                meta_id=meta_creative_id,
                request_payload={"name": name, "page_id": page_id, "title": title, "cta_type": cta_type},
                response_payload=meta_res,
            )
            return {"meta_creative_id": meta_creative_id, "image_hash": image_hash or "", "sync_status": "SYNCED"}
        except MetaAPIError as exc:
            self._handle_meta_error(exc, action="CREATE", entity_type="creative", entity_id=str(ad_content_id or ""))
            raise

    def publish_approved_content(
        self,
        *,
        ad_content_id: str,
        adset_id: str,
        page_id: str,
        ad_name: str = "",
        link_url: str = "https://castravision.app",
    ) -> dict[str, Any]:
        """Đẩy nội dung đã Approved (ad_contents) thành Ad Creative + Ad (mặc định PAUSED) trên Meta."""
        rows = self.db.request(
            "GET",
            "ad_contents",
            params={
                "id": f"eq.{ad_content_id}",
                "workspace_id": f"eq.{self.context.workspace_id}",
                "select": "id,headline,description,cta,status",
                "limit": "1",
            },
        )
        if not rows:
            raise SupabaseAPIError("Không tìm thấy nội dung quảng cáo trong Workspace.", code="NOT_FOUND", status=404)
        content = rows[0]
        if content.get("status") != "approved":
            raise MetaAPIError(
                "Chỉ nội dung đã được phê duyệt (approved) mới được phép đẩy lên Meta Ads.",
                code="CONTENT_NOT_APPROVED",
                status=409,
            )

        title = content.get("headline") or ad_name or "CastraVision Ad"
        body = content.get("description") or ""
        creative_res = self.create_creative(
            {
                "ad_content_id": ad_content_id,
                "page_id": page_id,
                "name": f"Creative — {title[:80]}",
                "title": title,
                "body": body,
                "link_url": link_url,
                "cta_type": "LEARN_MORE",
            }
        )
        meta_creative_id = creative_res["meta_creative_id"]
        ad_res = self.create_ad(
            {
                "name": ad_name or title,
                "adset_id": adset_id,
                "creative_id": meta_creative_id,
                "ad_content_id": ad_content_id,
            }
        )
        meta_ad_id = ad_res["meta_ad_id"]
        self.db.request(
            "PATCH",
            "ad_contents",
            params={"id": f"eq.{ad_content_id}", "workspace_id": f"eq.{self.context.workspace_id}"},
            json={
                "meta_creative_id": meta_creative_id,
                "meta_ad_id": meta_ad_id,
                "sync_status": "SYNCED",
                "last_synced_at": _utc_now_iso(),
                "sync_error_log": None,
            },
        )
        self._log_sync(
            action="PUBLISH",
            entity_type="ad",
            entity_id=ad_content_id,
            meta_id=meta_ad_id,
            request_payload={"ad_content_id": ad_content_id, "adset_id": adset_id, "meta_creative_id": meta_creative_id},
            response_payload=ad_res,
        )
        return {
            "ad_content_id": ad_content_id,
            "meta_creative_id": meta_creative_id,
            "meta_ad_id": meta_ad_id,
            "status": "PAUSED",
            "sync_status": "SYNCED",
        }

    # ── 4. Ad Two-Way CRUD ──────────────────────────────────────────────
    def create_ad(self, payload: dict[str, Any]) -> dict[str, Any]:
        name = str(payload.get("name") or "").strip()
        adset_id = str(payload.get("adset_id") or "").strip()
        creative_id = str(payload.get("creative_id") or "").strip()
        ad_content_id = payload.get("ad_content_id")
        raw_status = str(payload.get("status") or "PAUSED").strip().upper()
        status = raw_status if raw_status in ("ACTIVE", "PAUSED") else "PAUSED"
        try:
            meta_res = self.meta.create_ad(name=name, adset_id=adset_id, creative_id=creative_id, status=status)
            meta_ad_id = str(meta_res.get("id") or "")
            self.db.request(
                "POST",
                "meta_ads",
                params={"on_conflict": "workspace_id,meta_ad_id"},
                prefer="resolution=merge-duplicates,return=representation",
                json={
                    "workspace_id": str(self.context.workspace_id),
                    "ad_content_id": ad_content_id,
                    "meta_ad_id": meta_ad_id,
                    "meta_adset_id": adset_id,
                    "meta_creative_id": creative_id,
                    "name": name,
                    "status": status,
                    "effective_status": status,
                    "sync_status": "SYNCED",
                    "last_synced_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="CREATE",
                entity_type="ad",
                entity_id=meta_ad_id,
                meta_id=meta_ad_id,
                request_payload={"name": name, "adset_id": adset_id, "creative_id": creative_id, "status": status},
                response_payload=meta_res,
            )
            return {"meta_ad_id": meta_ad_id, "name": name, "status": status, "sync_status": "SYNCED"}
        except MetaAPIError as exc:
            self._handle_meta_error(exc, action="CREATE", entity_type="ad", request_payload=payload)
            raise

    def update_ad(self, meta_ad_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        allowed = {}
        for k in ("name", "status"):
            if k in fields and fields[k] is not None:
                allowed[k] = str(fields[k]).upper() if k == "status" else fields[k]
        try:
            meta_res = self.meta.update_ad(meta_ad_id, allowed)
            self.db.request(
                "PATCH",
                "meta_ads",
                params={"workspace_id": f"eq.{self.context.workspace_id}", "meta_ad_id": f"eq.{meta_ad_id}"},
                json={
                    **allowed,
                    "sync_status": "SYNCED",
                    "last_synced_at": _utc_now_iso(),
                    "sync_error_log": None,
                    "updated_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="UPDATE",
                entity_type="ad",
                entity_id=meta_ad_id,
                meta_id=meta_ad_id,
                request_payload=allowed,
                response_payload=meta_res,
            )
            return {"meta_ad_id": meta_ad_id, "sync_status": "SYNCED", **allowed}
        except MetaAPIError as exc:
            self._handle_meta_error(exc, action="UPDATE", entity_type="ad", entity_id=meta_ad_id, meta_id=meta_ad_id, request_payload=allowed)
            raise

    def delete_ad(self, meta_ad_id: str, *, archive: bool = False) -> dict[str, Any]:
        try:
            meta_res = self.meta.delete_ad(meta_ad_id, archive=archive)
            target_status = "ARCHIVED" if archive else "DELETED"
            self.db.request(
                "PATCH",
                "meta_ads",
                params={"workspace_id": f"eq.{self.context.workspace_id}", "meta_ad_id": f"eq.{meta_ad_id}"},
                json={
                    "status": target_status,
                    "sync_status": "DELETED",
                    "deleted_at": _utc_now_iso(),
                    "last_synced_at": _utc_now_iso(),
                },
            )
            self._log_sync(
                action="DELETE",
                entity_type="ad",
                entity_id=meta_ad_id,
                meta_id=meta_ad_id,
                request_payload={"archive": archive},
                response_payload=meta_res,
            )
            return {"meta_ad_id": meta_ad_id, "status": target_status, "sync_status": "DELETED"}
        except MetaAPIError as exc:
            self._handle_meta_error(exc, action="DELETE", entity_type="ad", entity_id=meta_ad_id, meta_id=meta_ad_id)
            raise

    # ── 5. Pull Sync (Meta -> Supabase) using Batch API ─────────────────
    def pull_sync(self, *, days_back: int = 7, persist: bool = True) -> dict[str, Any]:
        end_d = date.today()
        start_d = end_d - timedelta(days=max(1, min(days_back, 90)))
        since = start_d.strftime("%Y-%m-%d")
        until = end_d.strftime("%Y-%m-%d")
        time_range = json.dumps({"since": since, "until": until})

        try:
            batch_res = self.meta.batch_request(
                [
                    {
                        "method": "GET",
                        "relative_url": f"{self.meta.ad_account_id}/campaigns?fields=id,name,objective,status,effective_status,daily_budget,lifetime_budget&limit=250",
                    },
                    {
                        "method": "GET",
                        "relative_url": f"{self.meta.ad_account_id}/adsets?fields=id,name,campaign_id,status,effective_status,daily_budget,lifetime_budget,optimization_goal,billing_event,targeting&limit=250",
                    },
                    {
                        "method": "GET",
                        "relative_url": f"{self.meta.ad_account_id}/ads?fields=id,name,adset_id,campaign_id,status,effective_status,creative{{id,name,title,body,image_url,thumbnail_url,video_id}}&limit=250",
                    },
                    {
                        "method": "GET",
                        "relative_url": f"{self.meta.ad_account_id}/insights?level=ad&time_increment=1&time_range={time_range}&fields=campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,impressions,clicks,spend,reach,cpc,cpm,ctr&limit=200",
                    },
                ]
            )

            def _decode(idx: int) -> list[dict[str, Any]]:
                if idx >= len(batch_res):
                    return []
                body = batch_res[idx].get("body")
                if isinstance(body, str):
                    parsed = json.loads(body)
                    return parsed.get("data", []) if isinstance(parsed, dict) else []
                return body.get("data", []) if isinstance(body, dict) else []

            campaigns = _decode(0)
            adsets = _decode(1)
            ads = _decode(2)
            insights = _decode(3)
            now_iso = _utc_now_iso()

            # Tổng hợp metrics theo ad_id / campaign_id từ Insights (tính từ tổng raw, mẫu số 0 -> None)
            ad_metrics: dict[str, dict[str, float]] = {}
            camp_metrics: dict[str, dict[str, float]] = {}
            for row in insights:
                spend = float(row.get("spend") or 0)
                impr = int(float(row.get("impressions") or 0))
                clicks = int(float(row.get("clicks") or 0))
                reach = int(float(row.get("reach") or 0))
                conversions = 0
                revenue = 0.0
                for act in row.get("actions") or []:
                    if str(act.get("action_type") or "") in ("purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase", "lead"):
                        conversions += int(float(act.get("value") or 0))
                for val in row.get("action_values") or []:
                    if str(val.get("action_type") or "") in ("purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase"):
                        revenue += float(val.get("value") or 0)
                for bucket, key in (
                    (ad_metrics, str(row.get("ad_id") or "")),
                    (camp_metrics, str(row.get("campaign_id") or "")),
                ):
                    if not key:
                        continue
                    cur = bucket.setdefault(
                        key,
                        {"spend": 0.0, "impressions": 0, "clicks": 0, "reach": 0, "conversions": 0, "revenue": 0.0},
                    )
                    cur["spend"] += spend
                    cur["impressions"] += impr
                    cur["clicks"] += clicks
                    cur["reach"] += reach
                    cur["conversions"] += conversions
                    cur["revenue"] += revenue

            camp_name_by_id = {str(c.get("id") or ""): str(c.get("name") or "") for c in campaigns}
            adset_name_by_id = {str(a.get("id") or ""): str(a.get("name") or "") for a in adsets}

            normalized_ads = []
            ads_by_adset: dict[str, list[dict[str, Any]]] = {}
            for ad in ads:
                ad_id = str(ad.get("id") or "")
                as_id = str(ad.get("adset_id") or "")
                cid = str(ad.get("campaign_id") or "")
                cr = ad.get("creative") or {}
                am = ad_metrics.get(ad_id, {})
                impr = am.get("impressions", 0)
                clicks = am.get("clicks", 0)
                spend = am.get("spend", 0.0)
                ad_item = {
                    **ad,
                    "ad_id": ad_id,
                    "ad_name": str(ad.get("name") or ""),
                    "adset_id": as_id,
                    "adset_name": adset_name_by_id.get(as_id, ""),
                    "campaign_id": cid,
                    "campaign_name": camp_name_by_id.get(cid, ""),
                    "creative_id": str(cr.get("id") or ""),
                    "title": cr.get("title") or cr.get("name") or "",
                    "body": cr.get("body") or "",
                    "image_url": cr.get("image_url") or "",
                    "thumbnail_url": cr.get("thumbnail_url") or cr.get("image_url") or "",
                    "video_id": cr.get("video_id"),
                    "media_type": "video" if cr.get("video_id") else ("image" if cr.get("image_url") else "none"),
                    "toggle_active": str(ad.get("status") or "").upper() == "ACTIVE",
                    "spend": spend,
                    "impressions": impr,
                    "clicks": clicks,
                    "reach": am.get("reach", 0),
                    "conversions": am.get("conversions", 0),
                    "revenue": am.get("revenue", 0.0),
                    "ctr": round((clicks / impr) * 100, 2) if impr else None,
                    "cpc": round(spend / clicks, 2) if clicks else None,
                    "cpm": round((spend / impr) * 1000, 2) if impr else None,
                    "cpa": round(spend / am["conversions"], 2) if am.get("conversions") else None,
                    "roas": round(am["revenue"] / spend, 2) if spend else None,
                }
                normalized_ads.append(ad_item)
                if as_id:
                    ads_by_adset.setdefault(as_id, []).append(ad_item)

            normalized_adsets = []
            adsets_by_campaign: dict[str, list[dict[str, Any]]] = {}
            for a in adsets:
                aid = str(a.get("id") or "")
                cid = str(a.get("campaign_id") or "")
                child_ads = ads_by_adset.get(aid, [])
                targeting = a.get("targeting") or {}
                countries = ((targeting.get("geo_locations") or {}).get("countries") or []) if isinstance(targeting, dict) else []
                age_min = targeting.get("age_min") if isinstance(targeting, dict) else None
                age_max = targeting.get("age_max") if isinstance(targeting, dict) else None
                summary_parts = []
                if countries:
                    summary_parts.append(",".join(countries))
                if age_min or age_max:
                    summary_parts.append(f"{age_min or 18}-{age_max or 65}t")
                adset_item = {
                    **a,
                    "adset_id": aid,
                    "adset_name": str(a.get("name") or ""),
                    "campaign_id": cid,
                    "campaign_name": camp_name_by_id.get(cid, ""),
                    "targeting_summary": " · ".join(summary_parts),
                    "ads": child_ads,
                    "ads_count": len(child_ads),
                }
                normalized_adsets.append(adset_item)
                if cid:
                    adsets_by_campaign.setdefault(cid, []).append(adset_item)

            normalized_campaigns = []
            for c in campaigns:
                cid = str(c.get("id") or "")
                cname = str(c.get("name") or "")
                cm = camp_metrics.get(cid, {})
                child_adsets = adsets_by_campaign.get(cid, [])
                c_spend = cm.get("spend", 0.0)
                c_conv = cm.get("conversions", 0)
                c_rev = cm.get("revenue", 0.0)
                normalized_campaigns.append(
                    {
                        **c,
                        "campaign_id": cid,
                        "campaign_name": cname,
                        "adsets": child_adsets,
                        "adsets_count": len(child_adsets),
                        "ads_count": sum(len(as_item.get("ads", [])) for as_item in child_adsets),
                        "total_spend": c_spend,
                        "total_impressions": cm.get("impressions", 0),
                        "total_clicks": cm.get("clicks", 0),
                        "total_conversions": c_conv,
                        "total_revenue": c_rev,
                        "avg_roas": round(c_rev / c_spend, 2) if c_spend else None,
                        "avg_cpa": round(c_spend / c_conv, 2) if c_conv else None,
                    }
                )

            if persist and self.context.role == "admin":
                self.db.request(
                    "POST",
                    "meta_ad_accounts",
                    params={"on_conflict": "workspace_id,ad_account_id"},
                    prefer="resolution=merge-duplicates",
                    json={
                        "workspace_id": str(self.context.workspace_id),
                        "ad_account_id": self.meta.ad_account_id,
                        "token_status": "valid",
                        "last_synced_at": now_iso,
                        "updated_at": now_iso,
                    },
                )

            if persist and self.context.role in ("admin", "manager"):
                for item in adsets:
                    # A Leader may view upstream deletions but cannot write them
                    # into the cache as a backdoor around Manager-only deletion.
                    if self.context.role == 'manager' and str(item.get('status') or '').upper() in ('DELETED', 'ARCHIVED'):
                        continue
                    self.db.request(
                        "POST",
                        "meta_ad_sets",
                        params={"on_conflict": "workspace_id,meta_adset_id"},
                        prefer="resolution=merge-duplicates",
                        json={
                            "workspace_id": str(self.context.workspace_id),
                            "meta_adset_id": str(item.get("id")),
                            "meta_campaign_id": str(item.get("campaign_id") or ""),
                            "name": str(item.get("name") or "AdSet"),
                            "status": str(item.get("status") or "PAUSED").upper(),
                            "effective_status": str(item.get("effective_status") or item.get("status") or "PAUSED").upper(),
                            "daily_budget": item.get("daily_budget"),
                            "lifetime_budget": item.get("lifetime_budget"),
                            "optimization_goal": item.get("optimization_goal") or "LINK_CLICKS",
                            "billing_event": item.get("billing_event") or "IMPRESSIONS",
                            "targeting": item.get("targeting") or {},
                            "sync_status": "SYNCED",
                            "last_synced_at": now_iso,
                        },
                    )

                for item in ads:
                    if self.context.role == 'manager' and str(item.get('status') or '').upper() in ('DELETED', 'ARCHIVED'):
                        continue
                    creative_obj = item.get("creative") or {}
                    self.db.request(
                        "POST",
                        "meta_ads",
                        params={"on_conflict": "workspace_id,meta_ad_id"},
                        prefer="resolution=merge-duplicates",
                        json={
                            "workspace_id": str(self.context.workspace_id),
                            "meta_ad_id": str(item.get("id")),
                            "meta_adset_id": str(item.get("adset_id") or ""),
                            "meta_creative_id": str(creative_obj.get("id") or ""),
                            "name": str(item.get("name") or "Ad"),
                            "status": str(item.get("status") or "PAUSED").upper(),
                            "effective_status": str(item.get("effective_status") or item.get("status") or "PAUSED").upper(),
                            "sync_status": "SYNCED",
                            "last_synced_at": now_iso,
                        },
                    )

            self._log_sync(
                action="PULL_SYNC",
                entity_type="account",
                entity_id=self.meta.ad_account_id,
                meta_id=self.meta.ad_account_id,
                request_payload={"since": since, "until": until},
                response_payload={
                    "campaigns_count": len(campaigns),
                    "adsets_count": len(adsets),
                    "ads_count": len(ads),
                    "insights_count": len(insights),
                },
            )
            return {
                "status": "success",
                "account_id": self.meta.ad_account_id,
                "synced_at": now_iso,
                "campaigns_count": len(campaigns),
                "adsets_count": len(adsets),
                "ads_count": len(ads),
                "insights_count": len(insights),
                "campaigns": normalized_campaigns,
                "adsets": normalized_adsets,
                "ads": normalized_ads,
                "insights": insights,
            }
        except MetaAPIError as exc:
            self._handle_meta_error(exc, action="PULL_SYNC", entity_type="account", entity_id=self.meta.ad_account_id, meta_id=self.meta.ad_account_id)
            raise

