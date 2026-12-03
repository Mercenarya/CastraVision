import unittest
from unittest.mock import MagicMock, patch


class WorkerDecisionTests(unittest.TestCase):
    def test_malware_is_terminal_before_decoder_receives_bytes(self):
        from workers.media.main import process_one

        repository = MagicMock()
        job = {
            "jobId": "00000000-0000-4000-8000-000000000001",
            "leaseToken": "00000000-0000-4000-8000-000000000002",
            "filename": "x.csv",
            "sha256": "a" * 64,
        }
        repository.call.return_value = job
        with (
            patch("workers.media.main.download", return_value=b"infected"),
            patch("workers.media.main.scan", return_value={"clean": False, "version": "fixture"}),
            patch("workers.media.main.Path") as path,
        ):
            process_one(repository, "worker")
            path.return_value.__truediv__.return_value.mkdir.assert_not_called()
            finishes = [
                call
                for call in repository.call.call_args_list
                if call.args[0] == "media_finish_job"
            ]
            self.assertEqual(len(finishes), 1)
            self.assertEqual(finishes[0].args[3]["state"], "blocked")

    def test_long_text_does_not_overflow_policy_input_and_checks_boundaries(self):
        from workers.media.main import assess_text

        repository = MagicMock()
        repository.call.return_value = {"decision": "allow", "findings": []}
        verdict = assess_text(repository, {"jobId": "job", "leaseToken": "lease"}, "x" * 60_000)
        self.assertEqual(verdict["decision"], "allow")
        for call in repository.call.call_args_list:
            self.assertLessEqual(sum(map(len, call.args[-1].values())), 64_000)
        self.assertGreater(len(repository.call.call_args_list), 1)

    def test_text_violation_overrides_uncalibrated_visual_review(self):
        from workers.media.main import apply_policy

        result = {
            "state": "review_required",
            "coverage": {"malware": True},
            "findings": [],
            "_text": "private transient text",
        }
        verdict = apply_policy(
            result, {"decision": "block", "findings": [{"ruleId": "ABUSE", "severity": "block"}]}
        )
        self.assertEqual(verdict["state"], "blocked")
        self.assertNotIn("_text", verdict)

    def test_incomplete_decode_cannot_be_allowed(self):
        from workers.media.main import apply_policy

        result = {"state": "scanning", "coverage": {"malware": True}, "findings": []}
        verdict = apply_policy(result, {"decision": "allow"})
        self.assertNotEqual(verdict["state"], "allowed")

    def test_visual_negative_does_not_claim_calibrated_safety(self):
        from workers.media.main import apply_policy

        result = {
            "state": "review_required",
            "coverage": {"decoded": True, "malware": True},
            "findings": [],
        }
        self.assertEqual(apply_policy(result, {"decision": "allow"})["state"], "review_required")
