import { useEffect, useState } from 'react'
import {
  listPlatformTroubleshootingFeedback,
  resolvePlatformTroubleshootingFeedback,
} from '@/services/troubleshootingService'

export function PlatformNotifications({ service }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(null)
  const [feedbackItems, setFeedbackItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return undefined
    let active = true
    service.notifications().then(data => { if (active) { setItems(data.items); setError('') } }).catch(cause => { if (active) setError(cause.message) })
    Promise.resolve(listPlatformTroubleshootingFeedback())
      .then(data => { if (active && Array.isArray(data?.items)) setFeedbackItems(data.items) })
      .catch(() => {})
    return () => { active = false }
  }, [open, service])
  async function read(id) {
    try { const data = await service.readNotification(id); setItems(data.items); setError('') }
    catch (cause) { setError(cause.message) }
  }
  async function resolveFeedback(id) {
    try {
      const data = await resolvePlatformTroubleshootingFeedback(id)
      if (Array.isArray(data?.items)) setFeedbackItems(data.items)
    } catch {
      // ignore error
    }
  }
  return <div className="relative">
    <button type="button" className="sa-icon-btn" aria-label="Thông báo nền tảng" aria-expanded={open} onClick={() => setOpen(value => !value)}>♧</button>
    {open && <section aria-label="Thông báo nền tảng" className="absolute right-0 z-50 max-h-96 w-80 overflow-auto rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-lg">
      <h2 className="font-semibold">Hoạt động nền tảng</h2>
      {feedbackItems.length > 0 && (
        <div className="my-2 border-b border-border pb-2">
          <p className="text-xs font-semibold text-warning">Phản hồi lỗi Troubleshooting ({feedbackItems.filter(f => f.status !== 'resolved').length} mở)</p>
          {feedbackItems.map(fb => (
            <article key={fb.id} className="my-1.5 rounded border border-border bg-background/60 p-2 text-xs">
              <p className="font-semibold">{fb.title} <span className="text-muted-foreground">({fb.role})</span></p>
              <p className="text-muted-foreground">{fb.description}</p>
              {fb.failed_checks?.length > 0 && <p className="text-destructive">Mục lỗi: {fb.failed_checks.map(c => c.title).join(', ')}</p>}
              <div className="mt-1 flex items-center justify-between gap-2">
                <time className="text-[10px] text-muted-foreground">{new Date(fb.created_at).toLocaleString()}</time>
                {fb.status !== 'resolved' ? (
                  <button type="button" className="sa-btn" onClick={() => resolveFeedback(fb.id)}>Đánh dấu đã xử lý</button>
                ) : (
                  <span className="text-[10px] text-success">Đã xử lý</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!items && !error && <p role="status">Đang tải…</p>}
      {items?.length === 0 && <p>Chưa có hoạt động.</p>}
      {items?.map(item => <article key={item.id} className="my-2 border-b border-border py-2"><p>{item.action}</p><time>{new Date(item.createdAt).toLocaleString()}</time>{!item.isRead && <button type="button" className="sa-btn" onClick={() => read(item.id)}>Đánh dấu đã đọc</button>}</article>)}
    </section>}
  </div>
}
