import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import { workflow } from '../../services/leaderWorkflow'
import LeaderProposalReview from './LeaderProposalReview'

vi.mock('../../services/leaderWorkflow', () => ({ workflow: vi.fn() }))

const proposal = {
  id: 'demo29', title: 'DEMO29', created_by: 'employee', status: 'revision_requested',
  target_type: 'ad_content', version: 5,
  payload: { hook: 'GreenStep content', headline: 'Headline', body: 'Body', cta: 'Learn more', channel: 'Meta' },
  history: [
    { id: 'older', version: 3, operation: 'revision', note: 'Old feedback', actor_name: 'Old reviewer', created_at: '2026-11-27T08:00:00Z' },
    { id: 'edit', version: 5, operation: 'revise', note: 'Employee saved', actor_name: 'Employee', created_at: '2026-11-28T09:00:00Z' },
    { id: 'latest', version: 4, operation: 'revision', note: 'Xem thông tin sản phẩm trước khi lựa chọn', actor_name: 'Trần Hoàng Nam', created_at: '2026-11-28T08:00:00Z' },
  ],
}

function mount(value = proposal, compact = true) {
  workflow.mockResolvedValue(value)
  render(<LanguageProvider><LeaderProposalReview id={value.id} compact={compact} context={{ actor: { id: 'employee' }, role: 'member' }} /></LanguageProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'vi')
})

describe('visible revision feedback', () => {
  it('shows the latest reviewer reason and attribution before the content without opening history', async () => {
    mount()
    const panel = await screen.findByRole('region', { name: 'Lý do yêu cầu sửa' })
    expect(within(panel).getByText('Xem thông tin sản phẩm trước khi lựa chọn')).toBeInTheDocument()
    expect(within(panel).getByText(/Trần Hoàng Nam/)).toBeInTheDocument()
    expect(within(panel).queryByText('Old feedback')).not.toBeInTheDocument()
    expect(within(panel).queryByText('Employee saved')).not.toBeInTheDocument()
    expect(panel.compareDocumentPosition(screen.getByText('Hook (0–3s)')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText('Lịch sử kiểm toán và phiên bản')).not.toBeInTheDocument()
    expect(workflow).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Gửi duyệt' })).toBeInTheDocument()
  })

  it('uses the stored reason even without history and translates the panel into English', async () => {
    localStorage.setItem('castravision_language', 'en')
    mount({ ...proposal, reject_reason: 'Stored reason', history: [] }, false)
    const panel = await screen.findByRole('region', { name: 'Reason for requested changes' })
    expect(within(panel).getByText('Stored reason')).toBeInTheDocument()
    expect(within(panel).queryByRole('time')).not.toBeInTheDocument()
  })

  it('does not present old feedback as an active revision after resubmission', async () => {
    mount({ ...proposal, status: 'pending', reject_reason: 'Old feedback' })
    await screen.findByText('DEMO29')
    expect(screen.queryByRole('region', { name: 'Lý do yêu cầu sửa' })).not.toBeInTheDocument()
  })

  it('states that no reason is available rather than inventing feedback', async () => {
    mount({ ...proposal, history: [] })
    const panel = await screen.findByRole('region', { name: 'Lý do yêu cầu sửa' })
    expect(within(panel).getByText('Chưa có lý do được lưu. Hãy liên hệ người duyệt để làm rõ yêu cầu.')).toBeInTheDocument()
  })
})
