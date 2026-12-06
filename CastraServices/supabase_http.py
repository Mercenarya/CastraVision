"""Reuse TCP/TLS connections only; credentials and authorization stay per request."""

import atexit
from threading import Lock

import httpx

_client = None
_lock = Lock()


def _get_client():
    global _client
    with _lock:
        if _client is None:
            _client = httpx.Client(
                limits=httpx.Limits(
                    max_connections=50, max_keepalive_connections=20, keepalive_expiry=30
                ),
                follow_redirects=False,
            )
        return _client


def close():
    global _client
    with _lock:
        client, _client = _client, None
    if client is not None:
        client.close()


def request(method, url, **kwargs):
    client = _get_client()
    outbound = client.build_request(method, url, **kwargs)
    # Auth/Data APIs use explicit Bearer headers. Never forward a cookie jar
    # between users, even if an upstream response unexpectedly sets cookies.
    outbound.headers.pop("cookie", None)
    return client.send(outbound)


def get(url, **kwargs):
    return request("GET", url, **kwargs)


atexit.register(close)
