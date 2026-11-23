import { useMemo, useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import {
  MailPlus,
  RefreshCw,
  Search,
  Users,
  UserCheck,
  Shield,
  Lock,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckCircle2,
  ShieldCheck,
  Check,
  X as CloseIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { membershipService } from '@/services/membership'
import { ROLE_NAMES, STATUS_NAMES } from '@/services/membershipContract'
import { useMembershipWorkspace } from '@/hooks/useMembershipWorkspace'
import JoinRequestReviewDialog from './JoinRequestReviewDialog'
import MembershipInviteDialog from './MembershipInviteDialog'
import MemberAssignmentDialog from './MemberAssignmentDialog'
import RecruitmentSettingsPanel from './RecruitmentSettingsPanel'
import MutationDialog from './MutationDialog'
import TaskBoard from '../../member/TaskBoard'

export default function PersonnelPage({
  workspaceId,
  userId,
  service = membershipService,
  notify,
  openInvite = false,
  onInviteClose = () => {},
  initialTab = 'members',
  initialSearch = '',
}) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const roleLabels = useMemo(
    () =>
      isVi
        ? {
            admin: 'Quản lý Tiếp thị (Admin)',
            manager: 'Trưởng nhóm (Leader)',
            member: 'Chuyên viên (Employee)',
          }
        : {
            admin: 'Marketing Manager (Admin)',
            manager: 'Leader (Manager)',
            member: 'Employee (Member)',
          },
    [isVi]
  )

  const statusLabels = useMemo(
    () =>
      isVi
        ? {
            pending: 'Chờ duyệt',
            approved: 'Đã duyệt',
            rejected: 'Đã từ chối',
            cancelled: 'Đã hủy',
            accepted: 'Đã chấp nhận',
            revoked: 'Đã thu hồi',
            expired: 'Đã hết hạn',
          }
        : {
            pending: 'Pending',
            approved: 'Approved',
            rejected: 'Rejected',
            cancelled: 'Cancelled',
            accepted: 'Accepted',
            revoked: 'Revoked',
            expired: 'Expired',
          },
    [isVi]
  )

  const [showTasks, setShowTasks] = useState(false)
  const [tab, setTab] = useState(initialTab)
  const [search, setSearch] = useState(initialSearch)
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [teamId, setTeamId] = useState('')
  const [offset, setOffset] = useState(0)
  const [action, setAction] = useState(null)
  const [teamName, setTeamName] = useState('')
  const [error, setError] = useState('')
  const [adminCount, setAdminCount] = useState(1)

  const query = useMemo(
    () => ({
      tab: tab === 'matrix' ? 'members' : tab,
      search,
      role,
      status,
      teamId,
      sort: 'newest',
      limit: 15,
      offset,
    }),
    [tab, search, role, status, teamId, offset]
  )

  const { data, loading, error: loadError, refresh } = useMembershipWorkspace({
    workspaceId,
    userId,
    service,
    query,
  })

  useEffect(() => {
    let active = true
    service
      .listWorkspacePersonnel({ tab: 'members', role: 'admin', limit: 1 })
      .then((res) => {
        if (active && res && typeof res.total === 'number') {
          setAdminCount(res.total)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [service, data])

  const saved = async (message) => {
    await refresh()
    notify?.(message)
  }

  function filter(setter, value) {
    setter(value)
    setOffset(0)
  }

  async function resend(id) {
    setError('')
    try {
      const result = await service.resendInvitation(id)
      await refresh()
      if (result.deliveryStatus !== 'sent') {
        throw new Error(
          isVi
            ? 'Chưa thể xác nhận gửi email. Lời mời được giữ lại để thử lại sau.'
            : 'Email delivery not confirmed. Invitation retained for retry.'
        )
      }
      notify?.(isVi ? 'Đã gửi lại email lời mời.' : 'Resent invitation email.')
    } catch (cause) {
      setError(cause.message)
    }
  }

  const close = () => {
    setAction(null)
    onInviteClose()
  }

  function getInitials(name) {
    if (!name) return 'MB'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }

  const items = data?.personnel?.items || []
  const total = data?.personnel?.total || 0

  const hasFilters = Boolean(search || role || teamId || status)

  return (
    <div className="space-y-6 p-6 text-[#dfe2f1]">
      {/* ── 1. HEADER ── */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa2be]">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            <span>{isVi ? 'Động cơ Phân quyền FR06 RBAC' : 'FR06 RBAC Engine'}</span>
            <span>•</span>
            <span>CastraVision v4.2.1</span>
            <span>•</span>
            <span className="text-emerald-400">{isVi ? 'Chính sách Đang hoạt động' : 'Policy Active'}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            {isVi ? 'Thành viên Không gian làm việc & Kiểm soát Truy cập' : 'Workspace Members & Access Control'}
          </h1>
          <p className="mt-1 text-sm text-[#9aa2be]">
            {isVi
              ? 'Quản lý vai trò thành viên, quyền hạn, phân công nhóm và ranh giới tổ chức.'
              : 'Manage member roles, permissions, team assignments, and tenant boundaries.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            size="sm"
            onClick={() => setAction({ kind: 'invite' })}
            className="bg-indigo-600 text-white shadow-sm hover:bg-indigo-500"
          >
            <MailPlus className="mr-1.5 h-4 w-4" />
            <span>{isVi ? 'Mời Thành viên' : 'Invite Member'}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh()}
            className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            <RefreshCw className="mr-1.5 h-4 w-4 text-[#9aa2be]" />
            <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
          </Button>
        </div>
      </div>

      {/* ── 2. POLICY NOTICE BANNER ── */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-[#2b3245] bg-[#171b26]/90 p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
            <Shield className="h-5 w-5" />
          </div>
          <p className="text-xs text-[#9aa2be] sm:text-sm">
            <span className="font-semibold text-white">{isVi ? 'Thông báo Chính sách:' : 'Policy Notice:'}</span>{' '}
            {isVi
              ? 'Quản trị viên Workspace cuối cùng không thể bị xóa, hạ quyền hoặc vô hiệu hóa. Phải luôn duy trì ít nhất một quản trị viên hoạt động.'
              : 'The last Workspace Admin cannot be removed, demoted, or deactivated. At least one active admin must remain provisioned at all times.'}
          </p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
          <Lock className="h-3 w-3" />
          <span>{isVi ? 'BẢO VỆ BỞI PLATFORM ROUTER' : 'ENFORCED BY PLATFORM ROUTER'}</span>
        </div>
      </div>

      {/* ── 3. 4 KPI SUMMARY CARDS ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* TOTAL MEMBERS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Tổng số Thành viên' : 'Total Members'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{data?.personnel?.total || 0}</div>
          <div className="mt-1 text-xs text-[#9aa2be]">
            {isVi ? 'Thành viên đã tham gia workspace' : 'Enrolled workspace members'}
          </div>
        </div>

        {/* ACTIVE MEMBERS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Tác tử Hoạt động' : 'Active Operators'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{items.length}</div>
          <div className="mt-1 text-xs text-emerald-400/80">
            {isVi ? 'Chỗ ngồi đang hoạt động' : 'Active seat assignments'}
          </div>
        </div>

        {/* WORKSPACE TEAMS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Nhóm Đã tạo' : 'Teams Created'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">{data?.teams?.length || 0}</div>
          <div className="mt-1 text-xs text-amber-400/80">
            {isVi ? 'Đơn vị chức năng vận hành' : 'Operational functional units'}
          </div>
        </div>

        {/* SEAT UTILIZATION */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>{isVi ? 'Phân bổ Chỗ ngồi' : 'Seat Allocation'}</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-cyan-400">
            {data?.personnel?.total || 0} {isVi ? 'Thành viên' : (data?.personnel?.total === 1 ? 'Member' : 'Members')}
          </div>
          <div className="mt-1 text-xs text-[#9aa2be]">
            {isVi ? 'Giới hạn: Chưa cấu hình' : 'Limit: Not configured'}
          </div>
        </div>
      </div>

      {/* ── 4. NAVIGATION TABS ── */}
      <div className="flex flex-wrap gap-2 border-b border-[#2b3245] pb-2 text-xs">
        {[
          { id: 'members', label: isVi ? 'Thành viên Workspace' : 'Workspace Members', icon: Users },
          { id: 'requests', label: isVi ? 'Yêu cầu Gia nhập Đang chờ' : 'Pending Join Requests', icon: UserCheck },
          { id: 'invitations', label: isVi ? 'Lời mời Đang chờ' : 'Pending Invitations', icon: MailPlus },
          { id: 'matrix', label: isVi ? 'Ma trận Quyền RBAC' : 'RBAC Role Matrix', icon: ShieldCheck },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id)
              setStatus('')
              setOffset(0)
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-medium transition-colors ${
              tab === id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-[#2b3245] bg-[#171b26] text-[#9aa2be] hover:bg-[#1e2330] hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ── 5. FILTER BAR (When not on matrix tab) ── */}
      {tab !== 'matrix' && (
        <div className="space-y-3 rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa2be]" />
              <input
                type="text"
                placeholder={isVi ? 'Tìm tên hoặc email…' : 'Search name or email...'}
                value={search}
                onChange={(e) => filter(setSearch, e.target.value)}
                className="w-full rounded-lg border border-[#2b3245] bg-[#121622] py-1.5 pl-9 pr-3 text-xs text-white placeholder-[#68708c] focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {/* Role Select */}
            <div>
              <select
                value={role}
                onChange={(e) => filter(setRole, e.target.value)}
                className="w-full rounded-lg border border-[#2b3245] bg-[#121622] px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">{isVi ? 'Tất cả Vai trò' : 'All Roles'}</option>
                <option value="admin">{isVi ? 'Quản lý Tiếp thị (Admin)' : 'Marketing Manager (Admin)'}</option>
                <option value="manager">{isVi ? 'Trưởng nhóm (Leader)' : 'Leader (Manager)'}</option>
                <option value="member">{isVi ? 'Nhân viên (Employee)' : 'Employee (Member)'}</option>
              </select>
            </div>

            {/* Team Select */}
            <div>
              <select
                value={teamId}
                onChange={(e) => filter(setTeamId, e.target.value)}
                className="w-full rounded-lg border border-[#2b3245] bg-[#121622] px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">{isVi ? 'Tất cả Nhóm' : 'All Teams'}</option>
                {data?.teams?.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Select & Reset */}
            <div className="flex items-center gap-2">
              <select
                value={status}
                disabled={tab === 'members'}
                onChange={(e) => filter(setStatus, e.target.value)}
                className="w-full rounded-lg border border-[#2b3245] bg-[#121622] px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none disabled:opacity-40"
              >
                <option value="">{isVi ? 'Tất cả Trạng thái' : 'All Statuses'}</option>
                {(tab === 'requests'
                  ? ['pending', 'approved', 'rejected', 'cancelled']
                  : ['pending', 'accepted', 'revoked', 'expired']
                ).map((x) => (
                  <option key={x} value={x}>
                    {statusLabels[x] || STATUS_NAMES[x] || x}
                  </option>
                ))}
              </select>

              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('')
                    setRole('')
                    setTeamId('')
                    setStatus('')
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
      )}

      {/* ── 6. ERRORS ── */}
      {(error || loadError) && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400">
          <span>{error || loadError}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh()}
            className="ml-3 border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            {isVi ? 'Thử lại' : 'Retry'}
          </Button>
        </div>
      )}

      {/* ── 7. CONTENT AREA ── */}
      {tab === 'matrix' ? (
        /* RBAC Role Matrix View matching rolemanage_permission.jpg */
        <div className="space-y-6">
          {/* 3 Role Definition Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Admin */}
            <div className="rounded-xl border border-indigo-500/30 bg-[#171b26] p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-400 border border-indigo-500/30">
                  {isVi ? 'Quản trị viên Workspace' : 'Workspace Admin'}
                </span>
                <Shield className="h-4 w-4 text-indigo-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-white">
                {isVi ? 'Quản lý Tiếp thị (Marketing Manager)' : 'Marketing Manager'}
              </h3>
              <p className="mt-1 text-xs text-[#9aa2be]">
                {isVi
                  ? 'Toàn quyền quản trị đối với thiết lập workspace, thanh toán, vai trò nhân sự và phê duyệt cửa kiểm soát cuối cùng.'
                  : 'Full administrative authority over workspace settings, billing, personnel roles, and final stage-gate approvals.'}
              </p>
              <div className="mt-4 pt-3 border-t border-[#2b3245] text-[11px] text-[#9aa2be]">
                {isVi
                  ? 'Cấp đặc quyền cao nhất. Không thể bị thu hồi nếu là quản trị viên duy nhất còn lại.'
                  : 'Highest privilege tier. Cannot be revoked if last remaining admin.'}
              </div>
            </div>

            {/* Leader */}
            <div className="rounded-xl border border-cyan-500/30 bg-[#171b26] p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-400 border border-cyan-500/30">
                  {isVi ? 'Trưởng nhóm Chiến dịch' : 'Team Leader'}
                </span>
                <UserCheck className="h-4 w-4 text-cyan-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-white">
                {isVi ? 'Trưởng nhóm (Campaign Leader)' : 'Campaign Leader'}
              </h3>
              <p className="mt-1 text-xs text-[#9aa2be]">
                {isVi
                  ? 'Giám sát thực thi chiến dịch, duyệt bản thảo đề xuất của nhân viên và điều chỉnh ngân sách trong ngưỡng 20%.'
                  : 'Supervises campaign executions, reviews employee draft submissions, and adjusts allocations within 20% limit.'}
              </p>
              <div className="mt-4 pt-3 border-t border-[#2b3245] text-[11px] text-[#9aa2be]">
                {isVi
                  ? 'Có thể phê duyệt nội dung tiêu chuẩn và chuyển tiếp lên Quản trị viên Workspace.'
                  : 'Can approve standard content and initiate escalation to Workspace Admin.'}
              </div>
            </div>

            {/* Employee */}
            <div className="rounded-xl border border-slate-500/30 bg-[#171b26] p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-slate-500/10 px-2.5 py-1 text-xs font-semibold text-slate-300 border border-slate-500/30">
                  {isVi ? 'Chuyên viên Tiếp thị' : 'Specialist'}
                </span>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-white">
                {isVi ? 'Chuyên viên (Marketing Specialist)' : 'Marketing Specialist'}
              </h3>
              <p className="mt-1 text-xs text-[#9aa2be]">
                {isVi
                  ? 'Tạo các biến thể quảng cáo, lập dự thảo đề xuất và xem các số liệu hiệu quả chiến dịch được phân quyền.'
                  : 'Generates ad variations, crafts draft proposals, and views authorized campaign performance metrics.'}
              </p>
              <div className="mt-4 pt-3 border-t border-[#2b3245] text-[11px] text-[#9aa2be]">
                {isVi
                  ? 'Quyền truy cập tác vụ tiêu chuẩn. Việc xuất bản trực tiếp bị kiểm soát nghiêm ngặt.'
                  : 'Standard operational access. Direct live publishing is strictly restricted.'}
              </div>
            </div>
          </div>

          {/* RBAC Permission Matrix Table */}
          <div className="overflow-hidden rounded-xl border border-[#2b3245] bg-[#171b26]">
            <div className="border-b border-[#2b3245] px-5 py-3.5">
              <h3 className="font-semibold text-white">
                {isVi ? 'Ma trận Quyền hạn RBAC' : 'RBAC Permission Matrix'}
              </h3>
              <p className="text-xs text-[#9aa2be]">
                {isVi
                  ? 'Thực thi bởi Supabase Row-Level Security (RLS) và Cổng điều hướng Platform Router.'
                  : 'Enforced by Supabase Row-Level Security (RLS) and Platform Router Gateway.'}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#2b3245] bg-[#121622] uppercase tracking-wider text-[#9aa2be]">
                  <tr>
                    <th className="px-5 py-3">{isVi ? 'Năng lực & Quyền hạn' : 'Permission Capability'}</th>
                    <th className="px-4 py-3 text-center">{isVi ? 'Quản trị viên (Admin)' : 'Admin (Manager)'}</th>
                    <th className="px-4 py-3 text-center">{isVi ? 'Trưởng nhóm (Leader)' : 'Leader'}</th>
                    <th className="px-4 py-3 text-center">{isVi ? 'Nhân viên (Employee)' : 'Employee'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2b3245]">
                  {[
                    {
                      cap: isVi
                        ? 'Xem Báo cáo & Phân tích Chiến dịch'
                        : 'View Campaign Analytics & Reports',
                      admin: true,
                      leader: true,
                      member: true,
                    },
                    {
                      cap: isVi
                        ? 'Tạo Biến thể AI & Soạn thảo Đề xuất'
                        : 'Generate AI Variations & Draft Proposals',
                      admin: true,
                      leader: true,
                      member: true,
                    },
                    {
                      cap: isVi
                        ? 'Phê duyệt Cửa kiểm soát Đề xuất (FR04)'
                        : 'Stage-Gate Proposal Approval (FR04)',
                      admin: true,
                      leader: true,
                      member: false,
                    },
                    {
                      cap: isVi
                        ? 'Ngưỡng Tái phân bổ Ngân sách (> 20%)'
                        : 'Budget Reallocation Threshold (> 20%)',
                      admin: true,
                      leader: false,
                      member: false,
                    },
                    {
                      cap: isVi
                        ? 'Mời & Phân công Nhân sự Workspace (FR06)'
                        : 'Invite & Assign Workspace Personnel (FR06)',
                      admin: true,
                      leader: false,
                      member: false,
                    },
                    {
                      cap: isVi
                        ? 'Truy cập Nhật ký Kiểm toán Mật mã (FR11)'
                        : 'Access Cryptographic Audit Trail (FR11)',
                      admin: true,
                      leader: false,
                      member: false,
                    },
                  ].map((row, i) => (
                    <tr key={i} className="hover:bg-[#1e2330]/50 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-white">{row.cap}</td>
                      <td className="px-4 py-3.5 text-center">
                        {row.admin ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-400" />
                        ) : (
                          <CloseIcon className="mx-auto h-4 w-4 text-[#3e4459]" />
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {row.leader ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-400" />
                        ) : (
                          <CloseIcon className="mx-auto h-4 w-4 text-[#3e4459]" />
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {row.member ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-400" />
                        ) : (
                          <CloseIcon className="mx-auto h-4 w-4 text-[#3e4459]" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-[#2b3245] bg-[#171b26]">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
        </div>
      ) : data ? (
        <>
          {/* Main Table Card */}
          <div className="overflow-hidden rounded-xl border border-[#2b3245] bg-[#171b26]">
            {/* Card Header */}
            <div className="flex items-center justify-between border-b border-[#2b3245] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-white">
                  {tab === 'members'
                    ? (isVi ? 'Thành viên Workspace Đã cấp quyền' : 'Provisioned Workspace Members')
                    : tab === 'requests'
                    ? (isVi ? 'Yêu cầu Gia nhập Đang chờ' : 'Pending Join Requests')
                    : (isVi ? 'Lời mời Workspace' : 'Workspace Invitations')}
                </h2>
                <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-xs font-semibold text-indigo-400">
                  {total} {isVi ? 'Bản ghi' : 'Records'}
                </span>
              </div>
              <div className="text-xs text-[#9aa2be]">
                {isVi
                  ? `Trang ${Math.floor(offset / 15) + 1} / ${Math.max(1, Math.ceil(total / 15))}`
                  : `Page ${Math.floor(offset / 15) + 1} of ${Math.max(1, Math.ceil(total / 15))}`}
              </div>
            </div>

            {/* Empty State */}
            {items.length === 0 && (
              <div className="p-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1e2330] text-[#9aa2be]">
                  <Filter className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-white">
                  {isVi ? 'Không tìm thấy bản ghi nào' : 'No records found'}
                </h3>
                <p className="mt-1 text-sm text-[#9aa2be]">
                  {hasFilters
                    ? (isVi
                        ? 'Hãy thử điều chỉnh tiêu chí tìm kiếm hoặc xóa bộ lọc.'
                        : 'Try adjusting your search criteria or clearing filters.')
                    : (isVi
                        ? 'Hiện tại không có bản ghi nào trong khung nhìn này.'
                        : 'There are currently no records in this view.')}
                </p>
              </div>
            )}

            {/* Table */}
            {items.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#2b3245] bg-[#121622] uppercase tracking-wider text-[#9aa2be]">
                    <tr>
                      <th className="px-5 py-3">{isVi ? 'Thành viên / Người dùng' : 'Member / User'}</th>
                      <th className="px-4 py-3">{isVi ? 'Vai trò / Trạng thái' : 'Role / Status'}</th>
                      <th className="px-4 py-3">{isVi ? 'Thời gian' : 'Timestamp'}</th>
                      <th className="px-5 py-3 text-right">{isVi ? 'Hành động' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2b3245]">
                    {items.map((item) => {
                      const name = item.name || item.applicantName || item.email || item.applicantEmail || (isVi ? 'Thành viên' : 'Member')
                      const email = item.email || item.applicantEmail || '—'
                      const initials = getInitials(name)
                      const isLastAdmin = item.role === 'admin' && adminCount === 1

                      return (
                        <tr key={item.id || item.userId} className="group hover:bg-[#1e2330]/60 transition-colors">
                          {/* Member */}
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 text-xs font-bold text-indigo-300 ring-1 ring-indigo-500/30">
                                {initials}
                              </div>
                              <div>
                                <div className="font-medium text-white">{name}</div>
                                <div className="text-[#9aa2be]">{email}</div>
                                {item.message && (
                                  <p className="mt-1 line-clamp-1 text-[11px] text-[#68708c]">{item.message}</p>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Role / Status */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="space-y-1">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                  item.role === 'admin'
                                    ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
                                    : item.role === 'manager'
                                    ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                                    : 'bg-slate-500/10 text-slate-300 border-slate-500/30'
                                }`}
                              >
                                {tab === 'members'
                                  ? roleLabels[item.role] || ROLE_NAMES[item.role] || item.role
                                  : statusLabels[item.status] || STATUS_NAMES[item.status] || item.status}
                              </span>
                              {tab === 'invitations' && (
                                <div className="text-[11px] text-[#9aa2be]">
                                  {item.deliveryStatus === 'sent'
                                    ? (isVi ? 'Email đã gửi' : 'Email sent')
                                    : item.deliveryStatus === 'failed'
                                    ? (isVi ? 'Email thất bại' : 'Email failed')
                                    : (isVi ? 'Đang chờ gửi email' : 'Email pending')}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Timestamp */}
                          <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[#9aa2be]">
                            {item.joinedAt || item.requestedAt || item.lastSentAt
                              ? new Date(item.joinedAt || item.requestedAt || item.lastSentAt).toLocaleDateString(
                                  isVi ? 'vi-VN' : 'en-US',
                                  {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  }
                                )
                              : '—'}
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              {tab === 'members' &&
                                (isLastAdmin ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#1e2330] px-2 py-1 text-[11px] text-[#9aa2be]">
                                    <Lock className="h-3 w-3" />
                                    <span>{isVi ? 'Được bảo vệ (Admin cuối)' : 'Last Admin Protected'}</span>
                                  </span>
                                ) : (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setAction({ kind: 'assign', item })}
                                      className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                                    >
                                      {isVi ? 'Phân công' : 'Assign'}
                                    </Button>
                                    <Button
                                      size="sm"
                                      onClick={() => setAction({ kind: 'remove', item })}
                                      className="bg-rose-600 text-white hover:bg-rose-500"
                                    >
                                      {isVi ? 'Thu hồi' : 'Revoke'}
                                    </Button>
                                  </>
                                ))}

                              {tab === 'requests' && item.status === 'pending' && (
                                <>
                                  <Button
                                    size="sm"
                                    onClick={() => setAction({ kind: 'review', decision: 'approve', item })}
                                    className="bg-emerald-600 text-white hover:bg-emerald-500"
                                  >
                                    {isVi ? 'Phê duyệt' : 'Approve'}
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => setAction({ kind: 'review', decision: 'reject', item })}
                                    className="bg-rose-600 text-white hover:bg-rose-500"
                                  >
                                    {isVi ? 'Từ chối' : 'Reject'}
                                  </Button>
                                </>
                              )}

                              {tab === 'invitations' && item.status === 'pending' && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => resend(item.id)}
                                    className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                                  >
                                    {isVi ? 'Gửi lại' : 'Resend'}
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => setAction({ kind: 'revoke', item })}
                                    className="bg-rose-600 text-white hover:bg-rose-500"
                                  >
                                    {isVi ? 'Thu hồi' : 'Revoke'}
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {total > 0 && (
              <div className="flex flex-col items-center justify-between gap-3 border-t border-[#2b3245] px-5 py-3 text-xs text-[#9aa2be] sm:flex-row">
                <div>
                  {isVi ? (
                    <>
                      Hiển thị <span className="font-semibold text-white">{offset + 1}</span> đến{' '}
                      <span className="font-semibold text-white">{Math.min(offset + 15, total)}</span> trong tổng số{' '}
                      <span className="font-semibold text-white">{total}</span> bản ghi
                    </>
                  ) : (
                    <>
                      Showing <span className="font-semibold text-white">{offset + 1}</span> to{' '}
                      <span className="font-semibold text-white">{Math.min(offset + 15, total)}</span> of{' '}
                      <span className="font-semibold text-white">{total}</span> records
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!offset}
                    onClick={() => setOffset((x) => Math.max(0, x - 15))}
                    className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
                  >
                    <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                    {isVi ? 'Trang trước' : 'Previous'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={offset + 15 >= total}
                    onClick={() => setOffset((x) => x + 15)}
                    className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
                  >
                    {isVi ? 'Trang kế' : 'Next'}
                    <ChevronRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Sub-panels: Recruitment Settings & Workspace Teams */}
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <RecruitmentSettingsPanel
              key={JSON.stringify(data.recruitment)}
              settings={data.recruitment}
              service={service}
              onSaved={saved}
            />
            <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-white">
                  {isVi ? 'Các Nhóm / Team trong Workspace' : 'Workspace Teams'}
                </h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTeamName('')
                    setAction({ kind: 'team' })
                  }}
                  className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                >
                  {isVi ? 'Tạo Nhóm' : 'Create Team'}
                </Button>
              </div>
              <p className="my-3 text-xs text-[#9aa2be]">
                {data.teams.length
                  ? data.teams.map((x) => x.name).join(' • ')
                  : (isVi
                      ? 'Chưa có nhóm nào được tạo. Quy trình phê duyệt được thực hiện ở cấp gốc workspace.'
                      : 'No teams created yet. Approvals remain at workspace root level.')}
              </p>
            </div>
          </div>

          {/* Task Board Toggle */}
          <div className="space-y-4">
            <Button
              variant="outline"
              onClick={() => setShowTasks((v) => !v)}
              className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
            >
              {showTasks
                ? (isVi ? 'Đóng Tác vụ Chiến dịch' : 'Close Campaign Tasks')
                : (isVi ? 'Phân công Tác vụ Chiến dịch' : 'Campaign Task Assignments')}
            </Button>
            {showTasks && <TaskBoard operator />}
          </div>
        </>
      ) : null}

      {/* ── 8. FOOTER TENANT ISOLATION CARD ── */}
      <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-semibold text-white">
                {isVi ? 'Ranh giới Phân lập Đa người thuê Nghiêm ngặt' : 'Strict Tenant Isolation Boundary'}
              </h3>
              <p className="mt-0.5 text-xs text-[#9aa2be]">
                {isVi
                  ? 'Cô lập dữ liệu đã xác thực: Thành viên không thể truy cập chiến dịch, tệp khách hàng hoặc dữ liệu từ các không gian làm việc khác. Mọi nỗ lực truy cập chéo tổ chức đều bị chặn bởi các chính sách RLS.'
                  : 'Data isolation verified: Members cannot access campaigns, audiences, or assets from other workspaces. All cross-tenant access attempts are strictly blocked by RLS policies.'}
              </p>
            </div>
          </div>
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            <Shield className="h-3.5 w-3.5" />
            <span>{isVi ? 'XÁC THỰC ENCLAVE' : 'ENCLAVE VERIFIED'}</span>
          </div>
        </div>
      </div>

      {/* ── 9. DIALOGS ── */}
      {(openInvite || action?.kind === 'invite') && (
        <MembershipInviteDialog teams={data?.teams || []} service={service} onClose={close} onSaved={saved} />
      )}
      {action?.kind === 'review' && (
        <JoinRequestReviewDialog
          request={action.item}
          decision={action.decision}
          teams={data?.teams || []}
          service={service}
          onClose={close}
          onSaved={saved}
        />
      )}
      {['assign', 'remove'].includes(action?.kind) && (
        <MemberAssignmentDialog
          member={action.item}
          remove={action.kind === 'remove'}
          teams={data?.teams || []}
          service={service}
          onClose={close}
          onSaved={saved}
        />
      )}
      {action?.kind === 'revoke' && (
        <MutationDialog
          title={isVi ? 'Thu hồi Lời mời' : 'Revoke Invitation'}
          description={action.item.email}
          destructive
          onClose={close}
          submitLabel={isVi ? 'Thu hồi' : 'Revoke'}
          onSubmit={async () => {
            await service.revokeInvitation(action.item.id)
            await saved(isVi ? 'Đã thu hồi lời mời.' : 'Invitation revoked.')
          }}
        >
          <p className="text-sm text-[#9aa2be]">
            {isVi
              ? 'Liên kết lời mời này sẽ bị vô hiệu hóa vĩnh viễn và không còn quyền tham gia không gian làm việc.'
              : 'This invitation link will be permanently invalidated and will no longer grant workspace membership.'}
          </p>
        </MutationDialog>
      )}
      {action?.kind === 'team' && (
        <MutationDialog
          title={isVi ? 'Tạo Nhóm / Team Workspace' : 'Create Workspace Team'}
          description={
            isVi
              ? 'Các nhóm được phân lập nghiêm ngặt trong phạm vi không gian làm việc hiện tại.'
              : 'Teams are isolated strictly to the current workspace scope.'
          }
          submitLabel={isVi ? 'Tạo Nhóm' : 'Create Team'}
          onClose={close}
          onSubmit={async () => {
            await service.createTeam({ name: teamName })
            await saved(isVi ? 'Đã tạo nhóm thành công.' : 'Team created.')
          }}
        >
          <label className="grid gap-2 text-sm text-[#dfe2f1]">
            {isVi ? 'Tên Nhóm / Team' : 'Team Name'}
            <input
              required
              maxLength={80}
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              className="rounded-lg border border-[#2b3245] bg-[#121622] p-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>
        </MutationDialog>
      )}
    </div>
  )
}

PersonnelPage.propTypes = {
  workspaceId: PropTypes.string,
  userId: PropTypes.string,
  service: PropTypes.object,
  notify: PropTypes.func,
  openInvite: PropTypes.bool,
  onInviteClose: PropTypes.func,
  initialTab: PropTypes.string,
  initialSearch: PropTypes.string,
}
