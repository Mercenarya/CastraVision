"""Bounded, source-attributed public research stored in the existing summary column.

No URL is fetched by this module. Company claims remain company claims, not
independently certified facts or inferred private advertising metrics.
"""

import ipaddress
import json
import re
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit


def text(value, maximum, *, required=True):
    if not isinstance(value, str) or len(value.strip()) > maximum:
        raise ValueError("Invalid research text")
    value = value.strip()
    if required and not value:
        raise ValueError("Required research text")
    return value


def public_url(value):
    value = text(value, 1000)
    parsed = urlsplit(value)
    host = (parsed.hostname or "").lower()
    if (
        parsed.scheme != "https"
        or not host
        or parsed.username
        or parsed.password
        or parsed.port not in (None, 443)
    ):
        raise ValueError("Use a public HTTPS source URL")
    if (
        host == "localhost"
        or host.endswith((".localhost", ".local", ".internal"))
        or "." not in host
    ):
        raise ValueError("Use a public source hostname")
    try:
        if not ipaddress.ip_address(host).is_global:
            raise ValueError("Private source address")
    except ValueError:
        # Non-IP domains are fine; URLs are stored as links, never fetched here.
        if re.fullmatch(r"[0-9.]+", host) or ":" in host:
            raise ValueError("Invalid source address") from None
    return value


def rows(value, maximum):
    if (
        not isinstance(value, list)
        or len(value) > maximum
        or any(not isinstance(x, dict) for x in value)
    ):
        raise ValueError("Invalid research list")
    return value


def fields(row, allowed):
    if set(row) - set(allowed):
        raise ValueError("Unexpected research fields")


def validate_research(value):
    if not isinstance(value, dict):
        raise ValueError("Invalid research object")
    fields(
        value,
        (
            "schemaVersion",
            "observedOn",
            "website",
            "market",
            "positioning",
            "products",
            "findings",
            "opportunities",
        ),
    )
    if value.get("schemaVersion") != 1 or isinstance(value.get("schemaVersion"), bool):
        raise ValueError("Unsupported research version")
    observed = date.fromisoformat(text(value.get("observedOn"), 10))
    if observed > date.today() + timedelta(days=1):
        raise ValueError("Research observation date is in the future")
    result = {
        "schemaVersion": 1,
        "observedOn": observed.isoformat(),
        "website": public_url(value.get("website")),
        "market": text(value.get("market"), 160),
        "positioning": text(value.get("positioning"), 1000),
        "products": [],
        "findings": [],
        "opportunities": [],
    }
    for row in rows(value.get("products", []), 5):
        fields(row, ("name", "price", "currency", "sourceUrl", "priceNote"))
        price = row.get("price")
        currency = row.get("currency")
        if price is not None:
            if isinstance(price, bool):
                raise ValueError("Invalid product price")
            try:
                amount = Decimal(str(price))
            except InvalidOperation as exc:
                raise ValueError("Invalid product price") from exc
            if not amount.is_finite() or not 0 <= amount <= 1000000000000:
                raise ValueError("Invalid product price")
            if not isinstance(currency, str) or not re.fullmatch(r"[A-Z]{3}", currency):
                raise ValueError("Price currency required")
            price = float(amount)
        elif currency is not None:
            raise ValueError("Currency requires price")
        result["products"].append(
            {
                "name": text(row.get("name"), 200),
                "price": price,
                "currency": currency,
                "sourceUrl": public_url(row.get("sourceUrl")),
                "priceNote": text(row.get("priceNote", ""), 300, required=False),
            }
        )
    for row in rows(value.get("findings", []), 8):
        fields(row, ("topic", "detail", "sourceUrl", "basis"))
        if row.get("basis") not in ("company_statement", "observed_listing"):
            raise ValueError("Observation basis required")
        result["findings"].append(
            {
                "topic": text(row.get("topic"), 120),
                "detail": text(row.get("detail"), 800),
                "sourceUrl": public_url(row.get("sourceUrl")),
                "basis": row["basis"],
            }
        )
    if not result["findings"]:
        raise ValueError("At least one sourced observation required")
    for row in rows(value.get("opportunities", []), 5):
        fields(row, ("detail", "sourceUrls"))
        urls = row.get("sourceUrls")
        if not isinstance(urls, list) or not 1 <= len(urls) <= 5:
            raise ValueError("Inference sources required")
        result["opportunities"].append(
            {
                "detail": text(row.get("detail"), 800),
                "sourceUrls": [public_url(url) for url in urls],
            }
        )
    if len(json.dumps(result, ensure_ascii=False).encode("utf-8")) > 12000:
        raise ValueError("Research profile too large")
    return result


def decode_research(summary):
    try:
        return validate_research(json.loads(summary))
    except (ValueError, TypeError, OverflowError):
        return None
