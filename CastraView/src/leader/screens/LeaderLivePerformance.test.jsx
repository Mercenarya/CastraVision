import { render as renderUI, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { workflow, downloadCsv } from '../../services/leaderWorkflow'
import { employeeTasks } from '../../services/employeeTasks'
import LeaderLivePerformance from './LeaderLivePerformance'
import { LanguageProvider } from '../../contexts/LanguageContext'

const render = element => renderUI(element, { wrapper: LanguageProvider })

vi.mock('../../services/leaderWorkflow', () => ({ workflow: vi.fn(), downloadCsv: vi.fn() }))
vi.mock('../../services/employeeTasks', () => ({ employeeTasks: vi.fn() }))

const campaign = { id: 'campaign-a', name: 'GreenStep Demo Campaign', team_name: 'Demo Team', channels: ['Meta'], status: 'draft', currency: 'VND', budget: 5000, allocations: { Meta: 5000 } }
const analytics = { rowCount: 2, currency: 'VND', spend: 500, revenue: 0, conversions: 0, cpa: null, roas: 0, campaignCount: 1, pendingCount: 3, channels: [{ channel: 'facebook', spend: 500, revenue: 0, conversions: 0, roas: 0, cpa: null }] }
const props = { context: { workspace: { name: 'GreenStep' }, teams: [{ name: 'Demo Team' }] }, overview: true, setPage: vi.fn(), onSelect: vi.fn() }

it('exposes campaign/date controls before the budget cards without a collapsed disclosure', async () => {
  render(<LeaderLivePerformance {...props} overview={false} />)
  const filters = await screen.findByRole('region', { name: 'Bộ lọc hiệu suất' })
  expect(filters.querySelector('select')).toBeInTheDocument()
  expect(filters.closest('details')).toBeNull()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Chiến dịch' }), 'campaign-a')
  await waitFor(() => expect(workflow).toHaveBeenCalledWith('analytics', expect.objectContaining({ campaignId: 'campaign-a' }), expect.any(Object)))
  expect(await screen.findByText('GreenStep Demo Campaign')).toBeInTheDocument()
})

it('explains an empty date range instead of leaving a blank performance dashboard', async () => {
  workflow.mockImplementation(async command => command === 'analytics' ? { ...analytics, rowCount: 0, channels: [] } : { items: [campaign], total: 1 })
  render(<LeaderLivePerformance {...props} overview={false} />)
  expect(await screen.findByText(/Không có dữ liệu hiệu suất trong khoảng ngày đang chọn/)).toBeInTheDocument()
})

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'vi')
  workflow.mockImplementation(async command => command === 'analytics' ? analytics : command === 'campaigns' ? { items: [campaign], total: 1 } : { items: [], total: 0 })
  employeeTasks.mockImplementation(async command => command === 'summary' ? { total: 10, completed: 4, active: 6, overdue: 1 } : { items: [], total: 6 })
})

