import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

export default function RecruitmentSettingsPanel({ settings, service, onSaved }) {
  const [accepting, setAccepting] = useState(settings.acceptingJoinRequests)
  const [description, setDescription] = useState(settings.publicDescription || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(event) {
    event.preventDefault(); setBusy(true); setError('')
    try { await service.saveRecruitmentSettings({ acceptingJoinRequests: accepting, publicDescription: description }); await onSaved('Đã lưu cấu hình nhận yêu cầu.') }
    catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }
  return <form className="grid min-w-0 gap-4 rounded-xl border border-border bg-card p-5" onSubmit={save} aria-label="Cài đặt nhận yêu cầu gia nhập">
    <h2 className="font-semibold">Cài đặt nhận yêu cầu gia nhập</h2>
    <p className="text-sm text-muted-foreground">Đây là cài đặt của doanh nghiệp, không phải biểu mẫu tìm công ty hoặc gửi đơn. Nhân viên tìm và chọn công ty tại trang Gia nhập doanh nghiệp sau khi đăng nhập.</p>
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3"><div className="min-w-0"><p id="recruitment-switch-label" className="text-sm font-medium">Cho phép nhân viên tìm công ty và gửi yêu cầu</p><p className="mt-1 text-xs text-muted-foreground">{accepting ? 'Sau khi lưu, công ty hiển thị trong danh sách nhận yêu cầu.' : 'Sau khi lưu, công ty ẩn khỏi danh sách nhận yêu cầu. Lời mời trực tiếp vẫn là luồng riêng.'}</p></div><button type="button" role="switch" aria-labelledby="recruitment-switch-label" aria-checked={accepting} disabled={busy} onClick={() => setAccepting(value => !value)} className={`inline-flex! h-6! w-11! shrink-0! items-center! rounded-full border p-0.5! transition-colors ${accepting ? 'border-primary bg-primary!' : 'border-border bg-muted!'}`}><span className={`block size-4 rounded-full bg-foreground transition-transform ${accepting ? 'translate-x-5' : 'translate-x-0'}`} /></button></div>
    <p className="text-xs text-muted-foreground">Chỉ công khai tên và mô tả bên dưới; không công khai nhân sự hay dữ liệu chiến dịch. Bật công khai không tự duyệt hoặc cấp quyền cho người gửi đơn.</p>
    <label className="grid gap-2 text-sm">Mô tả công khai<Textarea maxLength={300} value={description} onChange={e => setDescription(e.target.value)} disabled={busy} /></label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={busy} className="justify-self-start">{busy ? 'Đang lưu…' : 'Lưu cài đặt nhận yêu cầu'}</Button>
  </form>
}
