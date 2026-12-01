import { useState } from 'react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/hooks/useLanguage'
import { useWorkflowAction, useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import { useLeaderDashboardTasks } from '../../hooks/useLeaderDashboardTasks'
import { useLeaderDailyPerformance } from '../../hooks/useLeaderDailyPerformance'
import { downloadCsv } from '../../services/leaderWorkflow'
import LeaderPendingReviews from '../components/LeaderPendingReviews'
import LeaderOverviewReference from '../components/LeaderOverviewReference'
import LeaderBudgetReference from '../components/LeaderBudgetReference'

const input = 'min-h-8 w-full rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground'

export default function LeaderLivePerformance({ initialCampaign = '', revision, onCreated, overview, setPage, context, onRefresh, onSelect }) {
  const { language } = useLanguage()
  const locale = language === 'vi' ? 'vi-VN' : 'en-US'
  const text = (vn,en) => language === 'vi' ? vn : en
  const [campaignId,setCampaignId] = useState(initialCampaign)
  const [from,setFrom] = useState(() => new Date(Date.now()-29*86400000).toISOString().slice(0,10))
  const [to,setTo] = useState(() => new Date().toISOString().slice(0,10))
  const [period,setPeriod] = useState('30')
  const [seriesRevision,setSeriesRevision] = useState(0)
  const campaigns = useWorkflowQuery('campaigns',{limit:100},revision)
  const query = useWorkflowQuery('analytics',{campaignId:campaignId || undefined,from,to},revision)
  const tasks = useLeaderDashboardTasks(overview,revision)
  const exporter = useWorkflowAction()
  const analytics = query.loading || query.error ? null : query.data
  const series = useLeaderDailyPerformance({ workspaceId:context?.workspace?.id,teamIds:context?.teams?.map(t=>t.id) || [],campaignId:campaignId || undefined,from,to,currency:analytics?.currency },!!(analytics?.rowCount && context?.workspace?.id),`${revision}:${seriesRevision}`)
  const data = analytics ? { ...analytics,daily:series.data?.daily || [],dailyLoading:series.loading,dailyError:series.error,hasDemoData:series.data?.hasDemoData } : null
  const selected = campaigns.data?.items?.find(c=>c.id===campaignId)
  const refresh = () => { query.reload(); campaigns.reload(); tasks.reload(); setSeriesRevision(value=>value+1); onRefresh?.() }
  const choosePeriod = value => {
    setPeriod(value)
    if(value !== 'custom') {
      setTo(new Date().toISOString().slice(0,10))
      setFrom(new Date(Date.now()-(Number(value)-1)*86400000).toISOString().slice(0,10))
    }
  }
  const exportRows = () => exporter.run(async()=> {
    if(!data?.rowCount) return false
    downloadCsv('leader-performance.csv',['From UTC','To UTC','Currency','Channel','Spend','Revenue','Conversions','ROAS','CPA'],data.channels.map(c=>[from,to,data.currency,c.channel,c.spend,c.revenue,c.conversions,c.roas,c.cpa]))
    return true
  })
  const filters = <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <label className="min-w-0 space-y-1 text-[11px]"><span>{text('Chiến dịch','Campaign')}</span><select className={input} value={campaignId} disabled={campaigns.loading} onChange={e=>setCampaignId(e.target.value)}><option value="">{text('Tất cả trong tiền tệ mặc định','All in the default currency')}</option>{campaigns.data?.items?.map(c=><option key={c.id} value={c.id}>{c.name} ({c.currency})</option>)}</select></label>
    <label className="space-y-1 text-[11px]"><span>{text('Từ ngày UTC','From UTC')}</span><input className={input} type="date" required max={to} value={from} onChange={e=>{setFrom(e.target.value);setPeriod('custom')}} /></label>
    <label className="space-y-1 text-[11px]"><span>{text('Đến ngày UTC','To UTC')}</span><input className={input} type="date" min={from} required value={to} onChange={e=>{setTo(e.target.value);setPeriod('custom')}} /></label>
  </div>
  const emptyMessage = !query.loading && !query.error && query.data?.rowCount === 0
    ? text('Không có dữ liệu hiệu suất trong khoảng ngày đang chọn. Hãy kiểm tra chiến dịch, tiền tệ và bộ lọc ngày hoặc nhập dữ liệu trước.', 'No performance data in the selected date range. Check the campaign, currency and dates, or import observations first.')
    : undefined
  const shared = { data,campaigns,tasks,context,text,locale,from,to,period,choosePeriod,filters,refresh,emptyMessage,loading:query.loading,error:query.error || campaigns.error || exporter.error,retry:refresh }
  return <div className={cn('min-w-0 bg-surface text-foreground [--background:var(--surface)]',overview ? '[--muted:var(--leader-overview-border)] [--card:var(--leader-overview-card)] [--border:var(--leader-overview-border)] [--muted-foreground:var(--leader-overview-muted)] [--primary:var(--primary-container)] [--primary-foreground:var(--on-primary-container)]' : '[--muted:var(--surface-container-high)] [--card:var(--surface-container)] [--border:var(--outline-variant)] [--foreground:var(--on-surface)] [--muted-foreground:var(--on-surface-variant)] [--primary:var(--primary-container)] [--primary-foreground:var(--on-primary-container)] [--info:var(--secondary-fixed-dim)]')}>
    {data?.hasDemoData && <p role="note" className="mb-4 rounded-lg border border-info/30 bg-info/10 px-3 py-2 text-xs text-info">{text('Dữ liệu DEMO/SYNTHETIC được lưu trên Supabase để kiểm thử đồ án; không phải kết quả quảng cáo thực tế.','DEMO/SYNTHETIC data persisted in Supabase for project testing; these are not actual advertising results.')}</p>}
    {overview ? <LeaderOverviewReference {...shared} exporter={exporter} exportRows={exportRows} setPage={setPage} reviews={<LeaderPendingReviews revision={revision} onSelect={onSelect} />} /> : <LeaderBudgetReference key={selected ? `${selected.id}:${JSON.stringify(selected.allocations)}` : 'unselected'} {...shared} selected={selected} onCreated={onCreated} exporter={exporter} exportRows={exportRows} />}
  </div>
}
