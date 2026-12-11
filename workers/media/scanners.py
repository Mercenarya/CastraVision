"""Bounded local decoders. Raw OCR is transient and never a stored finding."""

import csv
import hashlib
import io
import json
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZipFile

from CastraServices.media_contract import admit

PROTECTED_LABELS = {
    "FEMALE_BREAST_EXPOSED",
    "FEMALE_GENITALIA_EXPOSED",
    "MALE_GENITALIA_EXPOSED",
    "ANUS_EXPOSED",
    "BUTTOCKS_EXPOSED",
    "MALE_BREAST_EXPOSED",
}
_detector = None


def run(args, timeout=15):
    result = subprocess.run(args, capture_output=True, timeout=timeout, check=True)
    if len(result.stdout) > 4_000_000:
        raise ValueError("DECODE_LIMIT")
    return result.stdout.decode("utf-8", errors="replace")


def ocr_image(path):
    rows = csv.DictReader(
        io.StringIO(run(["tesseract", str(path), "stdout", "-l", "vie+eng", "tsv"])), delimiter="\t"
    )
    words, uncertain = [], False
    for row in rows:
        word = (row.get("text") or "").strip()
        if word:
            words.append(word)
            uncertain |= float(row.get("conf", "-1")) < 40
    return " ".join(words), uncertain


def image_checks(path):
    from PIL import Image

    global _detector
    Image.MAX_IMAGE_PIXELS = 20_000_000
    with Image.open(path) as image:
        if image.width * image.height > 20_000_000 or getattr(image, "n_frames", 1) != 1:
            raise ValueError("IMAGE_LIMIT")
        image.verify()
    if _detector is None:
        import nudenet
        from nudenet import NudeDetector

        manifest = json.loads(Path(__file__).with_name("model-manifest.json").read_text())
        model = Path(nudenet.__file__).parent / manifest["model"]
        if hashlib.sha256(model.read_bytes()).hexdigest() != manifest["sha256"]:
            raise ValueError("MODEL_HASH_MISMATCH")
        _detector = NudeDetector(model_path=str(model))
    detections = _detector.detect(str(path))
    findings = [
        {
            "ruleId": item["class"],
            "severity": "block",
            "provider": "nudenet-320n",
            "confidence": float(item["score"]),
        }
        for item in detections
        if item["class"] in PROTECTED_LABELS and item["score"] >= 0.20
    ]
    text, uncertain = ocr_image(path)
    return text, uncertain, findings


