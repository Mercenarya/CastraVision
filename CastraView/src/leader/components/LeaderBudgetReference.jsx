import { useRef, useState } from 'react'
import { ArrowRight, RefreshCw, RotateCcw, Save, Sparkles, TrendingUp, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { workflow } from '../../services/leaderWorkflow'
import { useWorkflowAction } from '../../hooks/useLeaderWorkflow'
import { budgetExceedsLimit, money } from '../../services/leaderWorkflowContract'
import LeaderMetricCard from './LeaderMetricCard'
import WorkflowRecommendation from './WorkflowRecommendation'

const channelKeys = { Meta: 'facebook', 'Google Ads': 'google', TikTok: 'tiktok' }

export default function LeaderBudgetReference({ data, selected, text, locale, filters, period, choosePeriod, refresh, loading, onCreated, error, retry, emptyMessage, exporter, exportRows }) {
  const baseline = () => selected?.channels.map(channel => ({ channel, current: Number(selected.allocations[channel]), proposed: Number(selected.allocations[channel]) })) || []
  const [allocations, setAllocations] = useState(baseline)
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [saved, setSaved] = useState(false)
  const matrix = useRef(null)
  const action = useWorkflowAction()
  const cash = v => money(v, selected?.currency || data?.currency, locale)
  const ratio = v => v == null ? '—' : `${Number(v).toFixed(2)}×`
  const total = allocations.reduce((sum,a) => sum + a.proposed,0)
  const balanced = selected && Math.abs(total - Number(selected.budget)) <= 0.005
  const valid = balanced && allocations.every(a => Number.isFinite(a.proposed) && a.proposed >= 0 && a.proposed <= 1000000000)
  const channelData = channel => data?.channels?.find(c => c.channel === channelKeys[channel])
  const showMatrix = () => { matrix.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); matrix.current?.focus({ preventScroll: true }) }
  function edit(channel, proposed) {
    setAllocations(rows => rows.map(a => a.channel === channel ? { ...a, proposed } : a))
    setRequestId(crypto.randomUUID()); setSaved(false)
  }
  function reset() { setAllocations(baseline()); setRequestId(crypto.randomUUID()); setSaved(false) }
  async function save(submit) {
    if (!valid) return
    const result = await action.run(() => workflow('submit', { campaignId: selected.id, kind: 'budget_proposal', title: `Phân bổ ngân sách ${selected.name}`.slice(0,120), payload: { totalBudget: Number(selected.budget), allocations }, requestId: `${requestId}`, submit }))
    if (result) {
      setRequestId(crypto.randomUUID())
      if (submit) onCreated?.(result.id)
      else setSaved(true)
    }
  }
  const button = 'h-9 gap-1.5 rounded-md px-3 text-xs!'
  return <div className="mx-auto max-w-[1600px] space-y-6">
    <header className="flex flex-col items-stretch gap-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0 flex-1"><p className="mb-2 flex flex-wrap items-center gap-3 text-[10px]!"><span className="rounded border border-border bg-muted px-2 py-0.5 font-mono font-bold text-info">{text('NGUỒN: QUY TẮC NỘI BỘ', 'SOURCE: RULE-BASED')}</span><span className="flex items-center gap-1.5"><Sparkles className="size-3 text-primary" />{text('Chờ xem xét của người phụ trách', 'Human Review Required')}</span></p><h1 className="text-2xl font-extrabold tracking-tight lg:text-[32px]">{text('Phân bổ ngân sách theo hiệu suất', 'Performance-Based Budget Allocation')}</h1><p className="mt-1 max-w-4xl text-sm text-muted-foreground">{text('Tối ưu phân bổ kênh từ số liệu đã nhập; mọi thay đổi cần được phê duyệt.', 'Optimize channel distribution using imported observations and a controlled approval workflow.')}</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" className={button} onClick={refresh} disabled={loading}><RefreshCw className="size-3.5" />{text('Làm mới phân tích','Refresh Analysis')}</Button><Button className={button} onClick={showMatrix}>{text('Xem đề xuất','Review Recommendation')}<ArrowRight className="size-3.5" /></Button></div>
    </header>
    <section aria-label={text('Bộ lọc hiệu suất','Performance filters')} className="space-y-3 rounded-xl border border-border bg-card p-5">
      <h2 className="text-sm font-semibold">{text('Chọn chiến dịch và khoảng thời gian','Select a campaign and date range')}</h2>
      {filters}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <p>{data ? `${data.rowCount} ${text('bản ghi','observations')} · ${data.currency}` : text('Đang xác định dữ liệu được cấp quyền…','Loading scoped observations…')}{!selected && ' · ' + text('Đang xem tổng hợp; chọn một chiến dịch để xem phân bổ ngân sách.', 'Showing totals; choose one campaign to see its budget allocation.')}</p>
        <Button variant="outline" disabled={!data?.rowCount || exporter?.busy || loading} onClick={exportRows}>{text('Xuất CSV','Export CSV')}</Button>
      </div>
    </section>
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-lg border border-border bg-card px-5 py-[18px] sm:flex sm:flex-wrap sm:items-center [&>button]:col-span-2"><div className="rounded-md bg-primary/10 p-2"><Sparkles className="size-5 text-primary" /></div><div className="min-w-0 flex-1"><p className="text-[10px]! font-bold uppercase tracking-wider text-primary">{text('ĐỀ XUẤT TỐI ƯU NGÂN SÁCH','BUDGET OPTIMIZATION RECOMMENDATION')}</p><p className="mt-1 text-sm">{text('So sánh phân bổ hiện tại và đề xuất trong giới hạn ngân sách chiến dịch.', 'Compare current and proposed channel allocation within the campaign budget.')}</p></div><button type="button" className="text-sm font-semibold text-info" onClick={showMatrix}>{text('Xem chi tiết phân bổ','View Detailed Allocation')} →</button></div>
    {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}<Button variant="outline" className="ml-3" onClick={retry}>{text('Thử lại','Retry')}</Button></div>}
    {loading && <p role="status" className="text-xs! text-muted-foreground">{text('Đang tải dữ liệu trong phạm vi được cấp…','Loading your scoped data…')}</p>}
    {emptyMessage && <p className="text-xs! text-muted-foreground">{emptyMessage}</p>}
    <div className="grid gap-4 md:grid-cols-3">
      <LeaderMetricCard label={text('Tổng ngân sách chiến dịch','Total Marketing Budget')} value={selected ? cash(selected.budget) : '—'} detail={selected?.name || text('Chọn chiến dịch trong bộ lọc bên dưới.','Select a campaign in the filters below.')} icon={Wallet} tone="text-foreground" footer={<div className="flex justify-between gap-3"><span className="text-muted-foreground">{text('Tổng phân bổ','Rebalance Envelope')}</span><strong>{selected ? balanced ? text('Cân bằng 100%','100% Balanced') : text('Chưa cân bằng','Unbalanced') : '—'}</strong></div>} />
      <LeaderMetricCard label={text('ROAS hiện tại','Current ROAS')} value={data?.rowCount ? ratio(data.roas) : '—'} detail={text('Hiệu suất từ dữ liệu trong kỳ đang chọn.','Measured return for the selected period.')} icon={TrendingUp} tone="text-foreground" footer={<div className="flex justify-between gap-3"><span className="text-muted-foreground">{text('Doanh thu trong kỳ','Period Revenue')}</span><strong>{data?.rowCount ? cash(data.revenue) : '—'}</strong></div>} />
      <LeaderMetricCard label={text('ROAS dự báo','Projected ROAS')} value="—" detail={text('Chưa cấu hình provider dự báo.','Forecast provider not configured.')} icon={Sparkles} footer={<div className="flex justify-between gap-3"><span className="text-muted-foreground">{text('Mức tăng dự kiến','Projected Net Uplift')}</span><strong>—</strong></div>} />
    </div>
    <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <section className="min-w-0 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap justify-between gap-3 border-b border-border pb-4"><div><h2 className="text-base font-bold">{text('Phân bổ ngân sách & đề xuất theo kênh','Channel Budget Distribution & Recommendation')}</h2><p className="mt-1 text-xs! text-muted-foreground">{text('So sánh tỷ trọng hiện tại với phân bổ đang chỉnh sửa.','Comparison of current baseline and proposed allocation share.')}</p></div><div className="flex self-start rounded-md border border-border bg-background p-1">{[7,14,30].map(n => <button type="button" className={cn('rounded px-2.5 py-1 text-[10px]!',period === String(n) && 'bg-muted text-info')} aria-pressed={period === String(n)} key={n} onClick={() => choosePeriod(String(n))}>{n} {text('Ngày','Days')}</button>)}</div></div>
        <div className="space-y-4 py-4">
          {allocations.length ? allocations.map(a => {
            const baseShare = selected.budget ? a.current / Number(selected.budget) * 100 : 0
            const share = selected.budget ? a.proposed / Number(selected.budget) * 100 : 0
            const delta = a.proposed-a.current
            return <article className="rounded-lg border border-border bg-background px-4 py-4" key={a.channel}><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-semibold">{a.channel}<span className={cn('ml-2 rounded border border-current/30 px-1.5 py-0.5 font-mono text-[9px]', delta < 0 ? 'text-coral' : delta > 0 ? 'text-info' : 'text-muted-foreground')}>{delta > 0 ? text('TĂNG NGÂN SÁCH','SCALE BUDGET') : delta < 0 ? text('GIẢM PHÂN BỔ','REDUCE EXPOSURE') : text('GIỮ NGUYÊN','MAINTAIN')}</span></h3><p className="mt-2 text-[10px]! text-muted-foreground">{text('Phân bổ kế hoạch của chiến dịch','Campaign planning allocation')}</p></div><p className="font-mono text-[11px]">{cash(a.current)} ({baseShare.toFixed(0)}%) → <strong className="text-info">{cash(a.proposed)} ({share.toFixed(0)}%)</strong><span className={cn('mt-1 block text-right',delta < 0 ? 'text-coral' : 'text-info')}>{delta > 0 ? '+' : ''}{cash(delta)}</span></p></div><div className="mb-1.5 mt-4 flex justify-between text-[9px] text-muted-foreground"><span>{text('Phân bổ hiện tại','Current Allocation')} ({baseShare.toFixed(0)}%)</span><span>{text('Phân bổ đề xuất','Target Proposed')} ({share.toFixed(0)}%)</span></div><div className="space-y-1.5"><div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-muted-foreground" style={{width:`${Math.min(100,baseShare)}%`}} /></div><div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-info" style={{width:`${Math.max(0,Math.min(100,share))}%`}} /></div></div></article>
          }) : <div className="flex min-h-[360px] items-center justify-center rounded-lg border border-border bg-background p-8 text-center text-sm text-muted-foreground">{text('Chọn một chiến dịch để hiển thị các kênh và phân bổ nền.','Select a campaign to display channels and baseline allocations.')}</div>}
        </div>
        <div className="border-t border-border pt-3"><div className="mb-2 flex justify-between gap-2 font-mono text-[9px]"><span className="text-muted-foreground">{text('Tổng phân bổ danh mục','Portfolio Reallocation Summary')}</span><strong>{selected ? cash(total) : '—'}</strong></div><div className="flex h-2 overflow-hidden rounded-full bg-muted">{allocations.map((a,i) => <div key={a.channel} className={['bg-info','bg-primary','bg-violet'][i % 3]} style={{width:`${total ? a.proposed/total*100 : 0}%`}} />)}</div><div className="mt-3 flex flex-wrap justify-between gap-2 text-[10px]! text-muted-foreground">{allocations.map(a => <span key={a.channel}>{a.channel}: {total ? (a.proposed/total*100).toFixed(0) : '—'}%</span>)}</div></div>
      </section>
      <aside className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-5"><div className="flex items-center justify-between gap-2 border-b border-border pb-4"><h2 className="text-base font-bold">{text('Chỉ dẫn phân bổ ngân sách','Reallocation Directives')}</h2><span className="rounded border border-primary/30 bg-primary/10 px-2 py-1 font-mono text-[9px] text-primary">RULE-BASED</span></div><div className="flex-1 space-y-4 py-4">
        {(allocations.length ? allocations.map(a => ({title:a.channel,description:channelData(a.channel)?.roas == null ? text('Chưa có ROAS trong kỳ; không suy ra hiệu quả dự báo.','No period ROAS; projected performance is unavailable.') : `${text('ROAS đã nhập','Imported ROAS')}: ${ratio(channelData(a.channel).roas)}. ${text('Thay đổi phân bổ cần được xét duyệt.','Allocation changes require review.')}`})) : [{title:text('Chưa chọn chiến dịch','No campaign selected'),description:text('Chọn chiến dịch để xem chỉ dẫn theo dữ liệu được cấp.','Select a campaign to inspect its scoped data.')}]).map(x => <article key={x.title} className="rounded-lg border border-border bg-background p-4"><h3 className="text-xs! font-semibold"><span className="mr-2 text-info">●</span>{x.title}</h3><p className="mt-2 text-xs! leading-relaxed text-muted-foreground">{x.description}</p></article>)}
        <article className="rounded-lg border border-border bg-background p-4"><h3 className="text-xs! font-semibold">{text('Kiểm soát của con người','Human-in-the-loop Governance')}</h3><p className="mt-2 text-xs! leading-relaxed text-muted-foreground">{text('Không thực thi trên nền tảng quảng cáo. Vượt 20% cần Marketing Manager phê duyệt.','No external ad execution. Changes over 20% require Marketing Manager approval.')}</p></article>
      </div><div className="border-t border-border pt-4"><Button className="w-full text-xs!" onClick={showMatrix}>{text('Xem đề xuất','Review Recommendation')}<ArrowRight /></Button><p className="mt-2 text-center text-[10px]! text-muted-foreground">{text('Xem chi tiết phân bổ trong bảng bên dưới.','Inspect allocation details in the matrix below.')}</p></div></aside>
    </div>
    <section ref={matrix} tabIndex={-1} className="scroll-mt-20 rounded-xl border border-border bg-card p-5 outline-none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><div><h2 className="text-base font-bold">{text('Chi tiết phân bổ & ma trận chênh lệch','Channel Reallocation Details & Variance Matrix')}</h2><p className="mt-1 text-xs! text-muted-foreground">{text('Ngân sách nền, đề xuất và mức chênh lệch; không tạo ROAS dự báo giả.','Baseline allocations, proposals and variance. No fabricated ROAS projections.')}</p></div><div className="flex flex-wrap gap-2"><Button className={button} variant="outline" disabled={!selected || action.busy} onClick={reset}><RotateCcw />{text('Đặt lại','Reset Allocation')}</Button><Button className={button} variant="outline" disabled={!valid || action.busy || saved} onClick={() => save(false)}><Save />{text('Lưu nháp phân bổ','Save Draft Allocation')}</Button><Button className={button} disabled={!valid || action.busy} onClick={() => save(true)}>{text('Gửi đề xuất xét duyệt','Review Recommendation')}<ArrowRight /></Button></div></div>
      {action.error && <p role="alert" className="py-3 text-sm text-destructive">{action.error}</p>}{saved && <p role="status" className="py-3 text-sm text-success">{text('Bản nháp đã được lưu vào hệ thống.','Draft saved to the system.')}</p>}
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-xs!"><thead className="border-b border-border font-mono text-[9px] uppercase text-muted-foreground"><tr>{[text('Kênh','Channel & Campaign Type'),text('Ngân sách hiện tại','Current Budget'),'Current ROAS',text('Ngân sách đề xuất','Proposed Budget'),'Projected ROAS',text('Chênh lệch','Net Variance'),text('Thao tác','Recommended Action')].map(h => <th key={h} className="px-2 py-4">{h}</th>)}</tr></thead><tbody>{allocations.map(a => <tr key={a.channel} className="border-b border-border"><td className="px-2 py-5 font-semibold">{a.channel}</td><td className="px-2 font-mono">{cash(a.current)}</td><td className="px-2 font-mono">{ratio(channelData(a.channel)?.roas)}</td><td className="px-2"><input aria-label={`Ngân sách ${a.channel}`} type="number" required min="0" max="1000000000" step="0.01" className="w-32 rounded border border-border bg-background px-3 py-2 font-mono" value={a.proposed} onChange={e => edit(a.channel,Number(e.target.value))} /></td><td className="px-2 text-muted-foreground">—</td><td className={cn('px-2 font-mono',a.proposed < a.current ? 'text-coral':'text-info')}>{cash(a.proposed-a.current)}</td><td className="px-2 text-[9px] uppercase text-info">{a.proposed === a.current ? text('Giữ nguyên','Maintain') : text('Cần xét duyệt','Review required')}</td></tr>)}</tbody><tfoot><tr className="bg-background"><td className="px-2 py-3 font-semibold">{text('Tổng danh mục','Total Portfolio Aggregate')}</td><td className="px-2 font-mono">{selected ? cash(selected.budget) : '—'}</td><td className="px-2">{data?.rowCount ? ratio(data.roas) : '—'}</td><td className="px-2 font-mono">{selected ? cash(total) : '—'}</td><td className="px-2">—</td><td className="px-2">{selected ? cash(total-Number(selected.budget)) : '—'}</td><td className="px-2 text-[9px] text-info">{balanced ? text('Cân bằng','100% Normalized') : '—'}</td></tr></tfoot></table></div>
      {budgetExceedsLimit(allocations) && <p className="mt-3 text-xs! text-warning">{text('Vượt 20%: cần Marketing Manager phê duyệt.','Over 20%: Marketing Manager approval required.')}</p>}
      {selected && <details className="mt-4 border-t border-border pt-3 text-xs"><summary className="cursor-pointer font-semibold text-primary">{text('Đề xuất theo quy tắc & yêu cầu tạm dừng biến thể','Rule-based recommendation & variant pause request')}</summary><div className="mt-4"><WorkflowRecommendation campaign={selected} analytics={data} onCreated={onCreated} /></div></details>}
    </section>
  </div>
}
