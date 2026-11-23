import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { useWorkflowQuery } from '@/hooks/useLeaderWorkflow'
import ManagerPerformanceOverview from './ManagerPerformanceOverview'

vi.mock('@/hooks/useLeaderWorkflow', () => ({ useWorkflowQuery: vi.fn() }))
vi.mock('@/leader/components/WorkflowCampaignSelect', () => ({ default: () => <select aria-label="Chiến dịch" /> }))

it('keeps unavailable data separate from zero and exposes retry', async () => {
  const reload = vi.fn()
  useWorkflowQuery.mockReturnValue({ data: null, error: 'Không thể tải dữ liệu', loading: false, reload })
  render(<ManagerPerformanceOverview workspaceName="GreenStep" onNavigate={vi.fn()} />)
  expect(screen.getByRole('alert')).toHaveTextContent('Không thể tải dữ liệu')
  expect(screen.queryByText('0×')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Làm mới' }))
  expect(reload).toHaveBeenCalledOnce()
})

it('uses observed totals, handles undefined ratios and keeps report navigation', async () => {
  useWorkflowQuery.mockReturnValue({ data: { rowCount: 1, currency: 'VND', spend: 100, revenue: 0, impressions: 10, conversions: 0, roas: 0, cpa: null, channels: [] }, loading: false })
  const navigate = vi.fn()
  render(<ManagerPerformanceOverview workspaceName="GreenStep" onNavigate={navigate} />)
  expect(screen.getByText('0.00×')).toBeInTheDocument()
  expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Xuất báo cáo' }))
  expect(navigate).toHaveBeenCalledWith('reports')
})
