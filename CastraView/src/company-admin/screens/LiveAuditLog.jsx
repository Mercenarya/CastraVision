import { useCallback, useState, useMemo } from 'react'
import PropTypes from 'prop-types'
import {
  Download,
  RefreshCw,
  X,
  Shield,
  Lock,
  Layers,
  Clock,
  UserCheck,
  Search,
  Filter,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { listAudit } from '../../services/marketingManager'
import { downloadCsv } from '../../services/leaderWorkflow'
import { useManagerQuery } from '../../hooks/useManagerQuery'

export default function LiveAuditLog({ workspaceId }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const quickFilters = useMemo(
    () => [
      { key: '', label: isVi ? 'Tất cả hành động' : 'All Actions' },
      { key: 'proposal', label: isVi ? 'Đề xuất (FR04)' : 'Proposals (FR04)' },
      { key: 'member', label: isVi ? 'Thành viên' : 'Membership' },
      { key: 'role', label: isVi ? 'Đổi vai trò' : 'Role Changes' },
      { key: 'budget', label: isVi ? 'Phân bổ ngân sách' : 'Budget Allocations' },
    ],
    [isVi]
  )

  const [filters, setFilters] = useState({ action: '', entity: '', from: '', to: '' })
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const load = useCallback(
    (signal) => listAudit(workspaceId, { ...filters, offset, limit: 15 }, signal),
    [workspaceId, filters, offset]
  )
  const result = useManagerQuery(JSON.stringify([workspaceId, filters, offset]), load)

  const items = useMemo(() => result.data?.items || [], [result.data?.items])
  const total = result.data?.total || 0

  // Derive stats
  const stats = useMemo(() => {
    const uniqueActors = new Set(items.map((i) => i.actor_id).filter(Boolean)).size
    const latestEvent = items[0]?.created_at
      ? new Date(items[0].created_at).toLocaleTimeString(isVi ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit' })
      : (isVi ? 'Chưa có' : 'None')
    return {
      total,
      recent: items.length,
      latest: latestEvent,
      actors: Math.max(1, uniqueActors),
    }
  }, [items, total, isVi])

  function changeFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setOffset(0)
    setSelected(null)
  }

  async function exportLogs() {
    setExporting(true)
    setExportError('')
    try {
      const rows = []
      for (let cursor = 0; ; cursor += 500) {
        const batch = await listAudit(workspaceId, { ...filters, offset: cursor, limit: 500 })
        if (batch.total > 10000) {
          throw new Error(
            isVi
              ? 'Bộ lọc khớp hơn 10.000 sự kiện. Vui lòng thu hẹp khoảng thời gian trước khi xuất.'
              : 'Filter matches over 10,000 events. Please narrow the date range before exporting.'
          )
        }
        rows.push(...batch.items)
        if (rows.length >= batch.total || !batch.items.length) break
      }
      downloadCsv(
        'audit-log.csv',
        [
          isVi ? 'Mã ID' : 'ID',
          isVi ? 'Thời gian (UTC)' : 'UTC Timestamp',
          isVi ? 'Hành động' : 'Action',
          isVi ? 'Bảng thực thể' : 'Entity Table',
          isVi ? 'Mã thực thể' : 'Entity ID',
          isVi ? 'Mã người thực hiện' : 'Actor ID',
        ],
        rows.map((row) => [
          row.id,
          row.created_at,
          row.action,
          row.entity_type,
          row.entity_id,
          row.actor_id,
        ])
      )
    } catch (error) {
      setExportError(error.message)
    } finally {
      setExporting(false)
    }
  }

  function getActionBadge(actionName = '') {
    const act = actionName.toLowerCase()
    if (act.includes('approve') || act.includes('create') || act.includes('invite')) {
      return {
        dot: 'bg-emerald-400',
        badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
      }
    }
    if (act.includes('reject') || act.includes('remove') || act.includes('delete')) {
      return {
        dot: 'bg-rose-400',
        badge: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
      }
    }
    if (act.includes('update') || act.includes('change') || act.includes('edit')) {
      return {
        dot: 'bg-amber-400',
        badge: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
      }
    }
    return {
      dot: 'bg-indigo-400',
      badge: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
    }
  }

  const hasFilters = Boolean(filters.action || filters.entity || filters.from || filters.to)

  return (
    <div className="space-y-6 p-6 text-[#dfe2f1]">
      {/* ── 1. HEADER ── */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa2be]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>{isVi ? 'FR11 Nhật ký Kiểm toán Workspace' : 'FR11 Workspace Audit Log'}</span>
            <span>•</span>
            <span>{isVi ? 'Nhật ký Hoạt động Quản trị' : 'Governance Audit Trail'}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            {isVi ? 'Nhật ký Kiểm toán Hệ thống' : 'Workspace Audit Log'}
          </h1>
          <p className="mt-1 text-sm text-[#9aa2be]">
            {isVi
              ? 'Bản ghi bất biến, được kiểm tra chống sửa đổi cho các hoạt động quản trị thành viên, đề xuất và ngân sách.'
              : 'Tamper-evident, cryptographically recorded governance events across members, proposals, and policies.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exporting || result.loading || !!result.error}
            onClick={exportLogs}
            className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            <Download className="mr-1.5 h-4 w-4 text-[#9aa2be]" />
            <span>{exporting ? (isVi ? 'Đang xuất…' : 'Exporting…') : (isVi ? 'Xuất CSV' : 'Export CSV')}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={result.reload}
            disabled={result.loading}
            className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            <RefreshCw className={`mr-1.5 h-4 w-4 text-[#9aa2be] ${result.loading ? 'animate-spin' : ''}`} />
            <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
          </Button>
        </div>
      </div>

      {/* ── 2. ERROR NOTICES ── */}
      {(result.error || exportError) && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400">
          {result.error || exportError}
        </div>
      )}

      {/* ── 3. 4 KPI SUMMARY CARDS ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* TOTAL EVENTS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Tổng sự kiện ghi nhận' : 'Total Logged Events'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{stats.total}</div>
          <div className="mt-1 text-xs text-[#9aa2be]">
            {isVi ? 'Bản ghi bất biến trên sổ cái' : 'Immutable ledger events'}
          </div>
        </div>

        {/* RECENT EVENTS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Sự kiện trang hiện tại' : 'Visible Events'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{stats.recent}</div>
          <div className="mt-1 text-xs text-emerald-400/80">
            {isVi ? 'Sự kiện thuộc trang hiện tại' : 'Current page events'}
          </div>
        </div>

        {/* LATEST EVENT */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Sự kiện gần nhất' : 'Latest Event'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">{stats.latest}</div>
          <div className="mt-1 text-xs text-amber-400/80">
            {isVi ? 'Hoạt động được ghi mới nhất' : 'Most recent activity'}
          </div>
        </div>

        {/* ACTIVE OPERATORS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Tác tử hoạt động' : 'Active Operators'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-400">{stats.actors}</div>
          <div className="mt-1 text-xs text-indigo-400/80">
            {isVi ? 'Tài khoản đã xác thực thao tác' : 'Authenticated actors'}
          </div>
        </div>
      </div>

      {/* ── 4. FILTER BAR ── */}
      <div className="space-y-3 rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
        {/* Quick Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {quickFilters.map((qf) => (
            <button
              key={qf.key}
              type="button"
              onClick={() => changeFilter('action', qf.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filters.action === qf.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-[#2b3245] bg-[#121622] text-[#9aa2be] hover:text-white'
              }`}
            >
              {qf.label}
            </button>
          ))}
        </div>

        {/* Filter Inputs Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa2be]" />
            <input
              type="text"
              placeholder={isVi ? 'Tìm từ khóa hành động…' : 'Search action keyword...'}
              className="w-full rounded-lg border border-[#2b3245] bg-[#121622] py-1.5 pl-9 pr-3 text-xs text-white placeholder-[#68708c] focus:border-indigo-500 focus:outline-none"
              value={filters.action}
              onChange={(e) => changeFilter('action', e.target.value)}
            />
          </div>

          <div>
            <input
              type="text"
              placeholder={isVi ? 'Bảng thực thể (ví dụ: proposals)…' : 'Entity table (e.g. proposals)...'}
              className="w-full rounded-lg border border-[#2b3245] bg-[#121622] px-3 py-1.5 text-xs text-white placeholder-[#68708c] focus:border-indigo-500 focus:outline-none"
              value={filters.entity}
              onChange={(e) => changeFilter('entity', e.target.value)}
            />
          </div>

          <div>
            <input
              type="date"
              aria-label={isVi ? 'Từ ngày (UTC)' : 'From Date (UTC)'}
              className="w-full rounded-lg border border-[#2b3245] bg-[#121622] px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              value={filters.from}
              onChange={(e) => changeFilter('from', e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label={isVi ? 'Đến ngày (UTC)' : 'To Date (UTC)'}
              className="w-full rounded-lg border border-[#2b3245] bg-[#121622] px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => changeFilter('to', e.target.value)}
            />
            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilters({ action: '', entity: '', from: '', to: '' })
                  setOffset(0)
                }}
                className="shrink-0 text-xs text-[#9aa2be] hover:text-white"
              >
                {isVi ? 'Đặt lại' : 'Reset'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ── 5. AUDIT EVENT TABLE ── */}
      <div className="overflow-hidden rounded-xl border border-[#2b3245] bg-[#171b26]">
        {/* Card Header */}
        <div className="flex items-center justify-between border-b border-[#2b3245] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-white">
              {isVi ? 'Sổ cái Sự kiện Doanh nghiệp' : 'Workspace Event Ledger'}
            </h2>
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-400">
              {total} {isVi ? 'Đã ghi nhận' : 'Logged'}
            </span>
          </div>
          <div className="text-xs text-[#9aa2be]">
            {isVi
              ? `Trang ${Math.floor(offset / 15) + 1} / ${Math.max(1, Math.ceil(total / 15))}`
              : `Page ${Math.floor(offset / 15) + 1} of ${Math.max(1, Math.ceil(total / 15))}`}
          </div>
        </div>

        {/* Loading State */}
        {result.loading && (
          <div className="flex h-48 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          </div>
        )}

        {/* Empty State */}
        {!result.loading && !result.error && items.length === 0 && (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1e2330] text-[#9aa2be]">
              <Filter className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-semibold text-white">
              {isVi ? 'Không tìm thấy sự kiện kiểm toán' : 'No audit events found'}
            </h3>
            <p className="mt-1 text-sm text-[#9aa2be]">
              {hasFilters
                ? (isVi
                    ? 'Hãy thử điều chỉnh bộ lọc tìm kiếm hoặc khoảng thời gian.'
                    : 'Try adjusting your search filters or date range.')
                : (isVi
                    ? 'Hiện tại chưa có sự kiện kiểm toán nào được ghi nhận trong không gian làm việc này.'
                    : 'There are currently no recorded audit events in this workspace.')}
            </p>
          </div>
        )}

        {/* Table Content */}
        {!result.loading && !result.error && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#2b3245] bg-[#121622] uppercase tracking-wider text-[#9aa2be]">
                <tr>
                  <th className="px-5 py-3">{isVi ? 'Thời gian (UTC)' : 'Timestamp (UTC)'}</th>
                  <th className="px-4 py-3">{isVi ? 'Hành động & Loại sự kiện' : 'Action & Event Type'}</th>
                  <th className="px-4 py-3">{isVi ? 'Thực thể đích' : 'Target Entity'}</th>
                  <th className="px-4 py-3">{isVi ? 'Người thực hiện / Tác tử' : 'Actor / Operator'}</th>
                  <th className="px-5 py-3 text-right">{isVi ? 'Chi tiết' : 'Details'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2b3245]">
                {items.map((log) => {
                  const badge = getActionBadge(log.action)
                  return (
                    <tr key={log.id} className="group hover:bg-[#1e2330]/60 transition-colors">
                      {/* Timestamp */}
                      <td className="px-5 py-3.5 font-mono text-[#9aa2be] whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString(isVi ? 'vi-VN' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${badge.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          <span>{log.action}</span>
                        </span>
                      </td>

                      {/* Entity */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-white">{log.entity_type || '—'}</span>
                          {log.entity_id && (
                            <span className="rounded bg-[#121622] px-1.5 py-0.5 font-mono text-[11px] text-[#9aa2be]">
                              #{log.entity_id.slice(0, 8)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actor */}
                      <td className="px-4 py-3.5 font-mono text-[#9aa2be] whitespace-nowrap">
                        {log.actor_id ? log.actor_id.slice(0, 8) + '…' : (isVi ? 'Tự động hóa hệ thống' : 'System Automation')}
                      </td>

                      {/* Action */}
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelected(log)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
                        >
                          <span>{isVi ? 'Kiểm tra' : 'Inspect'}</span>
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

        {/* Pagination */}
        {!result.loading && !result.error && total > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#2b3245] px-5 py-3 text-xs text-[#9aa2be] sm:flex-row">
            <div>
              {isVi ? (
                <>
                  Hiển thị <span className="font-semibold text-white">{offset + 1}</span> đến{' '}
                  <span className="font-semibold text-white">{Math.min(offset + 15, total)}</span> trong tổng số{' '}
                  <span className="font-semibold text-white">{total}</span> sự kiện
                </>
              ) : (
                <>
                  Showing <span className="font-semibold text-white">{offset + 1}</span> to{' '}
                  <span className="font-semibold text-white">{Math.min(offset + 15, total)}</span> of{' '}
                  <span className="font-semibold text-white">{total}</span> events
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!offset}
                onClick={() => setOffset((n) => Math.max(0, n - 15))}
                className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
              >
                <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                {isVi ? 'Trang trước' : 'Previous'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + 15 >= total}
                onClick={() => setOffset((n) => n + 15)}
                className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
              >
                {isVi ? 'Trang kế' : 'Next'}
                <ChevronRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ── 6. WORKSPACE BOUNDARY GUARANTEE FOOTER CARD ── */}
      <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-semibold text-white">
                {isVi ? 'Cam kết ranh giới bảo mật không gian làm việc' : 'Workspace Boundary Guarantee'}
              </h3>
              <p className="mt-0.5 text-xs text-[#9aa2be]">
                {isVi
                  ? 'Cơ chế cô lập đa người thuê (tenant isolation) đảm bảo dữ liệu kiểm toán không bao giờ vượt qua ranh giới tổ chức. Mọi bản ghi đều là sự kiện chỉ ghi thêm (append-only) được phân lập riêng cho workspace này.'
                  : 'Tenant isolation ensures audit records never cross organizational boundaries. Records are append-only events isolated to this workspace.'}
              </p>
            </div>
          </div>
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
            <Shield className="h-3.5 w-3.5" />
            <span>{isVi ? 'NHẬT KÝ WORKSPACE' : 'WORKSPACE LOG'}</span>
          </div>
        </div>
      </div>

      {/* ── 7. DETAILS MODAL ── */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl space-y-4 rounded-xl border border-[#2b3245] bg-[#171b26] p-6 text-[#dfe2f1] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2b3245] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
                  <ExternalLink className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    {isVi ? 'Chi tiết Bản ghi Kiểm toán' : 'Audit Event Record'}
                  </h2>
                  <p className="text-xs text-[#9aa2be]">ID: #{selected.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-[#9aa2be] hover:bg-[#1e2330] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-3">
                <span className="text-[#9aa2be] font-medium block mb-1">
                  {isVi ? 'HÀNH ĐỘNG SỰ KIỆN' : 'EVENT ACTION'}
                </span>
                <span className="text-sm font-bold text-white font-mono">{selected.action}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-3">
                  <span className="text-[#9aa2be] font-medium block mb-1">
                    {isVi ? 'LOẠI THỰC THỂ' : 'ENTITY TYPE'}
                  </span>
                  <span className="font-mono text-white">{selected.entity_type || '—'}</span>
                </div>
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-3">
                  <span className="text-[#9aa2be] font-medium block mb-1">
                    {isVi ? 'MÃ THỰC THỂ (ID)' : 'ENTITY ID'}
                  </span>
                  <span className="font-mono text-white">{selected.entity_id || '—'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-3">
                  <span className="text-[#9aa2be] font-medium block mb-1">
                    {isVi ? 'MÃ TÁC TỬ / NGƯỜI THỰC HIỆN' : 'ACTOR ID'}
                  </span>
                  <span className="font-mono text-white">
                    {selected.actor_id || (isVi ? 'Tự động hóa hệ thống' : 'System Automation')}
                  </span>
                </div>
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-3">
                  <span className="text-[#9aa2be] font-medium block mb-1">
                    {isVi ? 'DẤU THỜI GIAN (UTC)' : 'UTC TIMESTAMP'}
                  </span>
                  <span className="font-mono text-white">{selected.created_at}</span>
                </div>
              </div>

              {selected.payload && (
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-3">
                  <span className="text-[#9aa2be] font-medium block mb-1">
                    {isVi ? 'ẢNH CHỤP DỮ LIỆU (PAYLOAD)' : 'PAYLOAD SNAPSHOT'}
                  </span>
                  <pre className="max-h-40 overflow-y-auto text-[11px] font-mono text-indigo-300">
                    {JSON.stringify(selected.payload, null, 2)}
                  </pre>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-emerald-400">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  <span className="font-semibold">
                    {isVi ? 'Trạng thái bản ghi: Đang hoạt động' : 'Audit Record Status: Active'}
                  </span>
                </div>
                <span className="text-[11px]">
                  {isVi ? 'SỰ KIỆN ĐÃ GHI NHẬN' : 'RECORDED EVENT'}
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#2b3245]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelected(null)}
                className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
              >
                {isVi ? 'Đóng bản ghi' : 'Close Record'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

LiveAuditLog.propTypes = {
  workspaceId: PropTypes.string,
}
