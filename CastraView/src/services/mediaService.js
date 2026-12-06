import { api } from './api'

export async function uploadMedia({ file, purpose, teamId, campaignId, signal }) {
  if (!teamId && campaignId) {
    const campaign = await api('leader/campaign/', { method: 'POST', body: JSON.stringify({ id: campaignId }), signal })
    teamId = campaign.team_id
  }
  if (!teamId) throw new Error('Hãy chọn chiến dịch thuộc nhóm được phân công.')
  const body = new FormData()
  body.append('file', file)
  body.append('purpose', purpose)
  body.append('teamId', teamId)
  if (campaignId) body.append('campaignId', campaignId)
  return api('media/assets/', { method: 'POST', body, signal })
}

export function getMediaAsset(assetId, { signal } = {}) {
  return api(`media/assets/${encodeURIComponent(assetId)}/`, { signal })
}

export function getMediaAccess(assetId) {
  return api(`media/assets/${encodeURIComponent(assetId)}/access/`, { method: 'POST' })
}

export function cancelMediaAsset(assetId) {
  return api(`media/assets/${encodeURIComponent(assetId)}/cancel/`, { method: 'POST' })
}
