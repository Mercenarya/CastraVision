import { useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { useManagerQuery } from '../hooks/useManagerQuery'
import { managerReportPreview } from '../services/managerReportPreview'
import { money } from '../services/leaderWorkflowContract'

export default function ManagerReportPreview({ workspaceId, campaignIds, from, to, valid, revision = 0 }) {
  const ids = JSON.stringify([...campaignIds].sort())
  const load = useCallback(signal => valid ? managerReportPreview(JSON.parse(ids),from,to,signal) : Promise.resolve(null),[ids,from,to,valid])
  const query = useManagerQuery(JSON.stringify([workspaceId,ids,from,to,valid,revision]),load)
  const data = query.data
  const hasData = !query.loading && !query.error && data?.rowCount > 0
  const show = value => query.loading && valid ? '…' : hasData ? value : '—'
  const names = { facebook:'Meta',google:'Google Ads',tiktok:'TikTok' }
  return <div className="space-y-4"><div className="grid grid-cols-2 gap-3">{[['Tổng chi tiêu',money(data?.spend,data?.currency)],['ROAS',data?.roas == null ? '—' : `${data.roas.toFixed(2)}×`],['Chuyển đổi',data?.conversions?.toLocaleString('vi-VN')],['CPA',money(data?.cpa,data?.currency)]].map(([label,value]) => <article className="min-w-0 rounded-xl border border-border bg-background p-4" key={label}><h3 className="font-mono text-[9px] uppercase text-muted-foreground">{label}</h3><p className="mt-3 break-words text-lg font-semibold text-info">{show(value)}</p></article>)}</div><article className="rounded-xl border border-border bg-background p-4"><h3 className="text-sm font-semibold">Tỷ trọng chi tiêu theo kênh</h3><div className="mt-4 space-y-4">{hasData && data.channels.map(row => {
    const share = data.spend > 0 ? Math.max(0,Math.min(100,row.spend / data.spend * 100)) : 0
    return <div key={row.channel}><div className="mb-2 flex justify-between gap-2 text-xs"><span>{names[row.channel] || row.channel}</span><span className="font-mono text-info">{share.toFixed(1)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted/20"><div className="h-full rounded-full bg-info" style={{width:`${share}%`}} /></div></div>
  })}{!hasData && <p className="py-5 text-center text-xs leading-5 text-muted-foreground">{!valid ? 'Chọn chiến dịch và khoảng ngày hợp lệ để xem dữ liệu.' : query.loading ? 'Đang tổng hợp số liệu…' : query.error ? query.error : 'Chưa có dữ liệu quan sát trong khoảng ngày này.'}</p>}</div>{query.error && <Button size="sm" variant="outline" className="mt-3" onClick={query.reload}>Thử lại xem trước</Button>}</article>{hasData && <p className="text-[10px] leading-5 text-muted-foreground">{data.rowCount} bản ghi quan sát · {data.currency}. Số liệu xem trước có thể thay đổi nếu dữ liệu được cập nhật trước khi xuất file.</p>}</div>
}
