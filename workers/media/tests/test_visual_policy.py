"""Policy wiring tests; real model regression runs separately with a local fixture."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from workers.media.scanners import PROTECTED_LABELS, scan_file
from workers.media.main import apply_policy


class VisualPolicyTests(unittest.TestCase):
    def test_bare_male_torso_is_in_strict_policy(self):
        self.assertIn('MALE_BREAST_EXPOSED', PROTECTED_LABELS)

    def test_visual_detection_cannot_be_downgraded_by_clean_ocr(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'image.png'
            Image.new('RGB', (30, 30), 'white').save(path)
            with patch('workers.media.scanners.image_checks', return_value=('', False, [
                {'ruleId': 'MALE_BREAST_EXPOSED', 'severity': 'block', 'provider': 'fixture'}
            ])), patch('workers.media.scanners.run', return_value='fixture'):
                result = scan_file(path, 'png', {'clean': True, 'version': 'fixture'})
            self.assertEqual(result['code'], 'VISUAL_POLICY_BLOCKED')
            self.assertEqual(apply_policy(result, {'decision': 'allow', 'findings': []})['state'], 'blocked')

    def test_no_detection_still_requires_review(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'image.png'
            Image.new('RGB', (30, 30), 'white').save(path)
            with patch('workers.media.scanners.image_checks', return_value=('', False, [])), patch('workers.media.scanners.run', return_value='fixture'):
                result = scan_file(path, 'png', {'clean': True, 'version': 'fixture'})
            self.assertEqual(apply_policy(result, {'decision': 'allow', 'findings': []})['state'], 'review_required')
