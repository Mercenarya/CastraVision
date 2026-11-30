import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import LiveAuditLog from './LiveAuditLog'
import { listAudit } from '../../services/marketingManager'
import { downloadCsv } from '../../services/leaderWorkflow'

vi.mock('../../services/marketingManager', () => ({ listAudit: vi.fn() }))
vi.mock('../../services/leaderWorkflow', () => ({ downloadCsv: vi.fn() }))
beforeEach(() => {
  vi.clearAllMocks()
  listAudit.mockResolvedValue({ total: 1, items: [{ id: 'audit-one', created_at: '2026-11-30T01:00:00Z', actor_id: 'manager-actor', entity_type: 'ad_contents', entity_id: 'content-one', action: 'update' }] })
})
it('does not query per character; Enter commits entity filter and quick chips keep input consistent', async () => {
  const user = userEvent.setup()
  render(<LiveAuditLog workspaceId="greenstep" />)
  const input = screen.getByLabelText('Tên bảng')
  await screen.findByRole('button', { name: /Xem audit-on/ })
  await user.type(input, 'ad_contents')
  expect(listAudit).toHaveBeenCalledTimes(1)
  await user.keyboard('{Enter}')
  await waitFor(() => expect(listAudit).toHaveBeenCalledTimes(2))
  expect(listAudit.mock.calls[1][1]).toMatchObject({ entity: 'ad_contents', offset: 0 })
  await user.click(screen.getByRole('button', { name: 'Nhân sự' }))
  expect(input).toHaveValue('workspace_members')
})
it('exports current filters and opens real metadata details', async () => {
  const user = userEvent.setup()
  render(<LiveAuditLog workspaceId="greenstep" />)
  await user.click(await screen.findByRole('button', { name: /Xem audit-on/ }))
  expect(await screen.findByRole('dialog')).toHaveTextContent('content-one')
  await user.click(screen.getByRole('button', { name: 'Đóng' }))
  await user.click(screen.getByRole('button', { name: 'Xuất CSV' }))
  await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1))
  expect(downloadCsv.mock.calls[0][2][0]).toContain('content-one')
})
