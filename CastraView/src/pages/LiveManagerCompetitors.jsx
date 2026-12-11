import { useCallback, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Activity, Building2, FileSearch, Lightbulb, Link2, Plus, RefreshCw } from 'lucide-react'
import ManagerPageHeader from '@/components/ManagerPageHeader'
import ManagerMetricCard from '@/components/ManagerMetricCard'
import CompetitorResearchForm from '@/components/CompetitorResearchForm'
import CompetitorVectorIntelligencePanel from '@/components/competitors/CompetitorVectorIntelligencePanel'
import { addCompetitor, listCompetitors, saveCompetitorResearch } from '@/services/managerTools'
import { useManagerQuery } from '@/hooks/useManagerQuery'
import { useSubmittedSearch } from '@/hooks/useSubmittedSearch'

function SourceLink({ url, label = 'Xem nguồn' }) {
  let href
  try { const parsed = new URL(url); if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) href = parsed.href } catch { /* Invalid links are never rendered as anchors. */ }
  return href ? <a className="inline-flex items-center gap-1 break-all text-xs text-info underline underline-offset-2" href={href} target="_blank" rel="noopener noreferrer"><Link2 size={12} className="shrink-0" />{label}</a> : <span className="text-xs text-muted-foreground">Nguồn không hợp lệ</span>
}
function price(product) {
  if (product?.price == null || !product.currency) return 'Chưa ghi nhận giá'
  try { return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: product.currency }).format(product.price) } catch { return 'Tiền tệ chưa hợp lệ' }
}
function LiveCompetitorsBody({ workspaceId }) {
  const [openedAt] = useState(() => Date.now())
  const [offset, setOffset] = useState(0)
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(null)
  const { search, searchInput, setSearchInput, onSearchKeyDown } = useSubmittedSearch()
  const load = useCallback(signal => listCompetitors(offset, signal), [offset])
  const query = useManagerQuery(`${workspaceId}:${offset}`, load)
  async function save(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try { await addCompetitor(keyword.trim()); setOpen(false); setKeyword(''); setOffset(0); query.reload(); setNotice('Đã lưu đối thủ. Bổ sung hồ sơ và nguồn để nghiên cứu chi tiết.') }
    catch (cause) { setError(cause.message) } finally { setBusy(false) }
  }
  async function saveResearch(research) {
    await saveCompetitorResearch(editing.id, research)
    setEditing(null); setNotice('Đã lưu hồ sơ nghiên cứu có nguồn.'); query.reload()
  }
  const all = query.data?.items || []
  const items = all.filter(item => item.keyword.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
  const researched = all.filter(item => item.research)
  const sources = new Set(researched.flatMap(({ research }) => [research.website, ...[...research.findings, ...research.products].map(x => x.sourceUrl), ...research.opportunities.flatMap(x => x.sourceUrls)]))
  const observations = researched.reduce((n, item) => n + item.research.findings.length, 0)
  return <section className="min-w-0 space-y-6">
    <ManagerPageHeader eyebrow="FR09 · Nghiên cứu đối thủ & thị trường" title="Phân tích đối thủ & xu hướng thị trường" description="Hồ sơ thương hiệu, sản phẩm và quan sát công khai có nguồn và ngày thu thập. Phân biệt dữ kiện với nhận định marketing." actions={<><Button variant="outline" onClick={query.reload}><RefreshCw size={16} />Làm mới</Button><Button onClick={() => setOpen(true)}><Plus size={16} />Thêm đối thủ</Button></>} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><ManagerMetricCard label="Hồ sơ có nguồn trên trang" value={query.loading ? '…' : query.error ? '—' : researched.length} detail={`${all.length} thương hiệu đã lưu trên trang`} icon={Building2} /><ManagerMetricCard label="Quan sát công khai" value={query.loading ? '…' : query.error ? '—' : observations} detail="Tổng hợp thủ công từ nguồn ghi kèm" icon={FileSearch} /><ManagerMetricCard label="Nguồn tham khảo" value={query.loading ? '…' : query.error ? '—' : sources.size} detail="Số URL khác nhau trên trang hiện tại" icon={Link2} /><ManagerMetricCard label="Dữ liệu quảng cáo riêng" value="—" detail="Chưa kết nối nguồn; không suy đoán CPA/ROAS" icon={Activity} /></div>
    {(query.error || error) && <p role="alert" className="rounded-lg bg-destructive/10 p-4 text-destructive">{query.error || error}</p>}
    {notice && <p role="status" className="rounded-lg bg-success/10 p-4 text-sm text-success">{notice}</p>}
    {open && <form aria-label="Thêm đối thủ" className="space-y-4 rounded-xl border border-primary/30 bg-card p-5" onSubmit={save}><h2 className="font-semibold">Thêm thương hiệu hoặc domain</h2><label>Tên thương hiệu hoặc domain<input required minLength={2} maxLength={160} className="mt-2 block w-full rounded-lg border border-border bg-background p-3" value={keyword} onChange={e => setKeyword(e.target.value)} /></label><div className="flex gap-2"><Button disabled={busy}>Lưu đối thủ</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>Hủy</Button></div></form>}
    {editing && <CompetitorResearchForm key={editing.id} item={editing} onSave={saveResearch} onCancel={() => setEditing(null)} />}
    <article className="space-y-4"><header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Đối thủ đang theo dõi</h2><input aria-label="Lọc đối thủ trên trang hiện tại" placeholder="Tìm trên trang rồi nhấn Enter…" className="max-w-full rounded-lg border border-border bg-card px-3 py-2 text-sm sm:w-64!" value={searchInput} onChange={e => setSearchInput(e.target.value)} onKeyDown={onSearchKeyDown} /></header>
      {query.loading && <p role="status">Đang tải danh sách…</p>}
      <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map(item => <section key={item.id} className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-5"><header className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-info/10 text-info"><Building2 size={21} /></span><div className="min-w-0"><h3 className="break-words font-semibold">{item.keyword}</h3><p className="mt-1 text-xs text-muted-foreground">{item.research ? `Thu thập ${item.research.observedOn} · thủ công` : 'Chưa có hồ sơ nghiên cứu có nguồn'}</p></div></header>
        {item.research ? <><p className="text-xs text-info">{item.research.market}</p><p className="text-sm leading-6 text-muted-foreground">{item.research.positioning}</p><SourceLink url={item.research.website} label="Website chính thức" />
          {openedAt - Date.parse(`${item.research.observedOn}T00:00:00Z`) > 30 * 86400000 && <p className="text-xs text-warning">Hồ sơ quá 30 ngày; cần đối chiếu lại nguồn.</p>}
          {item.research.products.map((p, i) => <div key={i} className="space-y-2 rounded-lg border border-border bg-background p-3"><p className="text-xs font-semibold">{p.name}</p><p className="font-mono text-sm text-info">{price(p)}</p>{p.priceNote && <p className="text-xs text-muted-foreground">{p.priceNote}</p>}<SourceLink url={p.sourceUrl} label="Nguồn sản phẩm và giá" /></div>)}
          <details className="border-t border-border pt-3"><summary className="cursor-pointer text-sm text-primary">Xem {item.research.findings.length} quan sát có nguồn</summary><div className="mt-4 space-y-4">{item.research.findings.map((finding, i) => <div key={i} className="space-y-2"><h4 className="text-sm font-semibold">{finding.topic}</h4><p className="text-xs leading-6 text-muted-foreground">{finding.detail}</p><span className="block text-[10px] text-warning">{finding.basis === 'company_statement' ? 'Thương hiệu tự công bố; chưa kiểm chứng độc lập' : 'Thông tin quan sát trên trang tại ngày thu thập'}</span><SourceLink url={finding.sourceUrl} /></div>)}</div></details></> : <p className="text-sm leading-6 text-muted-foreground">{item.hasLegacySummary ? 'Bản tổng hợp cũ chưa có cấu trúc nguồn hợp lệ; cần bổ sung trước khi dùng để phân tích.' : 'Lưu tên chỉ tạo danh sách theo dõi. Hãy thêm thị trường, sản phẩm và nguồn công khai.'}</p>}
        <Button size="sm" variant="outline" onClick={() => { setEditing(item); setNotice('') }}>{item.research ? 'Cập nhật hồ sơ' : 'Bổ sung nghiên cứu'}</Button>
      </section>)}</div>
      {!query.loading && !query.error && !items.length && <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{search ? 'Không có đối thủ khớp bộ lọc trên trang này.' : 'Chưa theo dõi đối thủ nào.'}</p>}
      <footer className="flex items-center justify-end gap-3"><span className="text-xs text-muted-foreground">Trang {offset / 20 + 1} · {items.length} hiển thị</span><Button size="sm" variant="outline" disabled={!offset || query.loading} onClick={() => setOffset(n => n - 20)}>Trước</Button><Button size="sm" variant="outline" disabled={!query.data?.hasMore || query.loading} onClick={() => setOffset(n => n + 20)}>Sau</Button></footer>
    </article>
    <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(280px,2fr)]"><article className="min-w-0 space-y-4 rounded-xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">Đối chiếu hồ sơ công khai</h2><p className="text-xs text-muted-foreground">Giá của sản phẩm mẫu, không phải giá trung bình. Không so sánh trực tiếp VND với USD hoặc suy ra thị phần.</p><div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead><tr>{['Thương hiệu', 'Thị trường', 'Sản phẩm mẫu / giá', 'Thu thập'].map(h => <th key={h} className="border-b border-border p-3">{h}</th>)}</tr></thead><tbody>{researched.map(item => <tr key={item.id}><td className="border-b border-border p-3 font-semibold">{item.keyword}</td><td className="border-b border-border p-3">{item.research.market}</td><td className="border-b border-border p-3">{item.research.products[0] ? <><p>{item.research.products[0].name}</p><p className="mt-1 text-info">{price(item.research.products[0])}</p></> : 'Chưa có sản phẩm mẫu'}</td><td className="border-b border-border p-3">{item.research.observedOn}</td></tr>)}</tbody></table></div>{!researched.length && <p className="text-sm text-muted-foreground">Bổ sung hồ sơ có nguồn để đối chiếu.</p>}<p className="rounded-lg border border-warning/20 bg-warning/10 p-3 text-xs leading-5 text-warning">{query.data?.analysisMessage || 'Chưa có dữ liệu quảng cáo, thị phần hoặc doanh thu riêng của đối thủ.'}</p></article>
      <aside className="space-y-4 rounded-xl border border-border bg-card p-5"><h2 className="flex items-center gap-2 text-lg font-semibold"><Lightbulb size={19} />Gợi ý nghiên cứu cho GreenStep</h2><p className="text-xs text-muted-foreground">Nhận định thủ công từ nguồn đã ghi, cần thử nghiệm trước khi ra quyết định. Không phải dự báo AI.</p>{researched.flatMap(item => item.research.opportunities.map((op, i) => <section className="space-y-3 rounded-lg bg-background p-4" key={`${item.id}:${i}`}><h3 className="text-xs font-semibold text-info">Từ quan sát {item.keyword}</h3><p className="text-sm leading-6">{op.detail}</p>{op.sourceUrls.map(url => <div key={url}><SourceLink url={url} /></div>)}</section>))}{!researched.some(item => item.research.opportunities.length) && <p className="text-sm text-muted-foreground">Chưa có nhận định có nguồn được lưu. Không tự suy ra cơ hội từ tên thương hiệu.</p>}</aside></div>
    <CompetitorVectorIntelligencePanel />
  </section>
}
export default function LiveManagerCompetitors(props) {
  return <LiveCompetitorsBody key={props.workspaceId} {...props} />
}
