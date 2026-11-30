import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import TaskBoard from './TaskBoard'
import EmployeeTasks from './screens/EmployeeTasks'
import { employeeTasks } from '@/services/employeeTasks'
import { workflow } from '@/services/leaderWorkflow'

vi.mock('@/auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'employee-a' }, workspaceId: 'workspace-a' }) }))
vi.mock('@/services/employeeTasks', () => ({ employeeTasks: vi.fn(), TASK_LABELS: { todo: 'Todo' } }))
vi.mock('@/services/leaderWorkflow', () => ({ workflow: vi.fn() }))
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'vi')
  employeeTasks.mockResolvedValue({ items: [], total: 0 })
  workflow.mockResolvedValue({ items: [], total: 0 })
})
it.each([['manager embedded task board', <TaskBoard key="manager" operator embedded />], ['Leader task board', <TaskBoard key="leader" operator />], ['Employee tasks', <EmployeeTasks key="employee" />]])('%s only searches on Enter', async (_label, element) => {
  render(<LanguageProvider>{element}</LanguageProvider>)
  await waitFor(() => expect(employeeTasks).toHaveBeenCalledTimes(1))
  const search = screen.getByRole('textbox')
  await userEvent.type(search, ' GreenStep ')
  expect(employeeTasks).toHaveBeenCalledTimes(1)
  expect(search).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(employeeTasks).toHaveBeenCalledWith('list', expect.objectContaining({ search: 'GreenStep', offset: 0 }), expect.any(Object)))
  expect(screen.getByRole('textbox')).toBe(search)
})
