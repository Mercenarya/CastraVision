import { api } from './api'
import { getActiveWorkspaceId } from '@/auth/activeWorkspace'
import { trService } from '@/i18n'
import { getCachedData, invalidateCachePrefix, setCachedData } from '@/lib/browserCache'

const META_CACHE_PREFIX = 'meta-hierarchy:'
const META_CACHE_TTL_MS = 2 * 60 * 1000

/**
 * Lấy danh sách phân cấp Meta Ads kèm bộ lọc trạng thái (Active, Paused, Draft, Archived, All).
 * Có cache phía trình duyệt (TTL 2 phút) để tránh tải lại liên tục khi chuyển tab.
 */
export async function getMetaHierarchy({
  status = 'ALL',
  campaign_id,
  adset_id,
  media_type,
  mock = false,
  forceRefresh = false,
  signal,
} = {}) {
  const query = new URLSearchParams()
  if (status && status !== 'ALL') query.set('status', status)
  if (campaign_id) query.set('campaign_id', campaign_id)
  if (adset_id) query.set('adset_id', adset_id)
  if (media_type && media_type !== 'ALL') query.set('media_type', media_type)
  if (mock) query.set('mock', '1')

  const qs = query.toString()
  const wsScope = getActiveWorkspaceId() || 'default'
  const cacheKey = `${META_CACHE_PREFIX}${wsScope}:${qs || 'default'}`
  if (!forceRefresh) {
    const cached = getCachedData(cacheKey, META_CACHE_TTL_MS)
    if (cached.hit) return cached.value
  }

  const url = `marketing/meta-hierarchy/${qs ? `?${qs}` : ''}`
  const res = await api(url, { signal })
  if (res?.status === 'success') {
    setCachedData(cacheKey, res)
  }
  return res
}

export function invalidateMetaCache() {
  invalidateCachePrefix(META_CACHE_PREFIX)
}

// ─── Campaign CRUD ──────────────────────────────────────────────
export async function createMetaCampaign(data, signal) {
  const res = await api('marketing/meta-hierarchy/campaign/', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  })
  invalidateMetaCache()
  return res
}

export async function updateMetaCampaign(campaignId, data, signal) {
  const res = await api(`marketing/meta-hierarchy/campaign/${encodeURIComponent(campaignId)}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
    signal,
  })
  invalidateMetaCache()
  return res
}

export async function updateMetaCampaignStatus(campaignId, status, signal) {
  return updateMetaCampaign(campaignId, { status }, signal)
}

export async function deleteMetaCampaign(campaignId, signal) {
  const res = await api(`marketing/meta-hierarchy/campaign/${encodeURIComponent(campaignId)}/`, {
    method: 'DELETE',
    signal,
  })
  invalidateMetaCache()
  return res
}

// ─── Ad Set CRUD ────────────────────────────────────────────────
export async function createMetaAdSet(data, signal) {
  const res = await api('marketing/meta-hierarchy/adset/', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  })
  invalidateMetaCache()
  return res
}

export async function updateMetaAdSet(adsetId, data, signal) {
  const res = await api(`marketing/meta-hierarchy/adset/${encodeURIComponent(adsetId)}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
    signal,
  })
  invalidateMetaCache()
  return res
}

export async function updateMetaAdSetStatus(adsetId, status, signal) {
  return updateMetaAdSet(adsetId, { status }, signal)
}

export async function deleteMetaAdSet(adsetId, signal) {
  const res = await api(`marketing/meta-hierarchy/adset/${encodeURIComponent(adsetId)}/`, {
    method: 'DELETE',
    signal,
  })
  invalidateMetaCache()
  return res
}

// ─── Ad & Product CRUD ──────────────────────────────────────────
export async function createMetaAd(data, signal) {
  const res = await api('marketing/meta-hierarchy/ad/', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  })
  invalidateMetaCache()
  return res
}

