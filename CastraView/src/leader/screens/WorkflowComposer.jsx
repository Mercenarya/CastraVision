import ContentSafetyCheck from '../../components/ContentSafetyCheck'
import MediaUpload from '@/components/media/MediaUpload'
import ContentPolicyErrors from '@/components/ContentPolicyErrors'
import { policyRulesFor } from '@/utils/contentPolicy'
import { AgentContentAssistant } from '../../components/campaigns/AgentContentAssistant'
import { AgentContentValidation } from '../../components/campaigns/AgentContentValidation'
import { TrendingKeywordExplorer } from '../../components/campaigns/TrendingKeywordExplorer'
import { useLanguage } from '@/hooks/useLanguage'
import { usePersistedState } from '@/lib/browserCache'
import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import WorkflowPanel from '../components/WorkflowPanel'
import WorkflowCampaignSelect from '../components/WorkflowCampaignSelect'
import { useWorkflowAction, useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import { workflow } from '../../services/leaderWorkflow'

const field = 'w-full rounded-lg border border-border bg-background p-3'

export default function WorkflowComposer({ kind, onCreated, revision, context, compact = false }) {
  const { t } = useLanguage()
  const draftKey = `composer:${kind || 'default'}`
  const [campaignId, setCampaignId] = usePersistedState(`${draftKey}:campaignId`, '')
  const [selectedCampaign, setSelectedCampaign] = useState(null)
  const [adSetId, setAdSetId] = usePersistedState(`${draftKey}:adSetId`, '')
  const [selectedAdSet, setSelectedAdSet] = useState(null)
  const [title, setTitle] = usePersistedState(`${draftKey}:title`, '')
  const [audience, setAudience] = usePersistedState(`${draftKey}:audience`, '')
  const [strategyId, setStrategyId] = useState('')
  const [strategyDetail, setStrategyDetail] = useState(null)
  const strategies = useWorkflowQuery('proposals', { kind: 'strategy', status: 'approved', limit: 100 }, revision)
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [payload, setPayload] = usePersistedState(`${draftKey}:payload`, {
    hook: '',
    headline: '',
    body: '',
    cta: '',
    channel: 'Meta',
    source: 'manual',
  })
  const action = useWorkflowAction()
  const policyErrorId = useId()
  const invalid = name => policyRulesFor(action.rawError, name).length > 0
  const activeStrategyItem = strategies.data?.items?.find(s => s.id === strategyId)
  const strategyContext = strategyDetail?.id === strategyId
    ? strategyDetail
    : activeStrategyItem
      ? { title: activeStrategyItem.title, message: '', rationale: '' }
      : null

  async function useStrategy() {
    const result = await action.run(() => workflow('proposal', { id: strategyId }))
    if (!result) return
    const strategy = result.payload.strategy
    setCampaignId(result.campaign_id)
    setSelectedCampaign({ id: result.campaign_id, name: result.campaign_name || activeStrategyItem?.campaign_name || '' })
    setStrategyDetail({ id: strategyId, title: result.title, message: strategy.message, rationale: strategy.rationale })
    setTitle(t('employeeFlow.templateTitle', {title: result.title}).slice(0, 120))
    setPayload({ hook: strategy.message.slice(0, 500), headline: strategy.message.slice(0, 60), body: strategy.rationale.slice(0, 4000), cta: t('employeeFlow.defaultCta'), channel: 'Meta', source: 'template', strategyId })
    setRequestId(crypto.randomUUID())
  }

  function applyAgentContent(generated, mode = 'replace') {
    const sections = generated?.sections
    const rawReply = typeof generated === 'string' ? generated : (generated?.reply || '')
    const nextHook = (sections?.hook || rawReply.split('\n')[0] || '').slice(0, 500)
    const nextHeadline = (sections?.headline || '').slice(0, 60)
    const nextBody = (sections?.body || rawReply || '').slice(0, 4000)
    const nextCta = (sections?.cta || '').slice(0, 80)
    const nextTitle = (sections?.proposal_title || '').slice(0, 120)

    const fillOnly = mode === 'fill-empty'
    if (nextTitle && (!fillOnly || !title.trim())) {
      setTitle(nextTitle)
    }
    change(setPayload, {
      ...payload,
      hook: (!fillOnly || !payload.hook.trim()) ? nextHook : payload.hook,
      headline: nextHeadline && (!fillOnly || !payload.headline.trim()) ? nextHeadline : payload.headline,
      body: (!fillOnly || !payload.body.trim()) ? nextBody : payload.body,
      cta: nextCta && (!fillOnly || !payload.cta.trim()) ? nextCta : payload.cta,
      source: 'ai',
    })
  }
  function change(setter, value) { setter(value); setRequestId(crypto.randomUUID()); action.clearError() }
  async function submit(event) {
    event.preventDefault()
    const payloadToSend = kind === 'content'
      ? {
          ...payload,
          ...(selectedCampaign?.meta_campaign_id ? { meta_campaign_id: selectedCampaign.meta_campaign_id } : {}),
          ...(selectedCampaign?.name ? { campaign_name: selectedCampaign.name } : {}),
          ...(adSetId ? { adset_id: adSetId, adset_name: selectedAdSet?.adset_name || selectedAdSet?.name || '' } : {}),
        }
      : payload
    const result = await action.run(() => kind === 'strategy'
      ? workflow('generate', { campaignId, objective: title, audience, requestId })
      : workflow('submit', { campaignId, kind: 'ad_content', title, payload: payloadToSend, requestId, submit: false }))
    if (result) onCreated(result.id)
  }
  return <div className={compact ? 'min-w-0' : 'p-6'}><WorkflowPanel bare={compact} title={compact ? undefined : kind === 'strategy' ? t('employeeFlow.strategyStudio') : t('employeeFlow.contentStudio')} action={action}>
    <p className="text-muted-foreground">{kind === 'strategy' ? t('employeeFlow.strategyDescription') : t('employeeFlow.contentDescription')}</p>
    {kind === 'strategy' && (
      <div className="mb-4">
        <TrendingKeywordExplorer
          campaignName={
            selectedAdSet
              ? `${selectedCampaign?.name || ''} — ${selectedAdSet.adset_name || selectedAdSet.name}`
              : (selectedCampaign?.name || '')
          }
          onSelectKeyword={(kw) => {
            change(setAudience, audience ? `${audience}, ${kw}` : kw)
          }}
          onApplyStrategy={({ objective, audience: nextAudience }) => {
            if (objective) setTitle(objective.slice(0, 120))
            if (nextAudience) setAudience(nextAudience.slice(0, 2000))
            setRequestId(crypto.randomUUID())
            action.clearError()
          }}
        />
      </div>
    )}
    {kind === 'content' && (
      <div className="mb-4">
        <AgentContentAssistant
          channel={payload.channel}
          campaignName={selectedCampaign?.name || activeStrategyItem?.campaign_name || context?.workspace?.name || ''}
          strategyContext={strategyContext}
          applyLabel="Áp dụng toàn bộ"
          onApplyContent={applyAgentContent}
        />
      </div>
    )}
    {kind === 'content' && <div className="space-y-3 rounded-lg border border-border p-3"><label className="block">{t('employeeFlow.approvedStrategy')}<select className={field} value={strategyId} onChange={e => setStrategyId(e.target.value)}><option value="">{t('employeeFlow.chooseStrategy')}</option>{strategies.data?.items.map(s => <option value={s.id} key={s.id}>{s.title} · {s.campaign_name}</option>)}</select></label>{strategies.error && <p role="alert">{strategies.error}</p>}<Button variant="outline" disabled={!strategyId || action.busy} onClick={useStrategy}>{t('employeeFlow.useTemplate')}</Button><p className="text-xs text-muted-foreground">{t('employeeFlow.templateNotice')}</p></div>}
    <form className="space-y-4" onSubmit={submit}>
      <ContentPolicyErrors error={action.rawError} id={policyErrorId} />
      <WorkflowCampaignSelect
        value={campaignId}
        onChange={v => change(setCampaignId, v)}
        onSelectCampaign={setSelectedCampaign}
        adSetId={adSetId}
        onAdSetChange={(nextId, nextItem) => {
          setAdSetId(nextId)
          setSelectedAdSet(nextItem)
        }}
        showAdSetSelect
        revision={revision}
      />
      <label className="block">{kind === 'strategy' ? t('employeeFlow.strategyObjective') : t('employeeFlow.proposalTitle')}<input required minLength={3} maxLength={120} className={cn(field, 'aria-invalid:border-destructive')} aria-invalid={invalid('title') || invalid('objective') || undefined} aria-describedby={invalid('title') || invalid('objective') ? policyErrorId : undefined} value={title} onChange={e => change(setTitle, e.target.value)} /></label>
      {kind === 'strategy' ? <label className="block">{t('employeeFlow.audience')}<textarea required maxLength={2000} className={cn(field, 'aria-invalid:border-destructive')} aria-invalid={invalid('audience') || undefined} aria-describedby={invalid('audience') ? policyErrorId : undefined} value={audience} onChange={e => change(setAudience, e.target.value)} /></label> : <>
        <label className="block">{t('employeeFlow.channels')}<select className={field} value={payload.channel} onChange={e => change(setPayload, { ...payload, channel: e.target.value })}>{['Meta', 'Google Ads', 'TikTok'].map(x => <option key={x}>{x}</option>)}</select></label>
        {[['hook', t('employeeFlow.hook'), 500], ['headline', t('employeeFlow.headline'), 60], ['body', t('employeeFlow.body'), 4000], ['cta', t('employeeFlow.cta'), 80]].map(([key, label, max]) => <label className="block" key={key}>{label}<textarea required minLength={key === 'hook' ? 10 : 1} maxLength={max} className={cn(field, 'aria-invalid:border-destructive')} aria-invalid={invalid(key) || undefined} aria-describedby={invalid(key) ? policyErrorId : undefined} value={payload[key]} onChange={e => change(setPayload, { ...payload, [key]: e.target.value })} /><span className="text-xs text-muted-foreground">{payload[key].length}/{max}</span></label>)}
        <Button type="button" variant="outline" disabled={action.busy} onClick={() => action.run(async () => { await navigator.clipboard.writeText([payload.hook, payload.headline, payload.body, payload.cta].join('\n')); return true })}>{t('employeeFlow.copyContent')}</Button>
      </>}
      {kind === 'strategy' ? (
        <AgentContentValidation
          mode="strategy"
          strategyObjective={title}
          audience={audience}
          campaignName={selectedCampaign?.name || context?.workspace?.name || ''}
          onApplyImproved={(improved) => {
            if (improved.strategy_objective) {
              change(setTitle, improved.strategy_objective.slice(0, 120))
            }
            if (improved.audience) {
              change(setAudience, improved.audience.slice(0, 2000))
            }
          }}
        />
      ) : (
        <AgentContentValidation
          mode="content"
          proposalTitle={title}
          hook={payload.hook}
          headline={payload.headline}
          body={payload.body}
          cta={payload.cta}
          channel={payload.channel}
          campaignName={selectedCampaign?.name || activeStrategyItem?.campaign_name || context?.workspace?.name || ''}
          strategyContext={strategyContext}
          onApplyImproved={(improved) => applyAgentContent({ sections: improved }, 'replace')}
        />
      )}
      {kind === 'content' && context && <ContentSafetyCheck scopeKey={context.actor.id + ':' + context.workspace.id} fields={{ title, hook: payload.hook, headline: payload.headline, body: payload.body, cta: payload.cta }} />}
      {kind === 'content' && <MediaUpload key={campaignId} campaignId={campaignId} teamId={context?.teams?.[0]?.id || ''} purpose="creative" onPending={() => setPayload(current => ({ ...current, mediaAssetIds: [], mediaAssets: [] }))} onAllowed={asset => change(setPayload, {
        ...payload,
        mediaAssetIds: [asset.id],
        mediaAssets: [{
          id: asset.id,
          filename: asset.filename || '',
          mime: asset.mime || '',
          size: asset.size || 0,
          state: 'allowed',
          serverState: asset.serverState || asset.state || 'allowed',
          sha256: asset.sha256 || '',
        }],
      })} />}
      <div><Button disabled={action.busy || !campaignId}>{action.busy ? t('employeeFlow.processing') : kind === 'strategy' ? t('employeeFlow.generateStrategy') : t('employeeFlow.saveDraft')}</Button></div>
    </form>
  </WorkflowPanel></div>
}
