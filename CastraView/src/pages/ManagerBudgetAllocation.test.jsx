import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import ManagerBudgetAllocation from './ManagerBudgetAllocation'
import { workflow } from '../services/leaderWorkflow'

vi.mock('../services/leaderWorkflow', () => ({workflow:vi.fn()}))
const campaign = { id:'campaign',name:'GreenStep',currency:'VND',budget:100,channels:['Meta','Google Ads'],allocations:{Meta:50,'Google Ads':50} }
beforeEach(() => vi.clearAllMocks())

it('does not submit an unbalanced budget, even through form submission', async () => {
  render(<ManagerBudgetAllocation campaign={campaign} onCreated={vi.fn()} />)
  fireEvent.change(screen.getByRole('spinbutton',{name:'Ngân sách Meta'}),{target:{value:'75'}})
  expect(screen.getByRole('button',{name:'Gửi đề xuất'})).toBeDisabled()
  fireEvent.submit(screen.getByRole('button',{name:'Gửi đề xuất'}).closest('form'))
  expect(workflow).not.toHaveBeenCalled()
})

it('preserves the request ID on failure and only opens a persisted proposal', async () => {
  workflow.mockRejectedValueOnce(new Error('Database unavailable')).mockResolvedValueOnce({id:'saved'})
  const onCreated = vi.fn()
  const user = userEvent.setup()
  render(<ManagerBudgetAllocation campaign={campaign} onCreated={onCreated} />)
  await user.click(screen.getByRole('button',{name:'Gửi đề xuất'}))
  await waitFor(() => expect(workflow).toHaveBeenCalledOnce())
  expect(onCreated).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button',{name:'Gửi đề xuất'}))
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith('saved'))
  expect(workflow.mock.calls[0][1].requestId).toBe(workflow.mock.calls[1][1].requestId)
  expect(workflow.mock.calls[1][1].payload).toEqual({totalBudget:100,allocations:[{channel:'Meta',current:50,proposed:50},{channel:'Google Ads',current:50,proposed:50}]})
})
