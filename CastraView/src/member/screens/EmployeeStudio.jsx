import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'
import WorkflowPanel from '@/leader/components/WorkflowPanel'
import WorkflowComposer from '@/leader/screens/WorkflowComposer'
import LeaderProposalReview from '@/leader/components/LeaderProposalReview'
import EmployeePage from '../components/EmployeePage'

export default function EmployeeStudio({ onBack,onSubmissions,onChanged }) {
  const { t,language }=useLanguage()
  const [id,setId]=useState(null)
  const [revision,setRevision]=useState(0)
  const context=useWorkflowQuery('context')
  const changed=()=>{setRevision(n=>n+1);onChanged?.()}
  return <EmployeePage eyebrow="AI STUDIO // CONTENT WORKSPACE" title={language==='vi'?'Không gian sáng tạo nội dung':'Content Studio Workspace'} description={language==='vi'?'Soạn copy, headline, hook và dùng mẫu từ chiến lược đã duyệt.':'Compose copy, headlines and hooks, or use an approved strategy template.'} onBack={onBack}>
    <div className="flex flex-wrap gap-2 border-b border-border pb-4"><Button variant="outline" onClick={()=>{setId(null);setRevision(n=>n+1)}}>{t('employeeSettings.createDraft')}</Button><Button variant="outline" onClick={onSubmissions}>{t('navigation.mySubmissions')}</Button></div>
    <WorkflowPanel bare query={context}>{context.data && (id ? <LeaderProposalReview compact key={id} id={id} context={context.data} onBack={()=>setId(null)} onChanged={changed} /> : <WorkflowComposer compact key={revision} context={context.data} kind="content" revision={revision} onCreated={value=>{setId(value);changed()}} />)}</WorkflowPanel>
  </EmployeePage>
}
