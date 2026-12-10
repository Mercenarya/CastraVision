import { api } from './api'

export function runSystemTroubleshooting() {
  return api('system/troubleshooting/run/', { method: 'POST' })
}

export function sendTroubleshootingFeedback({ title, description, failedChecks, customChecklist }) {
  return api('system/troubleshooting/feedback/', {
    method: 'POST',
    body: JSON.stringify({
      title,
      description,
      failed_checks: failedChecks || [],
      custom_checklist: customChecklist || [],
    }),
  })
}

export function listPlatformTroubleshootingFeedback() {
  return api('platform/troubleshooting/feedback/')
}

export function resolvePlatformTroubleshootingFeedback(id) {
  return api('platform/troubleshooting/feedback/', {
    method: 'POST',
    body: JSON.stringify({ id }),
  })
}

