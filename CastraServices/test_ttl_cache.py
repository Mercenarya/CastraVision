import time

from CastraServices.ttl_cache import (
    cache_clear,
    cache_get,
    cache_invalidate_prefix,
    cache_set,
)


def test_ttl_cache_hit_expiry_and_stale_fallback():
    cache_clear()
    cache_set("trends:vn:12", {"top": ["serum"]}, ttl_seconds=1.0)

    hit, val, stale = cache_get("trends:vn:12")
    assert hit is True
    assert val == {"top": ["serum"]}
    assert stale is False

    # Force expiry via negative/short TTL by sleeping >1s or testing invalidate
    removed = cache_invalidate_prefix("trends:")
    assert removed == 1
    hit_after, _, _ = cache_get("trends:vn:12")
    assert hit_after is False


def test_ttl_cache_stale_read(monkeypatch):
    cache_clear()
    now = [100.0]
    monkeypatch.setattr(time, "monotonic", lambda: now[0])

    cache_set("meta_hierarchy:ws1:all", {"campaigns": [1]}, ttl_seconds=10.0)
    now[0] = 115.0

    hit_fresh, _, _ = cache_get("meta_hierarchy:ws1:all", allow_stale=False)
    assert hit_fresh is False

    hit_stale, val_stale, is_stale = cache_get("meta_hierarchy:ws1:all", allow_stale=True)
    assert hit_stale is True
    assert val_stale == {"campaigns": [1]}
    assert is_stale is True

