import { api } from './api'

/**
 * Lấy danh sách phân cấp Meta Ads kèm bộ lọc trạng thái (Active, Paused, Draft, Archived, All)
 */
export async function getMetaHierarchy({ status = 'ALL', campaign_id, adset_id, media_type, mock = false, signal } = {}) {
  const query = new URLSearchParams()
  if (status && status !== 'ALL') query.set('status', status)
  if (campaign_id) query.set('campaign_id', campaign_id)
  if (adset_id) query.set('adset_id', adset_id)
  if (media_type && media_type !== 'ALL') query.set('media_type', media_type)
  if (mock) query.set('mock', '1')

  const url = `marketing/meta-hierarchy/${query.toString() ? `?${query.toString()}` : ''}`
  return api(url, { signal })
}

// ─── Campaign CRUD ──────────────────────────────────────────────
export async function createMetaCampaign(data, signal) {
  return api('marketing/meta-hierarchy/campaign/', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  })
}

export async function updateMetaCampaign(campaignId, data, signal) {
  return api(`marketing/meta-hierarchy/campaign/${encodeURIComponent(campaignId)}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
    signal,
  })
}

export async function updateMetaCampaignStatus(campaignId, status, signal) {
  return updateMetaCampaign(campaignId, { status }, signal)
}

export async function deleteMetaCampaign(campaignId, signal) {
  return api(`marketing/meta-hierarchy/campaign/${encodeURIComponent(campaignId)}/`, {
    method: 'DELETE',
    signal,
  })
}

// ─── Ad Set CRUD ────────────────────────────────────────────────
export async function createMetaAdSet(data, signal) {
  return api('marketing/meta-hierarchy/adset/', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  })
}

export async function updateMetaAdSet(adsetId, data, signal) {
  return api(`marketing/meta-hierarchy/adset/${encodeURIComponent(adsetId)}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
    signal,
  })
}

export async function updateMetaAdSetStatus(adsetId, status, signal) {
  return updateMetaAdSet(adsetId, { status }, signal)
}

export async function deleteMetaAdSet(adsetId, signal) {
  return api(`marketing/meta-hierarchy/adset/${encodeURIComponent(adsetId)}/`, {
    method: 'DELETE',
    signal,
  })
}

// ─── Ad & Product CRUD ──────────────────────────────────────────
export async function createMetaAd(data, signal) {
  return api('marketing/meta-hierarchy/ad/', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  })
}

export async function updateMetaAd(adId, data, signal) {
  return api(`marketing/meta-hierarchy/ad/${encodeURIComponent(adId)}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
    signal,
  })
}

export async function updateMetaAdStatus(adId, status, signal) {
  return updateMetaAd(adId, { status }, signal)
}

export async function deleteMetaAd(adId, signal) {
  return api(`marketing/meta-hierarchy/ad/${encodeURIComponent(adId)}/`, {
    method: 'DELETE',
    signal,
  })
}
