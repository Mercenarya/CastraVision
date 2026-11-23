import { useState, useMemo } from 'react'
import {
  Download,
  RefreshCw,
  Shield,
  Lock,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  DollarSign,
  Compass,
  PauseCircle,
  ChevronRight,
  ChevronLeft,
  Filter,
  Sparkles,
  Layers,
  ArrowRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { useWorkflowAction, useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import { downloadCsv, workflow } from '../../services/leaderWorkflow'

export default function LeaderApprovalQueue({
  mine = false,
  canExport = true,
  revision = 0,
  onSelect,
  tab,
  onSwitchTab,
}) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const kindConfig = useMemo(() => ({
    ad_content: { label: isVi ? 'Nội dung' : 'Content', icon: FileText, bg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' },
    budget_proposal: { label: isVi ? 'Ngân sách' : 'Budget', icon: DollarSign, bg: 'bg-violet-500/10 text-violet-400 border-violet-500/30' },
    strategy: { label: isVi ? 'Chiến lược' : 'Strategy', icon: Compass, bg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30' },
    pause_variant: { label: isVi ? 'Biến thể' : 'Variant', icon: PauseCircle, bg: 'bg-amber-500/10 text-amber-400 border-amber-500/30' },
  }), [isVi])

  const statusConfig = useMemo(() => ({
    pending: { label: isVi ? 'Chờ duyệt' : 'Pending Review', dot: 'bg-amber-400', badge: 'bg-amber-500/10 text-amber-300 border-amber-500/20' },
    approved: { label: isVi ? 'Đã duyệt' : 'Approved', dot: 'bg-emerald-400', badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' },
    rejected: { label: isVi ? 'Đã từ chối' : 'Rejected', dot: 'bg-rose-400', badge: 'bg-rose-500/10 text-rose-300 border-rose-500/20' },
    revision_requested: { label: isVi ? 'Yêu cầu sửa' : 'Revision Requested', dot: 'bg-amber-400', badge: 'bg-amber-500/10 text-amber-300 border-amber-500/20' },
    escalated: { label: isVi ? 'Đã chuyển tiếp' : 'Escalated', dot: 'bg-violet-400', badge: 'bg-violet-500/10 text-violet-300 border-violet-500/20' },
    draft: { label: isVi ? 'Bản nháp' : 'Draft', dot: 'bg-slate-400', badge: 'bg-slate-500/10 text-slate-300 border-slate-500/20' },
  }), [isVi])

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState('')
  const [page, setPage] = useState(0)

  const query = useWorkflowQuery(
    'proposals',
    { mine, search, status, kind, limit: 10, offset: page * 10 },
    revision
  )
  const exporter = useWorkflowAction()

  const items = useMemo(() => query.data?.items || [], [query.data?.items])
  const total = query.data?.total || 0

  // Derive stats for KPI cards
  const stats = useMemo(() => {
    let pending = 0
    let approved = 0
    let rejected = 0
    for (const item of items) {
      if (item.status === 'pending' || item.status === 'escalated') pending++
      else if (item.status === 'approved') approved++
      else if (item.status === 'rejected' || item.status === 'revision_requested') rejected++
    }
    return {
      total,
      pending,
      approved,
      rejected,
    }
  }, [items, total])

  async function exportRows() {
    await exporter.run(async () => {
      const rows = []
      for (let offset = 0; ; offset += 100) {
        const batch = await workflow('proposals', { mine, search, status, kind, limit: 100, offset })
        rows.push(...batch.items)
        if (rows.length >= batch.total || !batch.items.length) break
      }
      downloadCsv(
        isVi ? 'danh-sach-de-xuat.csv' : 'proposals.csv',
        isVi
          ? ['Mã ID', 'Tiêu đề', 'Loại', 'Trạng thái', 'Tác giả', 'Chiến dịch', 'Phiên bản']
          : ['ID', 'Title', 'Kind', 'Status', 'Author', 'Campaign', 'Version'],
        rows.map(p => [p.id, p.title, p.target_type, p.status, p.author_name, p.campaign_name, p.version])
      )
    })
  }

  function getInitials(name) {
    if (!name) return 'PR'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }

  const hasFilters = Boolean(search || status || kind)

  return (
    <div className="space-y-6 p-6 text-[#dfe2f1]">
      {/* Top Tag & Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa2be]">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            <span>{isVi ? 'FR04 Quản trị Phê duyệt có Con người' : 'FR04 Human-in-the-Loop Governance'}</span>
            <span>•</span>
            <span>{isVi ? 'Cửa kiểm soát Phê duyệt' : 'Stage Gate Approvals'}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            {mine
              ? (isVi ? 'Đề xuất Tôi đã Gửi' : 'My Submitted Proposals')
              : (isVi ? 'Hàng đợi Phê duyệt Đề xuất' : 'Proposal Approval Queue')}
          </h1>
          <p className="mt-1 text-sm text-[#9aa2be]">
            {isVi
              ? 'Xem xét, phê duyệt hoặc yêu cầu chỉnh sửa các đề xuất quảng cáo và tái phân bổ ngân sách do AI tạo trước khi kích hoạt.'
              : 'Review, approve, or request revisions on AI-generated ad proposals and budget reallocations before they go live.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {onSwitchTab && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onSwitchTab(tab === 'notifications' ? 'proposals' : 'notifications')}
              className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
            >
              {isVi ? 'Thông báo' : 'Notifications'}
            </Button>
          )}

          {canExport && (
            <Button
              variant="outline"
              size="sm"
              disabled={exporter.busy}
              onClick={exportRows}
              className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
            >
              <Download className="mr-1.5 h-4 w-4 text-[#9aa2be]" />
              {isVi ? 'Xuất danh sách' : 'Export Queue'}
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={query.reload}
            className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            <RefreshCw className="mr-1.5 h-4 w-4 text-[#9aa2be]" />
            {isVi ? 'Làm mới' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Access Policy Banner */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#2b3245] bg-[#171b26]/90 p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
            <Shield className="h-5 w-5" />
          </div>
          <p className="text-xs text-[#9aa2be] sm:text-sm">
            <span className="font-semibold text-white">
              {isVi ? 'Thực thi bởi Hệ thống Phân quyền RBAC:' : 'Enforced by RBAC Engine:'}
            </span>{' '}
            {isVi
              ? 'Chỉ người dùng có vai trò Quản trị viên Không gian (Workspace Admin) hoặc Trưởng phòng Marketing mới có thể phê duyệt đề xuất hoặc khởi tạo phân bổ ngân sách.'
              : 'Only users with the Workspace Admin or Marketing Manager role may approve proposals or initiate budget reallocations.'}
          </p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
          <Lock className="h-3 w-3" />
          <span>{isVi ? 'CHÍNH SÁCH ĐƯỢC THỰC THI' : 'POLICY ENFORCED'}</span>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* TOTAL IN QUEUE */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Tổng trong hàng đợi' : 'Total in Queue'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{stats.total}</div>
          <div className="mt-1 text-xs text-[#9aa2be]">
            {isVi ? 'Đề xuất không gian làm việc' : 'Active workspace proposals'}
          </div>
        </div>

        {/* PENDING REVIEW */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Chờ phê duyệt' : 'Pending Review'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">{stats.pending}</div>
          <div className="mt-1 text-xs text-amber-400/80">
            {isVi ? 'Cần bạn đưa ra quyết định' : 'Requires your decision'}
          </div>
        </div>

        {/* APPROVED */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Đã phê duyệt' : 'Approved'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{stats.approved}</div>
          <div className="mt-1 text-xs text-emerald-400/80">
            {isVi ? 'Sẵn sàng kích hoạt' : 'Ready for dispatch'}
          </div>
        </div>

        {/* REJECTED */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Từ chối / Cần sửa' : 'Rejected'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-400">{stats.rejected}</div>
          <div className="mt-1 text-xs text-rose-400/80">
            {isVi ? 'Yêu cầu chỉnh sửa lại' : 'Revision requested'}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="space-y-3 rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa2be]" />
            <input
              type="text"
              aria-label={isVi ? 'Tìm kiếm đề xuất' : 'Search proposals'}
              placeholder={isVi ? 'Tìm đề xuất theo tiêu đề, chiến dịch hoặc tác giả…' : 'Search proposals by title, campaign, or author...'}
              className="w-full rounded-lg border border-[#2b3245] bg-[#121622] py-2 pl-9 pr-3 text-sm text-white placeholder-[#68708c] focus:border-indigo-500 focus:outline-none"
              value={search}
              onChange={e => {
                setSearch(e.target.value)
                setPage(0)
              }}
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Kind Pills */}
            <div className="flex items-center rounded-lg border border-[#2b3245] bg-[#121622] p-0.5 text-xs">
              {[
                { key: '', label: isVi ? 'Tất cả loại' : 'All Types' },
                { key: 'ad_content', label: isVi ? 'Nội dung' : 'Content' },
                { key: 'budget_proposal', label: isVi ? 'Ngân sách' : 'Budget' },
                { key: 'strategy', label: isVi ? 'Chiến lược' : 'Strategy' },
              ].map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setKind(opt.key)
                    setPage(0)
                  }}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    kind === opt.key
                      ? 'bg-indigo-600 text-white'
                      : 'text-[#9aa2be] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Status Pills */}
            <div className="flex items-center rounded-lg border border-[#2b3245] bg-[#121622] p-0.5 text-xs">
              {[
                { key: '', label: isVi ? 'Tất cả trạng thái' : 'All Statuses' },
                { key: 'pending', label: isVi ? 'Chờ duyệt' : 'Pending' },
                { key: 'approved', label: isVi ? 'Đã duyệt' : 'Approved' },
                { key: 'rejected', label: isVi ? 'Từ chối' : 'Rejected' },
              ].map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setStatus(opt.key)
                    setPage(0)
                  }}
                  className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    status === opt.key
                      ? 'bg-indigo-600 text-white'
                      : 'text-[#9aa2be] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setKind('')
                  setStatus('')
                  setPage(0)
                }}
                className="text-xs text-[#9aa2be] hover:text-white"
              >
                {isVi ? 'Đặt lại' : 'Reset'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Proposals Table Card */}
      <div className="overflow-hidden rounded-xl border border-[#2b3245] bg-[#171b26]">
        {/* Card Header */}
        <div className="flex items-center justify-between border-b border-[#2b3245] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-white">{isVi ? 'Sổ cái Hàng đợi Đề xuất' : 'Proposals'}</h2>
            <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-xs font-semibold text-indigo-400">
              {stats.pending} {isVi ? 'Chờ duyệt' : 'Pending Review'}
            </span>
          </div>
          <div className="text-xs text-[#9aa2be]">
            {isVi
              ? `Trang ${page + 1} / ${Math.max(1, Math.ceil(total / 10))}`
              : `Page ${page + 1} of ${Math.max(1, Math.ceil(total / 10))}`}
          </div>
        </div>

        {/* Query Loading State */}
        {query.loading && (
          <div className="flex h-48 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          </div>
        )}

        {/* Query Error State */}
        {query.error && (
          <div className="p-6 text-center">
            <p className="text-sm text-rose-400">{query.error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={query.reload}
              className="mt-3 border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
            >
              {isVi ? 'Tải lại' : 'Retry Loading'}
            </Button>
          </div>
        )}

        {/* Empty State */}
        {!query.loading && !query.error && items.length === 0 && (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1e2330] text-[#9aa2be]">
              <Filter className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-semibold text-white">
              {isVi ? 'Không tìm thấy đề xuất nào' : 'No proposals found'}
            </h3>
            <p className="mt-1 text-sm text-[#9aa2be]">
              {hasFilters
                ? (isVi ? 'Hãy thử điều chỉnh tiêu chí tìm kiếm hoặc các tùy chọn bộ lọc.' : 'Try adjusting your search criteria or filter options.')
                : (isVi ? 'Hiện không có đề xuất nào trong hàng đợi của không gian làm việc này.' : 'There are currently no proposals in this workspace queue.')}
            </p>
            {hasFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setKind('')
                  setStatus('')
                  setPage(0)
                }}
                className="mt-4 border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
              >
                {isVi ? 'Xóa bộ lọc' : 'Clear Filters'}
              </Button>
            )}
          </div>
        )}

        {/* Data Table */}
        {!query.loading && !query.error && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#2b3245] bg-[#121622] text-xs uppercase tracking-wider text-[#9aa2be]">
                <tr>
                  <th className="px-5 py-3">{isVi ? 'Chi tiết Đề xuất' : 'Proposal Details'}</th>
                  <th className="px-4 py-3">{isVi ? 'Loại' : 'Type'}</th>
                  <th className="px-4 py-3">{isVi ? 'Chiến dịch' : 'Campaign'}</th>
                  <th className="px-4 py-3">{isVi ? 'Tác giả' : 'Author'}</th>
                  <th className="px-4 py-3">{isVi ? 'Trạng thái' : 'Status'}</th>
                  <th className="px-5 py-3 text-right">{isVi ? 'Thao tác' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2b3245]">
                {items.map(p => {
                  const kindMeta = kindConfig[p.target_type] || {
                    label: p.target_type,
                    icon: FileText,
                    bg: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
                  }
                  const KindIcon = kindMeta.icon
                  const statusMeta = statusConfig[p.status] || {
                    label: p.status,
                    dot: 'bg-slate-400',
                    badge: 'bg-slate-500/10 text-slate-300 border-slate-500/20',
                  }
                  const code = `PRP-${p.id.slice(0, 8).toUpperCase()}`
                  const initials = getInitials(p.author_name)
                  const dateStr = p.created_at
                    ? new Date(p.created_at).toLocaleDateString(isVi ? 'vi-VN' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—'

                  return (
                    <tr
                      key={p.id}
                      className="group transition-colors hover:bg-[#1e2330]/60"
                    >
                      {/* Details */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 text-xs font-bold text-indigo-300 ring-1 ring-indigo-500/30">
                            {initials}
                          </div>
                          <div>
                            <div className="font-medium text-white group-hover:text-indigo-300 transition-colors">
                              {p.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#9aa2be]">
                              <span className="font-mono text-[#a5b4fc]">{code}</span>
                              <span>•</span>
                              <span>v{p.version}</span>
                              <span>•</span>
                              <span>{dateStr}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Kind */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${kindMeta.bg}`}
                        >
                          <KindIcon className="h-3 w-3" />
                          <span>{kindMeta.label}</span>
                        </span>
                      </td>

                      {/* Campaign */}
                      <td className="px-4 py-4 text-xs text-[#dfe2f1] whitespace-nowrap">
                        <span className="font-medium text-white">{p.campaign_name || (isVi ? 'Chiến dịch Chung' : 'General Campaign')}</span>
                      </td>

                      {/* Author */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-xs">
                          <div className="font-medium text-white">{p.author_name || (isVi ? 'Người vận hành Hệ thống' : 'System Operator')}</div>
                          <div className="text-[#9aa2be]">{isVi ? 'Thành viên Không gian' : 'Workspace Member'}</div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${statusMeta.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>

                      {/* Action */}
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelect(p.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 focus:outline-none"
                        >
                          <span>{isVi ? 'Xem xét' : 'Review'}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!query.loading && !query.error && total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#2b3245] px-5 py-3 text-xs text-[#9aa2be] sm:flex-row">
            <div>
              {isVi ? (
                <>
                  Hiển thị <span className="font-semibold text-white">{page * 10 + 1}</span> đến{' '}
                  <span className="font-semibold text-white">{Math.min((page + 1) * 10, total)}</span> trong tổng số{' '}
                  <span className="font-semibold text-white">{total}</span> đề xuất
                </>
              ) : (
                <>
                  Showing <span className="font-semibold text-white">{page * 10 + 1}</span> to{' '}
                  <span className="font-semibold text-white">{Math.min((page + 1) * 10, total)}</span> of{' '}
                  <span className="font-semibold text-white">{total}</span> proposals
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage(p => Math.max(0, p - 1))}
                className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
              >
                <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                {isVi ? 'Trước' : 'Previous'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={(page + 1) * 10 >= total}
                onClick={() => setPage(p => p + 1)}
                className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
              >
                {isVi ? 'Kế tiếp' : 'Next'}
                <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Safeguard & Audit Trail Footer Cards (2 columns) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Human-in-the-Loop Safeguards */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Shield className="h-4 w-4" />
            </div>
            <h3 className="font-semibold text-white">
              {isVi ? 'Cơ chế An toàn Kiểm soát Con người (FR04)' : 'Human-in-the-Loop Safeguards (FR04)'}
            </h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs text-[#9aa2be]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong className="text-white">
                  {isVi ? 'Ngăn chặn Xuất bản Tự động:' : 'Autonomous Publishing Blocked:'}
                </strong>{' '}
                {isVi
                  ? 'Các biến thể quảng cáo và nội dung do AI tạo sẽ không bao giờ được kích hoạt nếu không có sự phê duyệt trực tiếp của con người.'
                  : 'AI ad variants and copy proposals will never deploy live without explicit human sign-off.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong className="text-white">
                  {isVi ? 'Hạn mức Điều chỉnh Ngân sách:' : 'Budget Delta Guardrails:'}
                </strong>{' '}
                {isVi
                  ? 'Các khoản tái phân bổ vượt quá 20% yêu cầu phê duyệt hai lớp (dual-control) bởi Quản trị viên Không gian.'
                  : 'Reallocations exceeding 20% require dual-control approval by a Workspace Admin.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong className="text-white">
                  {isVi ? 'Khóa Phiên bản Lạc quan:' : 'Optimistic Version Locking:'}
                </strong>{' '}
                {isVi
                  ? 'Tất cả thay đổi trạng thái đều xác thực hash phiên bản kỳ vọng để tránh ghi đè đồng thời.'
                  : 'All state changes verify expected version hash to prevent concurrent overwrites.'}
              </span>
            </li>
          </ul>
        </div>

        {/* Workspace Audit Trail */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <h3 className="font-semibold text-white">
              {isVi ? 'Nhật ký Truy vết Không gian làm việc (FR11)' : 'Workspace Audit Trail (FR11)'}
            </h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs text-[#9aa2be]">
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>
                <strong className="text-white">
                  {isVi ? 'Khả năng Truy vết Mật mã học:' : 'Cryptographic Traceability:'}
                </strong>{' '}
                {isVi
                  ? 'Mỗi lượt phê duyệt, từ chối và chỉnh sửa đều ghi lại một sự kiện kiểm toán bất biến trong cơ sở dữ liệu.'
                  : 'Every approval, rejection, and edit creates an immutable audit event in the database.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>
                <strong className="text-white">
                  {isVi ? 'Trách nhiệm Giải trình Người thao tác:' : 'Actor Accountability:'}
                </strong>{' '}
                {isVi
                  ? 'Bản ghi ghi nhận danh tính người đánh giá, dấu thời gian, lý do quyết định và phiên bản mục tiêu.'
                  : 'Logged records capture reviewer identity, timestamp, decision rationale, and target version.'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>
                <strong className="text-white">
                  {isVi ? 'Bảo mật Phân lập Đa người thuê:' : 'Tenant-Isolated Security:'}
                </strong>{' '}
                {isVi
                  ? 'Nhật ký kiểm toán được phân đoạn nghiêm ngặt theo từng không gian làm việc và không thể xuất vượt ranh giới người thuê.'
                  : 'Audit logs are strictly segmented per workspace and non-exportable across tenant boundaries.'}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}

