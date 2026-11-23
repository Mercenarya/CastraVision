import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useWorkflowAction } from '../hooks/useLeaderWorkflow'
import { workflow } from '../services/leaderWorkflow'
import { budgetExceedsLimit, money } from '../services/leaderWorkflowContract'

const names = { facebook: 'Meta', google: 'Google Ads', tiktok: 'TikTok' }

export default function ManagerBudgetAllocation({ campaign, analytics, onCreated }) {
  const [allocations, setAllocations] = useState(() => campaign.channels.map(channel => ({ channel, current: Number(campaign.allocations[channel]), proposed: Number(campaign.allocations[channel]) })))
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const action = useWorkflowAction()
  const total = allocations.reduce((sum,row) => sum + row.proposed,0)
  const balanced = Math.abs(total - Number(campaign.budget)) <= 0.005
  async function submit(event) {
    event.preventDefault()
    if (!balanced || action.busy) return
    const result = await action.run(() => workflow('submit', { campaignId: campaign.id, kind: 'budget_proposal', title: `Phân bổ ngân sách ${campaign.name}`.slice(0,120), payload: { totalBudget: Number(campaign.budget), allocations }, requestId, submit: true }))
    if (result) onCreated(result.id)
  }
  return <article className="min-w-0 overflow-hidden rounded-xl border border-border bg-card"><header className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5"><div><h2 className="text-lg font-semibold">Điều chỉnh ngân sách theo kênh</h2><p className="mt-1 text-xs text-muted-foreground">{campaign.name} · Tổng kế hoạch {money(campaign.budget,campaign.currency)}</p></div><span className="rounded bg-info/10 px-2 py-1 text-xs text-info">{balanced ? 'Đã cân bằng tổng' : 'Chưa cân bằng tổng'}</span></header><form onSubmit={submit}><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-muted/30 text-[10px] uppercase text-muted-foreground"><tr>{['Kênh','Ngân sách kế hoạch','ROAS quan sát','Ngân sách đề xuất','Chênh lệch'].map(label => <th className="px-5 py-4" key={label}>{label}</th>)}</tr></thead><tbody>{allocations.map((row,index) => {
    const observed = analytics?.channels?.find(item => (names[item.channel] || item.channel) === row.channel)
    return <tr className="border-t border-border" key={row.channel}><td className="px-5 py-5 font-semibold">{row.channel}</td><td className="px-5 py-5 font-mono text-xs">{money(row.current,campaign.currency)}</td><td className="px-5 py-5 text-info">{observed?.roas == null ? '—' : `${Number(observed.roas).toFixed(2)}×`}</td><td className="px-5 py-5"><input aria-label={`Ngân sách ${row.channel}`} className="min-w-36 rounded-lg border border-primary/30 bg-background p-2 font-mono text-xs" type="number" required min="0" max="1000000000" step="0.01" value={row.proposed} onChange={e => { setAllocations(items => items.map((item,i) => i === index ? {...item,proposed:Number(e.target.value)} : item)); setRequestId(crypto.randomUUID()) }} /></td><td className="px-5 py-5 font-mono text-xs">{row.proposed - row.current > 0 ? '+' : ''}{money(row.proposed - row.current,campaign.currency)}</td></tr>
  })}</tbody></table></div><footer className="space-y-3 border-t border-border p-5"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">Tổng đề xuất: <strong>{money(total,campaign.currency)}</strong></p><Button disabled={action.busy || !balanced}>Gửi đề xuất</Button></div>{!balanced && <p className="text-xs text-warning">Tổng phân bổ phải bằng ngân sách kế hoạch của chiến dịch.</p>}{budgetExceedsLimit(allocations) && <p className="text-xs text-warning">Chênh lệch vượt 20% cần Marketing Manager duyệt.</p>}{action.error && <p role="alert" className="text-sm text-destructive">{action.error}</p>}<p className="text-xs leading-5 text-muted-foreground">Chỉ tạo đề xuất nội bộ. Ngân sách chưa thay đổi trước khi được duyệt; ROAS quan sát không phải dự báo.</p></footer></form></article>
}
