import { beforeEach, expect, test, vi } from 'vitest'
import { requireSupabase } from '../lib/supabase'
import { aggregateDailyPerformance, leaderDailyPerformance } from './leaderDailyPerformance'

vi.mock('../lib/supabase', () => ({ requireSupabase: vi.fn() }))

const scope = { workspaceId: 'workspace-a', teamIds: ['team-a'], currency: 'VND', from: '2026-11-01', to: '2026-11-27' }
const observation = { record_date: '2026-11-02', channel: 'facebook', spend: 200, revenue: 1000, conversions: 2, source_filename: 'DEMO_SYNTHETIC.csv' }
let chain

beforeEach(() => {
  vi.clearAllMocks()
  chain = {}
  for (const method of ['select','eq','in','gte','lte','order','range','abortSignal']) chain[method] = vi.fn(() => chain)
  chain.then = (resolve, reject) => Promise.resolve({ data: [observation], count: 1, error: null }).then(resolve, reject)
  requireSupabase.mockReturnValue({ from: vi.fn(() => chain) })
})

test('computes ratios from summed raw observations and identifies synthetic sources', () => {
  const result = aggregateDailyPerformance([observation, { ...observation, spend: 100, revenue: 500, conversions: 1 }])
  expect(result.daily).toEqual([{ date: observation.record_date, channel: 'facebook', spend: 300, revenue: 1500, conversions: 3, cpa: 100, roas: 5 }])
  expect(result).toMatchObject({ rowCount: 2, demoRows: 2, hasDemoData: true })
  expect(aggregateDailyPerformance([{ ...observation, spend: 0, conversions: 0 }]).daily[0]).toMatchObject({ cpa: null, roas: null })
})

test('applies workspace, Team, currency, date and optional campaign filters with user client', async () => {
  await leaderDailyPerformance({ ...scope, campaignId: 'campaign-a' })
  expect(chain.eq).toHaveBeenCalledWith('workspace_id', 'workspace-a')
  expect(chain.in).toHaveBeenCalledWith('team_id', ['team-a'])
  expect(chain.eq).toHaveBeenCalledWith('campaigns.currency', 'VND')
  expect(chain.eq).toHaveBeenCalledWith('metric_provenance', 'observed')
  expect(chain.eq).toHaveBeenCalledWith('campaign_id', 'campaign-a')
  expect(chain.gte).toHaveBeenCalledWith('record_date', scope.from)
  expect(chain.lte).toHaveBeenCalledWith('record_date', scope.to)
})

test('uses weighted raw totals rather than averaging per-campaign CPA or ROAS', () => {
  const result = aggregateDailyPerformance([
    { ...observation, spend: 100, revenue: 100, conversions: 1 },
    { ...observation, spend: 900, revenue: 9000, conversions: 3 },
  ])
  expect(result.daily[0]).toMatchObject({ spend: 1000, revenue: 9100, conversions: 4, cpa: 250, roas: 9.1 })
})

test('does not issue an unscoped query when no Team is assigned', async () => {
  expect((await leaderDailyPerformance({ ...scope, teamIds: [] })).daily).toEqual([])
  expect(requireSupabase).not.toHaveBeenCalled()
})

test('does not turn denied or oversized data into partial or zero totals', async () => {
  chain.then = (resolve, reject) => Promise.resolve({ error: new Error('denied'), data: null }).then(resolve, reject)
  await expect(leaderDailyPerformance(scope)).rejects.toThrow('denied')
  chain.then = (resolve, reject) => Promise.resolve({ count: 10001, data: [observation] }).then(resolve, reject)
  await expect(leaderDailyPerformance(scope)).rejects.toThrow('10,000')
})
