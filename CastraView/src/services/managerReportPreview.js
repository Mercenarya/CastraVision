import { workflow } from './leaderWorkflow'

// Read the same scoped observations as the performance screen. Ratios are recomputed,
// never added or averaged across campaigns. Bounded concurrency avoids a request burst.
export async function managerReportPreview(campaignIds, from, to, signal) {
  if (!campaignIds.length || campaignIds.length > 30 || !from || !to || to < from) return null
  const ids = [...new Set(campaignIds)]
  const results = []
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(3,ids.length) }, async () => {
    while (cursor < ids.length) {
      signal?.throwIfAborted()
      const campaignId = ids[cursor++]
      results.push(await workflow('analytics',{campaignId,from,to},{signal}))
    }
  }))
  const observed = results.filter(row => row.rowCount > 0)
  const currencies = [...new Set(observed.map(row => row.currency))]
  if (currencies.length > 1) throw new Error('Không thể tổng hợp các chiến dịch khác đơn vị tiền tệ.')
  const totals = { spend:0,revenue:0,conversions:0,clicks:0,impressions:0,rowCount:0,currency:currencies[0],channels:[] }
  const channels = new Map()
  for (const row of observed) {
    for (const field of ['spend','revenue','conversions','clicks','impressions','rowCount']) {
      if (!Number.isFinite(Number(row[field]))) throw new Error('Dữ liệu xem trước chưa đủ chỉ số để tổng hợp.')
      totals[field] += Number(row[field])
    }
    for (const channel of row.channels || []) {
      if (!Number.isFinite(Number(channel.spend))) throw new Error('Chưa xác minh được chi tiêu theo kênh.')
      channels.set(channel.channel,(channels.get(channel.channel) || 0) + Number(channel.spend))
    }
  }
  totals.roas = totals.spend > 0 ? totals.revenue / totals.spend : null
  totals.cpa = totals.conversions > 0 ? totals.spend / totals.conversions : null
  totals.channels = [...channels].map(([channel,spend]) => ({channel,spend}))
  return totals
}
