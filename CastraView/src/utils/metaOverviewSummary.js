/**
 * Aggregates live Meta Ads hierarchy & insights into dashboard overview metrics.
 * Optionally filters by a specific Meta campaign_id.
 */
export function summarizeMetaHierarchy(metaRes, campaignId = '') {
  if (!metaRes || metaRes.status !== 'success') return null

  const allCampaigns = Array.isArray(metaRes.campaigns) ? metaRes.campaigns : []
  const allAdsets = Array.isArray(metaRes.flat_adsets) ? metaRes.flat_adsets : []
  const allAds = Array.isArray(metaRes.flat_ads) ? metaRes.flat_ads : []
  const allInsights = Array.isArray(metaRes.insights) ? metaRes.insights : []

  const targetId = String(campaignId || '').replace(/^meta:/, '').trim()
  const campaigns = targetId
    ? allCampaigns.filter((c) => String(c?.campaign_id || c?.id) === targetId)
    : allCampaigns
  const adsets = targetId
    ? allAdsets.filter((a) => String(a?.campaign_id) === targetId)
    : allAdsets
  const ads = targetId
    ? allAds.filter((a) => String(a?.campaign_id) === targetId)
    : allAds
  const insights = targetId
    ? allInsights.filter((row) => String(row?.campaign_id) === targetId)
    : allInsights

  let spend = 0
  let impressions = 0
  let clicks = 0
  let reach = 0
  let conversions = 0

  for (const row of insights) {
    spend += Number(row?.spend || 0)
    impressions += Number(row?.impressions || 0)
    clicks += Number(row?.clicks || 0)
    reach += Number(row?.reach || 0)
    if (Array.isArray(row?.actions)) {
      for (const act of row.actions) {
        const type = String(act?.action_type || '').toLowerCase()
        if (
          type.includes('purchase') ||
          type.includes('lead') ||
          type.includes('conversion') ||
          type === 'omni_purchase'
        ) {
          conversions += Number(act?.value || 0)
        }
      }
    } else if (row?.conversions != null) {
      conversions += Number(row.conversions || 0)
    }
  }

  // Fallback to campaign-level inline metrics if insights array is empty
  if (insights.length === 0) {
    for (const c of campaigns) {
      spend += Number(c?.spend || 0)
      impressions += Number(c?.impressions || 0)
      clicks += Number(c?.clicks || 0)
      conversions += Number(c?.conversions || 0)
    }
  }

  const ctr = impressions > 0 ? (clicks / impressions) * 100 : null
  const cpc = clicks > 0 ? spend / clicks : null
  const cpa = conversions > 0 ? spend / conversions : null
  const activeCampaigns = campaigns.filter(
    (c) => String(c?.status || c?.effective_status || '').toUpperCase() === 'ACTIVE'
  ).length

  return {
    isLive: Boolean(metaRes.is_live),
    accountId: metaRes.account_id || '',
    totalCampaigns: campaigns.length,
    activeCampaigns,
    totalAdsets: adsets.length,
    totalAds: ads.length,
    spend,
    impressions,
    clicks,
    reach,
    conversions,
    ctr,
    cpc,
    cpa,
    currency: campaigns[0]?.currency || insights[0]?.account_currency || allCampaigns[0]?.currency || 'USD',
  }
}
