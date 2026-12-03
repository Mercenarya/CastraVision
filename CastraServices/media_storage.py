"""Server-only private Storage bridge. User authorization happens before every call."""

import hashlib
from uuid import UUID

import httpx
from django.conf import settings

from .supabase_client import SupabaseAPIError


class QuarantineStorage:
    def __init__(self):
        self.url = settings.SUPABASE_URL.rstrip("/") + "/storage/v1"
        key = settings.SUPABASE_SERVICE_ROLE_KEY
        if not key:
            raise SupabaseAPIError(
                "Media storage is not configured.", code="MEDIA_UNAVAILABLE", status=503
            )
        self.headers = {"apikey": key, "Authorization": "Bearer " + key}

    @staticmethod
    def key(asset_id):
        return f"{UUID(str(asset_id))}/1"

    def put(self, asset_id, data):
        try:
            r = httpx.post(
                f"{self.url}/object/media-quarantine/{self.key(asset_id)}",
                headers={
                    **self.headers,
                    "Content-Type": "application/octet-stream",
                    "x-upsert": "false",
                },
                content=data,
                timeout=30,
            )
            r.raise_for_status()
        except httpx.HTTPError as exc:
            raise SupabaseAPIError(
                "Quarantine upload failed.", code="MEDIA_STORAGE_ERROR", status=503
            ) from exc

    def download(self, asset):
        data = bytearray()
        try:
            with httpx.stream(
                "GET",
                f"{self.url}/object/media-quarantine/{self.key(asset['id'])}",
                headers=self.headers,
                timeout=30,
            ) as response:
                response.raise_for_status()
                for chunk in response.iter_bytes():
                    data.extend(chunk)
                    if len(data) > min(asset["size_bytes"], 20_000_000):
                        raise ValueError("MEDIA_HASH_MISMATCH")
        except httpx.HTTPError as exc:
            raise SupabaseAPIError(
                "Quarantine download failed.", code="MEDIA_STORAGE_ERROR", status=503
            ) from exc
        if len(data) != asset["size_bytes"] or hashlib.sha256(data).hexdigest() != asset["sha256"]:
            raise SupabaseAPIError("Media bytes changed.", code="MEDIA_HASH_MISMATCH", status=409)
        return bytes(data)

    def sign(self, asset_id):
        try:
            response = httpx.post(
                f"{self.url}/object/sign/media-quarantine/{self.key(asset_id)}",
                headers=self.headers,
                json={"expiresIn": 60},
                timeout=15,
            )
            response.raise_for_status()
            value = response.json()["signedURL"]
            if not value.startswith("/object/sign/media-quarantine/"):
                raise ValueError
            return {"url": self.url + value, "expiresIn": 60}
        except (httpx.HTTPError, ValueError, KeyError) as exc:
            raise SupabaseAPIError(
                "Media access unavailable.", code="MEDIA_STORAGE_ERROR", status=503
            ) from exc
