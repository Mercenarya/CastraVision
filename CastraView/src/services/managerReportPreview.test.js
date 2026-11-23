import { beforeEach, expect, it, vi } from 'vitest'
import { managerReportPreview } from './managerReportPreview'
import { workflow } from './leaderWorkflow'

vi.mock('./leaderWorkflow', () => ({workflow:vi.fn()}))
beforeEach(() => vi.clearAllMocks())
const row = (spend,revenue,conversions,currency='VND') => ({rowCount:1,spend,revenue,conversions,currency,clicks:20,impressions:100,channels:[{channel:'facebook',spend}]})

it('recomputes weighted ratios and sums channel shares without duplicate campaigns', async () => {
  workflow.mockResolvedValueOnce(row(100,200,10)).mockResolvedValueOnce(row(300,1500,20))
  const result = await managerReportPreview(['a','b','a'],'2026-11-01','2026-11-23')
  expect(workflow).toHaveBeenCalledTimes(2)
  expect(result).toMatchObject({spend:400,revenue:1700,roas:4.25,cpa:400/30,channels:[{channel:'facebook',spend:400}]})
})
it('refuses mixed currencies instead of presenting a misleading total', async () => {
  workflow.mockResolvedValueOnce(row(100,200,10,'VND')).mockResolvedValueOnce(row(100,300,20,'USD'))
  await expect(managerReportPreview(['a','b'],'2026-11-01','2026-11-23')).rejects.toThrow('đơn vị tiền tệ')
})
it('keeps zero observations distinct from unavailable ratios', async () => {
  workflow.mockResolvedValue(row(0,0,0))
  expect(await managerReportPreview(['a'],'2026-11-01','2026-11-23')).toMatchObject({rowCount:1,spend:0,roas:null,cpa:null})
})