def scan_file(path, extension, malware):
    path = Path(path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    result = {
        "state": "error",
        "code": "SCAN_ERROR",
        "sha256": digest,
        "coverage": {},
        "engines": {},
        "findings": [],
    }
    if not malware:
        return {**result, "code": "MALWARE_UNAVAILABLE"}
    result["engines"]["clamav"] = malware.get("version", "unknown")
    if malware.get("clean") is False:
        return {
            **result,
            "state": "blocked",
            "code": "MALWARE_FOUND",
            "findings": [{"ruleId": "MALWARE_FOUND", "severity": "block", "provider": "clamav"}],
        }
    if malware.get("clean") is not True:
        return {**result, "code": "MALWARE_UNAVAILABLE"}
    result["coverage"]["malware"] = True
    try:
        admit("input." + extension, path.read_bytes())
        texts, images, uncertain = [], [], False
        with tempfile.TemporaryDirectory() as directory:
            directory = Path(directory)
            if extension == "csv":
                text = path.read_bytes().decode("utf-8-sig")
                if len(text) > 64_000 or any(ord(c) < 32 and c not in "\r\n\t" for c in text):
                    raise ValueError("TEXT_LIMIT")
                texts.append(text)
                result["detected_mime"] = "text/csv"
            elif extension == "xlsx":
                with ZipFile(path) as archive:
                    members = archive.infolist()
                    if len(members) > 200 or sum(x.file_size for x in members) > 20_000_000:
                        raise ValueError("ARCHIVE_LIMIT")
                    if (
                        "[Content_Types].xml" not in archive.namelist()
                        or "xl/workbook.xml" not in archive.namelist()
                    ):
                        raise ValueError("XLSX_INVALID")
                    if any(
                        "vbaproject" in x.filename.lower()
                        or "embeddings/" in x.filename.lower()
                        or "externallinks/" in x.filename.lower()
                        for x in members
                    ):
                        raise ValueError("XLSX_ACTIVE_CONTENT")
                from openpyxl import load_workbook

                workbook = load_workbook(
                    io.BytesIO(path.read_bytes()), read_only=True, data_only=False, keep_links=False
                )
                try:
                    count = 0
                    for sheet in workbook:
                        for row in sheet.iter_rows():
                            count += 1
                            if count > 2001:
                                raise ValueError("ROW_LIMIT")
                            for cell in row:
                                if cell.data_type == "f":
                                    raise ValueError("XLSX_FORMULA")
                                if cell.value is not None:
                                    texts.append(str(cell.value))
                                    if sum(map(len, texts)) > 64_000:
                                        raise ValueError("TEXT_LIMIT")
                finally:
                    workbook.close()
                result["detected_mime"] = (
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                )
            elif extension == "pdf":
                from pypdf import PdfReader

                reader = PdfReader(path)
                if reader.is_encrypted or len(reader.pages) > 10:
                    raise ValueError("PDF_LIMIT")
                root = reader.trailer["/Root"]
                if (
                    any(key in root for key in ("/OpenAction", "/AA"))
                    or "/JavaScript" in root.get("/Names", {})
                    or "/EmbeddedFiles" in root.get("/Names", {})
                ):
                    raise ValueError("PDF_ACTIVE_CONTENT")
                for page in reader.pages:
                    if "/AA" in page or "/Annots" in page:
                        raise ValueError("PDF_ACTIVE_CONTENT")
                run(
                    [
                        "pdftoppm",
                        "-r",
                        "96",
                        "-scale-to",
                        "2000",
                        "-png",
                        str(path),
                        str(directory / "page"),
                    ],
                    timeout=30,
                )
                images = sorted(directory.glob("page-*.png"))
                if len(images) != len(reader.pages) or not images:
                    raise ValueError("PDF_COVERAGE")
                result["coverage"]["pages"] = len(images)
                result["detected_mime"] = "application/pdf"
            elif extension == "mp4":
                meta = json.loads(
                    run(
                        [
                            "ffprobe",
                            "-v",
                            "error",
                            "-show_format",
                            "-show_streams",
                            "-of",
                            "json",
                            str(path),
                        ]
                    )
                )
                videos = [s for s in meta["streams"] if s["codec_type"] == "video"]
                if (
                    len(videos) != 1
                    or float(meta["format"]["duration"]) > 10
                    or int(videos[0]["width"]) * int(videos[0]["height"]) > 2_073_600
                ):
                    raise ValueError("VIDEO_LIMIT")
                result["coverage"]["audioUnchecked"] = any(
                    s["codec_type"] == "audio" for s in meta["streams"]
                )
                run(
                    [
                        "ffmpeg",
                        "-v",
                        "error",
                        "-protocol_whitelist",
                        "file,pipe",
                        "-i",
                        str(path),
                        "-map",
                        "0:v:0",
                        "-vsync",
                        "0",
                        "-frames:v",
                        "301",
                        str(directory / "frame-%04d.png"),
                    ],
                    timeout=40,
                )
                images = sorted(directory.glob("frame-*.png"))
                if (
                    not images
                    or len(images) > 300
                    or sum(p.stat().st_size for p in images) > 200_000_000
                ):
                    raise ValueError("VIDEO_FRAME_LIMIT")
                result["coverage"]["frames"] = len(images)
                result["coverage"]["allFramesDecoded"] = True
                result["detected_mime"] = "video/mp4"
            else:
                images = [path]
                result["detected_mime"] = "image/png" if extension == "png" else "image/jpeg"
            for index, image in enumerate(images, 1):
                text, weak, findings = image_checks(image)
                texts.append(text)
                uncertain |= weak
                position = {"frame": index} if extension == "mp4" else {"page": index}
                result["findings"].extend([{**f, **position} for f in findings])
                if sum(map(len, texts)) > 64_000:
                    raise ValueError("TEXT_LIMIT")
            result["_text"] = "\n".join(texts)
            result["coverage"]["decoded"] = True
            result["coverage"]["ocrUncertain"] = uncertain
            result["state"] = "review_required" if images else "scanning"
            result["code"] = "VISUAL_UNCALIBRATED" if images else "TEXT_POLICY_PENDING"
            if any(f.get("severity") == "block" for f in result["findings"]):
                result.update(state="blocked", code="VISUAL_POLICY_BLOCKED")
            if images:
                result["engines"].update(
                    {
                        "tesseract": run(["tesseract", "--version"]).splitlines()[0],
                        "nudenet": "3.4.2/320n",
                    }
                )
            return result
    except Exception as exc:
        # Do not echo decoder exceptions, filenames or OCR into logs/API.
        code = (
            str(exc)
            if isinstance(exc, ValueError) and str(exc).isupper() and len(str(exc)) < 80
            else "DECODE_OR_PROVIDER_ERROR"
        )
        result.pop("_text", None)
        return {**result, "state": "error", "code": code}
