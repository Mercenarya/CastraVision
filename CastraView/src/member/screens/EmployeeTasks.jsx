import { useSubmittedSearch } from '@/hooks/useSubmittedSearch'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { useEmployeeTasks } from '@/hooks/useEmployeeTasks'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'
import { TASK_LABELS } from '@/services/employeeTasks'
import WorkflowPanel from '@/leader/components/WorkflowPanel'
import EmployeePage from '../components/EmployeePage'
import EmployeeStatusBadge from '../components/EmployeeStatusBadge'
import TaskDetail from '../components/TaskDetail'

const field = 'block min-w-0 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm'
export default function EmployeeTasks({ initialId, onOpenProposal, onBack, onChanged }) {
  const { t,language } = useLanguage()
  const text=(vi,en)=>language==='vi'?vi:en
  const [id,setId]=useState(initialId)
  const [status,setStatus]=useState('')
  const [campaignId,setCampaign]=useState('')
  const [page,setPage]=useState(0)
  const {search,searchInput,setSearchInput,onSearchKeyDown}=useSubmittedSearch('',()=>setPage(0))
  const [revision,setRevision]=useState(0)
  const campaigns=useWorkflowQuery('campaigns',{limit:100})
  const query=useEmployeeTasks('list',{search,status,campaignId,limit:10,offset:page*10},revision)
  const changed=()=>{setRevision(n=>n+1);onChanged?.()}
  if(id) return <TaskDetail key={id} id={id} onBack={()=>{setId(null);changed()}} onChanged={changed} onOpenProposal={onOpenProposal} />
  return <EmployeePage eyebrow="EMPLOYEE WORKSPACE // TASKS" title={text('Nhiệm vụ được giao','My Assigned Tasks')} description={text('Nhiệm vụ của bạn trong những chiến dịch và Team được phân công.','Your tasks across assigned campaigns and Teams.')} count={query.data?.total} onBack={onBack}>
    <div className="grid min-w-0 gap-3 rounded-lg border border-border bg-background/40 p-4 md:grid-cols-3"><label className="min-w-0 space-y-1 text-xs">{t('employeeFlow.searchTask')}<input className={field} value={searchInput} onChange={e=>setSearchInput(e.target.value)} onKeyDown={onSearchKeyDown} /></label><label className="min-w-0 space-y-1 text-xs">{t('employeeFlow.filterStatus')}<select className={field} value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">{t('employeeFlow.allStatuses')}</option>{Object.keys(TASK_LABELS).map(s=><option key={s} value={s}>{t('employeeFlow.status.'+s)}</option>)}</select></label><label className="min-w-0 space-y-1 text-xs">{t('employeeFlow.filterCampaign')}<select className={field} value={campaignId} onChange={e=>{setCampaign(e.target.value);setPage(0)}}><option value="">{t('employeeFlow.allCampaigns')}</option>{campaigns.data?.items?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
    {campaigns.error && <p role="alert" className="text-destructive">{campaigns.error}<Button variant="outline" onClick={campaigns.reload}>{t('employeeFlow.retry')}</Button></p>}
    <WorkflowPanel bare query={query}><div className="space-y-3">{!query.data?.items?.length && <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">{t('employeeFlow.noTasks')}</p>}{query.data?.items?.map(task=><article key={task.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-background px-5 py-4"><div className="min-w-0 flex-1 basis-56"><h2 className="break-words text-sm! font-bold!">{task.title}</h2><p className="mt-2 break-words text-xs text-muted-foreground">{task.campaign_name} · {task.due_at?new Date(task.due_at).toLocaleString(language==='vi'?'vi-VN':'en-US'):t('employeeFlow.noDeadline')}</p></div><EmployeeStatusBadge status={task.status}/><Button variant="outline" size="sm" onClick={()=>setId(task.id)}>{t('employeeFlow.openTask')}</Button></article>)}</div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground"><span>{t('employeeFlow.taskTotal',{total:query.data?.total??0,page:page+1})}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={!page} onClick={()=>setPage(p=>p-1)}>{t('employeeFlow.previous')}</Button><Button variant="outline" size="sm" disabled={(page+1)*10>=(query.data?.total??0)} onClick={()=>setPage(p=>p+1)}>{t('employeeFlow.next')}</Button><Button variant="outline" size="sm" onClick={()=>{query.reload();onChanged?.()}}>{t('common.refresh')}</Button></div></div></WorkflowPanel>
  </EmployeePage>
}
