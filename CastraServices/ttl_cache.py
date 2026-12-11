"""Thread-safe in-memory TTL cache for external API responses (Meta Ads, Google Trends, AI)."""

from __future__ import annotations

import threading
import time
from typing import Any, Optional

_LOCK = threading.RLock()
_STORE: dict[str, tuple[float, float, Any]] = {}
MAX_ENTRIES = 500


def _prune_if_needed(now: float) -> None:
    if len(_STORE) < MAX_ENTRIES:
        return
    expired = [k for k, (_, exp, _) in _STORE.items() if now > exp]
    for k in expired:
        _STORE.pop(k, None)
    if len(_STORE) >= MAX_ENTRIES:
        oldest = sorted(_STORE.items(), key=lambda item: item[1][0])[: max(1, len(_STORE) - MAX_ENTRIES + 50)]
        for k, _ in oldest:
            _STORE.pop(k, None)


def cache_get(key: str, *, allow_stale: bool = False) -> tuple[bool, Any, bool]:
    """Return (hit, value, is_stale) for a cached key."""
    now = time.monotonic()
    with _LOCK:
        entry = _STORE.get(key)
        if entry is None:
            return False, None, False
        stored_at, expires_at, value = entry
        is_stale = now > expires_at
        if is_stale and not allow_stale:
            return False, None, False
        return True, value, is_stale


def cache_set(key: str, value: Any, *, ttl_seconds: float) -> Any:
    """Store value under key with a positive TTL in seconds."""
    now = time.monotonic()
    with _LOCK:
        _prune_if_needed(now)
        _STORE[key] = (now, now + max(1.0, float(ttl_seconds)), value)
    return value


def cache_invalidate_prefix(prefix: str) -> int:
    """Remove all cached entries whose key starts with prefix. Returns removed count."""
    with _LOCK:
        keys = [k for k in _STORE if k.startswith(prefix)]
        for k in keys:
            _STORE.pop(k, None)
        return len(keys)


def cache_clear() -> None:
    """Clear all entries from the TTL cache (useful in tests)."""
    with _LOCK:
        _STORE.clear()

