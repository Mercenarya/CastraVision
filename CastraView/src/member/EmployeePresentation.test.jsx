import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import EmployeeOverviewLive from './ui/EmployeeOverviewLive'
import EmployeeSubmissions from './screens/EmployeeSubmissions'
import EmployeeNotifications from './screens/EmployeeNotifications'
import EmployeeCampaigns from './screens/EmployeeCampaigns'
import { workflow } from '@/services/leaderWorkflow'

vi.mock('@/services/leaderWorkflow',()=>({workflow:vi.fn()}))
vi.mock('@/services/metaAdsService', () => ({
  getMetaHierarchy: vi.fn(async () => ({ status: 'success', campaigns: [], flat_adsets: [], flat_ads: [] })),
}))
const renderPage=element=>render(<LanguageProvider>{element}</LanguageProvider>)
beforeEach(()=>{vi.clearAllMocks();localStorage.setItem('castravision_language','en')})

test('campaign detail retains the verified Team name when its detail response only includes team_id',async()=>{
  const campaign={id:'campaign-real',name:'Actual campaign',team_id:'team-real',team_name:'Actual Team',status:'draft',channels:['Meta']}
  workflow.mockImplementation(async command=>command==='campaigns'?{items:[campaign],total:1}:{id:campaign.id,name:campaign.name,team_id:campaign.team_id,status:'draft',channels:['Meta']})
  renderPage(<EmployeeCampaigns />)
  fireEvent.click(await screen.findByRole('button',{name:'View details'}))
  await screen.findByText('Team: Actual Team')
  expect(screen.queryByRole('button',{name:/Create campaign/i})).not.toBeInTheDocument()
})

test('live overview routes exact task/proposal IDs and does not substitute preview identity or unavailable sprint totals',()=>{
  const onOpenTask=vi.fn(), onOpenProposal=vi.fn()
  renderPage(<EmployeeOverviewLive data={{context:{actor:{fullName:'Actual Employee'},workspace:{name:'GreenStep'},teams:[{name:'Actual Team'}]},tasks:{summary:{active:13,completed:4},items:[{id:'task-real',title:'Stored task',status:'todo'}]},counts:{pending:7,approved:4},proposals:{items:[{id:'proposal-real',title:'Stored submission',status:'pending'}]}}} onOpenTask={onOpenTask} onOpenProposal={onOpenProposal} />)
  fireEvent.click(screen.getByRole('button',{name:'Open task'}))
  fireEvent.click(screen.getByRole('button',{name:'Stored submission'}))
  expect(onOpenTask).toHaveBeenCalledWith('task-real')
  expect(onOpenProposal).toHaveBeenCalledWith('proposal-real')
  expect(screen.getByText(/Hello, Actual Employee/)).toBeInTheDocument()
  expect(screen.getAllByText(/Sprint is not configured/).length).toBeGreaterThan(0)
  expect(screen.queryByText(/Alex Mercer|14 \/ 16/)).not.toBeInTheDocument()
})

test('Employee submission filters always retain mine and reset pagination instead of showing another page under new search',async()=>{
  workflow.mockResolvedValue({items:[],total:21})
  renderPage(<EmployeeSubmissions />)
  await screen.findByText('No matching proposals.')
  fireEvent.click(screen.getByRole('button',{name:'Next'}))
  await waitFor(()=>expect(workflow).toHaveBeenCalledWith('proposals',expect.objectContaining({mine:true,offset:10}),expect.anything()))
  fireEvent.change(screen.getByRole('textbox'),{target:{value:'needle'}})
  expect(workflow.mock.calls.some(([command,params])=>command==='proposals'&&params.search==='needle')).toBe(false)
  fireEvent.keyDown(screen.getByRole('textbox'),{key:'Enter'})
  await waitFor(()=>expect(workflow).toHaveBeenCalledWith('proposals',expect.objectContaining({mine:true,offset:0,search:'needle'}),expect.anything()))
})

test('notifications route task and proposal targets independently and mark only the selected notification read',async()=>{
  workflow.mockImplementation(async command=>command==='read_notification'?{ok:true}:{unreadCount:1,items:[{id:'n-task',message:'Assigned task',entity_type:'workspace_task',entity_id:'actual-task',created_at:'2026-11-28T00:00:00Z',is_read:false},{id:'n-proposal',message:'Feedback',entity_type:'approval',entity_id:'actual-proposal',created_at:'2026-11-28T00:00:00Z',is_read:true}]})
  const task=vi.fn(), proposal=vi.fn()
  renderPage(<EmployeeNotifications onOpenTask={task} onOpenProposal={proposal}/>)
  fireEvent.click(await screen.findByRole('button',{name:'Open task'}))
  fireEvent.click(screen.getByRole('button',{name:'Open proposal'}))
  fireEvent.click(screen.getByRole('button',{name:'Mark as read'}))
  expect(task).toHaveBeenCalledWith('actual-task')
  expect(proposal).toHaveBeenCalledWith('actual-proposal')
  await waitFor(()=>expect(workflow).toHaveBeenCalledWith('read_notification',{id:'n-task'}))
})
