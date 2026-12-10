import { api } from './api'

export function runSystemTroubleshooting() {
  return api('system/troubleshooting/run/', { method: 'POST' })
}

export function listUserTroubleshootingFeedback() {
  return api('system/troubleshooting/feedback/')
}

export function sendTroubleshootingFeedback({
  title,
  description,
  category = 'bug',
  priority = 'medium',
  failedChecks,
  customChecklist,
}) {
  return api('system/troubleshooting/feedback/', {
    method: 'POST',
    body: JSON.stringify({
      title,
      description,
      category,
      priority,
      failed_checks: failedChecks || [],
      custom_checklist: customChecklist || [],
    }),
  })
}

export function listPlatformTroubleshootingFeedback(params = {}) {
  const query = new URLSearchParams()
  if (params?.status && params.status !== 'all') query.set('status', params.status)
  if (params?.q) query.set('q', params.q)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return api(`platform/troubleshooting/feedback/${suffix}`)
}

export function updatePlatformTroubleshootingFeedback({ id, status = 'resolved', adminNote = '' }) {
  return api('platform/troubleshooting/feedback/', {
    method: 'POST',
    body: JSON.stringify({ id, status, admin_note: adminNote }),
  })
}

export function resolvePlatformTroubleshootingFeedback(id, adminNote = '') {
  return updatePlatformTroubleshootingFeedback({ id, status: 'resolved', adminNote })
}

