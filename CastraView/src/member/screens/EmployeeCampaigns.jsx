import { useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { Button } from '@/components/ui/button'
import WorkflowPanel from '@/leader/components/WorkflowPanel'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'
import EmployeeMetaCampaigns from './EmployeeMetaCampaigns'

function CampaignDetail({ campaign, onBack }) {
  const { t } = useLanguage()
  const query = useWorkflowQuery('campaign', { id: campaign.id })
  const detail = query.data
  return <WorkflowPanel title={t('employeeFlow.campaignDetail')} query={query}>
    <Button variant="outline" onClick={onBack}>{t('employeeFlow.back')}</Button>
    {detail && <>
      <h2 className="text-xl font-bold">{detail.name}</h2>
      <p>{t('employeeFlow.team')}: {detail.team_name || (detail.team_id === campaign.team_id ? campaign.team_name : '') || '—'}</p>
      <p>{t('employeeFlow.statusLabel')}: {t('employeeFlow.status.' + detail.status)}</p>
      <p>{t('employeeFlow.channels')}: {detail.channels?.join(' · ')}</p>
      <p className="text-sm text-muted-foreground">{t('employeeFlow.campaignReadOnly')}</p>
    </>}
  </WorkflowPanel>
}

export default function EmployeeCampaigns({ onBack }) {
  const { t } = useLanguage()
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(null)
  const query = useWorkflowQuery('campaigns', { search, status, limit: 10, offset: page * 10 })
  if (selected) return <CampaignDetail key={selected.id} campaign={selected} onBack={() => { setSelected(null); query.reload() }} />
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-4">
        <p className="text-sm font-medium text-muted-foreground">
          Chiến dịch được Manager ủy thác cho Team của bạn
        </p>
        <span className="rounded-full border border-info/30 bg-info/10 px-3 py-1 text-xs font-medium text-info">
          Phân quyền Employee · Chỉ xem (Read-Only)
        </span>
      </div>

      <EmployeeMetaCampaigns onBack={onBack} />

      <WorkflowPanel title={t('employeeFlow.assignedCampaigns')}>
    <p className="text-sm text-muted-foreground">{t('employeeFlow.campaignReadOnly')}</p>
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); setSearch(draft.trim()); setPage(0) }}>
      <label>{t('employeeFlow.searchCampaign')}<input className="block rounded border border-border bg-background p-2" value={draft} onChange={event => setDraft(event.target.value)} /></label>
      <label>{t('employeeFlow.statusLabel')}<select className="block rounded border border-border bg-background p-2" value={status} onChange={event => { setStatus(event.target.value); setPage(0) }}><option value="">{t('employeeFlow.all')}</option>{['draft', 'active', 'paused', 'completed'].map(value => <option key={value} value={value}>{t('employeeFlow.status.' + value)}</option>)}</select></label>
      <Button type="button" variant="outline" onClick={query.reload}>{t('employeeFlow.refresh')}</Button>
    </form>
    <WorkflowPanel bare query={query}>
      {!query.data?.items?.length && <p>{t('employeeFlow.noCampaigns')}</p>}
      {query.data?.items?.map(campaign => <article key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"><div><h2 className="font-semibold">{campaign.name}</h2><p>{campaign.team_name} · {t('employeeFlow.status.' + campaign.status)}</p></div><Button variant="outline" onClick={() => setSelected(campaign)}>{t('employeeFlow.viewDetail')}</Button></article>)}
      <div className="flex items-center justify-between"><span>{t('employeeFlow.campaignTotal', { total: query.data?.total ?? 0, page: page + 1 })}</span><div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(value => value - 1)}>{t('employeeFlow.previous')}</Button><Button variant="outline" disabled={(page + 1) * 10 >= (query.data?.total ?? 0)} onClick={() => setPage(value => value + 1)}>{t('employeeFlow.next')}</Button></div></div>
    </WorkflowPanel>
  </WorkflowPanel>
    </div>
  )
}