export async function updateMetaAd(adId, data, signal) {
  const res = await api(`marketing/meta-hierarchy/ad/${encodeURIComponent(adId)}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
    signal,
  })
  invalidateMetaCache()
  return res
}

export async function updateMetaAdStatus(adId, status, signal) {
  return updateMetaAd(adId, { status }, signal)
}

export async function deleteMetaAd(adId, signal) {
  const res = await api(`marketing/meta-hierarchy/ad/${encodeURIComponent(adId)}/`, {
    method: 'DELETE',
    signal,
  })
  invalidateMetaCache()
  return res
}

export async function createMetaCreative(data, signal) {
  const res = await api('marketing/meta-hierarchy/creative/', {
    method: 'POST',
    body: JSON.stringify(data),
    signal,
  })
  invalidateMetaCache()
  return res
}

const SYNCED_MEDIA_STORAGE_KEY = 'castravision.syncedCreativeMedia'

export function saveSyncedCreativeMedia({ metaCreativeId, metaAdId, mediaAssets }) {
  const asset = Array.isArray(mediaAssets) ? mediaAssets[0] : null
  const previewUrl = asset?.previewDataUrl || asset?.url || ''
  if (!previewUrl) return
  try {
    const raw = localStorage.getItem(SYNCED_MEDIA_STORAGE_KEY)
    const map = raw ? JSON.parse(raw) : {}
    const entry = {
      previewUrl,
      filename: asset?.filename || '',
      mime: asset?.mime || '',
    }
    if (metaCreativeId) map[`creative:${metaCreativeId}`] = entry
    if (metaAdId) map[`ad:${metaAdId}`] = entry
    // Giới hạn kích thước cache để tránh đầy localStorage
    const keys = Object.keys(map)
    if (keys.length > 40) {
      for (const oldKey of keys.slice(0, keys.length - 40)) delete map[oldKey]
    }
    localStorage.setItem(SYNCED_MEDIA_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // ignore storage errors
  }
}

export function getSyncedCreativeMedia(creativeId, adId) {
  try {
    const raw = localStorage.getItem(SYNCED_MEDIA_STORAGE_KEY)
    if (!raw) return null
    const map = JSON.parse(raw)
    return (creativeId && map[`creative:${creativeId}`]) || (adId && map[`ad:${adId}`]) || null
  } catch {
    return null
  }
}

export function resolveAdPreviewImage(ad) {
  if (!ad) return ''
  if (ad.image_url) return ad.image_url
  if (ad.thumbnail_url) return ad.thumbnail_url
  const fallback = getSyncedCreativeMedia(ad.creative_id, ad.ad_id)
  if (fallback?.previewUrl && !String(fallback?.mime || '').startsWith('video/')) {
    return fallback.previewUrl
  }
  return ''
}

/**
 * Đồng bộ nội dung + media đã duyệt lên Meta Ads vào đúng Campaign/AdSet ở trạng thái ACTIVE.
 */
export async function publishApprovedAdToMeta({
  proposal,
  draft,
  adsetId,
  adName,
  pageId = '',
  mediaUrl = '',
  signal,
}) {
  if (!adsetId) {
    throw new Error(trService('Vui lòng chọn Nhóm quảng cáo (Ad Set) đích trên Meta Ads trước khi đồng bộ.', 'Please select a target Meta Ads Ad Set before syncing.'))
  }
  const title = (draft?.headline || proposal?.title || 'CastraVision Ad').trim()
  const bodyParts = [draft?.hook, draft?.body, draft?.cta].filter(Boolean)
  const firstAsset = Array.isArray(draft?.mediaAssets) ? draft.mediaAssets[0] : null
  const previewDataUrl = String(firstAsset?.previewDataUrl || '').trim()
  const imageBase64 = previewDataUrl.startsWith('data:image/') ? previewDataUrl : ''
  const creativePayload = {
    name: `Creative — ${title.slice(0, 80)}`,
    title,
    body: bodyParts.join('\n\n') || title,
    link_url: 'https://castravision.app',
    cta_type: 'LEARN_MORE',
    ...(pageId && String(pageId).trim() ? { page_id: String(pageId).trim() } : {}),
    ...(proposal?.ad_content_id ? { ad_content_id: proposal.ad_content_id } : {}),
    ...(mediaUrl && /^https?:\/\//i.test(mediaUrl) ? { image_url: mediaUrl } : {}),
    ...(imageBase64 ? { image_base64: imageBase64 } : {}),
  }
  const creativeRes = await createMetaCreative(creativePayload, signal)
  const metaCreativeId =
    creativeRes?.creative?.meta_creative_id ||
    creativeRes?.published?.meta_creative_id ||
    creativeRes?.creative?.id ||
    ''
  if (!metaCreativeId) {
    throw new Error(trService('Meta Ads không trả về mã Creative sau khi đồng bộ nội dung.', 'Meta Ads did not return a Creative ID after syncing content.'))
  }

  const adRes = await createMetaAd(
    {
      name: (adName || title).slice(0, 120),
      adset_id: adsetId,
      creative_id: metaCreativeId,
      status: 'ACTIVE',
      ...(proposal?.ad_content_id ? { ad_content_id: proposal.ad_content_id } : {}),
    },
    signal
  )
  const metaAdId = adRes?.ad?.meta_ad_id || adRes?.ad?.id || ''
  if (metaAdId && adRes?.ad?.status !== 'ACTIVE') {
    await updateMetaAdStatus(metaAdId, 'ACTIVE', signal)
  }

  saveSyncedCreativeMedia({
    metaCreativeId,
    metaAdId,
    mediaAssets: draft?.mediaAssets,
  })

  return {
    metaCreativeId,
    metaAdId,
    adsetId,
    status: 'ACTIVE',
  }
}
