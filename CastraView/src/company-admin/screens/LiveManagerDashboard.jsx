import { useState } from 'react'
import { Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MetaAdsHierarchyModal } from '@/components/campaigns/MetaAdsHierarchyModal'
import ManagerPerformanceOverview from './ManagerPerformanceOverview'

export default function LiveManagerDashboard({ query, membership, user, onNavigate, onInvite }) {
  const [showMetaModal, setShowMetaModal] = useState(false)
  const { data, loading, error, reload } = query
  return <section className="space-y-6">
    <ManagerPerformanceOverview workspaceName={membership.workspaceName} onNavigate={onNavigate} />
    <div className="flex flex-wrap justify-between gap-4">
      <div>
        <p className="text-info text-sm">QUẢN TRỊ DOANH NGHIỆP</p>
        <h2 className="text-xl font-semibold">Nhân sự & quản trị doanh nghiệp</h2>
        <p>{membership.workspaceName}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="gap-2 text-info border-info/40 hover:bg-info/10" onClick={() => setShowMetaModal(true)}>
          <Layers className="h-4 w-4" /> Phân cấp Meta Ads
        </Button>
        <Button onClick={onInvite}>Mời nhân sự</Button>
        <Button variant="outline" onClick={() => onNavigate('profile')}>Cài đặt doanh nghiệp</Button>
        <Button variant="outline" onClick={reload}>Làm mới</Button>
      </div>
    </div>
    {loading && <p role="status">Đang tải dữ liệu doanh nghiệp…</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {data && <>
      <div className="grid gap-4 md:grid-cols-4">{[
        ['Doanh nghiệp hiện tại', membership.workspaceName],
        ['Thành viên hiện có', data.admins + data.leaders + data.employees],
        ['Đề xuất đang chờ duyệt', data.pending],
        ['Sự kiện nhật ký 30 ngày UTC', data.recent.total],
      ].map(([label, value]) => <article key={label} className="rounded-xl border border-border bg-card p-5"><p className="text-muted-foreground text-sm">{label}</p><strong className="text-2xl">{value}</strong></article>)}</div>

      <article className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Tích hợp dữ liệu Meta Marketing API</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Phân cấp: Chiến dịch → Nhóm quảng cáo → Quảng cáo & Sản phẩm (kết nối Datasources/facebookAgent và .env).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button className="gap-2" onClick={() => onNavigate('meta-ads')}>
              Quản lý chiến dịch & QC
            </Button>
            <Button variant="outline" className="gap-2 text-info" onClick={() => setShowMetaModal(true)}>
              <Layers className="h-4 w-4" /> Mở phân cấp Meta Ads
            </Button>
          </div>
        </div>
      </article>

      <article className="rounded-xl border border-border bg-card p-5 space-y-3"><h2 className="text-xl font-semibold">Thành viên & phạm vi hoạt động</h2><p>{data.admins} Marketing Manager · {data.leaders} Leader · {data.employees} Employee</p><p>Người đang đăng nhập: {user.full_name || user.email}</p><p className="text-muted-foreground">Số thành viên là membership hiện có, không suy ra trạng thái online. Đề xuất chờ duyệt tính theo trạng thái pending hiện tại.</p><div className="flex gap-2"><Button onClick={() => onNavigate('members')}>Quản lý nhân sự</Button><Button onClick={() => onNavigate('approvals')}>Hàng đợi duyệt</Button></div></article>
      <article className="rounded-xl border border-border bg-card p-5 space-y-3"><h2 className="text-xl font-semibold">Nhật ký gần đây</h2>{data.recent.items.length ? data.recent.items.map(log => <p key={log.id}>{new Date(log.created_at).toLocaleString('vi-VN')} · {log.action} · {log.entity_type}</p>) : <p>Chưa có sự kiện trong khoảng thời gian này.</p>}<Button variant="outline" onClick={() => onNavigate('audit')}>Xem nhật ký</Button></article>
    </>}
    <MetaAdsHierarchyModal isOpen={showMetaModal} onClose={() => setShowMetaModal(false)} />
  </section>
}
