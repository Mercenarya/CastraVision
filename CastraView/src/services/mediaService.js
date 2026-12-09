import { api } from './api'
import { trService } from '@/i18n'

export function listMediaAssets({ signal } = {}) {
  return api('media/assets/', { signal })
}

export async function uploadMedia({ file, purpose, teamId, campaignId, signal }) {
  if (!teamId && campaignId) {
    const campaign = await api('leader/campaign/', { method: 'POST', body: JSON.stringify({ id: campaignId }), signal })
    teamId = campaign.team_id
  }
  if (!teamId) throw new Error(trService('Hãy chọn chiến dịch thuộc nhóm được phân công.', 'Please select a campaign assigned to your team.'))
  const buildBody = () => {
    const body = new FormData()
    body.append('file', file)
    body.append('purpose', purpose)
    body.append('teamId', teamId)
    if (campaignId) body.append('campaignId', campaignId)
    return body
  }
  try {
    return await api('media/assets/', { method: 'POST', body: buildBody(), signal })
  } catch (err) {
    if (err?.status === 429 || err?.code === 'MEDIA_QUEUE_LIMIT') {
      try {
        const listed = await listMediaAssets({ signal })
        const stale = (listed?.items || []).filter(item => ['uploading', 'queued'].includes(item.state))
        if (stale.length > 0) {
          await Promise.allSettled(stale.slice(0, 5).map(item => cancelMediaAsset(item.id)))
          return await api('media/assets/', { method: 'POST', body: buildBody(), signal })
        }
      } catch {
        // Fall through to throw the original 429 error if cleanup/retry fails
      }
    }
    throw err
  }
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
