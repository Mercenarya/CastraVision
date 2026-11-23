import React from 'react'
import PropTypes from 'prop-types'
import {
  Building2,
  Users,
  FileCheck,
  Activity,
  Settings,
  UserPlus,
  RefreshCw,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Sliders,
} from 'lucide-react'
import { useLanguage } from '@/hooks/useLanguage'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'

const ROLE_LABELS = {
  admin: 'Marketing Manager',
  manager: 'Campaign Leader',
  member: 'Marketing Specialist',
}

const KIND_CONFIG = {
  ad_content: { label: 'Content', bg: 'bg-[#8083ff]/20 text-[#c0c1ff]' },
  budget_proposal: { label: 'Budget', bg: 'bg-[#03b5d3]/20 text-[#4cd7f6]' },
  strategy: { label: 'Strategy', bg: 'bg-indigo-500/20 text-indigo-300' },
  pause_variant: { label: 'Variant', bg: 'bg-amber-500/20 text-amber-300' },
}

function getInitials(name) {
  if (!name) return 'PR'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function getAuditBadge(action = '') {
  const act = action.toLowerCase()
  if (act.includes('approve') || act.includes('create') || act.includes('invite')) {
    return { dot: 'bg-emerald-400', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' }
  }
  if (act.includes('reject') || act.includes('remove') || act.includes('delete')) {
    return { dot: 'bg-rose-400', badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30' }
  }
  if (act.includes('update') || act.includes('change') || act.includes('edit')) {
    return { dot: 'bg-amber-400', badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30' }
  }
  return { dot: 'bg-indigo-400', badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' }
}

export default function LiveManagerDashboard({ query, membership, user, onNavigate, onInvite }) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false

  const { data, loading, error, reload } = query
  const totalMembers = data ? data.admins + data.leaders + data.employees : 0

  // Real pending proposals query (maximum 3 items for dashboard preview)
  const pendingProposalsQuery = useWorkflowQuery('proposals', { status: 'pending', limit: 3 })
  const pendingItems = (pendingProposalsQuery.data?.items || []).slice(0, 3)

  // Real audit events from query.data.recent (maximum 3 items)
  const recentAuditItems = (data?.recent?.items || []).slice(0, 3)

  return (
    <section className="space-y-6 max-w-7xl mx-auto w-full pb-10" aria-label={isVi ? 'Bảng điều khiển Marketing Manager' : 'Marketing Manager Dashboard'}>
      {/* ── 1. PAGE HEADER & QUICK ACTIONS ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-[#2b3245]/60">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#171b26] border border-[#3e4459] text-[#8083ff] text-[11px] font-mono font-semibold tracking-wide">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8083ff]" />
              {isVi ? 'WORKSPACE GOVERNANCE • BẢNG ĐIỀU KHIỂN' : 'WORKSPACE GOVERNANCE • ADMIN CONSOLE'}
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold text-[#dfe2f1] tracking-tight">
            {isVi ? 'Bảng điều khiển Quản trị' : 'Admin Dashboard'}
          </h1>
          <p className="text-xs lg:text-sm text-[#94a3b8] max-w-2xl">
            {isVi
              ? `Quản trị không gian làm việc doanh nghiệp ${membership?.workspaceName || 'Workspace'}, phân quyền thành viên, phê duyệt đề xuất và kiểm toán tuân thủ.`
              : `Governing ${membership?.workspaceName || 'Workspace'} enterprise workspace, member privileges, proposal approvals, and compliance audit trail.`}
          </p>
        </div>

        {/* Action Buttons matching Legacy Figma */}
        <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            title={isVi ? 'Tải lại số liệu từ máy chủ' : 'Reload metrics from server'}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#94a3b8] ${loading ? 'animate-spin' : ''}`} />
            <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('roles')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-[#8083ff]" />
            <span>{isVi ? 'Quản lý vai trò' : 'Manage Roles'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-[#03b5d3]" />
            <span>{isVi ? 'Cài đặt Workspace' : 'Workspace Settings'}</span>
          </button>
          <button
            type="button"
            onClick={onInvite}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366f1] hover:bg-[#4f46e5] text-white text-xs font-bold transition-all shadow-md shadow-[#6366f1]/20 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isVi ? '+ Mời nhân sự' : '+ Invite Member'}</span>
          </button>
        </div>
      </div>

      {/* ── 2. LOADING & ERROR STATES ── */}
      {loading && (
        <div className="p-8 text-center rounded-xl bg-[#171b26] border border-[#2b3245] text-[#94a3b8] space-y-2" role="status">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#8083ff]" />
          <p className="text-sm font-medium">
            {isVi ? 'Đang tải số liệu doanh nghiệp…' : 'Loading workspace metrics…'}
          </p>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#ffb4ab]/10 border border-[#ffb4ab]/40 text-[#ffb4ab] text-sm flex items-center gap-3" role="alert">
          <span className="text-lg">⚠</span>
          <span>{error}</span>
          <button type="button" onClick={reload} className="ml-auto underline font-semibold cursor-pointer">
            {isVi ? 'Thử lại' : 'Retry'}
          </button>
        </div>
      )}

      {/* ── 3. KPI METRIC CARDS (4 CARDS) ── */}
      {data && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label={isVi ? 'Chỉ số quan trọng' : 'Core Metrics'}>
            {/* Card 1: CURRENT WORKSPACE */}
            <div className="bg-[#171b26] border border-[#2b3245] rounded-xl p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#94a3b8] uppercase tracking-wider">
                <span>{isVi ? 'KHÔNG GIAN HIỆN TẠI' : 'CURRENT WORKSPACE'}</span>
                <div className="w-7 h-7 rounded bg-[#262a35] text-[#03b5d3] flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-xl lg:text-2xl font-bold text-[#dfe2f1] truncate" title={membership.workspaceName}>
                  {membership.workspaceName}
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-[11px] font-mono text-[#94a3b8] truncate">
                    {membership?.workspaceId ? `wks_${membership.workspaceId.slice(0, 10)}` : 'wks_active'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#8083ff]/15 border border-[#8083ff]/30 text-[10px] font-mono font-semibold text-[#c0c1ff]">
                    Workspace
                  </span>
                </div>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#2b3245]/60 flex items-center justify-between text-xs text-[#94a3b8]">
                <span className="flex items-center gap-1.5 text-xs text-[#4cd7f6]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#03b5d3]" />
                  <span>{isVi ? 'Đã xác thực bảo mật' : 'Authenticated Realm'}</span>
                </span>
                <span className="font-mono text-[11px] text-[#94a3b8]">Active</span>
              </div>
            </div>

            {/* Card 2: WORKSPACE MEMBERS */}
            <div className="bg-[#171b26] border border-[#2b3245] rounded-xl p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#94a3b8] uppercase tracking-wider">
                <span>{isVi ? 'THÀNH VIÊN WORKSPACE' : 'WORKSPACE MEMBERS'}</span>
                <div className="w-7 h-7 rounded bg-[#262a35] text-[#8083ff] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl lg:text-3xl font-bold text-[#dfe2f1]">{totalMembers} Active</span>
                <span className="text-xs text-[#94a3b8]">Total Enrolled</span>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#2b3245]/60 flex items-center justify-between text-xs">
                <span className="text-[#94a3b8] text-[11px] font-mono">
                  {data.admins} Admins · {data.leaders} Mgrs · {data.employees} M
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('members')}
                  className="text-[#8083ff] hover:text-[#c0c1ff] font-semibold flex items-center gap-1 cursor-pointer text-xs"
                >
                  <span>{isVi ? 'Quản lý' : 'Manage'}</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Card 3: PENDING APPROVALS */}
            <div className="bg-[#171b26] border border-[#2b3245] rounded-xl p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#94a3b8] uppercase tracking-wider">
                <span>{isVi ? 'CHỜ PHÊ DUYỆT' : 'PENDING APPROVALS'}</span>
                <div className="w-7 h-7 rounded bg-[#262a35] text-[#03b5d3] flex items-center justify-center">
                  <FileCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <span className="text-2xl lg:text-3xl font-bold text-[#03b5d3]">{data.pending}</span>
                  <span className="text-base font-semibold text-[#dfe2f1] ml-2">Proposals</span>
                </div>
                {data.pending > 0 && (
                  <span className="px-2 py-0.5 rounded bg-[#03b5d3]/15 text-[#4cd7f6] border border-[#03b5d3]/30 text-[10px] font-mono font-bold uppercase">
                    Action Req.
                  </span>
                )}
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#2b3245]/60 flex items-center justify-between text-xs">
                <span className="text-[#94a3b8] text-[11px] font-mono">
                  {data.pending > 0 ? `${data.pending} Pending Review` : (isVi ? 'Hàng đợi trống' : 'All Cleared')}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('approvals')}
                  className="text-[#03b5d3] hover:text-[#4cd7f6] font-semibold flex items-center gap-1 cursor-pointer text-xs"
                >
                  <span>{isVi ? 'Hàng đợi' : 'Queue'}</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Card 4: AUDIT EVENTS (30D) */}
            <div className="bg-[#171b26] border border-[#2b3245] rounded-xl p-5 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#94a3b8] uppercase tracking-wider">
                <span>{isVi ? 'SỰ KIỆN KIỂM TOÁN (30D)' : 'AUDIT EVENTS (30D)'}</span>
                <div className="w-7 h-7 rounded bg-[#262a35] text-[#c7c4d7] flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl lg:text-3xl font-bold text-[#dfe2f1]">{data.recent.total} Events</span>
                <span className="text-xs text-[#94a3b8]">Last 30 Days</span>
              </div>
              <div className="mt-4 pt-2.5 border-t border-[#2b3245]/60 flex items-center justify-between text-xs">
                <span className="text-[#94a3b8] text-[11px] font-mono">
                  {recentAuditItems.length > 0
                    ? `Latest: ${new Date(recentAuditItems[0].created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`
                    : 'No recent events'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('audit')}
                  className="text-[#8083ff] hover:text-[#c0c1ff] font-semibold flex items-center gap-1 cursor-pointer text-xs"
                >
                  <span>{isVi ? 'Nhật ký' : 'Log'}</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </section>

          {/* ── 4. WORKSPACE SCOPE & OPERATIONAL HEALTH ── */}
          <section className="bg-[#171b26] border border-[#2b3245] rounded-xl p-6 space-y-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#2b3245]/60 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#262a35] border border-[#3e4459] flex items-center justify-center text-[#8083ff]">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#dfe2f1]">
                      {isVi ? 'Phạm vi Workspace & Tình trạng Vận hành' : 'Workspace Scope & Operational Health'}
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-[#03b5d3]/15 text-[#4cd7f6] border border-[#03b5d3]/30 text-[10px] font-mono font-bold">
                      Tenant Isolation
                    </span>
                  </div>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    Authenticated session under {membership?.workspaceName || 'Workspace'} partition
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#4cd7f6] bg-[#0a0e18] px-3 py-1.5 rounded-full border border-[#2b3245]">
                <span className="w-2 h-2 rounded-full bg-[#03b5d3]" />
                <span>Tenant Isolated Session</span>
              </div>
            </div>

            {/* 4 Stats Columns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-[#10141f] border border-[#23293a] rounded-lg p-4 text-xs">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#94a3b8] block">ORGANIZATION ENTITY</span>
                <span className="font-bold text-[#dfe2f1] text-sm mt-1 block truncate">
                  {membership.workspaceName}
                </span>
                <span className="text-[11px] text-[#94a3b8] mt-0.5 block">Workspace Boundary Enforced</span>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-[#94a3b8] block">PROVISIONED TIER</span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-bold text-[#dfe2f1] text-sm">Standard Workspace</span>
                </div>
                <span className="text-[11px] text-[#94a3b8] mt-0.5 block">Dedicated Isolation</span>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-[#94a3b8] block">AUTHENTICATED ACTOR</span>
                <span className="font-bold text-[#dfe2f1] text-sm mt-1 block truncate">
                  {user.full_name || user.email}
                </span>
                <span className="text-[11px] text-[#03b5d3] font-semibold mt-0.5 block">
                  {ROLE_LABELS[membership?.role] || 'Member'}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-[#94a3b8] block">SEAT ALLOCATION</span>
                <span className="font-bold text-[#dfe2f1] text-sm mt-1 block">
                  {totalMembers} Active Member{totalMembers === 1 ? '' : 's'}
                </span>
                <span className="text-[11px] text-[#94a3b8] mt-0.5 block">
                  Limit: Not configured
                </span>
              </div>
            </div>

            {/* Bottom Guardrail Banner & Navigation Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
                <Lock className="w-3.5 h-3.5 text-[#8083ff]" />
                <span>
                  Policy Rule: Last Workspace Admin cannot be removed, demoted, or deactivated.
                </span>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('members')}
                  className="px-3 py-1.5 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[#8083ff]" />
                  <span>{isVi ? 'Quản lý nhân sự' : 'Manage Members'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('roles')}
                  className="px-3 py-1.5 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-[#03b5d3]" />
                  <span>{isVi ? 'Bảng ma trận vai trò' : 'Role Matrix'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="px-3 py-1.5 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[#94a3b8]" />
                  <span>{isVi ? 'Cài đặt hồ sơ' : 'Workspace Settings'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* ── 5. LOWER SPLIT: PENDING APPROVALS (FR04) & AUDIT TRAIL (FR11) ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 6 cols: Real Pending Approvals (FR04) */}
            <div className="lg:col-span-6 bg-[#171b26] border border-[#2b3245] rounded-xl p-5 flex flex-col justify-between space-y-4 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#2b3245]/60 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#03b5d3]" />
                      <h2 className="text-base font-bold text-[#dfe2f1]">
                        Pending Approvals (FR04)
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-[#03b5d3]/15 text-[#4cd7f6] border border-[#03b5d3]/30 text-[10px] font-mono font-bold">
                        {data.pending} Pending Review
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94a3b8] mt-1">
                      Stage gate approval required before downstream launch
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('approvals')}
                    className="text-xs text-[#03b5d3] hover:text-[#4cd7f6] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>View Queue</span>
                    <span>→</span>
                  </button>
                </div>

                {/* Real Pending Proposals List */}
                <div className="space-y-2.5">
                  {pendingProposalsQuery.loading ? (
                    <div className="p-8 text-center text-xs text-[#94a3b8]">
                      <RefreshCw className="w-4 h-4 animate-spin mx-auto text-[#03b5d3] mb-1.5" />
                      <span>Loading pending proposals…</span>
                    </div>
                  ) : pendingItems.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#94a3b8] rounded-lg bg-[#10141f] border border-[#23293a]">
                      <CheckCircle2 className="w-5 h-5 mx-auto mb-1.5 text-emerald-400 opacity-80" />
                      <p className="font-medium text-white">{isVi ? 'Không có đề xuất nào đang chờ duyệt' : 'No proposals currently pending review'}</p>
                      <p className="mt-0.5 text-[11px]">{isVi ? 'Tất cả các đề xuất đã được xử lý.' : 'All submitted proposals have been reviewed.'}</p>
                    </div>
                  ) : (
                    pendingItems.map((p) => {
                      const kindConfig = KIND_CONFIG[p.target_type] || {
                        label: p.target_type || 'Proposal',
                        bg: 'bg-[#262a35] text-[#94a3b8]',
                      }
                      const code = `PRP-${p.id.slice(0, 8).toUpperCase()}`
                      const initials = getInitials(p.author_name)
                      const dateStr = p.created_at
                        ? new Date(p.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'

                      return (
                        <div
                          key={p.id}
                          className="p-3 rounded-lg bg-[#10141f] border border-[#23293a] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#6366f1]/20 border border-[#6366f1]/40 text-[#8083ff] font-bold flex items-center justify-center flex-shrink-0 text-xs">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#dfe2f1] truncate">{p.title}</span>
                                <span className="px-1.5 py-0.2 rounded bg-[#262a35] text-[#94a3b8] text-[9px] font-mono">
                                  {code}
                                </span>
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-semibold ${kindConfig.bg}`}>
                                  {kindConfig.label}
                                </span>
                              </div>
                              <span className="text-[11px] text-[#94a3b8] block mt-0.5 truncate">
                                Author: {p.author_name || 'System Operator'} · {dateStr}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNavigate('approvals')}
                            className="px-3.5 py-1.5 rounded-lg bg-[#6366f1] hover:bg-[#4f46e5] text-white text-xs font-semibold cursor-pointer flex-shrink-0 shadow-sm"
                          >
                            Review
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('approvals')}
                className="w-full py-2.5 px-3 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>View All Proposals in Approval Queue</span>
                <span>→</span>
              </button>
            </div>

            {/* Right 6 cols: Real Audit Trail (FR11) */}
            <div className="lg:col-span-6 bg-[#171b26] border border-[#2b3245] rounded-xl p-5 flex flex-col justify-between space-y-4 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#2b3245]/60 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#8083ff]" />
                      <h2 className="text-base font-bold text-[#dfe2f1]">
                        Audit Trail (FR11)
                      </h2>
                      <span className="w-2 h-2 rounded-full bg-[#03b5d3]" />
                    </div>
                    <p className="text-[11px] text-[#94a3b8] mt-1">
                      Recent workspace audit events
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('audit')}
                    className="text-xs text-[#8083ff] hover:text-[#c0c1ff] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>View Log</span>
                    <span>→</span>
                  </button>
                </div>

                {/* Real Audit Trail List Items */}
                <div className="space-y-2.5">
                  {recentAuditItems.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#94a3b8] rounded-lg bg-[#10141f] border border-[#23293a]">
                      <Activity className="w-5 h-5 mx-auto mb-1.5 text-[#8083ff] opacity-80" />
                      <p className="font-medium text-white">{isVi ? 'Không có sự kiện kiểm toán gần đây' : 'No recent audit events'}</p>
                      <p className="mt-0.5 text-[11px]">{isVi ? 'Chưa ghi nhận hoạt động nào trong 30 ngày qua.' : 'No logged activity recorded in the past 30 days.'}</p>
                    </div>
                  ) : (
                    recentAuditItems.map((log) => {
                      const badge = getAuditBadge(log.action)
                      const timeStr = log.created_at
                        ? new Date(log.created_at).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'

                      return (
                        <div
                          key={log.id}
                          className="p-3 rounded-lg bg-[#10141f] border border-[#23293a] space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${badge.badge}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                              {log.action}
                            </span>
                            <span className="text-[10px] font-mono text-[#94a3b8]">{timeStr} UTC</span>
                          </div>
                          <p className="text-xs text-[#dfe2f1] pt-1 truncate">
                            Action performed on entity <span className="font-mono text-indigo-300">{log.entity_type}</span>
                          </p>
                          <div className="flex items-center justify-between text-[11px] text-[#94a3b8] pt-1">
                            <span>By: {log.actor_id ? `${log.actor_id.slice(0, 8)}…` : 'System Automation'}</span>
                            <span className="font-mono text-[#03b5d3]">#{log.entity_id ? log.entity_id.slice(0, 8) : '—'}</span>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('audit')}
                className="w-full py-2.5 px-3 rounded-lg bg-[#1e2330] hover:bg-[#282f40] text-[#dfe2f1] border border-[#3e4459] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>View Full Audit Log ({data.recent.total} Events)</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

LiveManagerDashboard.propTypes = {
  query: PropTypes.shape({
    data: PropTypes.object,
    loading: PropTypes.bool,
    error: PropTypes.string,
    reload: PropTypes.func,
  }).isRequired,
  membership: PropTypes.shape({
    workspaceId: PropTypes.string,
    workspaceName: PropTypes.string,
    role: PropTypes.string,
  }).isRequired,
  user: PropTypes.shape({
    id: PropTypes.string,
    full_name: PropTypes.string,
    email: PropTypes.string,
    role: PropTypes.string,
  }).isRequired,
  onNavigate: PropTypes.func.isRequired,
  onInvite: PropTypes.func.isRequired,
}
