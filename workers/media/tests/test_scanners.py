import tempfile
import unittest
from pathlib import Path


class ScannerBoundaryTests(unittest.TestCase):
    def test_xlsx_is_decoded_from_immutable_extensionless_object(self):
        from openpyxl import Workbook

        from workers.media.scanners import scan_file

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "input"
            workbook = Workbook()
            workbook.active.append(["channel", "period"])
            workbook.active.append(["Meta", "2026-12-01"])
            workbook.save(path)
            workbook.close()
            result = scan_file(path, "xlsx", malware={"clean": True, "version": "fixture"})
            self.assertEqual(result["state"], "scanning", result["code"])

    def test_missing_malware_provider_never_allows(self):
        from workers.media.scanners import scan_file

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "input.csv"
            path.write_text("channel,period\nMeta,2026-12-01\n")
            result = scan_file(path, "csv", malware=None)
            self.assertEqual(result["state"], "error")
            self.assertEqual(result["code"], "MALWARE_UNAVAILABLE")

    def test_malware_blocks_before_decoder(self):
        from workers.media.scanners import scan_file

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "input.png"
            path.write_bytes(b"not a valid png")
            result = scan_file(path, "png", malware={"clean": False, "version": "fixture"})
            self.assertEqual(result["state"], "blocked")
            self.assertEqual(result["code"], "MALWARE_FOUND")

    def test_plain_csv_exposes_text_for_authoritative_policy_not_a_final_allow(self):
        from workers.media.scanners import scan_file

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "input.csv"
            path.write_text("channel,period\nMeta,2026-12-01\n")
            result = scan_file(path, "csv", malware={"clean": True, "version": "fixture"})
            self.assertEqual(result["state"], "scanning")
            self.assertIn("Meta", result.pop("_text"))
            self.assertNotIn("text", result["coverage"])

    def test_raw_executable_disguised_as_csv_is_not_allowed(self):
        from workers.media.scanners import scan_file

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "input.csv"
            path.write_bytes(b"MZbinary")
            result = scan_file(path, "csv", malware={"clean": True, "version": "fixture"})
            self.assertNotEqual(result["state"], "allowed")


if __name__ == "__main__":
    unittest.main()
