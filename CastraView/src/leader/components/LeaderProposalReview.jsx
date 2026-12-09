import { useLanguage } from '@/hooks/useLanguage'
import { useEffect, useId, useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AgentContentValidation } from '../../components/campaigns/AgentContentValidation'
import WorkflowPanel from './WorkflowPanel'
import ContentPolicyErrors from '@/components/ContentPolicyErrors'
import { policyRulesFor } from '@/utils/contentPolicy'
import { useWorkflowAction, useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import { workflow } from '../../services/leaderWorkflow'
import { getMediaAccess } from '@/services/mediaService'
import { getMetaHierarchy, publishApprovedAdToMeta } from '@/services/metaAdsService'
import EmployeeStatusBadge from '@/member/components/EmployeeStatusBadge'
import { budgetExceedsLimit, money } from '../../services/leaderWorkflowContract'

const field = 'w-full rounded-lg border border-border bg-background p-3 text-sm'
const MEDIA_STORAGE_UNAVAILABLE_KEY = 'castravision.mediaStorageUnavailable'

function isMediaStorageMarkedUnavailable() {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(MEDIA_STORAGE_UNAVAILABLE_KEY) === '1'
  } catch {
    return false
  }
}

function markMediaStorageUnavailable() {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(MEDIA_STORAGE_UNAVAILABLE_KEY, '1')
  } catch {
    // ignore storage errors
  }
}

