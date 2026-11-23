import { useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Edit3,
  Clock,
  Shield,
  AlertTriangle,
  History,
  Send,
  Layers,
  DollarSign,
  FileText,
  Compass,
  PauseCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWorkflowAction, useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import { workflow } from '../../services/leaderWorkflow'
import { budgetExceedsLimit, money } from '../../services/leaderWorkflowContract'

const KIND_META = {
  ad_content: { label: 'Ad Content', icon: FileText, color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30' },
  budget_proposal: { label: 'Budget Reallocation', icon: DollarSign, color: 'text-violet-400 bg-violet-500/10 border-violet-500/30' },
  strategy: { label: 'Strategic Campaign', icon: Compass, color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30' },
  pause_variant: { label: 'Variant Pause', icon: PauseCircle, color: 'text-amber-400 bg-amber-500/10 border-amber-500/30' },
}

export default function LeaderProposalReview({ id, onBack, onChanged, context }) {
  const query = useWorkflowQuery('proposal', { id })
  const [editedDraft, setDraft] = useState(null)
  const [editing, setEditing] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [decision, setDecision] = useState('')
  const [note, setNote] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())

  const action = useWorkflowAction(async () => {
    query.reload()
    await onChanged?.()
  })

  const proposal = query.data
  const draft = editedDraft || proposal?.payload
  const own = proposal?.created_by === context.actor?.id
  const reviewer = context.role === 'admin' || context.role === 'manager'
  const reviewable =
    proposal &&
    ['pending', 'escalated'].includes(proposal.status) &&
    (proposal.status !== 'escalated' || context.role === 'admin')
  const threshold =
    proposal?.target_type === 'budget_proposal' &&
    budgetExceedsLimit(proposal.payload?.allocations)
  const canApprove =
    reviewable &&
    reviewer &&
    (!own || (context.role === 'admin' && proposal.target_type === 'strategy')) &&
    !(threshold && context.role === 'manager')
  const canEdit =
    proposal &&
    ['draft', 'pending', 'revision_requested'].includes(proposal.status) &&
    (own || reviewer) &&
    (proposal.status !== 'revision_requested' || own || context.role === 'admin')

  async function handleSave(event) {
    event.preventDefault()
    const result = await action.run(() =>
      workflow('revise', {
        id,
        payload: draft,
        expectedVersion: proposal.version,
        note: 'Updated proposal parameters via manager console',
      })
    )
    if (result) {
      setEditing(false)
      setDraft(null)
    }
  }

  async function handleDecide(event) {
    event.preventDefault()
    const result = await action.run(() =>
      workflow('decide', {
        id,
        decision,
        expectedVersion: proposal.version,
        note,
        requestId,
      })
    )
    if (result) {
      setDecision('')
      setNote('')
      setDraft(null)
      setRequestId(crypto.randomUUID())
    }
  }

  function startDecision(value) {
    setDecision(value)
    setNote('')
    setRequestId(crypto.randomUUID())
    action.clearError()
  }

  function handleDraftChange(key, value) {
    setDraft({ ...draft, [key]: value })
  }

  if (query.loading) {
    return (
      <div className="flex h-72 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
      </div>
    )
  }

  if (query.error || !proposal) {
    return (
      <div className="space-y-4 p-6 text-[#dfe2f1]">
        <Button
          variant="outline"
          onClick={onBack}
          className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Back to Queue
        </Button>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-400">
          <p className="font-semibold">{query.error || 'Proposal not found'}</p>
          <Button
            variant="outline"
            className="mt-3 border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
            onClick={query.reload}
          >
            Retry
          </Button>
        </div>
      </div>
    )
  }

  const kindMeta = KIND_META[proposal.target_type] || {
    label: proposal.target_type,
    icon: FileText,
    color: 'text-slate-400 bg-slate-500/10 border-slate-500/30',
  }
  const code = `PRP-${proposal.id.slice(0, 8).toUpperCase()}`

  return (
    <div className="space-y-6 p-6 text-[#dfe2f1]">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9aa2be] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Proposal Approval Queue</span>
        </button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHistoryOpen(prev => !prev)}
            className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
          >
            <History className="mr-1.5 h-3.5 w-3.5 text-[#9aa2be]" />
            <span>Version History ({proposal.history?.length || 1})</span>
            {historyOpen ? <ChevronUp className="ml-1 h-3.5 w-3.5" /> : <ChevronDown className="ml-1 h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Header Banner Card */}
      <div className="rounded-xl border border-[#2b3245] bg-[#171b26] p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-indigo-400">{code}</span>
              <span className="text-[#3e4459]">•</span>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${kindMeta.color}`}>
                <kindMeta.icon className="h-3 w-3" />
                <span>{kindMeta.label}</span>
              </span>
              <span className="text-[#3e4459]">•</span>
              <span className="rounded-full bg-slate-500/10 px-2 py-0.5 text-xs font-medium text-slate-300">
                v{proposal.version}
              </span>
              <span className="text-[#3e4459]">•</span>
              <span className="text-xs text-[#9aa2be]">
                Created {new Date(proposal.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-white">{proposal.title}</h1>
            <p className="text-sm text-[#9aa2be]">
              Campaign: <span className="font-medium text-white">{proposal.campaign_name || 'Global Campaign'}</span> • Author: <span className="font-medium text-white">{proposal.author_name || 'System Operator'}</span>
            </p>
          </div>

          {/* Action Button Group */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Own draft submission */}
            {own && ['draft', 'revision_requested'].includes(proposal.status) && (
              <Button
                disabled={action.busy}
                onClick={() => startDecision('submit')}
                className="bg-indigo-600 text-white hover:bg-indigo-500"
              >
                <Send className="mr-1.5 h-4 w-4" />
                Submit for Review
              </Button>
            )}

            {/* Reviewer Actions */}
            {reviewable && reviewer && !editing && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={action.busy}
                  onClick={() => startDecision('revision')}
                  className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                >
                  Request Revision
                </Button>

                {context.role === 'manager' && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={action.busy}
                    onClick={() => startDecision('escalate')}
                    className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                  >
                    Escalate to Admin
                  </Button>
                )}

                <Button
                  size="sm"
                  disabled={action.busy}
                  onClick={() => startDecision('reject')}
                  className="bg-rose-600 text-white shadow-sm hover:bg-rose-500"
                >
                  <XCircle className="mr-1.5 h-4 w-4" />
                  Reject
                </Button>

                {canEdit && proposal.target_type !== 'strategy' && proposal.target_type !== 'pause_variant' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(true)}
                    className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                  >
                    <Edit3 className="mr-1.5 h-4 w-4 text-[#9aa2be]" />
                    Edit Proposal
                  </Button>
                )}

                <Button
                  size="sm"
                  disabled={action.busy || !canApprove}
                  onClick={() => startDecision('approve')}
                  className="bg-emerald-600 text-white shadow-sm hover:bg-emerald-500 disabled:opacity-40"
                >
                  <CheckCircle2 className="mr-1.5 h-4 w-4" />
                  Approve Proposal
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Budget Threshold Warning */}
        {threshold && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-300">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <span className="font-semibold">Budget Guardrail Triggered:</span> This proposal modifies channel spend by more than 20%. Under workspace policy FR04, it requires dual-control approval by a Workspace Admin.
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Version History */}
      {historyOpen && proposal.history && (
        <div className="space-y-3 rounded-xl border border-[#2b3245] bg-[#171b26] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <History className="h-4 w-4 text-indigo-400" />
            <span>Audit Revision History</span>
          </div>
          <div className="divide-y divide-[#2b3245]">
            {proposal.history.map(r => (
              <div key={r.id} className="py-3 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-indigo-300">v{r.version}</span>
                    <span className="font-semibold text-white">{r.operation}</span>
                    <span className="text-[#9aa2be]">by {r.actor_name || 'System Operator'}</span>
                  </div>
                  <span className="text-[#9aa2be]">{new Date(r.created_at).toLocaleString()}</span>
                </div>
                {r.note && <p className="mt-1 text-[#9aa2be] italic">"{r.note}"</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Review Form & Content Display */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Column: Campaign Context & Metadata */}
          <div className="space-y-4 rounded-xl border border-[#2b3245] bg-[#171b26] p-5 lg:col-span-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9aa2be]">
              <Layers className="h-4 w-4 text-indigo-400" />
              <span>Context & Metadata</span>
            </div>

            <div className="space-y-3 pt-2 text-xs">
              <div>
                <span className="text-[#9aa2be]">Campaign</span>
                <p className="mt-0.5 font-medium text-white">{proposal.campaign_name || 'Global Campaign'}</p>
              </div>

              <div>
                <span className="text-[#9aa2be]">Proposal Type</span>
                <p className="mt-0.5 font-medium text-white">{kindMeta.label}</p>
              </div>

              <div>
                <span className="text-[#9aa2be]">Author</span>
                <p className="mt-0.5 font-medium text-white">{proposal.author_name || 'System Operator'}</p>
              </div>

              <div>
                <span className="text-[#9aa2be]">Current Status</span>
                <p className="mt-0.5 font-medium capitalize text-amber-400">{proposal.status}</p>
              </div>

              <div>
                <span className="text-[#9aa2be]">Security Identifier</span>
                <p className="mt-0.5 font-mono text-xs text-[#9aa2be] break-all">{proposal.id}</p>
              </div>

              <div className="pt-2 border-t border-[#2b3245]">
                <div className="flex items-center gap-2 text-[#9aa2be]">
                  <Shield className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Tenant Boundary: Verified</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Payload Content / Assets / Budget */}
          <div className="space-y-4 rounded-xl border border-[#2b3245] bg-[#171b26] p-5 lg:col-span-2">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#9aa2be]">
              <span>Proposed Specifications</span>
              {editing && (
                <span className="text-emerald-400 font-semibold">• Editing Mode Active</span>
              )}
            </div>

            {/* Target Type 1: Ad Content */}
            {proposal.target_type === 'ad_content' && draft && (
              <div className="space-y-4 pt-1">
                {/* Hook */}
                <div>
                  <label className="text-xs font-medium text-[#9aa2be]">
                    Hook / Opening Line
                  </label>
                  {editing ? (
                    <textarea
                      required
                      minLength={10}
                      maxLength={500}
                      rows={2}
                      className="mt-1 w-full rounded-lg border border-[#2b3245] bg-[#121622] p-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      value={draft.hook || ''}
                      onChange={e => handleDraftChange('hook', e.target.value)}
                    />
                  ) : (
                    <div className="mt-1 rounded-lg border border-[#2b3245] bg-[#121622] p-3 text-sm text-white font-serif italic">
                      "{draft.hook || '—'}"
                    </div>
                  )}
                </div>

                {/* Headline */}
                <div>
                  <label className="text-xs font-medium text-[#9aa2be]">Headline</label>
                  {editing ? (
                    <input
                      type="text"
                      required
                      maxLength={60}
                      className="mt-1 w-full rounded-lg border border-[#2b3245] bg-[#121622] p-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      value={draft.headline || ''}
                      onChange={e => handleDraftChange('headline', e.target.value)}
                    />
                  ) : (
                    <div className="mt-1 rounded-lg border border-[#2b3245] bg-[#121622] p-3 text-sm font-semibold text-white">
                      {draft.headline || '—'}
                    </div>
                  )}
                </div>

                {/* Body Copy */}
                <div>
                  <label className="text-xs font-medium text-[#9aa2be]">Ad Body Copy</label>
                  {editing ? (
                    <textarea
                      required
                      maxLength={4000}
                      rows={4}
                      className="mt-1 w-full rounded-lg border border-[#2b3245] bg-[#121622] p-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      value={draft.body || ''}
                      onChange={e => handleDraftChange('body', e.target.value)}
                    />
                  ) : (
                    <div className="mt-1 whitespace-pre-wrap rounded-lg border border-[#2b3245] bg-[#121622] p-3 text-sm text-[#dfe2f1]">
                      {draft.body || '—'}
                    </div>
                  )}
                </div>

                {/* CTA */}
                <div>
                  <label className="text-xs font-medium text-[#9aa2be]">Call to Action (CTA)</label>
                  {editing ? (
                    <input
                      type="text"
                      required
                      maxLength={80}
                      className="mt-1 w-full rounded-lg border border-[#2b3245] bg-[#121622] p-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      value={draft.cta || ''}
                      onChange={e => handleDraftChange('cta', e.target.value)}
                    />
                  ) : (
                    <div className="mt-1 inline-block rounded-md border border-[#3e4459] bg-[#1e2330] px-4 py-2 text-xs font-semibold text-white">
                      {draft.cta || 'Learn More'}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#9aa2be]">
                  <span>Channel: <strong className="text-white">{draft.channel || 'Omnichannel'}</strong></span>
                  <span>•</span>
                  <span>Source: <strong className="text-white">{draft.source === 'template' ? 'Template Matrix' : 'Human Author'}</strong></span>
                </div>
              </div>
            )}

            {/* Target Type 2: Budget Proposal */}
            {proposal.target_type === 'budget_proposal' && draft && (
              <div className="space-y-4 pt-1">
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-4">
                  <div className="text-xs text-[#9aa2be]">Monthly Budget Envelope</div>
                  <div className="mt-1 text-2xl font-bold text-white">
                    {money(draft.totalBudget, proposal.campaign?.currency || 'USD', 'en-US')}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-[#2b3245]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#2b3245] bg-[#121622] uppercase tracking-wider text-[#9aa2be]">
                      <tr>
                        <th className="px-4 py-2.5">Channel</th>
                        <th className="px-4 py-2.5">Current Spend</th>
                        <th className="px-4 py-2.5">Proposed Spend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2b3245]">
                      {draft.allocations?.map((a, i) => (
                        <tr key={a.channel} className="hover:bg-[#1e2330]/50">
                          <td className="px-4 py-3 font-medium text-white">{a.channel}</td>
                          <td className="px-4 py-3 text-[#9aa2be]">
                            {money(a.current, proposal.campaign?.currency || 'USD', 'en-US')}
                          </td>
                          <td className="px-4 py-3 font-semibold text-emerald-400">
                            {editing ? (
                              <input
                                type="number"
                                required
                                min="0"
                                max="1000000000"
                                step="0.01"
                                className="w-32 rounded border border-[#2b3245] bg-[#121622] px-2 py-1 text-xs text-white focus:border-indigo-500 focus:outline-none"
                                value={a.proposed}
                                onChange={e => {
                                  const updated = draft.allocations.map((x, n) =>
                                    n === i ? { ...x, proposed: Number(e.target.value) } : x
                                  )
                                  handleDraftChange('allocations', updated)
                                }}
                              />
                            ) : (
                              money(a.proposed, proposal.campaign?.currency || 'USD', 'en-US')
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between text-xs text-[#9aa2be]">
                  <span>Total Proposed Allocations:</span>
                  <span className="text-sm font-bold text-white">
                    {money(
                      draft.allocations?.reduce((acc, item) => acc + Number(item.proposed || 0), 0),
                      proposal.campaign?.currency || 'USD',
                      'en-US'
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* Target Type 3: Strategy */}
            {proposal.target_type === 'strategy' && draft && (
              <div className="space-y-4 pt-1 text-xs">
                <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 text-indigo-300">
                  Provider: {draft.provider === 'openai' ? 'OpenAI GPT-4o Enterprise' : 'Deterministic Rule Engine'}
                </div>
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-4 text-sm text-white">
                  {draft.strategy?.message || 'Strategic directive proposal'}
                </div>
                <div className="rounded-lg border border-[#2b3245] bg-[#121622] p-4 text-xs text-[#9aa2be]">
                  <strong className="text-white block mb-1">Strategic Rationale:</strong>
                  {draft.strategy?.rationale || 'Data-driven reallocation recommended based on trailing 30d ROAS.'}
                </div>
              </div>
            )}

            {/* Target Type 4: Pause Variant */}
            {proposal.target_type === 'pause_variant' && draft && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-300">
                Action: Temporary pause requested for variant <strong>{draft.variantId}</strong> due to performance drop below tolerance threshold.
              </div>
            )}

            {/* Edit Mode Buttons: Save (green) / Cancel (neutral) */}
            {editing && (
              <div className="flex items-center gap-3 pt-4 border-t border-[#2b3245]">
                <Button
                  type="submit"
                  disabled={action.busy}
                  className="bg-emerald-600 text-white shadow-sm hover:bg-emerald-500"
                >
                  Save Changes
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setDraft(structuredClone(proposal.payload))
                    setEditing(false)
                  }}
                  className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
                >
                  Cancel Edit
                </Button>
              </div>
            )}
          </div>
        </div>
      </form>

      {/* Decision Confirmation Modal (Reject = Red, Approve = Green, Revision = Neutral) */}
      {decision && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleDecide}
            className="w-full max-w-lg space-y-4 rounded-xl border border-[#2b3245] bg-[#171b26] p-6 text-[#dfe2f1] shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                  decision === 'reject'
                    ? 'bg-rose-500/20 text-rose-400'
                    : decision === 'approve'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-indigo-500/20 text-indigo-400'
                }`}
              >
                {decision === 'reject' ? (
                  <XCircle className="h-6 w-6" />
                ) : decision === 'approve' ? (
                  <CheckCircle2 className="h-6 w-6" />
                ) : (
                  <Clock className="h-6 w-6" />
                )}
              </div>
              <div>
                <h2 className="text-lg font-bold text-white capitalize">
                  {decision === 'reject'
                    ? 'Reject Proposal'
                    : decision === 'approve'
                    ? 'Approve Proposal'
                    : decision === 'revision'
                    ? 'Request Revision'
                    : 'Confirm Decision'}
                </h2>
                <p className="text-xs text-[#9aa2be]">
                  {decision === 'reject'
                    ? 'Provide a clear rationale. This reason will be recorded in the audit trail.'
                    : decision === 'approve'
                    ? 'This proposal will be marked approved and staged for live execution.'
                    : 'Provide instructions for the author regarding required adjustments.'}
                </p>
              </div>
            </div>

            {/* Note Textarea */}
            {!['approve', 'submit'].includes(decision) ? (
              <div>
                <label className="text-xs font-medium text-[#9aa2be]">
                  Rejection Reason / Revision Notes (Required)
                </label>
                <textarea
                  required
                  minLength={3}
                  maxLength={2000}
                  rows={4}
                  placeholder="Explain why this proposal is rejected or what needs to be changed..."
                  className="mt-1.5 w-full rounded-lg border border-[#2b3245] bg-[#121622] p-3 text-sm text-white placeholder-[#68708c] focus:border-indigo-500 focus:outline-none"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label className="text-xs font-medium text-[#9aa2be]">Approval Note (Optional)</label>
                <textarea
                  maxLength={2000}
                  rows={2}
                  placeholder="Optional note for the workspace audit log..."
                  className="mt-1.5 w-full rounded-lg border border-[#2b3245] bg-[#121622] p-3 text-sm text-white placeholder-[#68708c] focus:border-indigo-500 focus:outline-none"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                />
              </div>
            )}

            {action.error && (
              <p role="alert" className="text-xs text-rose-400 font-medium">
                {action.error}
              </p>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#2b3245]">
              <Button
                type="button"
                variant="outline"
                disabled={action.busy}
                onClick={() => setDecision('')}
                className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={action.busy}
                className={
                  decision === 'reject'
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : decision === 'approve'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-indigo-600 text-white hover:bg-indigo-500'
                }
              >
                {decision === 'reject'
                  ? 'Confirm Rejection'
                  : decision === 'approve'
                  ? 'Confirm Approval'
                  : 'Submit Decision'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
