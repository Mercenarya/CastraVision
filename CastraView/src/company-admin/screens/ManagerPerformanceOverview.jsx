import { useState } from 'react'
import { BarChart3, Download, RefreshCw, Wallet, TrendingUp, MousePointerClick, Eye, Target } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'
import WorkflowCampaignSelect from '@/leader/components/WorkflowCampaignSelect'
import { money } from '@/services/leaderWorkflowContract'

export default function ManagerPerformanceOverview({ workspaceName, onNavigate }) {
  const [campaignId, setCampaignId] = useState('')
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const query = useWorkflowQuery('analytics', { campaignId: campaignId || undefined, from, to })
  const data = query.data
  const count = value => value == null ? '—' : Number(value).toLocaleString('vi-VN')
  const hasRows = !!data?.rowCount
  const cards = [
    ['Chi tiêu đã nhập', hasRows ? money(data.spend, data.currency) : '—', Wallet],
    ['ROAS', hasRows && data.roas != null ? `${Number(data.roas).toFixed(2)}×` : '—', TrendingUp],
    ['CPA', hasRows && data.cpa != null ? money(data.cpa, data.currency) : '—', Target],
    ['Lượt hiển thị', hasRows ? count(data.impressions) : '—', Eye],
    ['Chuyển đổi', hasRows ? count(data.conversions) : '—', MousePointerClick],
  ]
  return <section className="min-w-0 space-y-6" aria-label="Tổng quan hiệu suất đa kênh">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-info/20 bg-card p-4">
      <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Doanh nghiệp đang quản lý</p><p className="break-words font-semibold">{workspaceName}</p></div>
      <span className="rounded-md bg-info/10 px-3 py-1 text-xs text-info">Dữ liệu đã nhập · kỳ UTC</span>
    </div>
    <header className="flex flex-wrap items-start justify-between gap-4"><div className="min-w-0 flex-1"><p className="mb-2 text-xs font-semibold uppercase tracking-widest text-info">Tổng quan đa kênh</p><h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Hiệu suất chiến dịch</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Chi tiêu, hiệu quả và phân bổ kênh của doanh nghiệp. Số liệu nhập minh họa vẫn là dữ liệu demo, không phải kết nối quảng cáo trực tiếp.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={query.reload}><RefreshCw className="size-4" />Làm mới</Button><Button onClick={() => onNavigate('reports')}><Download className="size-4" />Xuất báo cáo</Button></div></header>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4"><WorkflowCampaignSelect value={campaignId} onChange={setCampaignId} />{[['Từ ngày UTC', from, setFrom], ['Đến ngày UTC', to, setTo]].map(([label, value, change]) => <label key={label} className="min-w-0 text-xs text-muted-foreground">{label}<input className="mt-1 block max-w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground" type="date" value={value} min={label.startsWith('Đến') ? from : undefined} onChange={e => change(e.target.value)} /></label>)}</div>
    {query.loading && <p role="status">Đang tải hiệu suất…</p>}{query.error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-destructive">{query.error}</p>}
    {!query.loading && !query.error && data && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map(([label, value, Icon]) => <article key={label} className="min-w-0 rounded-xl border border-border bg-card p-4"><div className="flex items-center justify-between gap-2 text-muted-foreground"><p className="text-xs font-semibold uppercase tracking-wide">{label}</p><Icon className="size-4 shrink-0 text-info" /></div><p className="mt-5 break-words text-2xl font-semibold tabular-nums">{value}</p><p className="mt-2 text-xs text-muted-foreground">{from} → {to}</p></article>)}</div>
      {!hasRows ? <div className="rounded-xl border border-border bg-card p-6"><BarChart3 className="mb-3 size-6 text-muted-foreground" /><h2 className="font-semibold">Chưa có dữ liệu trong kỳ</h2><p className="mt-2 text-sm text-muted-foreground">Chọn kỳ khác hoặc nhập dữ liệu chiến dịch. Ngân sách dự kiến không được tính thành chi tiêu.</p><Button className="mt-4" variant="outline" onClick={() => onNavigate('import')}>Nhập dữ liệu</Button></div> : <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <article className="min-w-0 overflow-hidden rounded-xl border border-border bg-card"><div className="border-b border-border p-5"><h2 className="font-semibold">Hiệu suất các kênh</h2><p className="mt-1 text-xs text-muted-foreground">{data.rowCount} bản ghi · {data.currency}</p></div><div className="overflow-x-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{['Kênh', 'Chi tiêu', 'Doanh thu', 'Chuyển đổi', 'ROAS', 'CPA'].map(x => <th className="px-4 py-3" key={x}>{x}</th>)}</tr></thead><tbody>{data.channels?.map(c => <tr className="border-t border-border" key={c.channel}><td className="px-4 py-4 font-medium">{c.channel}</td><td className="px-4">{money(c.spend, data.currency)}</td><td className="px-4">{money(c.revenue, data.currency)}</td><td className="px-4">{count(c.conversions)}</td><td className="px-4 text-info">{c.roas == null ? '—' : `${Number(c.roas).toFixed(2)}×`}</td><td className="px-4">{money(c.cpa, data.currency)}</td></tr>)}</tbody></table></div></article>
        <article className="min-w-0 space-y-5 rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Tỷ trọng chi tiêu theo kênh</h2>{data.channels?.map(c => <div key={c.channel}><div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><span>{c.channel}</span><span className="text-info">{data.spend > 0 ? `${(c.spend / data.spend * 100).toFixed(1)}%` : '—'}</span></div><progress className="h-2 w-full accent-primary" max={Math.max(Number(data.spend), 1)} value={Number(c.spend)} aria-label={`Chi tiêu ${c.channel}`} /></div>)}<p className="text-xs text-muted-foreground">Tỷ trọng tính từ số liệu đã nhập. Không phải khuyến nghị tối ưu tự động.</p></article>
      </div>}
    </>}
  </section>
}
