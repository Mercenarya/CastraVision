from unittest.mock import patch
from uuid import UUID
from django.test import SimpleTestCase
from .authentication import RequestAuthContext
from .supabase_client import SupabaseAPIError


class TroubleshootingSafetyTests(SimpleTestCase):
    @patch('CastraServices.permissions.authenticate_request')
    @patch('CastraServices.content_policy.enforce')
    @patch('CastraServices.troubleshooting_api._connect_feedback_db')
    def test_abusive_feedback_never_reaches_local_storage_for_any_role(self, storage, enforce, auth):
        from .troubleshooting_api import troubleshooting_feedback
        from django.test import RequestFactory
        enforce.side_effect = SupabaseAPIError('Blocked', code='CONTENT_POLICY_BLOCKED', status=422)
        with patch('CastraServices.troubleshooting_api.user_client'):
            for role in ('member', 'manager', 'admin'):
                auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), role, 'fixture')
                request = RequestFactory().post('/feedback/', {'title': 'Feedback', 'description': 'đmm'}, content_type='application/json')
                response = troubleshooting_feedback(request)
                self.assertEqual(response.status_code, 422)
                storage.assert_not_called()

    @patch('CastraServices.permissions.authenticate_request')
    @patch('CastraServices.troubleshooting_api._connect_feedback_db')
    def test_feedback_listing_is_limited_to_current_user_and_workspace(self, storage, auth):
        from .troubleshooting_api import troubleshooting_feedback
        from django.test import RequestFactory
        auth.return_value = RequestAuthContext(UUID(int=1), UUID(int=2), 'member', 'fixture')
        storage.return_value.execute.return_value.fetchall.return_value = []
        response = troubleshooting_feedback(RequestFactory().get('/feedback/'))
        self.assertEqual(response.status_code, 200)
        sql, params = storage.return_value.execute.call_args.args
        self.assertIn('WHERE workspace_id = ? AND user_id = ?', sql)
        self.assertEqual(params, (str(UUID(int=2)), str(UUID(int=1))))
