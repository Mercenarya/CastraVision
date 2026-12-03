"""Run only inside the disposable media container, never writes test malware to host."""

import base64
import os
import tempfile
import unittest
from pathlib import Path


@unittest.skipUnless(
    os.environ.get("MEDIA_REAL_ENGINES") == "1", "requires disposable scanner container"
)
class RealEngineTests(unittest.TestCase):
    def test_clamav_clean_and_eicar(self):
        from workers.media.clam import scan

        self.assertTrue(scan(b"clean,example\n1,2\n", os.environ["MEDIA_CLAM_HOST"])["clean"])
        sample = base64.b64decode(
            "WDVPIVAlQEFQWzRcUFpYNTQoUF4pN0NDKTd9JEVJQ0FSLVNUQU5EQVJELUFOVElWSVJVUy1URVNULUZJTEUhJEgrSCo="
        )
        self.assertFalse(scan(sample, os.environ["MEDIA_CLAM_HOST"])["clean"])

    def test_ocr_and_real_model_on_synthetic_text(self):
        from PIL import Image, ImageDraw, ImageFont

        from workers.media.scanners import scan_file

        with tempfile.TemporaryDirectory() as directory:
            image = Image.new("RGB", (1200, 300), "white")
            draw = ImageDraw.Draw(image)
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 64)
            draw.text((40, 40), "FUCK YOU", fill="black", font=font)
            path = Path(directory) / "input.png"
            image.save(path)
            result = scan_file(path, "png", {"clean": True, "version": "unit-boundary-only"})
            self.assertIn("FUCK YOU", result.get("_text", "").upper(), result["code"])
            self.assertEqual(result["state"], "review_required")
            self.assertEqual(result["engines"]["nudenet"], "3.4.2/320n")

    def test_vietnamese_ocr_is_available(self):
        from workers.media.scanners import run

        self.assertIn("vie", run(["tesseract", "--list-langs"]))

    def test_vietnamese_text_is_actually_recognized(self):
        from PIL import Image, ImageDraw, ImageFont

        from workers.media.scanners import ocr_image

        with tempfile.TemporaryDirectory() as directory:
            image = Image.new("RGB", (1200, 300), "white")
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 64)
            ImageDraw.Draw(image).text((40, 40), "đồ ngu", fill="black", font=font)
            path = Path(directory) / "vietnamese.png"
            image.save(path)
            text, _ = ocr_image(path)
            self.assertIn("đồ ngu", text.lower())

    def test_video_checks_intermediate_frame_and_marks_audio_unchecked(self):
        from PIL import Image, ImageDraw, ImageFont

        from workers.media.scanners import run, scan_file

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for index in range(3):
                image = Image.new("RGB", (1200, 300), "white")
                if index == 1:
                    ImageDraw.Draw(image).text(
                        (40, 40),
                        "FUCK YOU",
                        fill="black",
                        font=ImageFont.truetype(
                            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 64
                        ),
                    )
                image.save(root / f"frame-{index}.png")
            video = root / "input.mp4"
            run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-framerate",
                    "3",
                    "-i",
                    str(root / "frame-%d.png"),
                    "-f",
                    "lavfi",
                    "-i",
                    "anullsrc=r=8000:cl=mono",
                    "-t",
                    "1",
                    "-c:v",
                    "libx264",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    str(video),
                ]
            )
            result = scan_file(video, "mp4", {"clean": True, "version": "decoder-boundary-only"})
            self.assertEqual(result["state"], "review_required", result["code"])
            self.assertEqual(result["coverage"]["frames"], 3)
            self.assertTrue(result["coverage"]["audioUnchecked"])
            self.assertIn("FUCK YOU", result.get("_text", "").upper())

    def test_pdf_renders_every_page_for_ocr(self):
        from PIL import Image, ImageDraw, ImageFont

        from workers.media.scanners import scan_file

        with tempfile.TemporaryDirectory() as directory:
            image = Image.new("RGB", (1200, 300), "white")
            ImageDraw.Draw(image).text(
                (40, 40),
                "FUCK YOU",
                fill="black",
                font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 64),
            )
            pdf = Path(directory) / "input.pdf"
            image.save(pdf, save_all=True, append_images=[image])
            result = scan_file(pdf, "pdf", {"clean": True, "version": "decoder-boundary-only"})
            self.assertEqual(result["state"], "review_required", result["code"])
            self.assertEqual(result["coverage"]["pages"], 2)
            self.assertIn("FUCK YOU", result.get("_text", "").upper())


if __name__ == "__main__":
    unittest.main()
