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
import { useWorkflowAction, useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import { downloadCsv, workflow } from '../../services/leaderWorkflow'

const KIND_CONFIG = {
  ad_content: { label: 'Content', icon: FileText, bg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' },
  budget_proposal: { label: 'Budget', icon: DollarSign, bg: 'bg-violet-500/10 text-violet-400 border-violet-500/30' },
  strategy: { label: 'Strategy', icon: Compass, bg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30' },
  pause_variant: { label: 'Variant', icon: PauseCircle, bg: 'bg-amber-500/10 text-amber-400 border-amber-500/30' },
}

const STATUS_CONFIG = {
  pending: { label: 'Pending Review', dot: 'bg-amber-400', badge: 'bg-amber-500/10 text-amber-300 border-amber-500/20' },
  approved: { label: 'Approved', dot: 'bg-emerald-400', badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' },
  rejected: { label: 'Rejected', dot: 'bg-rose-400', badge: 'bg-rose-500/10 text-rose-300 border-rose-500/20' },
  revision_requested: { label: 'Revision Requested', dot: 'bg-amber-400', badge: 'bg-amber-500/10 text-amber-300 border-amber-500/20' },
  escalated: { label: 'Escalated', dot: 'bg-violet-400', badge: 'bg-violet-500/10 text-violet-300 border-violet-500/20' },
  draft: { label: 'Draft', dot: 'bg-slate-400', badge: 'bg-slate-500/10 text-slate-300 border-slate-500/20' },
}

export default function LeaderApprovalQueue({
  mine = false,
  canExport = true,
  revision = 0,
  onSelect,
  tab,
  onSwitchTab,
}) {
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
        'proposals.csv',
        ['ID', 'Title', 'Kind', 'Status', 'Author', 'Campaign', 'Version'],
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
            <span>FR04 Human-in-the-Loop Governance</span>
            <span>•</span>
            <span>Stage Gate Approvals</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
            {mine ? 'My Submitted Proposals' : 'Proposal Approval Queue'}
          </h1>
          <p className="mt-1 text-sm text-[#9aa2be]">
            Review, approve, or request revisions on AI-generated ad proposals and budget reallocations before they go live.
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
              Notifications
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
              Export Queue
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={query.reload}
            className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            <RefreshCw className="mr-1.5 h-4 w-4 text-[#9aa2be]" />
            Refresh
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
            <span className="font-semibold text-white">Enforced by RBAC Engine:</span> Only users with the Workspace Admin or Marketing Manager role may approve proposals or initiate budget reallocations.
          </p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
          <Lock className="h-3 w-3" />
          <span>POLICY ENFORCED</span>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* TOTAL IN QUEUE */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Total in Queue</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{stats.total}</div>
          <div className="mt-1 text-xs text-[#9aa2be]">Active workspace proposals</div>
        </div>

        {/* PENDING REVIEW */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Pending Review</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">{stats.pending}</div>
          <div className="mt-1 text-xs text-amber-400/80">Requires your decision</div>
        </div>

        {/* APPROVED */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Approved</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{stats.approved}</div>
          <div className="mt-1 text-xs text-emerald-400/80">Ready for dispatch</div>
        </div>

        {/* REJECTED */}
        <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-4">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-[#9aa2be]">
            <span>Rejected</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-400">{stats.rejected}</div>
          <div className="mt-1 text-xs text-rose-400/80">Revision requested</div>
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
              aria-label="Search proposals"
              placeholder="Search proposals by title, campaign, or author..."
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
                { key: '', label: 'All Types' },
                { key: 'ad_content', label: 'Content' },
                { key: 'budget_proposal', label: 'Budget' },
                { key: 'strategy', label: 'Strategy' },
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
                { key: '', label: 'All Statuses' },
                { key: 'pending', label: 'Pending' },
                { key: 'approved', label: 'Approved' },
                { key: 'rejected', label: 'Rejected' },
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
                Reset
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
            <h2 className="font-semibold text-white">Proposals</h2>
            <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-xs font-semibold text-indigo-400">
              {stats.pending} Pending Review
            </span>
          </div>
          <div className="text-xs text-[#9aa2be]">
            Page {page + 1} of {Math.max(1, Math.ceil(total / 10))}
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
              Retry Loading
            </Button>
          </div>
        )}

        {/* Empty State */}
        {!query.loading && !query.error && items.length === 0 && (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#1e2330] text-[#9aa2be]">
              <Filter className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-base font-semibold text-white">No proposals found</h3>
            <p className="mt-1 text-sm text-[#9aa2be]">
              {hasFilters
                ? 'Try adjusting your search criteria or filter options.'
                : 'There are currently no proposals in this workspace queue.'}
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
                Clear Filters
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
                  <th className="px-5 py-3">Proposal Details</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Author</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2b3245]">
                {items.map(p => {
                  const kindMeta = KIND_CONFIG[p.target_type] || {
                    label: p.target_type,
                    icon: FileText,
                    bg: 'bg-slate-500/10 text-slate-300 border-slate-500/30',
                  }
                  const KindIcon = kindMeta.icon
                  const statusMeta = STATUS_CONFIG[p.status] || {
                    label: p.status,
                    dot: 'bg-slate-400',
                    badge: 'bg-slate-500/10 text-slate-300 border-slate-500/20',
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
                        <span className="font-medium text-white">{p.campaign_name || 'General Campaign'}</span>
                      </td>

                      {/* Author */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-xs">
                          <div className="font-medium text-white">{p.author_name || 'System Operator'}</div>
                          <div className="text-[#9aa2be]">Workspace Member</div>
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
                          <span>Review</span>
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
              Showing <span className="font-semibold text-white">{page * 10 + 1}</span> to{' '}
              <span className="font-semibold text-white">{Math.min((page + 1) * 10, total)}</span> of{' '}
              <span className="font-semibold text-white">{total}</span> proposals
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
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={(page + 1) * 10 >= total}
                onClick={() => setPage(p => p + 1)}
                className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40] disabled:opacity-40"
              >
                Next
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
            <h3 className="font-semibold text-white">Human-in-the-Loop Safeguards (FR04)</h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs text-[#9aa2be]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong className="text-white">Autonomous Publishing Blocked:</strong> AI ad variants and copy proposals will never deploy live without explicit human sign-off.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong className="text-white">Budget Delta Guardrails:</strong> Reallocations exceeding 20% require dual-control approval by a Workspace Admin.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>
                <strong className="text-white">Optimistic Version Locking:</strong> All state changes verify expected version hash to prevent concurrent overwrites.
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
            <h3 className="font-semibold text-white">Workspace Audit Trail (FR11)</h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs text-[#9aa2be]">
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>
                <strong className="text-white">Cryptographic Traceability:</strong> Every approval, rejection, and edit creates an immutable audit event in the database.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>
                <strong className="text-white">Actor Accountability:</strong> Logged records capture reviewer identity, timestamp, decision rationale, and target version.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>
                <strong className="text-white">Tenant-Isolated Security:</strong> Audit logs are strictly segmented per workspace and non-exportable across tenant boundaries.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}
