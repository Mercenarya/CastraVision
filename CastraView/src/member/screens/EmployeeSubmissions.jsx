import { useSubmittedSearch } from '@/hooks/useSubmittedSearch'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'
import { KIND_LABELS, STATUS_LABELS } from '@/services/leaderWorkflowContract'
import WorkflowPanel from '@/leader/components/WorkflowPanel'
import LeaderProposalReview from '@/leader/components/LeaderProposalReview'
import EmployeePage from '../components/EmployeePage'
import EmployeeStatusBadge from '../components/EmployeeStatusBadge'

const field='block min-w-0 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm'
export default function EmployeeSubmissions({ initialId,onBack,onChanged }) {
  const { t,language }=useLanguage()
  const text=(vi,en)=>language==='vi'?vi:en
  const [id,setId]=useState(initialId)
  const [status,setStatus]=useState('')
  const [kind,setKind]=useState('')
  const [page,setPage]=useState(0)
  const {search,searchInput,setSearchInput,onSearchKeyDown}=useSubmittedSearch('',()=>setPage(0))
  const [revision,setRevision]=useState(0)
  const context=useWorkflowQuery('context')
  const query=useWorkflowQuery('proposals',{mine:true,search,status,kind,limit:10,offset:page*10},revision)
  const changed=()=>{setRevision(n=>n+1);onChanged?.()}
  if(id) return <WorkflowPanel bare query={context}>{context.data && <LeaderProposalReview key={id} id={id} context={context.data} onBack={()=>{setId(null);changed()}} onChanged={changed} compact />}</WorkflowPanel>
  return <EmployeePage eyebrow="CREATIVE WORKFLOW // SUBMISSIONS" title={t('navigation.mySubmissions')} description={text('Theo dõi trạng thái duyệt, phiên bản và phản hồi cho các bản nháp của bạn.','Track approval status, revisions and feedback on your creative drafts.')} count={query.data?.total} onBack={onBack}>
    <div className="grid gap-3 rounded-lg border border-border bg-background/40 p-4 md:grid-cols-3"><label className="min-w-0 space-y-1 text-xs">{t('common.search')}<input className={field} value={searchInput} onChange={e=>setSearchInput(e.target.value)} onKeyDown={onSearchKeyDown} /></label><label className="min-w-0 space-y-1 text-xs">{t('employeeFlow.statusLabel')}<select className={field} value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">{t('employeeFlow.all')}</option>{Object.keys(STATUS_LABELS).map(s=><option key={s} value={s}>{t('employeeFlow.status.'+s)}</option>)}</select></label><label className="min-w-0 space-y-1 text-xs">{t('employeeFlow.kindLabel')}<select className={field} value={kind} onChange={e=>{setKind(e.target.value);setPage(0)}}><option value="">{t('employeeFlow.all')}</option>{Object.keys(KIND_LABELS).map(s=><option key={s} value={s}>{t('employeeFlow.kind.'+s)}</option>)}</select></label></div>
    <WorkflowPanel bare query={query}><div className="space-y-3">{!query.data?.items?.length && <p className="p-8 text-center text-muted-foreground">{t('employeeFlow.noProposals')}</p>}{query.data?.items?.map(p=>{
      const mediaCount = p.payload?.mediaAssets?.length || p.payload?.mediaAssetIds?.length || 0
      const mediaNames = (p.payload?.mediaAssets || []).map(a => a.filename).filter(Boolean).join(', ')
      return <article key={p.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-background px-5 py-4"><div className="min-w-0 flex-1 basis-56"><p className="text-[10px]! font-bold! text-violet">{t('employeeFlow.kind.'+p.target_type)} · v{p.version}</p><button type="button" className="mt-1 break-words text-left text-sm! font-bold! hover:text-info" onClick={()=>setId(p.id)}>{p.title}</button><p className="mt-1 break-words text-xs text-muted-foreground">{p.campaign_name} · {new Date(p.created_at).toLocaleString(language==='vi'?'vi-VN':'en-US')}</p><div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">{p.payload?.source === 'ai' && <span className="rounded border border-violet/30 bg-violet/10 px-2 py-0.5 text-violet">AI Content Gen</span>}{mediaCount > 0 && <span className="rounded border border-info/30 bg-info/10 px-2 py-0.5 text-info">{mediaCount} Media{mediaNames ? `: ${mediaNames}` : ''}</span>}</div>{p.reject_reason && <p className="mt-2 text-xs text-coral">{p.reject_reason}</p>}</div><EmployeeStatusBadge status={p.status}/><Button variant="outline" size="sm" onClick={()=>setId(p.id)}>{t(p.status==='revision_requested'?'employeeLive.editResubmit':'employeeLive.viewProposal')}</Button></article>
    })}</div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground"><span>{query.data?.total??0} · {t('employeeFlow.page',{page:page+1})}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={!page} onClick={()=>setPage(p=>p-1)}>{t('employeeFlow.previous')}</Button><Button variant="outline" size="sm" disabled={(page+1)*10>=(query.data?.total??0)} onClick={()=>setPage(p=>p+1)}>{t('employeeFlow.next')}</Button><Button variant="outline" size="sm" onClick={changed}>{t('common.refresh')}</Button></div></div></WorkflowPanel>
  </EmployeePage>
}
