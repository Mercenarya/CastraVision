import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { FeedbackManagementScreen } from './FeedbackManagementScreen'
import * as troubleshootingService from '@/services/troubleshootingService'

vi.mock('@/services/troubleshootingService', () => ({
  listPlatformTroubleshootingFeedback: vi.fn(),
  updatePlatformTroubleshootingFeedback: vi.fn(),
}))

const SAMPLE_ITEMS = [
  {
    id: 'fb-1',
    workspace_id: 'ws-1',
    user_id: 'user-1',
    role: 'leader',
    title: 'Lỗi đồng bộ Meta Ads',
    description: 'Không tải được danh sách chiến dịch.',
    category: 'bug',
    priority: 'high',
    failed_checks: [{ id: 'meta_ads', title: 'Meta Ads API', detail: 'Token hết hạn' }],
    custom_checklist: [{ id: 'c1', label: 'Kiểm tra token', checked: true }],
    status: 'open',
    admin_note: '',
    created_at: '2026-12-10T10:00:00Z',
    updated_at: '2026-12-10T10:00:00Z',
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  troubleshootingService.listPlatformTroubleshootingFeedback.mockResolvedValue({
    items: SAMPLE_ITEMS,
    counts: { total: 1, open: 1, in_progress: 0, resolved: 0, dismissed: 0 },
  })
  troubleshootingService.updatePlatformTroubleshootingFeedback.mockResolvedValue({
    items: [{ ...SAMPLE_ITEMS[0], status: 'resolved', admin_note: 'Đã hướng dẫn làm mới token' }],
    counts: { total: 1, open: 0, in_progress: 0, resolved: 1, dismissed: 0 },
  })
})

it('displays feedback items and lets system-admin handle and resolve feedback with a note', async () => {
  const user = userEvent.setup()
  render(<FeedbackManagementScreen />)

  expect(await screen.findByRole('heading', { name: 'Lỗi đồng bộ Meta Ads' })).toBeInTheDocument()
  expect(screen.getByText(/Meta Ads API:/)).toBeInTheDocument()

  await user.type(
    screen.getByLabelText('Ghi chú xử lý / Phản hồi cho người dùng'),
    'Đã hướng dẫn làm mới token'
  )
  await user.click(screen.getByRole('button', { name: 'Lưu xử lý' }))

  expect(troubleshootingService.updatePlatformTroubleshootingFeedback).toHaveBeenCalledWith({
    id: 'fb-1',
    status: 'resolved',
    adminNote: 'Đã hướng dẫn làm mới token',
  })
  expect(await screen.findByText('Đã cập nhật trạng thái xử lý phản hồi.')).toBeInTheDocument()
})

