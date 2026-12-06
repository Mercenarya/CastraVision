import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import MembershipInviteDialog from './MembershipInviteDialog'
import JoinRequestReviewDialog from './JoinRequestReviewDialog'
import MemberAssignmentDialog from './MemberAssignmentDialog'
import { LanguageProvider } from '@/contexts/LanguageContext'

it('retries delivery of the saved invitation instead of creating another invitation', async () => {
  const service = { createInvitation: vi.fn(async () => ({ id: 'invite-a', deliveryStatus: 'failed' })), resendInvitation: vi.fn(async () => ({ id: 'invite-a', deliveryStatus: 'sent' })) }
  const onClose = vi.fn()
  render(<MembershipInviteDialog teams={[]} service={service} onClose={onClose} onSaved={vi.fn()} />)
  await userEvent.type(screen.getByRole('textbox', { name: 'Email nhân sự' }), 'employee@example.test')
  await userEvent.click(screen.getByRole('button', { name: 'Lưu và gửi lời mời' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('email chưa gửi thành công')
  await userEvent.click(screen.getByRole('button', { name: 'Thử gửi lại email' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(service.createInvitation).toHaveBeenCalledTimes(1)
  expect(service.resendInvitation).toHaveBeenCalledExactlyOnceWith('invite-a')
})

it('approves a request only with the selected Team through the existing service', async () => {
  const service = { reviewJoinRequest: vi.fn(async () => ({})) }
  localStorage.setItem('castravision_language', 'vi')
  render(<LanguageProvider><JoinRequestReviewDialog request={{ id: 'request-a', applicantEmail: 'employee@example.test' }} decision="approve" teams={[{ id: 'team-a', name: 'Content' }]} service={service} onClose={vi.fn()} onSaved={vi.fn()} /></LanguageProvider>)
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Phân công Nhóm / Team' }), 'team-a')
  await userEvent.click(screen.getByRole('button', { name: 'Phê duyệt & Cấp quyền' }))
  await waitFor(() => expect(service.reviewJoinRequest).toHaveBeenCalledWith('request-a', { decision: 'approve', teamId: 'team-a', reason: '' }))
})

it('requires explicit confirmation before removing a membership', async () => {
  const service = { removeMember: vi.fn(async () => ({})) }
  render(<MemberAssignmentDialog remove member={{ userId: 'employee-a', email: 'employee@example.test', role: 'member' }} teams={[]} service={service} onClose={vi.fn()} onSaved={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: 'Thu hồi membership' }))
  expect(service.removeMember).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('checkbox'))
  await userEvent.click(screen.getByRole('button', { name: 'Thu hồi membership' }))
  await waitFor(() => expect(service.removeMember).toHaveBeenCalledExactlyOnceWith('employee-a'))
})
