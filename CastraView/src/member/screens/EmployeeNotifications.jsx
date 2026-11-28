import { useState } from 'react'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { useWorkflowQuery,useWorkflowAction } from '@/hooks/useLeaderWorkflow'
import { workflow } from '@/services/leaderWorkflow'
import WorkflowPanel from '@/leader/components/WorkflowPanel'
import EmployeePage from '../components/EmployeePage'

export default function EmployeeNotifications({ onBack,onOpenProposal,onOpenTask,onChanged }) {
  const { t,language }=useLanguage()
  const [page,setPage]=useState(0)
  const [revision,setRevision]=useState(0)
  const query=useWorkflowQuery('notifications',{limit:20,offset:page*20},revision)
  const action=useWorkflowAction(()=>{setRevision(n=>n+1);onChanged?.()})
  return <EmployeePage eyebrow="NOTIFICATIONS // EMPLOYEE" title={language==='vi'?'Thông báo của tôi':'My Notifications'} count={query.data ? t('employeeFlow.unread',{count:query.data.unreadCount}):undefined} onBack={onBack}>
    <WorkflowPanel bare query={query} action={action}><div className="space-y-3">{!query.data?.items?.length && <p className="p-8 text-center text-muted-foreground">{t('employeeFlow.noNotifications')}</p>}{query.data?.items?.map(n=><article key={n.id} className={`flex flex-wrap items-start gap-3 rounded-lg border bg-background p-4 ${n.is_read?'border-border':'border-info/35'}`}><Bell className={`mt-1 size-4 shrink-0 ${n.is_read?'text-muted-foreground':'text-info'}`}/><div className="min-w-0 flex-1 basis-52"><p className={`break-words text-sm ${n.is_read?'text-muted-foreground':'font-semibold'}`}>{n.message}</p><p className="mt-2 text-[11px] text-muted-foreground">{new Date(n.created_at).toLocaleString(language==='vi'?'vi-VN':'en-US')}</p><div className="mt-3 flex flex-wrap gap-2">{!n.is_read && <Button variant="outline" size="sm" disabled={action.busy} onClick={()=>action.run(()=>workflow('read_notification',{id:n.id}))}>{t('employeeFlow.markRead')}</Button>}{n.entity_type==='approval' && n.entity_id && <Button variant="outline" size="sm" onClick={()=>onOpenProposal(n.entity_id)}>{t('employeeFlow.openProposal')}</Button>}{n.entity_type==='workspace_task' && n.entity_id && <Button variant="outline" size="sm" onClick={()=>onOpenTask(n.entity_id)}>{t('employeeFlow.openTask')}</Button>}</div></div></article>)}</div><div className="flex items-center justify-between gap-3 border-t border-border pt-4"><span className="text-xs text-muted-foreground">{t('employeeFlow.page',{page:page+1})}</span><div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={()=>setPage(n=>n-1)}>{t('employeeFlow.previous')}</Button><Button variant="outline" disabled={query.data?.items?.length!==20} onClick={()=>setPage(n=>n+1)}>{t('employeeFlow.next')}</Button></div></div></WorkflowPanel>
  </EmployeePage>
}
