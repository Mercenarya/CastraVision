import { useId, useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import LeaderAnimatedBars from './LeaderAnimatedBars'

const tones = { facebook: 'fill-info', google: 'fill-[var(--leader-google)]', tiktok: 'fill-[var(--leader-tiktok)]' }
const names = { facebook: 'Facebook Ads', google: 'Google Search', tiktok: 'TikTok Video' }

export default function LeaderDailyChart({ data, from, to, period, onPeriod, filters }) {
  const { language } = useLanguage()
  const vi = language === 'vi'
  const [metric, setMetric] = useState('cpa')
  const [hover, setHover] = useState(null)
  const id = useId()
  const channels = [...(data?.channels || [])].sort((a,b) => Object.keys(names).indexOf(a.channel)-Object.keys(names).indexOf(b.channel))
  // Never expand a period aggregate into invented daily measurements.
  const daily = Array.isArray(data?.daily) ? data.daily : []
  const dates = [...new Set(daily.map(row => row.date))].sort()
  const values = daily.map(row => row[metric]).filter(v => v != null && Number.isFinite(Number(v))).map(Number)
  const max = Math.max(1, ...values) * 1.1
  const left = 104
  const plotWidth = 636
  const group = plotWidth / Math.max(1, dates.length)
  const bar = Math.min(24, group / Math.max(1, channels.length + 1))
  const seriesKey = JSON.stringify([from,to,period,metric,daily])
  const active = hover?.seriesKey === seriesKey ? hover : null
  const locale = vi ? 'vi-VN' : 'en-US'
  const exact = value => new Intl.NumberFormat(locale,{maximumFractionDigits:20}).format(Number(value))
  const axis = value => new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(value)
  const tooltipX = active ? Math.max(left,Math.min(740-280,active.x-140)) : 0
  const tooltipY = active ? Math.max(6,active.y-94) : 0
  return <section className="min-w-0 overflow-hidden rounded-[14px] border border-border bg-card">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 pb-3.5 pt-[18px]">
      <div className="min-w-0 flex-1 basis-full lg:basis-0"><h2 className="text-base font-bold">{vi ? 'Hiệu suất chiến dịch được giao' : 'Assigned Campaign Performance'}</h2><p className="mt-1 text-xs text-muted-foreground">{vi ? 'CPA và ROAS theo ngày trong phạm vi được cấp.' : 'Daily CPA and ROAS across your assigned campaigns.'}</p></div>
      <div className="flex flex-wrap items-center gap-1.5"><select aria-label={vi ? 'Chỉ số' : 'Select metric'} value={metric} onChange={e => setMetric(e.target.value)} className="h-8! w-auto! max-w-[220px]! rounded! border border-border bg-muted px-2! py-1! text-[11px]!"><option value="cpa">Cost Per Acquisition (CPA)</option><option value="roas">Return on Ad Spend (ROAS)</option></select>{[7,14,30].map(n => <button type="button" aria-pressed={period === String(n)} className={`rounded border border-border px-2 py-1 text-[10px]! leading-tight ${period === String(n) ? 'bg-primary/15 text-info' : 'text-muted-foreground'}`} key={n} onClick={() => onPeriod(String(n))}>{n}<br />{vi ? 'Ngày' : 'Days'}</button>)}</div>
    </div>
    <details className="border-b border-border px-5 py-2 text-[11px] text-muted-foreground"><summary className="cursor-pointer">{vi ? 'Bộ lọc chiến dịch & ngày' : 'Campaign & date filters'} · {from} → {to}</summary><div className="py-3">{filters}</div></details>
    <div className="p-[18px]">
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">{channels.map(c => <span className="flex items-center gap-1.5" key={c.channel}><svg width="8" height="8" aria-hidden="true"><rect width="8" height="8" className={tones[c.channel] || 'fill-info'} /></svg>{names[c.channel] || c.channel}</span>)}</div>
      <div className="relative overflow-x-auto rounded-lg bg-[var(--leader-chart)] p-3">
        <svg className="block h-auto min-w-[640px] w-full" viewBox="0 0 760 300" role="img" aria-labelledby={id}>
          <title id={id}>{vi ? `Biểu đồ ${metric.toUpperCase()} theo ngày` : `Daily ${metric.toUpperCase()} chart`}</title>
          <text x={left} y="13" className="fill-muted-foreground text-[10px]">{metric === 'cpa' ? `CPA · ${data?.currency || '—'}` : 'ROAS · ×'}</text>
          {[0,1,2,3,4].map(i => <g key={i}><line x1={left} x2="740" y1={260-i*60} y2={260-i*60} className="stroke-border" /><text data-axis-tick x={left-12} y={264-i*60} textAnchor="end" className="fill-muted-foreground text-[11px]">{values.length ? axis(max*i/4) : '—'}</text></g>)}
          <LeaderAnimatedBars key={seriesKey}>{dates.map((date,index) => <g key={date}>{channels.map((channel,c) => {
            const row = daily.find(r => r.date === date && r.channel === channel.channel)
            if (row?.[metric] == null) return null
            const height = Number(row[metric]) / max * 240
            const x = left+index*group+(group-channels.length*bar)/2+c*bar
            const show = () => setHover({ seriesKey,row,x:x+bar/2,y:260-height })
            return <rect key={channel.channel} role="graphics-symbol" tabIndex={0} aria-label={`${date} · ${names[channel.channel] || channel.channel} · ${metric.toUpperCase()}: ${exact(row[metric])} ${metric === 'cpa' ? data?.currency || '' : '×'}`} aria-describedby={active?.row === row ? `${id}-tooltip` : undefined} x={x} y={260-height} width={Math.max(1,bar-2)} height={Math.max(2,height)} rx="2" style={{transformBox:'view-box',transformOrigin:'0px 260px'}} className={`${tones[channel.channel] || 'fill-info'} cursor-pointer outline-none focus:stroke-foreground focus:stroke-2 hover:brightness-110`} onMouseEnter={show} onMouseLeave={()=>setHover(null)} onFocus={show} onBlur={()=>setHover(null)} onClick={show} />
          })}</g>)}</LeaderAnimatedBars>
          {dates.map((date,index)=>(dates.length < 15 || index % 5 === 0 || index === dates.length-1) && <text key={date} x={left+index*group+group/2} y="286" textAnchor="middle" className="fill-muted-foreground text-[10px]">{date.slice(5)}</text>)}
          {active && <g id={`${id}-tooltip`} role="tooltip" pointerEvents="none" transform={`translate(${tooltipX} ${tooltipY})`}>
            <rect width="280" height="82" rx="7" className="fill-card stroke-border" />
            <text x="12" y="18" className="fill-muted-foreground text-[11px]">{active.row.date} · {names[active.row.channel] || active.row.channel}</text>
            <text x="12" y="40" className="fill-foreground text-[13px] font-bold">{metric.toUpperCase()}: {exact(active.row[metric])} {metric === 'cpa' ? data?.currency : '×'}</text>
            <text x="12" y="62" className="fill-muted-foreground text-[10px]">{metric === 'cpa' ? `${vi ? 'Chi phí' : 'Spend'}: ${exact(active.row.spend)} / ${vi ? 'Chuyển đổi' : 'Conversions'}: ${exact(active.row.conversions)}` : `${vi ? 'Doanh thu' : 'Revenue'}: ${exact(active.row.revenue)} / ${vi ? 'Chi phí' : 'Spend'}: ${exact(active.row.spend)}`}</text>
          </g>}
        </svg>
        {!daily.length && <div role="status" className="absolute inset-0 flex items-center justify-center px-14 text-center text-xs leading-relaxed text-muted-foreground">{data?.dailyLoading ? (vi ? 'Đang tải dữ liệu theo ngày…' : 'Loading daily observations…') : data?.dailyError ? (vi ? 'Không tải được dữ liệu theo ngày. Hãy làm mới hoặc thu hẹp bộ lọc.' : 'Daily observations could not be loaded. Refresh or narrow the filters.') : (vi ? 'Chưa có chuỗi dữ liệu theo ngày trong phạm vi đã chọn.' : 'No daily observations in the selected scope.')}</div>}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">{vi ? 'Nguồn: số liệu đã nhập · ' : 'Source: imported observations · '}{data?.currency || '—'}</p>
    </div>
  </section>
}