it('uses real service results, distinguishes undefined ratios and exports exactly the selected aggregation', async () => {
  render(<LeaderLivePerformance {...props} />)
  await screen.findAllByText('0.00×')
  expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument()
  expect(screen.queryByText(/Marcus Vance|62,300|Sprint #22|4.65/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Xuất CSV hiệu suất' }))
  expect(downloadCsv).toHaveBeenCalledWith('leader-performance.csv', expect.any(Array), [expect.arrayContaining(['VND', 'facebook', 500, 0, 0, 0, null])])
  await userEvent.click(screen.getByRole('button', { name: /^GreenStep Demo Campaign/ }))
  expect(props.setPage).toHaveBeenCalledWith('campaigns', 'campaign-a')
})

it('does not show stale analytics while a different campaign loads or resolves an older request late', async () => {
  let finishOld
  workflow.mockImplementation(command => command === 'analytics' ? new Promise(resolve => { finishOld = resolve }) : Promise.resolve({ items: [campaign], total: 1 }))
  render(<LeaderLivePerformance {...props} />)
  await screen.findByRole('option', { name: 'GreenStep Demo Campaign (VND)' })
  workflow.mockImplementation(async command => command === 'analytics' ? { ...analytics, spend: 900 } : { items: [campaign], total: 1 })
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Chiến dịch' }), 'campaign-a')
  await waitFor(() => expect(workflow).toHaveBeenCalledWith('analytics', expect.objectContaining({ campaignId: 'campaign-a' }), expect.any(Object)))
  await waitFor(() => expect(screen.queryByText('Đang tải dữ liệu trong phạm vi được cấp…')).not.toBeInTheDocument())
  finishOld({ ...analytics, spend: 123456789 })
  await waitFor(() => expect(screen.queryByText(/123.456.789/)).not.toBeInTheDocument())
})

it('keeps permission errors separate from empty data and disables export', async () => {
  workflow.mockImplementation(async command => {
    if (command === 'analytics') throw new Error('Team access denied')
    return { items: [campaign], total: 1 }
  })
  render(<LeaderLivePerformance {...props} overview={false} />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Team access denied')
  expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled()
  expect(screen.queryByText('0.00×')).not.toBeInTheDocument()
  expect(employeeTasks).not.toHaveBeenCalled()
})

it('opens the exact pending proposal and preserves search focus during server refresh', async () => {
  workflow.mockImplementation(async command => command === 'proposals' ? { total: 1, items: [{ id: 'proposal-a', title: 'GreenStep copy', author_name: 'Demo Employee', created_at: '2026-11-27T00:00:00Z' }] } : command === 'analytics' ? analytics : { items: [campaign], total: 1 })
  render(<LeaderLivePerformance {...props} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Xem xét' }))
  expect(props.onSelect).toHaveBeenCalledWith('proposal-a')
  const search = screen.getByRole('textbox', { name: 'Tìm nội dung chờ duyệt' })
  await userEvent.type(search, 'Green')
  expect(search).toHaveFocus()
  expect(search).toHaveValue('Green')
  expect(workflow.mock.calls.filter(([command,params])=>command==='proposals' && params.search==='Green')).toHaveLength(0)
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(workflow).toHaveBeenCalledWith('proposals', expect.objectContaining({ search: 'Green', offset: 0 }), expect.any(Object)))
})

it('saves a balanced draft through the existing RPC and prevents duplicate save clicks', async () => {
  workflow.mockImplementation(async command => command === 'submit' ? { id: 'saved-draft', version: 1 } : command === 'analytics' ? analytics : { items: [campaign], total: 1 })
  render(<LeaderLivePerformance {...props} overview={false} initialCampaign="campaign-a" />)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu nháp phân bổ' })).toBeEnabled())
  const save = screen.getByRole('button', { name: 'Lưu nháp phân bổ' })
  await userEvent.click(save)
  expect(workflow).toHaveBeenCalledWith('submit', expect.objectContaining({ campaignId: 'campaign-a', kind: 'budget_proposal', submit: false, payload: { totalBudget: 5000, allocations: [{ channel: 'Meta', current: 5000, proposed: 5000 }] } }))
  expect(await screen.findByRole('status')).toHaveTextContent('Bản nháp đã được lưu')
  expect(save).toBeDisabled()
})

it('keeps invalid or unbalanced allocations from submitting and does not invent forecast metrics', async () => {
  render(<LeaderLivePerformance {...props} overview={false} initialCampaign="campaign-a" />)
  const budget = await screen.findByRole('spinbutton', { name: 'Ngân sách Meta' })
  await userEvent.clear(budget)
  await userEvent.type(budget, '-1')
  expect(screen.getByRole('button', { name: 'Lưu nháp phân bổ' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Gửi đề xuất xét duyệt' })).toBeDisabled()
  expect(screen.getByText('Chưa cấu hình provider dự báo.')).toBeInTheDocument()
  expect(workflow.mock.calls.some(([command]) => command === 'submit')).toBe(false)
})
