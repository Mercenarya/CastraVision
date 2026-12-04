import { api } from './api'

export function getWorkspaceEnvSettings() {
  return api('workspace/env-settings/')
}

export function saveWorkspaceEnvSettings({ values = {}, clearKeys = [] }) {
  return api('workspace/env-settings/', {
    method: 'PUT',
    body: JSON.stringify({
      values,
      clear_keys: clearKeys,
    }),
  })
}

export function syncEnvToSupabase() {
  return api('workspace/env-settings/sync-from-env/', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

