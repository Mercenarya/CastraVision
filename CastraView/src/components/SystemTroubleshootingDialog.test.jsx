import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import { SystemTroubleshootingDialog } from './SystemTroubleshootingDialog'

vi.mock('@/services/troubleshootingService', () => ({
  runSystemTroubleshooting: vi.fn(),
  sendTroubleshootingFeedback: vi.fn(),
}))

import {
  runSystemTroubleshooting,
  sendTroubleshootingFeedback,
} from '@/services/troubleshootingService'

describe('SystemTroubleshootingDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    localStorage.setItem('castravision_language', 'vi')
  })

  it('runs system troubleshooting checklist, supports custom checklist, and sends feedback to System Admin', async () => {
    runSystemTroubleshooting.mockResolvedValue({
      status: 'success',
      checked_at: '2026-12-10T10:30:00Z',
      summary: { total: 2, passed: 1, warnings: 0, failed: 1 },
      checks: [
        { id: 'auth', category: 'Auth', title: 'Phiên đăng nhập', status: 'pass', detail: 'OK', latency_ms: 4 },
        { id: 'meta', category: 'Meta', title: 'Meta Ads API', status: 'fail', detail: 'Token hết hạn', latency_ms: 12 },
      ],
    })
    sendTroubleshootingFeedback.mockResolvedValue({ status: 'success' })

    const user = userEvent.setup()
    render(<LanguageProvider><SystemTroubleshootingDialog /></LanguageProvider>)

    await user.click(screen.getByRole('button', { name: /Chẩn đoán & Troubleshooting/i }))
    await waitFor(() => expect(runSystemTroubleshooting).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/Meta Ads API/)).toBeInTheDocument()

    // Add custom checklist item
    await user.type(screen.getByPlaceholderText(/Nhập bước kiểm tra mới/i), 'Kiểm tra nút Export CSV')
    await user.click(screen.getByRole('button', { name: /Thêm mục/i }))
    expect(screen.getByText('Kiểm tra nút Export CSV')).toBeInTheDocument()

    // Feedback form auto-opened because a check failed; submit feedback
    await user.type(screen.getByPlaceholderText(/Mô tả chi tiết lỗi/i), 'Token Meta hết hạn cần cấp lại')
    await user.click(screen.getByRole('button', { name: /Gửi cho System Admin/i }))

    await waitFor(() => expect(sendTroubleshootingFeedback).toHaveBeenCalledWith(expect.objectContaining({
      description: 'Token Meta hết hạn cần cấp lại',
      failedChecks: expect.arrayContaining([expect.objectContaining({ id: 'meta', status: 'fail' })]),
    })))
    expect(await screen.findByText(/Đã gửi phản hồi lỗi tới System Admin thành công/i)).toBeInTheDocument()
  })
})

