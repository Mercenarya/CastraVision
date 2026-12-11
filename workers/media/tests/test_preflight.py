import unittest
from unittest.mock import Mock, patch
from workers.media.preflight import check_policy, main


class PreflightTests(unittest.TestCase):
    def test_matching_database_policy_is_required(self):
        repository = Mock()
        repository.call.return_value = {'policyVersion': '1.1.0', 'visualPolicy': 'strict-chest-v2'}
        self.assertEqual(check_policy(repository)['policyVersion'], '1.1.0')
        repository.call.assert_called_once_with('media_worker_readiness')

    def test_stale_database_cannot_start_worker(self):
        repository = Mock()
        repository.call.return_value = {'policyVersion': '1.0.0'}
        with self.assertRaisesRegex(ValueError, 'CONTENT_SAFETY_MIGRATION_REQUIRED'):
            check_policy(repository)

    @patch.dict('os.environ', {}, clear=True)
    @patch('workers.media.preflight.Repository')
    def test_missing_credentials_stop_without_claiming_jobs(self, repository):
        with patch('builtins.print'), self.assertRaises(SystemExit) as caught:
            main()
        self.assertEqual(caught.exception.code, 1)
        repository.assert_not_called()
