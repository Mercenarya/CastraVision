"""Cheap admission checks only; these never produce an allowed scan verdict."""

from pathlib import PurePath

LIMITS = {
    "csv": 5_000_000,
    "xlsx": 5_000_000,
    "pdf": 10_000_000,
    "jpg": 10_000_000,
    "jpeg": 10_000_000,
    "png": 10_000_000,
    "mp4": 20_000_000,
}


def admit(filename, data):
    ext = PurePath(filename).suffix.lower().lstrip(".")
    if ext not in LIMITS or not data or len(data) > LIMITS[ext]:
        raise ValueError("MEDIA_LIMIT")
    valid = {
        "png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "jpg": data.startswith(b"\xff\xd8\xff"),
        "jpeg": data.startswith(b"\xff\xd8\xff"),
        "pdf": data.startswith(b"%PDF-"),
        "xlsx": data.startswith(b"PK\x03\x04"),
        "mp4": len(data) >= 12 and data[4:8] == b"ftyp",
        "csv": b"\x00" not in data and not data.startswith((b"MZ", b"PK", b"%PDF-", b"\x7fELF")),
    }
    if not valid[ext]:
        raise ValueError("MEDIA_TYPE_MISMATCH")
    return ext
