import { useState } from 'react'
import { BarChart3, CircleDollarSign, RefreshCw, ShieldCheck, TrendingUp } from 'lucide-react'
import { useWorkflowQuery } from '../hooks/useLeaderWorkflow'
import WorkflowRecommendation from '../leader/components/WorkflowRecommendation'
import ManagerBudgetAllocation from './ManagerBudgetAllocation'
import ManagerPageHeader from '@/components/ManagerPageHeader'
import ManagerMetricCard from '@/components/ManagerMetricCard'
import { money } from '../services/leaderWorkflowContract'
import WorkflowInbox from '../leader/WorkflowInbox'
import { workflow } from '../services/leaderWorkflow'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'

export default function LiveManagerBudget() {
  const { tx } = useLanguage()
  const [proposal, setProposal] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [campaignId, setCampaignId] = useState('')
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0,10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0,10))
  const campaign = useWorkflowQuery('campaigns',{limit:100},revision)
  const query = useWorkflowQuery('analytics',{campaignId: campaignId || undefined,from,to},revision)
  const selected = campaign.data?.items.find(item => item.id === campaignId)
  const data = query.data
  async function created(id) {
    try {
      const saved = await workflow('proposal', { id })
      if (!saved || saved.id !== id) throw new Error('Chưa xác nhận được đề xuất đã lưu. Hãy kiểm tra hàng đợi trước khi thử lại.')
      setProposal(id); setError(''); setRevision(n => n + 1)
      window.dispatchEvent(new Event('castra:workflow-changed'))
    } catch (cause) { setError(cause.message) }
  }
  const names = { facebook:'Meta', google:'Google Ads', tiktok:'TikTok' }
  const refreshing = query.loading || campaign.loading
  const display = value => refreshing ? '…' : query.error ? '—' : value
  return <section className="min-w-0 space-y-6 [--card:var(--surface-container)] [--background:var(--surface-container-lowest)] [--border:var(--outline-variant)] [--muted-foreground:var(--on-surface-variant)] [--primary:var(--primary-container)] [--primary-foreground:var(--surface-container-lowest)]"><ManagerPageHeader eyebrow={tx('FR03 · Ngân sách & hiệu quả đầu tư', 'FR03 · Budget & ROI')} title={tx('Phân bổ ngân sách theo hiệu suất', 'Performance-Based Budget Allocation')} description={tx('So sánh chi tiêu, ROAS quan sát và phân bổ kế hoạch. Tạo đề xuất điều chỉnh dựa trên số liệu đã nhập.', 'Compare observed spend, ROAS, and planned allocation. Create adjustment proposals from recorded data.')} actions={<Button variant="outline" onClick={() => { query.reload(); campaign.reload() }}><RefreshCw size={16} />{tx('Làm mới phân tích', 'Refresh Analytics')}</Button>} />
    {(error || query.error || campaign.error) && <p role="alert" className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">{error || query.error || campaign.error}</p>}
    {proposal ? <><p role="status">Đã lưu đề xuất {proposal}. Ngân sách chưa tự động áp dụng.</p><Button variant="outline" onClick={() => setProposal(null)}>Quay lại ngân sách</Button><WorkflowInbox key={proposal} initialId={proposal} /></> : <>
      <div className="grid items-end gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr]"><label className="min-w-0 text-xs text-muted-foreground">Chiến dịch<select className="mt-2 rounded-lg border border-border bg-background p-3 text-foreground" value={campaignId} onChange={e => setCampaignId(e.target.value)}><option value="">Tất cả chiến dịch · xem hiệu suất</option>{campaign.data?.items.map(item => <option value={item.id} key={item.id}>{item.name} ({item.currency})</option>)}</select></label><label className="min-w-0 text-xs text-muted-foreground">Từ ngày UTC<input className="mt-2 min-w-0 rounded-lg border border-border bg-background p-3 text-foreground" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="min-w-0 text-xs text-muted-foreground">Đến ngày UTC<input className="mt-2 min-w-0 rounded-lg border border-border bg-background p-3 text-foreground" type="date" min={from} value={to} onChange={e => setTo(e.target.value)} /></label></div>
      <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 p-5"><ShieldCheck className="mt-1 shrink-0 text-primary" size={22} /><div><h2 className="font-mono text-xs uppercase text-primary">Đề xuất phân bổ ngân sách</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{selected ? 'Đã chọn chiến dịch. Bạn có thể điều chỉnh phân bổ và gửi xét duyệt bên dưới.' : 'Chọn một chiến dịch để so sánh ngân sách kế hoạch và tạo đề xuất điều chỉnh.'} Khuyến nghị dùng quy tắc trên dữ liệu, không phải dự báo AI.</p></div></div>
      <div className="grid gap-4 md:grid-cols-3"><ManagerMetricCard label={selected ? 'Ngân sách kế hoạch' : 'Chi tiêu quan sát'} value={selected ? money(selected.budget,selected.currency) : display(data?.rowCount ? money(data.spend,data.currency) : '—')} detail={selected ? selected.name : 'Theo các bản ghi trong khoảng ngày đã chọn'} icon={CircleDollarSign} /><ManagerMetricCard label="ROAS hiện tại" value={display(data?.roas == null ? '—' : `${Number(data.roas).toFixed(2)}×`)} detail="Doanh thu / chi tiêu quan sát" icon={TrendingUp} /><ManagerMetricCard label="Doanh thu quan sát" value={display(data?.rowCount ? money(data.revenue,data.currency) : '—')} detail={data ? `${data.rowCount} bản ghi · ${data.currency || 'chưa có tiền tệ'}` : 'Đang lấy dữ liệu quan sát'} icon={BarChart3} /></div>
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(300px,2fr)]"><article className="min-w-0 rounded-xl border border-border bg-card p-5"><header className="border-b border-border pb-4"><h2 className="text-lg font-semibold">Phân bổ ngân sách & hiệu suất theo kênh</h2><p className="mt-1 text-xs text-muted-foreground">Chi tiêu thực tế trong khoảng ngày đang xem; ngân sách kế hoạch thuộc chiến dịch đã chọn.</p></header><div className="mt-4 space-y-4">{refreshing && <p role="status">Đang tải dữ liệu…</p>}{!refreshing && !query.error && !data?.rowCount && <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Chưa có dữ liệu hiệu suất trong khoảng ngày này.</p>}{!refreshing && !query.error && data?.channels?.map(row => {
        const share = data.spend > 0 ? Math.max(0,Math.min(100,Number(row.spend) / Number(data.spend) * 100)) : 0
        const name = names[row.channel] || row.channel
        const planned = selected?.allocations?.[name]
        return <section className="rounded-xl border border-border bg-background p-4" key={row.channel}><div className="flex flex-wrap items-start justify-between gap-3"><h3 className="text-sm font-semibold">{name}</h3><span className="font-mono text-xs text-info">ROAS {row.roas == null ? '—' : `${Number(row.roas).toFixed(2)}×`}</span></div><dl className="my-4 flex flex-wrap justify-between gap-3 text-xs"><div><dt className="text-muted-foreground">Chi tiêu quan sát</dt><dd className="mt-1 font-mono">{money(row.spend,data.currency)}</dd></div><div className="text-right"><dt className="text-muted-foreground">{planned != null ? 'Ngân sách kế hoạch' : 'Chuyển đổi'}</dt><dd className="mt-1 font-mono">{planned != null ? money(planned,selected.currency) : row.conversions}</dd></div></dl><div className="mb-2 flex justify-between font-mono text-[10px] text-muted-foreground"><span>Tỷ trọng chi tiêu</span><span>{share.toFixed(1)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted/20"><div className="h-full rounded-full bg-info" style={{width:`${share}%`}} /></div></section>
      })}</div></article><aside className="min-w-0 space-y-4">{selected ? <WorkflowRecommendation key={`${selected.id}:${revision}:${data?.from}:${data?.to}`} campaign={selected} analytics={refreshing || query.error ? null : data} onCreated={created} manager /> : <article className="rounded-xl border border-border bg-card p-5"><h2 className="border-b border-border pb-4 text-lg font-semibold">Hướng điều chỉnh ngân sách</h2><div className="mt-4 rounded-xl bg-background p-5"><p className="text-sm font-semibold text-info">Chọn chiến dịch để tiếp tục</p><p className="mt-3 text-sm leading-6 text-muted-foreground">Cần phân bổ kế hoạch và ít nhất hai kênh có ROAS khác nhau để tạo khuyến nghị có căn cứ.</p></div></article>}</aside></div>
      {selected && <ManagerBudgetAllocation key={`${selected.id}:${JSON.stringify(selected.allocations)}`} campaign={selected} analytics={refreshing || query.error ? null : data} onCreated={created} />}
    </>}
  </section>
}
