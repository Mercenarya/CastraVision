import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import { workflow } from '../../services/leaderWorkflow'
import EmployeeReferences from './EmployeeReferences'

vi.mock('../../services/leaderWorkflow', () => ({ workflow: vi.fn() }))

const detail = {
  id: 'strategy-approved', title: 'Approved GreenStep brief', status: 'approved', target_type: 'strategy',
  campaign: { name: 'DEMO — GreenStep Eco' },
  payload: { provider: 'manual-demo', strategy: {
    segment: 'Người đi làm tại đô thị', message: 'Bước cùng nhịp sống của bạn', rationale: 'Dùng nội dung rõ ràng để giới thiệu sản phẩm.',
    budget_allocation: [{ channel: 'Meta', percentage: 40 }],
    brief: { sourceType: 'demo', objective: 'Tăng lượt tìm hiểu sản phẩm', customerNeeds: ['Thông tin kích cỡ rõ ràng'], requirements: ['Không đưa cam kết thiếu chứng cứ'], solution: ['Hướng dẫn khách xem thông tin sản phẩm'], deliverables: ['Một mẫu quảng cáo Meta'], toneOfVoice: 'Gần gũi', cta: 'Tìm hiểu thêm', kpis: ['Theo dõi lượt nhấp, không đặt số giả'], sources: ['Brief minh họa cho đồ án'] },
  } },
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'vi')
})

async function openStrategy(value = detail) {
  workflow.mockImplementation(async command => command === 'proposals' ? { items: [{ id: value.id, title: value.title, status: 'approved', campaign_name: 'DEMO — GreenStep Eco' }], total: 1 } : value)
  render(<LanguageProvider><EmployeeReferences /></LanguageProvider>)
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Đọc chiến lược' }))
  return user
}

describe('approved strategy reference brief', () => {
  it('shows persisted audience, requirements and solution with explicit demo provenance', async () => {
    await openStrategy()
    expect(await screen.findByRole('heading', { name: 'Đối tượng khách hàng' })).toBeInTheDocument()
    expect(screen.getByText('Người đi làm tại đô thị')).toBeInTheDocument()
    expect(screen.getByText('Thông tin kích cỡ rõ ràng')).toBeInTheDocument()
    expect(screen.getByText('Không đưa cam kết thiếu chứng cứ')).toBeInTheDocument()
    expect(screen.getByText('Hướng dẫn khách xem thông tin sản phẩm')).toBeInTheDocument()
    expect(screen.getByText('Một mẫu quảng cáo Meta')).toBeInTheDocument()
    expect(screen.getByText(/Dữ liệu minh họa/)).toBeInTheDocument()
    expect(screen.getByText(/40/)).toBeInTheDocument()
    expect(workflow.mock.calls.every(([command]) => ['proposal', 'proposals'].includes(command))).toBe(true)
  })

  it('keeps legacy message/rationale and marks absent brief fields rather than inventing customer facts', async () => {
    await openStrategy({ ...detail, payload: { provider: 'deterministic-fallback', strategy: { segment: 'Stored audience', message: 'Stored message', rationale: 'Stored rationale' } } })
    expect(await screen.findByText('Stored audience')).toBeInTheDocument()
    expect(screen.getByText('Stored message')).toBeInTheDocument()
    expect(screen.getByText('Stored rationale')).toBeInTheDocument()
    expect(screen.getAllByText('Chưa được bổ sung trong chiến lược đã duyệt.').length).toBeGreaterThan(0)
    expect(screen.queryByText('Thông tin kích cỡ rõ ràng')).not.toBeInTheDocument()
  })

  it('does not render brief contents if the detail is no longer an approved strategy', async () => {
    await openStrategy({ ...detail, status: 'pending' })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByText('Thông tin kích cỡ rõ ràng')).not.toBeInTheDocument()
  })

  it('uses English labels while retaining the original brief text', async () => {
    localStorage.setItem('castravision_language', 'en')
    workflow.mockImplementation(async command => command === 'proposals' ? { items: [{ id: detail.id, title: detail.title, status: 'approved' }], total: 1 } : detail)
    render(<LanguageProvider><EmployeeReferences /></LanguageProvider>)
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Read strategy' }))
    const region = await screen.findByRole('region', { name: 'Campaign strategy brief' })
    expect(within(region).getByRole('heading', { name: 'Target audience' })).toBeInTheDocument()
    expect(within(region).getByText('Người đi làm tại đô thị')).toBeInTheDocument()
  })
})
