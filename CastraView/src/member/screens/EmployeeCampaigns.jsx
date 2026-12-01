import { useLanguage } from '@/hooks/useLanguage'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import WorkflowPanel from '../../leader/components/WorkflowPanel'
import { useWorkflowQuery } from '../../hooks/useLeaderWorkflow'
import EmployeePage from '../components/EmployeePage'
import EmployeeStatusBadge from '../components/EmployeeStatusBadge'

function CampaignDetail({ id, onBack, teamName }) {
  const { t } = useLanguage()
  const query = useWorkflowQuery('campaign', { id })
  return <WorkflowPanel title={t('employeeFlow.campaignDetail')} query={query}><Button variant="outline" onClick={onBack}>{t('employeeFlow.back')}</Button>{query.data && <><h2 className="break-words text-xl font-bold">{query.data.name}</h2><p>{t('employeeFlow.team')}: {query.data.team_name || teamName || t('employeeLive.noTeam')}</p><p>{t('employeeFlow.statusLabel')}: {t('employeeFlow.status.' + query.data.status)}</p><p>{t('employeeFlow.channels')}: {query.data.channels?.join(' · ')}</p><p className="text-sm text-muted-foreground">{t('employeeFlow.campaignReadOnly')}</p></>}</WorkflowPanel>
}

export default function EmployeeCampaigns({ onBack }) {
  const { t } = useLanguage()
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const searchHintId = useId()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(null)
  const query = useWorkflowQuery('campaigns', { search, status, limit: 10, offset: page * 10 })
  function searchCampaigns(event) {
    event.preventDefault()
    const next = searchInput.trim()
    if (next === search && page === 0) query.reload()
    setSearch(next)
    setPage(0)
  }
  if (selected) return <CampaignDetail key={selected} id={selected} teamName={query.data?.items?.find(item=>item.id===selected)?.team_name} onBack={() => { setSelected(null); query.reload() }} />
  return <EmployeePage eyebrow="EMPLOYEE WORKSPACE // CAMPAIGNS" title={t('employeeFlow.assignedCampaigns')} description={t('employeeFlow.campaignReadOnly')} count={query.data?.total} onBack={onBack}>
    <form role="search" className="flex flex-wrap items-end gap-3" onSubmit={searchCampaigns}>
      <label className="min-w-0">{t('employeeFlow.searchCampaign')}<input aria-describedby={searchHintId} className="block w-full rounded border border-border bg-background p-2" value={searchInput} onChange={event => setSearchInput(event.target.value)} /></label>
      <label>{t('employeeFlow.statusLabel')}<select className="block rounded border border-border bg-background p-2" value={status} onChange={event => { setStatus(event.target.value); setPage(0) }}><option value="">{t('employeeFlow.all')}</option>{['draft', 'active', 'paused', 'completed'].map(value => <option key={value} value={value}>{t('employeeFlow.status.' + value)}</option>)}</select></label>
      <Button type="button" variant="outline" onClick={() => query.reload()}>{t('employeeFlow.refresh')}</Button>
    </form>
    <p id={searchHintId} className="text-xs text-muted-foreground">{t('employeeFlow.searchOnEnter')}</p>
    <WorkflowPanel bare query={query}>
    {!query.data?.items?.length && <p>{t('employeeFlow.noCampaigns')}</p>}
    <div className="grid gap-4 md:grid-cols-2">{query.data?.items?.map(campaign => <article key={campaign.id} className="min-w-0 space-y-4 rounded-xl border border-border bg-background p-5"><EmployeeStatusBadge status={campaign.status}/><h2 className="break-words text-lg! font-bold!">{campaign.name}</h2><p className="break-words text-xs text-muted-foreground">{t('employeeFlow.team')}: {campaign.team_name}</p><div className="border-t border-border pt-3"><p className="mb-1 text-[10px] uppercase text-muted-foreground">{t('employeeFlow.channels')}</p><p className="text-sm">{campaign.channels?.join(' · ')}</p></div><Button variant="outline" size="sm" onClick={() => setSelected(campaign.id)}>{t('employeeFlow.viewDetail')}</Button></article>)}</div>
    <div className="flex items-center justify-between"><span>{t('employeeFlow.campaignTotal', { total: query.data?.total ?? 0, page: page + 1 })}</span><div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage(value => value - 1)}>{t('employeeFlow.previous')}</Button><Button variant="outline" disabled={(page + 1) * 10 >= (query.data?.total ?? 0)} onClick={() => setPage(value => value + 1)}>{t('employeeFlow.next')}</Button></div></div>
  </WorkflowPanel></EmployeePage>
}
