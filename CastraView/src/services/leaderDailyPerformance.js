import { requireSupabase } from '../lib/supabase'

const PAGE = 1000
const MAX_ROWS = 10000

export function aggregateDailyPerformance(rows) {
  const groups = new Map()
  let demoRows = 0
  for (const row of rows) {
    if (/demo|synthetic/i.test(row.source_filename || '')) demoRows += 1
    const key = `${row.record_date}:${row.channel}`
    const group = groups.get(key) || { date: row.record_date, channel: row.channel, spend: 0, revenue: 0, conversions: 0 }
    for (const field of ['spend','revenue','conversions']) {
      const value = Number(row[field])
      if (row[field] == null || !Number.isFinite(value) || value < 0) throw new Error('Invalid raw performance observation')
      group[field] += value
    }
    groups.set(key,group)
  }
  const daily = [...groups.values()].sort((a,b) => a.date.localeCompare(b.date) || a.channel.localeCompare(b.channel)).map(row => ({ ...row, cpa: row.conversions > 0 ? row.spend / row.conversions : null, roas: row.spend > 0 ? row.revenue / row.spend : null }))
  return { daily, rowCount: rows.length, demoRows, hasDemoData: demoRows > 0 }
}

export async function leaderDailyPerformance({ workspaceId, teamIds, campaignId, from, to, currency }, { signal } = {}) {
  if (!workspaceId || !Array.isArray(teamIds) || !['USD','VND'].includes(currency) || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new Error('Invalid daily performance scope')
  if (!teamIds.length) return aggregateDailyPerformance([])
  const client = requireSupabase()
  const rows = []
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
    let query = client.from('campaign_performance')
      .select('id,record_date,channel,spend,revenue,conversions,source_filename,campaigns!inner(currency)', { count: 'exact' })
      .eq('workspace_id',workspaceId).in('team_id',teamIds)
      .eq('metric_provenance','observed').eq('campaigns.currency',currency)
      .gte('record_date',from).lte('record_date',to)
      .order('record_date').order('id').range(offset,offset+PAGE-1)
    if (campaignId) query = query.eq('campaign_id',campaignId)
    if (signal) query = query.abortSignal(signal)
    const result = await query
    if (signal?.aborted) throw signal.reason || new DOMException('Request cancelled','AbortError')
    if (result.error) throw result.error
    if (result.count > MAX_ROWS) throw new Error('Daily performance exceeds 10,000 rows; narrow the date range or select one campaign.')
    rows.push(...(result.data || []))
    if ((result.data?.length || 0) < PAGE || rows.length === result.count) return aggregateDailyPerformance(rows)
  }
  throw new Error('Daily performance limit exceeded; no partial totals are displayed.')
}