export default function LeaderProposalReview({ id, onBack, onChanged, context, compact = false }) {
  const { t, language } = useLanguage()
  const query = useWorkflowQuery('proposal', { id })
  const [editedDraft, setDraft] = useState(null)
  const [editing, setEditing] = useState(false)
  const [history, setHistory] = useState(false)
  const [decision, setDecision] = useState('')
  const [note, setNote] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [mediaPreview, setMediaPreview] = useState({})
  const [metaHierarchy, setMetaHierarchy] = useState(null)
  const [selectedMetaAdsetId, setSelectedMetaAdsetId] = useState('')
  const [metaPageId, setMetaPageId] = useState(() => {
    try { return localStorage.getItem('castravision.metaPageId') || '' } catch { return '' }
  })
  const [metaSyncState, setMetaSyncState] = useState({ busy: false, error: '', result: null })
  const action = useWorkflowAction(async () => { query.reload(); await onChanged?.() })
  const proposal = query.data
  const feedbackHeading = useId()
  const latestRevision = proposal?.history?.filter(entry => entry.operation === 'revision').reduce((latest, entry) => !latest || entry.version > latest.version ? entry : latest, null)
  const revisionReason = proposal?.reject_reason?.trim() || latestRevision?.note?.trim()
  const revisionTime = latestRevision?.created_at ? new Date(latestRevision.created_at) : null
  const draft = editedDraft || proposal?.payload
  const own = proposal?.created_by === context.actor.id
  const isManager = context.role === 'admin'
  const reviewer = isManager || context.role === 'manager'
  const reviewable = proposal && ['pending', 'escalated'].includes(proposal.status) && (proposal.status !== 'escalated' || isManager)
  const threshold = proposal?.target_type === 'budget_proposal' && budgetExceedsLimit(proposal.payload.allocations)
  const isBudgetProposal = proposal?.target_type === 'budget_proposal'
  const canApprove = reviewable && reviewer && (!own || isManager && proposal.target_type === 'strategy') && (!isBudgetProposal || isManager) && !(threshold && context.role === 'manager')
  const canEdit = proposal && ['draft', 'pending', 'revision_requested'].includes(proposal.status) && (own || reviewer) && (!isBudgetProposal || isManager) && (proposal.status !== 'revision_requested' || own || isManager)

  useEffect(() => {
    if (!proposal || proposal.target_type !== 'ad_content' || (!reviewable && proposal.status !== 'approved')) return undefined
    const controller = new AbortController()
    let active = true
    Promise.resolve(getMetaHierarchy({ status: 'ALL', signal: controller.signal }))
      .then((res) => {
        if (active && res?.status === 'success') setMetaHierarchy(res)
      })
      .catch(() => {})
    return () => { active = false; controller.abort() }
  }, [proposal?.id, proposal?.target_type, proposal?.status, reviewable])

  const metaAdSets = metaHierarchy?.flat_adsets || []
  const resolvedMetaCampaignId = draft?.meta_campaign_id || proposal?.campaign?.meta_campaign_id || ''
  const matchingAdSets = resolvedMetaCampaignId
    ? metaAdSets.filter(as => String(as.campaign_id) === String(resolvedMetaCampaignId))
    : metaAdSets
  const activeAdsetId = selectedMetaAdsetId || draft?.adset_id || matchingAdSets[0]?.adset_id || ''

  async function syncToMetaAds(targetAdsetId = activeAdsetId) {
    if (!proposal || proposal.target_type !== 'ad_content') return
    setMetaSyncState({ busy: true, error: '', result: null })
    try {
      let mediaUrl = ''
      const firstAsset = draft?.mediaAssets?.[0] || (draft?.mediaAssetIds?.[0] ? { id: draft.mediaAssetIds[0] } : null)
      if (firstAsset?.url && /^https?:\/\//i.test(firstAsset.url)) {
        mediaUrl = firstAsset.url
      } else if (firstAsset?.id && !firstAsset?.local_validation_only && (!firstAsset?.serverState || firstAsset.serverState === 'allowed') && !isMediaStorageMarkedUnavailable()) {
        try {
          const accessRes = await getMediaAccess(firstAsset.id)
          if (accessRes?.url) mediaUrl = accessRes.url
        } catch {
          // Tiếp tục đồng bộ nội dung nếu media chưa có URL Storage
        }
      }
      const synced = await publishApprovedAdToMeta({
        proposal,
        draft,
        adsetId: targetAdsetId,
        adName: draft?.headline || proposal.title,
        pageId: metaPageId,
        mediaUrl,
      })
      setMetaSyncState({ busy: false, error: '', result: synced })
    } catch (err) {
      const rawMessage = err?.message || 'Không thể đồng bộ lên Meta Ads.'
      const isDevModeError = /chế độ phát triển|development mode|1885183/i.test(rawMessage)
      const isExpiredAdSetError = /đã hết hạn|ngày kết thúc|has ended|end_time/i.test(rawMessage)
      const msg = err?.code === 'META_PAGE_ID_REQUIRED'
        ? 'Thiếu Facebook Page ID (FB_PAGE_ID). Vui lòng nhập Facebook Page ID ở ô bên trên rồi bấm "Đồng bộ & Chạy quảng cáo Meta (ACTIVE)".'
        : isDevModeError
          ? `${rawMessage} — Gợi ý: Hãy chuyển Facebook App trên developers.facebook.com từ Development sang Live Mode và đảm bảo Fanpage (Page ID) đang ở trạng thái Công khai (Published).`
          : isExpiredAdSetError
            ? `${rawMessage} — Gợi ý: Chọn một Nhóm quảng cáo (Ad Set) khác còn hạn ở ô phía trên, hoặc nhờ Marketing Manager gia hạn "Ngày kết thúc" / tạo Nhóm quảng cáo mới trong trang Quản lý Chiến dịch.`
            : rawMessage
      setMetaSyncState({ busy: false, error: msg, result: null })
    }
  }
  async function save(event) {
    event.preventDefault()
    const result = await action.run(() => workflow('revise', { id, payload: draft, expectedVersion: proposal.version, note: t('employeeFlow.reviseNote') }))
    if (result) { setEditing(false); setDraft(null) }
  }
  async function decide(event) {
    event.preventDefault()
    const currentDecision = decision
    const result = await action.run(() => workflow('decide', { id, decision: currentDecision, expectedVersion: proposal.version, note, requestId }))
    if (result) {
      setDecision(''); setNote(''); setDraft(null); setRequestId(crypto.randomUUID())
      if (currentDecision === 'approve' && proposal?.target_type === 'ad_content' && activeAdsetId) {
        await syncToMetaAds(activeAdsetId)
      }
    }
  }
  function choose(value) { setDecision(value); setNote(''); setRequestId(crypto.randomUUID()); action.clearError() }
  function change(key, value) { setDraft({ ...draft, [key]: value }) }
  return <div className={compact ? 'min-w-0 space-y-5' : 'space-y-5 p-6'}>
    <Button variant="outline" onClick={onBack}>{t('employeeFlow.backQueue')}</Button>
    <WorkflowPanel title={t('employeeFlow.reviewTitle')} query={query} action={action}>
      {proposal && draft && <>
        <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">{proposal.title}</h1><p className="mt-1 flex flex-wrap items-center gap-2 text-sm">{t('employeeFlow.kind.' + proposal.target_type)} · <EmployeeStatusBadge status={proposal.status} /> · v{proposal.version}</p><p className="mt-1 text-xs text-muted-foreground">{proposal.id}</p></div><Button variant="outline" onClick={() => setHistory(x => !x)}>{t('employeeFlow.history')}</Button></header>
        {proposal.status === 'revision_requested' && <section aria-labelledby={feedbackHeading} className="min-w-0 space-y-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-card-foreground">
          <h2 id={feedbackHeading} className="flex items-center gap-2 font-semibold"><MessageSquareText aria-hidden="true" className="size-5 shrink-0 text-warning" />{t('employeeFlow.revisionReason')}</h2>
          {(latestRevision?.actor_name || revisionTime && !Number.isNaN(revisionTime.getTime())) && <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {latestRevision?.actor_name && <p>{t('employeeFlow.feedbackFrom')}: {latestRevision.actor_name}</p>}
            {revisionTime && !Number.isNaN(revisionTime.getTime()) && <time dateTime={revisionTime.toISOString()}>{revisionTime.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}</time>}
          </div>}
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">{revisionReason || t('employeeFlow.revisionReasonUnavailable')}</p>
          <p className="text-xs text-muted-foreground">{t('employeeFlow.revisionNextStep')}</p>
        </section>}
        {history && <div className="space-y-3 rounded-lg border border-border p-4"><h2 className="font-bold">{t('employeeFlow.versionHistory')}</h2>{proposal.history.map(r => <article key={r.id} className="border-t border-border pt-2"><p>v{r.version} · {r.operation} · {r.actor_name} · {new Date(r.created_at).toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US')}</p><p className="text-sm text-muted-foreground">{r.note}</p><details><summary>{t('employeeFlow.versionContent')}</summary><pre className="overflow-x-auto whitespace-pre-wrap text-xs">{JSON.stringify(r.payload, null, 2)}</pre></details></article>)}</div>}
        {threshold && <p role="status" className="rounded-lg bg-warning/15 p-3 text-warning">{t('employeeFlow.budgetThreshold')}</p>}
        <form onSubmit={save} className="space-y-4">
          {proposal.target_type === 'ad_content' && <>{[['hook', t('employeeFlow.hook'), 500], ['headline', t('employeeFlow.headline'), 60], ['body', t('employeeFlow.body'), 4000], ['cta', t('employeeFlow.cta'), 80]].map(([key, label, max]) => <label className="block" key={key}>{label}{editing ? <textarea required minLength={key === 'hook' ? 10 : 1} maxLength={max} className={field} value={draft[key] || ''} aria-invalid={policyRulesFor(action.policyError,key).length>0} aria-describedby={'review-policy-'+key} onChange={e => change(key, e.target.value)} /> : <p className="mt-1 whitespace-pre-wrap rounded-lg border border-border p-3">{draft[key]}</p>}<ContentPolicyErrors error={action.policyError} field={key} id={'review-policy-'+key} /></label>)}<p>{t('employeeFlow.channels')}: {draft.channel}</p><p className="text-sm text-muted-foreground">{t('employeeFlow.contentSource')}: {draft.source === 'ai' ? 'AI Content Gen' : draft.source === 'template' ? t('employeeFlow.templateSource') : t('employeeFlow.manualSource')}</p>
            {(draft.mediaAssets?.length > 0 || draft.mediaAssetIds?.length > 0) && (
              <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-4">
                <p className="text-sm font-semibold text-foreground">Tệp Media đính kèm (Ảnh / Video)</p>
                <div className="space-y-2">
                  {(draft.mediaAssets?.length ? draft.mediaAssets : draft.mediaAssetIds.map(mid => ({ id: mid }))).map((asset) => {
                    const preview = mediaPreview[asset.id]
                    const isVideo = String(asset.mime || '').startsWith('video/') || /\.(mp4|mov|webm)$/i.test(asset.filename || '')
                    const inlineUrl = asset.previewDataUrl || asset.url || ''
                    const displayUrl = preview?.url || inlineUrl
                    const storageUnavailable = isMediaStorageMarkedUnavailable()
                    const isLocalOnlyWithoutPreview = (Boolean(asset.local_validation_only) || (asset.serverState && asset.serverState !== 'allowed') || storageUnavailable) && !inlineUrl
                    return (
                      <div key={asset.id} className="space-y-2 rounded-lg border border-border bg-background p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-foreground">{asset.filename || `Asset ${String(asset.id).slice(0, 8)}`}</p>
                            <p className="text-muted-foreground">
                              {isVideo ? 'Video' : 'Ảnh/Tệp'}
                              {asset.size ? ` · ${(asset.size / 1024).toFixed(1)} KB` : ''}
                              {asset.state ? ` · Trạng thái: ${asset.state}` : ''}
                              {asset.local_validation_only ? ' · Kiểm duyệt nội bộ' : ''}
                            </p>
                          </div>
                          {!inlineUrl && !isLocalOnlyWithoutPreview && !preview?.error && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                try {
                                  const res = await getMediaAccess(asset.id)
                                  if (res?.url) setMediaPreview(prev => ({ ...prev, [asset.id]: { url: res.url, isVideo } }))
                                } catch (err) {
                                  if (err?.status === 502 || err?.status === 503) markMediaStorageUnavailable()
                                  setMediaPreview(prev => ({ ...prev, [asset.id]: { error: 'Tệp đang dùng kiểm duyệt nội bộ hoặc Storage chưa lưu tệp gốc.' } }))
                                }
                              }}
                            >
                              Xem media
                            </Button>
                          )}
                        </div>
                        {displayUrl && ((preview?.isVideo ?? isVideo) ? <video src={displayUrl} controls className="max-h-56 w-full rounded bg-black" /> : <img src={displayUrl} alt={asset.filename || 'Media'} className="max-h-48 rounded object-contain" />)}
                        {isLocalOnlyWithoutPreview && <p className="text-muted-foreground">Tệp đã vượt qua kiểm duyệt nội bộ (chưa bật Supabase Storage để xem lại trực tiếp).</p>}
                        {preview?.error && <p className="text-muted-foreground">{preview.error}</p>}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            {(draft.adset_id || draft.adset_name || draft.campaign_name || (proposal.target_type === 'ad_content' && (reviewable || proposal.status === 'approved'))) && (
              <div className="space-y-2 rounded-xl border border-info/30 bg-info/10 p-4 text-xs">
                <p className="font-semibold text-foreground">Đích đồng bộ Meta Ads (chạy quảng cáo ACTIVE sau khi duyệt)</p>
                <p className="text-muted-foreground">
                  Chiến dịch: <span className="font-medium text-foreground">{draft.campaign_name || proposal.campaign?.name || resolvedMetaCampaignId || 'Theo chiến dịch đề xuất'}</span>
                  {' · '}
                  Nhóm quảng cáo: <span className="font-medium text-foreground">{draft.adset_name || matchingAdSets.find(a => a.adset_id === activeAdsetId)?.adset_name || activeAdsetId || 'Chưa chọn'}</span>
                </p>
                {reviewer && (reviewable || proposal.status === 'approved') && matchingAdSets.length > 0 && (
                  <label className="block space-y-1">
                    <span className="text-muted-foreground">Xác nhận nhóm quảng cáo (Ad Set) đích:</span>
                    <select
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground"
                      value={activeAdsetId}
                      onChange={e => setSelectedMetaAdsetId(e.target.value)}
                    >
                      {matchingAdSets.map(as => (
                        <option key={as.adset_id} value={as.adset_id}>
                          {as.adset_name} ({as.status || 'PAUSED'})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {reviewer && (reviewable || proposal.status === 'approved') && (
                  <label className="block space-y-1">
                    <span className="text-muted-foreground">Facebook Page ID (bắt buộc nếu Workspace chưa cấu hình FB_PAGE_ID):</span>
                    <input
                      type="text"
                      placeholder="Nhập Facebook Page ID (ví dụ: 123456789012345)"
                      className="w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground"
                      value={metaPageId}
                      onChange={e => {
                        const val = e.target.value
                        setMetaPageId(val)
                        try { localStorage.setItem('castravision.metaPageId', val) } catch { /* ignore */ }
                      }}
                    />
                  </label>
                )}
                {reviewer && proposal.status === 'approved' && !metaSyncState.result && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={metaSyncState.busy || !activeAdsetId}
                    onClick={() => syncToMetaAds(activeAdsetId)}
                  >
                    {metaSyncState.busy ? 'Đang đồng bộ Meta Ads…' : 'Đồng bộ & Chạy quảng cáo Meta (ACTIVE)'}
                  </Button>
                )}
                {metaSyncState.result && (
                  <p className="font-medium text-success">
                    Đã đồng bộ &amp; kích hoạt quảng cáo ACTIVE trên Meta Ads · Creative: {metaSyncState.result.metaCreativeId} · Ad: {metaSyncState.result.metaAdId}
                  </p>
                )}
                {metaSyncState.error && (
                  <p className="text-destructive">{metaSyncState.error}</p>
                )}
              </div>
            )}
          </>}
          {proposal.target_type === 'ad_content' && (
            <AgentContentValidation
              proposalTitle={proposal.title}
              hook={draft.hook || ''}
              headline={draft.headline || ''}
              body={draft.body || ''}
              cta={draft.cta || ''}
              channel={draft.channel || 'Meta'}
              campaignName={proposal.campaign?.name || context?.workspace?.name || ''}
              onApplyImproved={canEdit ? (improved) => {
                setEditing(true)
                setDraft({
                  ...draft,
                  hook: (improved.hook || '').slice(0, 500),
                  headline: (improved.headline || '').slice(0, 60),
                  body: (improved.body || '').slice(0, 4000),
                  cta: (improved.cta || '').slice(0, 80),
                })
              } : undefined}
            />
          )}
          {proposal.target_type === 'budget_proposal' && <><h2 className="font-bold">{t('employeeFlow.monthlyBudget')}: {money(draft.totalBudget, proposal.campaign?.currency, language === 'vi' ? 'vi-VN' : 'en-US')}</h2><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th>{t('employeeFlow.channels')}</th><th>{t('employeeFlow.current')}</th><th>{t('employeeFlow.proposed')}</th></tr></thead><tbody>{draft.allocations?.map((a, i) => <tr key={a.channel} className="border-t border-border"><td className="py-3">{a.channel}</td><td>{money(a.current, proposal.campaign?.currency, language === 'vi' ? 'vi-VN' : 'en-US')}</td><td>{editing ? <input aria-label={t('employeeFlow.allocation') + ' ' + a.channel} required type="number" min="0" max="1000000000" step="0.01" className={field} value={a.proposed} onChange={e => change('allocations', draft.allocations.map((x, n) => n === i ? { ...x, proposed: Number(e.target.value) } : x))} /> : money(a.proposed, proposal.campaign?.currency, language === 'vi' ? 'vi-VN' : 'en-US')}</td></tr>)}</tbody></table></div><p>{t('employeeFlow.proposedTotal')}: {money(draft.allocations?.reduce((n, a) => n + Number(a.proposed), 0), proposal.campaign?.currency, language === 'vi' ? 'vi-VN' : 'en-US')}</p></>}
          {proposal.target_type === 'strategy' && <><p className="rounded-lg bg-info/10 p-3 text-info">{t('employeeFlow.source')}: {draft.provider === 'openai' ? t('employeeFlow.aiProvider') : t('employeeFlow.fallback')} · {draft.warning || t('employeeFlow.noProviderWarning')}</p><p>{draft.strategy?.message}</p><p>{draft.strategy?.rationale}</p>{draft.strategy?.budget_allocation?.map(a => <p key={a.channel}>{a.channel}: {a.percentage}%</p>)}<AgentContentValidation mode="strategy" strategyObjective={proposal.title} campaignName={proposal.campaign?.name || context?.workspace?.name || ''} strategyContext={{ title: proposal.title, message: draft.strategy?.message || '', rationale: draft.strategy?.rationale || '' }} /></>}
          {proposal.target_type === 'pause_variant' && <p>{t('employeeFlow.pauseNotice', {id: draft.variantId})}</p>}
          {canEdit && proposal.target_type !== 'strategy' && proposal.target_type !== 'pause_variant' && <div className="flex gap-2">{editing ? <><Button disabled={action.busy}>{t('employeeFlow.saveChanges')}</Button><Button type="button" variant="outline" onClick={() => { setDraft(structuredClone(proposal.payload)); setEditing(false) }}>{t('employeeFlow.cancelEdit')}</Button></> : <Button type="button" variant="outline" onClick={event => { event.preventDefault(); setEditing(true) }}>{proposal.target_type === 'budget_proposal' ? t('employeeFlow.editAllocation') : t('employeeFlow.editCopy')}</Button>}</div>}
        </form>
        <div className="flex flex-wrap gap-3 border-t border-border pt-4">
          {own && ['draft', 'revision_requested'].includes(proposal.status) && <Button disabled={action.busy} onClick={() => choose('submit')}>{t('employeeFlow.submitReview')}</Button>}
          {reviewable && reviewer && <><Button disabled={action.busy || !canApprove} onClick={() => choose('approve')}>{t('employeeFlow.approve')}</Button><Button variant="outline" disabled={action.busy} onClick={() => choose('revision')}>{t('employeeFlow.requestRevision')}</Button><Button variant="destructive" disabled={action.busy} onClick={() => choose('reject')}>{t('employeeFlow.reject')}</Button>{context.role === 'manager' && <Button variant="outline" disabled={action.busy} onClick={() => choose('escalate')}>{t('employeeFlow.escalate')}</Button>}</>}
        </div>
        {own && reviewer && <p className="text-sm text-muted-foreground">{t('employeeFlow.selfApprovalNotice')}</p>}
        <p className="text-sm text-muted-foreground">{t('employeeFlow.approvalNotice')}</p>
      </>}
    </WorkflowPanel>
    {decision && <div role="dialog" aria-modal="true" aria-label={t('employeeFlow.confirmDecision')} className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4"><form onSubmit={decide} className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-card p-6"><h2 className="text-xl font-bold">{t('employeeFlow.confirm')}: {t('employeeFlow.' + ({submit:'submitReview',approve:'approve',revision:'requestRevision',reject:'reject',escalate:'escalate'}[decision] || 'confirm'))}</h2>{!['approve', 'submit'].includes(decision) && <label className="block">{t('employeeFlow.reason')}<textarea required minLength={3} maxLength={2000} className={field} value={note} onChange={e => setNote(e.target.value)} /></label>}{action.error && <div role="alert" className="text-destructive">{action.error}<ContentPolicyErrors error={action.policyError} /></div>}<div className="flex gap-3"><Button disabled={action.busy}>{t('employeeFlow.confirm')}</Button><Button type="button" variant="outline" disabled={action.busy} onClick={() => setDecision('')}>{t('employeeFlow.cancel')}</Button></div></form></div>}
  </div>
}
