import { useState } from 'react'
import MemberLayout from './MemberLayout'
import EmployeeOverviewLive from './ui/EmployeeOverviewLive'
import EmployeeCampaigns from './screens/EmployeeCampaigns'
import EmployeeReferences from './screens/EmployeeReferences'
import EmployeeStudio from './screens/EmployeeStudio'
import EmployeeSubmissions from './screens/EmployeeSubmissions'
import EmployeeNotifications from './screens/EmployeeNotifications'
import EmployeeSettings from './screens/EmployeeSettings'
import { useEmployeeOverview } from '../hooks/useEmployeeOverview'
import { useAuth } from '../auth/AuthContext'
import EmployeeTasks from './screens/EmployeeTasks'

export default function EmployeeWorkspace({ user, profile, page, setPage, logout }) {
  const auth = useAuth()
  const query = useEmployeeOverview(`${user.id}:${auth.workspaceId}`)
  const [selectedProposal, setSelectedProposal] = useState(null)
  const [selectedTask, setSelectedTask] = useState(null)
  function navigate(next) { setSelectedProposal(null); setSelectedTask(null); setPage(next) }
  function openProposal(id) { setSelectedProposal(id); setPage('submissions') }
  function openTask(id) { setSelectedTask(id); setPage('tasks') }
  return <MemberLayout user={user} profile={profile} workspaceId={auth.workspaceId} page={page} setPage={navigate} logout={logout} unreadCount={query.data?.notifications?.unreadCount} taskCount={query.data?.tasks?.summary.active}>
    <main className="min-w-0 space-y-5 text-foreground [--muted:var(--leader-overview-border)] [--card:var(--leader-overview-card)] [--border:var(--leader-overview-border)] [--background:var(--employee-inset)] [--muted-foreground:var(--leader-overview-muted)] [&_input]:max-w-full [&_select]:max-w-full [&_textarea]:max-w-full [&_input]:bg-background! [&_select]:bg-background! [&_textarea]:bg-background!">
      {page === 'overview' && <EmployeeOverviewLive {...query} onRefresh={query.refresh} onOpenPage={navigate} onOpenProposal={openProposal} onOpenTask={openTask} />}
      {(page === 'tasks' || page === 'emp-tasks') && <EmployeeTasks key={selectedTask || 'tasks'} initialId={selectedTask} onOpenProposal={openProposal} onChanged={query.refresh} onBack={()=>navigate('overview')} />}
      {(page === 'assigned-campaigns' || page === 'campaigns') && <EmployeeCampaigns onBack={()=>navigate('overview')} />}
      {(page === 'submissions' || page === 'reports' || page === 'approvals') && <EmployeeSubmissions key={selectedProposal || page} initialId={selectedProposal} onChanged={query.refresh} onBack={()=>navigate('overview')} />}
      {page === 'content' && <EmployeeStudio onChanged={query.refresh} onSubmissions={()=>navigate('submissions')} onBack={()=>navigate('overview')} />}
      {page === 'strategy' && <EmployeeReferences onBack={()=>navigate('overview')} />}
      {page === 'notifications' && <EmployeeNotifications onOpenProposal={openProposal} onOpenTask={openTask} onChanged={query.refresh} onBack={()=>navigate('overview')} />}
      {page === 'profile' && <EmployeeSettings user={user} membership={auth.membership} profile={profile} context={query.data?.context} onBack={()=>navigate('overview')} />}
    </main>
  </MemberLayout>
}
