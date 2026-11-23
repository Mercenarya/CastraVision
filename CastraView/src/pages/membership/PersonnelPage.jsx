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
        throw new Error('Email delivery not confirmed. Invitation retained for retry.')
      }
      notify?.('Resent invitation email.')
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
            <span>FR06 RBAC Engine</span>
            <span>•</span>
            <span>CastraVision v4.2.1</span>
            <span>•</span>
            <span className="text-emerald-400">Policy Active</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Workspace Members & Access Control
          </h1>
          <p className="mt-1 text-sm text-[#9aa2be]">
            Manage member roles, permissions, team assignments, and tenant boundaries.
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
            <span>Invite Member</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh()}
            className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            <RefreshCw className="mr-1.5 h-4 w-4 text-[#9aa2be]" />
            <span>Refresh</span>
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
            <span className="font-semibold text-white">Policy Notice:</span> The last Workspace Admin cannot be removed, demoted, or deactivated. At least one active admin must remain provisioned at all times.
          </p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
          <Lock className="h-3 w-3" />
          <span>ENFORCED BY PLATFORM ROUTER</span>
        </div>
      </div>

      {/* ── 3. 4 KPI SUMMARY CARDS ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* TOTAL MEMBERS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Total Members</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{data?.personnel?.total || 0}</div>
          <div className="mt-1 text-xs text-[#9aa2be]">Enrolled workspace members</div>
        </div>

        {/* ACTIVE MEMBERS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Active Operators</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{items.length}</div>
          <div className="mt-1 text-xs text-emerald-400/80">Active seat assignments</div>
        </div>

        {/* WORKSPACE TEAMS */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Teams Created</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">{data?.teams?.length || 0}</div>
          <div className="mt-1 text-xs text-amber-400/80">Operational functional units</div>
        </div>

        {/* SEAT UTILIZATION */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Seat Allocation</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-cyan-400">
            {data?.personnel?.total || 0} Member{data?.personnel?.total === 1 ? '' : 's'}
          </div>
          <div className="mt-1 text-xs text-[#9aa2be]">
            Limit: Not configured
          </div>
        </div>
      </div>

      {/* ── 4. NAVIGATION TABS ── */}
      <div className="flex flex-wrap gap-2 border-b border-[#2b3245] pb-2 text-xs">
        {[
          { id: 'members', label: 'Workspace Members', icon: Users },
          { id: 'requests', label: 'Pending Join Requests', icon: UserCheck },
          { id: 'invitations', label: 'Pending Invitations', icon: MailPlus },
          { id: 'matrix', label: 'RBAC Role Matrix', icon: ShieldCheck },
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
                placeholder="Search name or email..."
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
                <option value="">All Roles</option>
                <option value="admin">Marketing Manager (Admin)</option>
                <option value="manager">Leader (Manager)</option>
                <option value="member">Employee (Member)</option>
              </select>
            </div>

            {/* Team Select */}
            <div>
              <select
                value={teamId}
                onChange={(e) => filter(setTeamId, e.target.value)}
                className="w-full rounded-lg border border-[#2b3245] bg-[#121622] px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All Teams</option>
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
                <option value="">All Statuses</option>
                {(tab === 'requests'
                  ? ['pending', 'approved', 'rejected', 'cancelled']
                  : ['pending', 'accepted', 'revoked', 'expired']
                ).map((x) => (
                  <option key={x} value={x}>
                    {STATUS_NAMES[x] || x}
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
                  Reset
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
            Retry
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
                  Workspace Admin
                </span>
                <Shield className="h-4 w-4 text-indigo-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-white">Marketing Manager</h3>
              <p className="mt-1 text-xs text-[#9aa2be]">
                Full administrative authority over workspace settings, billing, personnel roles, and final stage-gate approvals.
              </p>
              <div className="mt-4 pt-3 border-t border-[#2b3245] text-[11px] text-[#9aa2be]">
                Highest privilege tier. Cannot be revoked if last remaining admin.
              </div>
            </div>

            {/* Leader */}
            <div className="rounded-xl border border-cyan-500/30 bg-[#171b26] p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-400 border border-cyan-500/30">
                  Team Leader
                </span>
                <UserCheck className="h-4 w-4 text-cyan-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-white">Campaign Leader</h3>
              <p className="mt-1 text-xs text-[#9aa2be]">
                Supervises campaign executions, reviews employee draft submissions, and adjusts allocations within 20% limit.
              </p>
              <div className="mt-4 pt-3 border-t border-[#2b3245] text-[11px] text-[#9aa2be]">
                Can approve standard content and initiate escalation to Workspace Admin.
              </div>
            </div>

            {/* Employee */}
            <div className="rounded-xl border border-slate-500/30 bg-[#171b26] p-5">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-slate-500/10 px-2.5 py-1 text-xs font-semibold text-slate-300 border border-slate-500/30">
                  Specialist
                </span>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 text-base font-bold text-white">Marketing Specialist</h3>
              <p className="mt-1 text-xs text-[#9aa2be]">
                Generates ad variations, crafts draft proposals, and views authorized campaign performance metrics.
              </p>
              <div className="mt-4 pt-3 border-t border-[#2b3245] text-[11px] text-[#9aa2be]">
                Standard operational access. Direct live publishing is strictly restricted.
              </div>
            </div>
          </div>

          {/* RBAC Permission Matrix Table */}
          <div className="overflow-hidden rounded-xl border border-[#2b3245] bg-[#171b26]">
            <div className="border-b border-[#2b3245] px-5 py-3.5">
              <h3 className="font-semibold text-white">RBAC Permission Matrix</h3>
              <p className="text-xs text-[#9aa2be]">
                Enforced by Supabase Row-Level Security (RLS) and Platform Router Gateway.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#2b3245] bg-[#121622] uppercase tracking-wider text-[#9aa2be]">
                  <tr>
                    <th className="px-5 py-3">Permission Capability</th>
                    <th className="px-4 py-3 text-center">Admin (Manager)</th>
                    <th className="px-4 py-3 text-center">Leader</th>
                    <th className="px-4 py-3 text-center">Employee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2b3245]">
                  {[
                    { cap: 'View Campaign Analytics & Reports', admin: true, leader: true, member: true },
                    { cap: 'Generate AI Variations & Draft Proposals', admin: true, leader: true, member: true },
                    { cap: 'Stage-Gate Proposal Approval (FR04)', admin: true, leader: true, member: false },
                    { cap: 'Budget Reallocation Threshold (> 20%)', admin: true, leader: false, member: false },
                    { cap: 'Invite & Assign Workspace Personnel (FR06)', admin: true, leader: false, member: false },
                    { cap: 'Access Cryptographic Audit Trail (FR11)', admin: true, leader: false, member: false },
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
                    ? 'Provisioned Workspace Members'
                    : tab === 'requests'
                    ? 'Pending Join Requests'
                    : 'Workspace Invitations'}
                </h2>
                <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-xs font-semibold text-indigo-400">
                  {total} Records
                </span>
              </div>
              <div className="text-xs text-[#9aa2be]">
                Page {Math.floor(offset / 15) + 1} of {Math.max(1, Math.ceil(total / 15))}
              </div>
            </div>

            {/* Empty State */}
            {items.length === 0 && (
              <div className="p-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1e2330] text-[#9aa2be]">
                  <Filter className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-white">No records found</h3>
                <p className="mt-1 text-sm text-[#9aa2be]">
                  {hasFilters
                    ? 'Try adjusting your search criteria or clearing filters.'
                    : 'There are currently no records in this view.'}
                </p>
              </div>
            )}

            {/* Table */}
            {items.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#2b3245] bg-[#121622] uppercase tracking-wider text-[#9aa2be]">
                    <tr>
                      <th className="px-5 py-3">Member / User</th>
                      <th className="px-4 py-3">Role / Status</th>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2b3245]">
                    {items.map((item) => {
                      const name = item.name || item.applicantName || item.email || item.applicantEmail || 'Member'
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
                                  ? ROLE_NAMES[item.role] || item.role
                                  : STATUS_NAMES[item.status] || item.status}
                              </span>
                              {tab === 'invitations' && (
                                <div className="text-[11px] text-[#9aa2be]">
                                  {item.deliveryStatus === 'sent'
                                    ? 'Email sent'
                                    : item.deliveryStatus === 'failed'
                                    ? 'Email failed'
                                    : 'Email pending'}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Timestamp */}
                          <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[#9aa2be]">
                            {item.joinedAt || item.requestedAt || item.lastSentAt
                              ? new Date(item.joinedAt || item.requestedAt || item.lastSentAt).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })
                              : '—'}
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              {tab === 'members' &&
                                (isLastAdmin ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#1e2330] px-2 py-1 text-[11px] text-[#9aa2be]">
                                    <Lock className="h-3 w-3" />
                                    <span>Last Admin Protected</span>
                                  </span>
                                ) : (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setAction({ kind: 'assign', item })}
                                      className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                                    >
                                      Assign
                                    </Button>
                                    <Button
                                      size="sm"
                                      onClick={() => setAction({ kind: 'remove', item })}
                                      className="bg-rose-600 text-white hover:bg-rose-500"
                                    >
                                      Revoke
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
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => setAction({ kind: 'review', decision: 'reject', item })}
                                    className="bg-rose-600 text-white hover:bg-rose-500"
                                  >
                                    Reject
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
                                    Resend
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => setAction({ kind: 'revoke', item })}
                                    className="bg-rose-600 text-white hover:bg-rose-500"
                                  >
                                    Revoke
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
                  Showing <span className="font-semibold text-white">{offset + 1}</span> to{' '}
                  <span className="font-semibold text-white">{Math.min(offset + 15, total)}</span> of{' '}
                  <span className="font-semibold text-white">{total}</span> records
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
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={offset + 15 >= total}
                    onClick={() => setOffset((x) => x + 15)}
                    className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
                  >
                    Next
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
                <h3 className="font-semibold text-white">Workspace Teams</h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTeamName('')
                    setAction({ kind: 'team' })
                  }}
                  className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                >
                  Create Team
                </Button>
              </div>
              <p className="my-3 text-xs text-[#9aa2be]">
                {data.teams.length
                  ? data.teams.map((x) => x.name).join(' • ')
                  : 'No teams created yet. Approvals remain at workspace root level.'}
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
              {showTasks ? 'Close Campaign Tasks' : 'Campaign Task Assignments'}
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
              <h3 className="font-semibold text-white">Strict Tenant Isolation Boundary</h3>
              <p className="mt-0.5 text-xs text-[#9aa2be]">
                Data isolation verified: Members cannot access campaigns, audiences, or assets from other workspaces. All cross-tenant access attempts are strictly blocked by RLS policies.
              </p>
            </div>
          </div>
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            <Shield className="h-3.5 w-3.5" />
            <span>ENCLAVE VERIFIED</span>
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
          title="Revoke Invitation"
          description={action.item.email}
          destructive
          onClose={close}
          submitLabel="Revoke"
          onSubmit={async () => {
            await service.revokeInvitation(action.item.id)
            await saved('Invitation revoked.')
          }}
        >
          <p className="text-sm text-[#9aa2be]">
            This invitation link will be permanently invalidated and will no longer grant workspace membership.
          </p>
        </MutationDialog>
      )}
      {action?.kind === 'team' && (
        <MutationDialog
          title="Create Workspace Team"
          description="Teams are isolated strictly to the current workspace scope."
          onClose={close}
          onSubmit={async () => {
            await service.createTeam({ name: teamName })
            await saved('Team created.')
          }}
        >
          <label className="grid gap-2 text-sm text-[#dfe2f1]">
            Team Name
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
