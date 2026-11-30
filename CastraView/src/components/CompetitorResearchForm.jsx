import { useState } from 'react'
import { Button } from '@/components/ui/button'

const field = 'mt-2 block w-full rounded-lg border border-border bg-background p-3 text-sm'
const today = () => new Date().toISOString().slice(0, 10)
const blankFinding = () => ({ topic: '', detail: '', sourceUrl: '', basis: 'company_statement' })
export default function CompetitorResearchForm({ item, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => item.research || { schemaVersion: 1, observedOn: today(), website: '', market: '', positioning: '', findings: [blankFinding()], products: [], opportunities: [] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (name, value) => setDraft(d => ({ ...d, [name]: value }))
  const edit = (list, index, name, value) => setDraft(d => ({ ...d, [list]: d[list].map((row, i) => i === index ? { ...row, [name]: value } : row) }))
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try {
      await onSave({ ...draft, products: draft.products.map(p => ({ ...p, price: p.price === '' || p.price == null ? null : Number(p.price), currency: p.price === '' || p.price == null ? null : p.currency || 'VND' })) })
    } catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }
  return <form aria-label={`Hồ sơ nghiên cứu ${item.keyword}`} onSubmit={submit} className="space-y-5 rounded-xl border border-primary/30 bg-card p-5">
    <header><h2 className="text-lg font-semibold">Hồ sơ nghiên cứu · {item.keyword}</h2><p className="mt-2 text-sm text-muted-foreground">Tổng hợp thủ công từ nguồn công khai. Lưu thông tin bạn đã đọc và đối chiếu; hệ thống không tự truy cập website hoặc xác nhận mọi tuyên bố của thương hiệu.</p></header>
    <fieldset disabled={busy} className="grid min-w-0 gap-4">
      <div className="grid gap-4 md:grid-cols-2"><label>Website chính thức<input className={field} type="url" required value={draft.website} onChange={e => set('website', e.target.value)} /></label><label>Ngày thu thập<input className={field} type="date" required max={today()} value={draft.observedOn} onChange={e => set('observedOn', e.target.value)} /></label></div>
      <label>Thị trường và phân khúc<input className={field} required maxLength={160} value={draft.market} onChange={e => set('market', e.target.value)} /></label>
      <label>Định vị được quan sát<textarea className={field} required maxLength={1000} value={draft.positioning} onChange={e => set('positioning', e.target.value)} /></label>
      <h3 className="font-semibold">Quan sát có nguồn</h3>{draft.findings.map((row, i) => <div className="grid min-w-0 gap-3 rounded-lg border border-border p-4" key={i}><label>Chủ đề {i + 1}<input className={field} required maxLength={120} value={row.topic} onChange={e => edit('findings', i, 'topic', e.target.value)} /></label><label>Nội dung quan sát<textarea className={field} required maxLength={800} value={row.detail} onChange={e => edit('findings', i, 'detail', e.target.value)} /></label><label>Đường dẫn nguồn HTTPS<input className={field} required type="url" value={row.sourceUrl} onChange={e => edit('findings', i, 'sourceUrl', e.target.value)} /></label><label>Loại bằng chứng<select className={field} value={row.basis} onChange={e => edit('findings', i, 'basis', e.target.value)}><option value="company_statement">Tuyên bố từ thương hiệu</option><option value="observed_listing">Thông tin hiển thị trên trang</option></select></label>{draft.findings.length > 1 && <Button type="button" variant="outline" onClick={() => set('findings', draft.findings.filter((_, index) => i !== index))}>Bỏ quan sát {i + 1}</Button>}</div>)}
      <Button type="button" variant="outline" className="justify-self-start" disabled={draft.findings.length >= 8} onClick={() => set('findings', [...draft.findings, blankFinding()])}>Thêm quan sát</Button>
      <h3 className="font-semibold">Sản phẩm và giá quan sát</h3><p className="text-xs text-muted-foreground">Giá gắn với sản phẩm, thị trường và ngày thu thập; không phải giá trung bình của thương hiệu.</p>{draft.products.map((row, i) => <div className="grid min-w-0 gap-3 rounded-lg border border-border p-4" key={i}><label>Tên sản phẩm {i + 1}<input className={field} required maxLength={200} value={row.name} onChange={e => edit('products', i, 'name', e.target.value)} /></label><div className="grid gap-3 sm:grid-cols-2"><label>Giá niêm yết hoặc giá hiển thị<input className={field} type="number" min="0" max="1000000000000" step="0.01" value={row.price ?? ''} onChange={e => edit('products', i, 'price', e.target.value)} /></label><label>Tiền tệ<select className={field} value={row.currency || 'VND'} onChange={e => edit('products', i, 'currency', e.target.value)}><option>VND</option><option>USD</option><option>EUR</option></select></label></div><label>Nguồn sản phẩm<input className={field} required type="url" value={row.sourceUrl} onChange={e => edit('products', i, 'sourceUrl', e.target.value)} /></label><label>Ghi chú giá<input className={field} maxLength={300} value={row.priceNote || ''} onChange={e => edit('products', i, 'priceNote', e.target.value)} /></label><Button type="button" variant="outline" onClick={() => set('products', draft.products.filter((_, index) => i !== index))}>Bỏ sản phẩm {i + 1}</Button></div>)}
      <Button type="button" variant="outline" className="justify-self-start" disabled={draft.products.length >= 5} onClick={() => set('products', [...draft.products, { name: '', price: '', currency: 'VND', sourceUrl: '', priceNote: '' }])}>Thêm sản phẩm</Button>
    </fieldset>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu hồ sơ có nguồn'}</Button><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Hủy</Button></div>
  </form>
}
