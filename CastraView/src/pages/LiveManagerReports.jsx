import { useCallback, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { CalendarDays, Download, FileText, History, RefreshCw, ShieldCheck } from 'lucide-react'
import ManagerPageHeader from '@/components/ManagerPageHeader'
import { cn } from '@/lib/utils'
import ManagerReportPreview from './ManagerReportPreview'
import { useWorkflowQuery } from '../hooks/useLeaderWorkflow'
import { useManagerQuery } from '../hooks/useManagerQuery'
import { createReport, downloadReport, getReportFile, reportHistory } from '../services/managerTools'

const metrics = { spend: 'Chi tiêu', revenue: 'Doanh thu', conversions: 'Chuyển đổi', clicks: 'Lượt nhấp', impressions: 'Lượt hiển thị', roas: 'ROAS', cpa: 'CPA', ctr: 'CTR (%)' }
function dateRange(days) { const end = new Date(); const start = new Date(end); start.setUTCDate(start.getUTCDate() - days + 1); return [start.toISOString().slice(0,10),end.toISOString().slice(0,10)] }
export default function LiveManagerReports({ workspaceId }) {
  const campaigns = useWorkflowQuery('campaigns', { limit: 100 })
  const [selected, setSelected] = useState([])
  const [chosen, setChosen] = useState(Object.keys(metrics))
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10))
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [offset, setOffset] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState('')
  const [previewRevision, setPreviewRevision] = useState(0)
  const running = useRef(false)
  const request = useRef({ fingerprint: '', id: '' })
  const loadHistory = useCallback(signal => reportHistory(offset, signal), [offset])
  const history = useManagerQuery(`${workspaceId}:${offset}`, loadHistory)
  async function exportReport(format) {
    if (running.current) return
    running.current = true; setBusy(true); setError(''); setCreated('')
    const data = { from, to, campaignIds: [...selected].sort(), metrics: chosen, format }
    const fingerprint = JSON.stringify(data)
    if (request.current.fingerprint !== fingerprint) request.current = { fingerprint, id: crypto.randomUUID() }
    try {
      const result = await createReport({ ...data, requestId: request.current.id })
      downloadReport(result)
      setCreated(`Đã lưu báo cáo ${result.id}.`)
      history.reload()
    } catch (cause) { setError(cause.message) } finally { running.current = false; setBusy(false) }
  }
  async function download(id) {
    if (running.current) return
    running.current = true; setBusy(true); setError('')
    try { downloadReport(await getReportFile(id)) } catch (cause) { setError(cause.message) } finally { running.current = false; setBusy(false) }
  }
  const toggle = (values, value) => values.includes(value) ? values.filter(item => item !== value) : [...values, value]
  const [period, setPeriod] = useState(30)
  function preset(days) { const [start,end] = dateRange(days); setPeriod(days); setFrom(start); setTo(end) }
  const currencies = [...new Set((campaigns.data?.items || []).filter(c => selected.includes(c.id)).map(c => c.currency))]
  const invalid = !selected.length || selected.length > 30 || !chosen.length || !from || !to || to < from || currencies.length > 1
  return <section className="min-w-0 space-y-6 [--card:var(--surface-container)] [--background:var(--surface-container-lowest)] [--border:var(--outline-variant)] [--muted-foreground:var(--on-surface-variant)] [--primary:var(--primary-container)] [--primary-foreground:var(--surface-container-lowest)]"><ManagerPageHeader eyebrow="FR07 · Báo cáo & xuất dữ liệu" title="Xuất báo cáo định kỳ" description="Tổng hợp hiệu suất các chiến dịch, lựa chọn chỉ số và tải báo cáo phục vụ đánh giá doanh nghiệp." actions={<><span className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"><CalendarDays size={15} />{from} → {to}</span><Button variant="outline" onClick={() => { campaigns.reload(); history.reload(); setPreviewRevision(n => n + 1) }}><RefreshCw size={15} />Làm mới</Button></>} />
    {(error || campaigns.error) && <p role="alert">{error || campaigns.error}</p>}{created && <p role="status">{created}</p>}
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(320px,2fr)]">
      <article className="min-w-0 space-y-6 rounded-xl border border-border bg-card p-5"><header className="border-b border-border pb-4"><h2 className="text-lg font-semibold">Cấu hình báo cáo</h2><p className="mt-1 text-xs text-muted-foreground">Chọn khoảng ngày, chiến dịch và các chỉ số cần tổng hợp.</p></header>
        <div className="space-y-3"><h3 className="font-mono text-xs uppercase text-muted-foreground">A · Kỳ báo cáo</h3><div className="flex flex-wrap gap-2">{[7,14,30,90].map(days => <Button key={days} variant={period === days ? 'default' : 'outline'} onClick={() => preset(days)}>{days} ngày</Button>)}<Button variant={period === null ? 'default' : 'outline'} onClick={() => setPeriod(null)}>Tùy chọn</Button></div><div className="grid gap-3 sm:grid-cols-2">{[['Từ ngày UTC',from,setFrom],['Đến ngày UTC',to,setTo]].map(([title,value,set]) => <label className="min-w-0 text-xs text-muted-foreground" key={title}>{title}<input className="mt-1 min-w-0 rounded-lg border border-border bg-background p-3 text-foreground" type="date" min={title.startsWith('Đến') ? from : undefined} value={value} onChange={e => { set(e.target.value); setPeriod(null) }} /></label>)}</div></div>
        <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-mono text-xs uppercase text-muted-foreground">B · Lựa chọn chiến dịch</h3><span className="text-xs text-info">{selected.length} đã chọn · <button type="button" onClick={() => setSelected((campaigns.data?.items || []).slice(0,30).map(c => c.id))}>Chọn tất cả</button> · <button type="button" onClick={() => setSelected([])}>Bỏ chọn</button></span></div>{campaigns.loading && <p>Đang tải chiến dịch…</p>}{campaigns.error && <Button onClick={campaigns.reload}>Thử lại</Button>}{campaigns.data?.items.map(c => <label key={c.id} className={cn('flex! flex-row! cursor-pointer items-center gap-4 rounded-xl border bg-background p-4', selected.includes(c.id) ? 'border-primary/70' : 'border-border')}><input aria-label={`${c.name} (${c.currency})`} className="size-4! shrink-0 accent-primary" type="checkbox" checked={selected.includes(c.id)} onChange={() => setSelected(values => toggle(values, c.id))} /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{c.name}</span><span className="mt-1 block text-xs text-muted-foreground">{c.channels?.join(' · ') || 'Chưa có thông tin kênh'}</span></span><span className="text-xs text-info">{c.currency}</span></label>)}{campaigns.data && !campaigns.data.items.length && <p>Chưa có chiến dịch.</p>}{campaigns.data?.total > 100 && <p role="alert">Chỉ hiển thị 100 chiến dịch đầu.</p>}</div>
        <div className="space-y-3 border-t border-border pt-5"><h3 className="font-mono text-xs uppercase text-muted-foreground">C · Chỉ số hiệu suất</h3><div className="flex flex-wrap gap-2">{Object.entries(metrics).map(([key,title]) => <label key={key} className={cn('flex! flex-row! cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm', chosen.includes(key) ? 'border-primary/40 bg-primary/10' : 'border-border bg-background')}><input className="size-3.5! accent-primary" type="checkbox" checked={chosen.includes(key)} onChange={() => setChosen(values => toggle(values,key))} />{title}</label>)}</div></div>
      </article>
      <aside className="min-w-0 space-y-5 rounded-xl border border-border bg-card p-5"><header className="border-b border-border pb-4"><h2 className="text-lg font-semibold">Xem trước cấu hình báo cáo</h2><p className="mt-1 text-xs text-muted-foreground">Tham số sẽ dùng để tạo file thực tế</p></header><dl className="space-y-4 rounded-xl bg-background p-4 text-xs">{[['Khoảng ngày UTC',`${from} → ${to}`],['Chiến dịch',`${selected.length} chiến dịch`],['Chỉ số',`${chosen.length} chỉ số`],['Đơn vị tiền tệ',currencies.join(', ') || 'Chưa chọn']].map(([label,value]) => <div key={label} className="flex flex-wrap justify-between gap-2"><dt className="text-muted-foreground">{label}</dt><dd className="font-mono text-info">{value}</dd></div>)}</dl><ManagerReportPreview revision={previewRevision} workspaceId={workspaceId} campaignIds={selected} from={from} to={to} valid={!invalid} /><div className="rounded-xl border border-border bg-background p-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><FileText size={16} className="text-info" />Nội dung được chọn</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">{chosen.map(key => metrics[key]).join(' · ') || 'Chưa chọn chỉ số'}</p><p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">Số liệu được tổng hợp từ dữ liệu quan sát đã nhập khi tạo báo cáo. Không sử dụng số liệu minh họa của bản xem trước.</p></div>{currencies.length > 1 && <p role="alert" className="text-sm text-warning">Hãy chọn các chiến dịch cùng đơn vị tiền tệ.</p>}<div className="space-y-3">{['pdf','csv'].map(format => <Button className="w-full" variant={format === 'pdf' ? 'default' : 'secondary'} key={format} disabled={busy || invalid} onClick={() => exportReport(format)}><Download size={16} />Xuất {format.toUpperCase()}</Button>)}</div><p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"><ShieldCheck size={17} className="shrink-0 text-info" />File riêng tư, chỉ tải qua phiên đăng nhập có quyền. Tối đa 30 chiến dịch mỗi báo cáo.</p></aside>
    </div>
    <article className="overflow-hidden rounded-xl border border-border bg-card"><header className="flex items-center justify-between gap-3 p-5"><h2 className="flex items-center gap-2 text-lg font-semibold"><History size={20} className="text-primary" />Báo cáo đã tạo gần đây</h2><Button variant="ghost" onClick={history.reload}><RefreshCw size={15} />Làm mới lịch sử</Button></header>{history.loading && <p className="p-5">Đang tải lịch sử…</p>}{history.error && <p role="alert" className="p-5">{history.error}</p>}<div className="overflow-x-auto"><table className="w-full min-w-[660px] text-left text-sm"><thead className="bg-muted/40 text-[10px] uppercase text-muted-foreground"><tr>{['Báo cáo / khoảng ngày','Ngày tạo','Tiền tệ','Trạng thái','Thao tác'].map(title => <th className="px-5 py-3" key={title}>{title}</th>)}</tr></thead><tbody>{history.data?.items.map(item => <tr key={item.id} className="border-t border-border"><td className="px-5 py-4"><span className="flex items-center gap-2 font-medium"><FileText size={18} className="text-info" />{item.format.toUpperCase()} · {item.id.slice(0,8)}</span><span className="mt-1 block text-xs text-muted-foreground">{item.from} → {item.to}</span></td><td className="px-5 py-4 text-xs">{new Date(item.created_at).toLocaleString('vi-VN')}</td><td className="px-5 py-4">{item.currency}</td><td className="px-5 py-4"><span className="rounded bg-info/10 px-2 py-1 text-xs text-info">{item.status === 'ready' ? 'Sẵn sàng' : item.status}</span></td><td className="px-5 py-4"><Button variant="ghost" disabled={busy || item.status !== 'ready'} onClick={() => download(item.id)}><Download size={14} />Tải {item.id.slice(0,8)}</Button></td></tr>)}</tbody></table></div>{history.data && !history.data.items.length && <p className="p-5 text-sm text-muted-foreground">Chưa có báo cáo được tạo bằng luồng này.</p>}<footer className="flex items-center justify-end gap-3 border-t border-border p-4"><Button variant="outline" disabled={!offset} onClick={() => setOffset(n => n - 20)}>Trước</Button><span className="text-xs text-muted-foreground">Trang {offset / 20 + 1}</span><Button variant="outline" disabled={!history.data?.hasMore} onClick={() => setOffset(n => n + 20)}>Sau</Button></footer></article>
  </section>
}
