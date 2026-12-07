"""Cheap admission checks only; these never produce an allowed scan verdict."""

from pathlib import PurePath

LIMITS = {
    "csv": 5_000_000,
    "xlsx": 5_000_000,
    "pdf": 10_000_000,
    "jpg": 10_000_000,
    "jpeg": 10_000_000,
    "png": 10_000_000,
    "webp": 10_000_000,
    "gif": 10_000_000,
    "mp4": 20_000_000,
    "mov": 20_000_000,
    "webm": 20_000_000,
}

IMAGE_EXTS = frozenset({"jpg", "jpeg", "png", "webp", "gif"})
VIDEO_EXTS = frozenset({"mp4", "mov", "webm"})


def _detect_image_magic(data: bytes) -> str | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    return None


def _detect_video_magic(data: bytes) -> str | None:
    if len(data) >= 12 and data[4:8] == b"ftyp":
        return "mp4"
    if data.startswith(b"\x1a\x45\xdf\xa3"):
        return "webm"
    return None


def admit(filename, data):
    ext = PurePath(filename).suffix.lower().lstrip(".")
    if ext not in LIMITS or not data or len(data) > LIMITS[ext]:
        raise ValueError("MEDIA_LIMIT")

    if ext in IMAGE_EXTS:
        detected = _detect_image_magic(data)
        if not detected:
            raise ValueError("MEDIA_TYPE_MISMATCH")
        return detected

    if ext in VIDEO_EXTS:
        detected = _detect_video_magic(data)
        if not detected:
            raise ValueError("MEDIA_TYPE_MISMATCH")
        return detected

    valid = {
        "pdf": data.startswith(b"%PDF-"),
        "xlsx": data.startswith(b"PK\x03\x04"),
        "csv": b"\x00" not in data and not data.startswith((b"MZ", b"PK", b"%PDF-", b"\x7fELF")),
    }
    if not valid.get(ext, False):
        raise ValueError("MEDIA_TYPE_MISMATCH")
    return ext
