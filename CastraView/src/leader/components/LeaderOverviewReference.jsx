import { useEffect, useState } from 'react'
import { ArrowRight, ClipboardCheck, Download, RefreshCw, Settings2, Sparkles, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/services/api'
import LeaderDailyChart from './LeaderDailyChart'
import LeaderMetricCard from './LeaderMetricCard'

export default function LeaderOverviewReference({ data, campaigns, tasks, context, text, locale, from, to, period, choosePeriod, filters, refresh, loading, error, exporter, exportRows, setPage, reviews }) {
  const summary = tasks.data?.summary
  const count = v => v == null ? '—' : Number(v).toLocaleString(locale)
  const progress = summary?.total ? summary.completed / summary.total * 100 : 0
  const teamNames = context?.teams?.map(t => t.name).join(' · ') || text('Chưa được phân Team','No Team assigned')
  const scoped = text('Toàn bộ Team được giao','All assigned Teams')
  const people = [...new Map((tasks.data?.tasks.items || []).map(t => [t.assignee_id,{id:t.assignee_id,name:t.assignee_name,team:t.team_name}])).values()]
  const primaryButton = 'h-9 rounded-lg px-4 text-[13px]! font-bold'
  const [quota, setQuota] = useState(null)
  const [adjustingQuota, setAdjustingQuota] = useState(false)
  const [quotaDraft, setQuotaDraft] = useState('')
  const [quotaBusy, setQuotaBusy] = useState(false)

  useEffect(() => {
    let active = true
    Promise.resolve(api('agent/nemotron-quota/'))
      .then((res) => {
        if (active && res && typeof res.limit_tokens === 'number') setQuota(res)
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  async function saveQuotaLimit(event) {
    event.preventDefault()
    const nextLimit = Number(quotaDraft)
    if (!Number.isFinite(nextLimit) || nextLimit < 1000) return
    setQuotaBusy(true)
    try {
      const updated = await api('agent/nemotron-quota/', {
        method: 'POST',
        body: JSON.stringify({ limit_tokens: Math.round(nextLimit) }),
      })
      if (updated && typeof updated.limit_tokens === 'number') setQuota(updated)
      setAdjustingQuota(false)
    } catch {
      // ignore error
    } finally {
      setQuotaBusy(false)
    }
  }

  const quotaPct = quota ? Math.min(100, Math.max(0, Number(quota.usage_percent || 0))) : 0
  return <div className="mx-auto max-w-[1600px] space-y-5">
    <p className="flex w-fit max-w-full flex-wrap items-center gap-2 rounded-md border border-info/20 bg-info/10 px-2.5 py-1.5 text-xs font-bold tracking-wide text-info"><span className="size-1.5 rounded-full bg-success" />{text('DỮ LIỆU TRONG PHẠM VI ĐƯỢC CẤP','SCOPED WORKSPACE DATA')}<span className="text-muted-foreground">/</span><span>{teamNames}</span></p>
    <header className="flex flex-col items-stretch gap-4 md:flex-row md:items-start md:justify-between">
      <div className="min-w-0 flex-1"><h1 className="text-[clamp(26px,3.5vw,40px)] font-extrabold leading-[1.5] tracking-[-.04em]">{text('Tổng quan hiệu suất chiến dịch & Team','Campaign & Team Performance Overview')}</h1><p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text('Theo dõi chiến dịch được giao, phối hợp Team và xét duyệt nội dung.','Monitor assigned campaigns, coordinate your team, and review marketing deliverables.')} · {context?.workspace?.name}</p></div>
      <div className="mt-1 flex flex-wrap gap-2.5"><Button variant="outline" className={primaryButton} disabled={loading} onClick={refresh}><RefreshCw className="size-3.5" />{text('Đồng bộ dữ liệu','Sync Squad Data')}</Button><Button className={primaryButton} onClick={() => setPage('approvals')}><ClipboardCheck className="size-3.5" />{text('Xét duyệt nội dung','Review Pending Content')} ({count(data?.pendingCount)})</Button></div>
    </header>
    <section className="flex min-h-[94px] flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-[18px] py-3.5" aria-label="Nemotron Copilot Quota">
      <Settings2 className="size-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[13px] font-bold">{text('Hạn mức Nemotron Copilot', 'Nemotron Copilot Quota')}</h2>
          {quota ? (
            <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
              {quotaPct.toFixed(1)}% {text('Đã dùng', 'Used')} · {quota.model}
            </span>
          ) : (
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
              {text('Đang đồng bộ', 'Syncing')}
            </span>
          )}
        </div>
        <p className="mb-1.5 mt-1 text-xs text-muted-foreground">
          {quota
            ? text(
                `Mô hình Nemotron: ${Number(quota.used_tokens).toLocaleString(locale)} / ${Number(quota.limit_tokens).toLocaleString(locale)} tokens (${quota.requests_count} lượt gọi · Hôm nay: ${Number(quota.today_tokens).toLocaleString(locale)} tokens).`,
                `Nemotron Engine: ${Number(quota.used_tokens).toLocaleString(locale)} / ${Number(quota.limit_tokens).toLocaleString(locale)} tokens (${quota.requests_count} calls · Today: ${Number(quota.today_tokens).toLocaleString(locale)} tokens).`
              )
            : text('Đang tải dữ liệu hạn mức sử dụng Nemotron…', 'Loading Nemotron token quota telemetry…')}
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-gradient-to-r from-primary to-info transition-all" style={{ width: `${quotaPct}%` }} />
        </div>
        {adjustingQuota && (
          <form onSubmit={saveQuotaLimit} className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1000}
              step={1000}
              required
              value={quotaDraft}
              onChange={(e) => setQuotaDraft(e.target.value)}
              className="w-40 rounded-md border border-border bg-background px-2.5 py-1 text-xs"
              placeholder="100000"
            />
            <Button type="submit" size="sm" className="h-7 px-2.5 text-[11px]" disabled={quotaBusy}>
              {text('Lưu hạn mức', 'Save Limit')}
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 text-[11px]" onClick={() => setAdjustingQuota(false)}>
              {text('Hủy', 'Cancel')}
            </Button>
          </form>
        )}
      </div>
      <span className="hidden font-mono text-[11px] text-muted-foreground sm:block">
        {quota ? `${Number(quota.used_tokens).toLocaleString(locale)} / ${Number(quota.limit_tokens).toLocaleString(locale)} tkn` : '— / —'}
      </span>
      <Button
        type="button"
        variant="outline"
        className="hidden h-7 px-3 text-[11px] sm:inline-flex"
        disabled={!quota}
        onClick={() => {
          setQuotaDraft(String(quota?.limit_tokens || 100000))
          setAdjustingQuota((v) => !v)
        }}
      >
        {text('Điều chỉnh', 'Adjust Limit')}
      </Button>
    </section>
    {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}<Button variant="outline" className="ml-2" onClick={refresh}>{text('Thử lại','Retry')}</Button></div>}
    {loading && <p role="status" className="text-xs text-muted-foreground">{text('Đang tải dữ liệu trong phạm vi được cấp…','Loading your scoped data…')}</p>}
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <LeaderMetricCard compact label={text('Chiến dịch được giao','Assigned Campaigns')} value={count(data?.campaignCount)} unit={text('Chiến dịch','Campaigns')} detail={scoped} />
      <LeaderMetricCard compact label={text('Nhiệm vụ hoàn thành','Tasks Completed')} value={count(summary?.completed)} unit={`/ ${count(summary?.total)}`} badge={summary?.total ? `${progress.toFixed(1)}%` : '—'} detail={scoped} />
      <LeaderMetricCard compact label={text('Đề xuất chờ duyệt','Pending Reviews')} value={count(data?.pendingCount)} unit={text('Đề xuất','Items')} badge={data?.pendingCount ? text('Cần xử lý','Action Req') : '—'} detail={text('Toàn bộ loại đề xuất trong Team được giao.','All proposal types in assigned Teams.')} tone="text-warning" />
      <LeaderMetricCard compact label="Campaign ROAS" value={data?.rowCount && data.roas != null ? `${Number(data.roas).toFixed(2)}×` : '—'} detail={`${from} → ${to} · ${data?.currency || '—'}`} />
      <LeaderMetricCard compact label={text('Nhiệm vụ quá hạn','Overdue Tasks')} value={count(summary?.overdue)} unit={text('Quá hạn','Overdue')} badge={summary?.overdue ? text('Chú ý','Attention') : '—'} tone="text-destructive" detail={scoped} />
    </section>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.55fr)_320px]">
      <div className="min-w-0 space-y-5"><LeaderDailyChart data={data} from={from} to={to} period={period} onPeriod={choosePeriod} filters={filters} />{reviews}
        <section className="overflow-hidden rounded-[14px] border border-border bg-card"><div className="flex items-center justify-between gap-3 border-b border-border px-5 py-[18px]"><h2 className="text-base font-bold">{text('Tổng quan chiến dịch được giao','Assigned Campaigns Overview')}</h2><span className="max-w-48 truncate rounded bg-primary/10 px-2 py-1 text-[10px] font-semibold uppercase text-primary">{teamNames}</span></div><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-xs"><thead className="bg-muted/40 text-[9px] uppercase tracking-wide text-muted-foreground"><tr>{[text('Chiến dịch & kênh','Campaign & Engine'),text('Trạng thái','Status'),text('Team được giao','Assigned Team'),text('Tiền tệ','Currency'),text('Ngày tạo UTC','Date')].map(h => <th key={h} className="px-3 py-3">{h}</th>)}</tr></thead><tbody>{campaigns.data?.items?.map(c => <tr key={c.id} className="border-t border-border"><td className="max-w-72 px-3 py-4"><button type="button" className="text-left font-semibold hover:text-info" onClick={() => setPage('campaigns',c.id)}>{c.name}</button><p className="mt-1 text-[10px] text-muted-foreground">{c.channels.join(' · ')}</p></td><td className="px-3"><span className="rounded border border-primary/30 bg-primary/10 px-2 py-0.5 text-[9px] text-primary">{c.status}</span></td><td className="px-3">{c.team_name}</td><td className="px-3 font-mono">{c.currency}</td><td className="px-3">{c.created_at?.slice(0,10) || '—'}</td></tr>)}</tbody></table>{!campaigns.loading && !campaigns.error && !campaigns.data?.items?.length && <p className="p-5 text-xs text-muted-foreground">{text('Chưa có chiến dịch được giao.','No assigned campaigns.')}</p>}</div></section>
      </div>
      <aside className="min-w-0 space-y-4 xl:sticky xl:top-20">
        <section className="overflow-hidden rounded-[14px] border border-border bg-card"><header className="border-b border-border px-4 pb-3 pt-4"><h2 className="flex items-center gap-2 text-sm font-bold"><Users className="size-4 text-info" />{text('Tiến độ thực hiện của Team','Team Execution Status')}<span className="ml-auto rounded bg-primary/10 px-1.5 py-1 text-[9px] text-primary">{text('Toàn Team','Team scope')}</span></h2><p className="mt-1 text-[11px] text-muted-foreground">{text('Tổng nhiệm vụ trong các Team được giao.','Task progress across your assigned Teams.')}</p></header>
          {tasks.loading && <p role="status" className="p-4 text-xs">{text('Đang tải…','Loading…')}</p>}{tasks.error && <p role="alert" className="p-4 text-xs text-destructive">{tasks.error}<button className="ml-2 underline" onClick={tasks.reload}>{text('Thử lại','Retry')}</button></p>}
          <div className="border-b border-border px-4 py-3.5"><div className="mb-2 flex justify-between gap-2 text-xs"><span className="text-muted-foreground">{text('Tiến độ hoàn thành','Overall Deliverables Pace')}</span><strong className="text-success">{count(summary?.completed)} / {count(summary?.total)} ({summary ? progress.toFixed(0) : '—'}%)</strong></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-gradient-to-r from-info to-success" style={{width:`${progress}%`}} /></div></div>
          <div className="grid grid-cols-2 gap-4 border-b border-border px-4 py-3.5">{[[text('Hoàn thành','Completed'),summary?.completed,'text-info'],[text('Đang xử lý','In-Progress'),summary?.active,'text-primary'],[text('Chờ duyệt','Pending Review'),data?.pendingCount,'text-warning'],[text('Quá hạn','Overdue'),summary?.overdue,'text-destructive']].map(([label,value,tone]) => <div key={label}><p className="text-[11px] text-muted-foreground"><span className={`mr-1 ${tone}`}>●</span>{label}</p><strong className="mt-1 block text-[13px]">{count(value)}</strong></div>)}</div>
          <div className="px-4 py-3.5"><h3 className="mb-3 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{text('Phân công trong mẫu nhiệm vụ đang làm','Active Task Sample · Member Workload')}</h3>{people.map(p => <div key={p.id} className="mb-3 flex items-center gap-2"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet/25 text-[10px] font-bold text-primary">{(p.name || '?').split(' ').slice(0,2).map(n=>n[0]).join('')}</span><span className="min-w-0 flex-1"><strong className="block truncate text-[11px]">{p.name}</strong><span className="block truncate text-[9px] text-muted-foreground">{p.team}</span></span><span className="text-[10px] text-muted-foreground">{count(tasks.data.tasks.items.filter(t=>t.assignee_id===p.id).length)} {text('trong mẫu','in sample')}</span></div>)}<p className="text-[10px] text-muted-foreground">{text('Tối đa 6 nhiệm vụ; không suy ra tổng khối lượng cá nhân.','Up to 6 tasks; not an individual workload total.')}</p></div><button className="w-full border-t border-border px-4 py-3 text-left text-xs font-bold text-primary hover:bg-muted/30" onClick={() => setPage('campaigns')}>{text('Mở chiến dịch & giao việc','View Squad Task Matrix')} →</button>
        </section>
        <section className="rounded-[14px] border border-border bg-card p-4"><div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-sm font-bold"><Sparkles className="size-4 text-primary" />{text('Insights chiến dịch','AI Campaign Insights')}</h2><span className="rounded border border-primary/30 bg-primary/10 px-2 py-1 text-[9px] text-primary">{text('Chưa có AI','AI not configured')}</span></div><div className="mt-4 rounded-lg border border-warning/25 bg-warning/5 p-3"><p className="text-[10px] font-bold text-warning">{text('Chỉ dẫn theo dữ liệu đã nhập','Imported-data advisory')}</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{text('Chọn chiến dịch ở trang Hiệu suất để so sánh phân bổ. Chưa có dự báo AI được xác nhận.','Select a campaign in Performance to inspect allocations. No AI forecast has been verified.')}</p></div><div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-background p-3 text-[10px] text-muted-foreground"><span>{text('Phân bổ nền','Baseline')}<strong className="mt-1 block text-coral">—</strong></span><ArrowRight className="size-3" /><span>{text('Phân bổ đề xuất','Proposed')}<strong className="mt-1 block text-info">—</strong></span></div><p className="my-3 text-[10px] leading-relaxed text-muted-foreground">{text('Thay đổi phải qua luồng xét duyệt, không thực thi quảng cáo trực tiếp.','Changes require approval; no direct ad execution.')}</p><Button className="h-8 w-full text-[11px]" onClick={() => setPage('performance')}>{text('Mở đề xuất phân bổ','Propose to Marketing Manager')}<ArrowRight className="size-3" /></Button></section>
      </aside>
    </div>
    {data?.rowCount > 0 && <Button variant="outline" disabled={exporter.busy} onClick={exportRows} className="h-8 text-xs"><Download className="size-3" />{text('Xuất CSV hiệu suất','Export performance CSV')}</Button>}
  </div>
}
