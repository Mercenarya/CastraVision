import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import CompanyJoinPage from './CompanyJoinPage'

vi.mock('./ManagerInvitationPanel', () => ({ default: () => null }))
vi.mock('../membership/MembershipNotifications', () => ({ default: () => null }))
it('searches the company directory only on Enter and retains the search field', async () => {
  const service = { listCompanies: vi.fn(async () => ({ items: [], total: 0 })), listMyRequests: vi.fn(async () => ({ items: [] })), listMyInvitations: vi.fn(async () => ({ items: [] })) }
  render(<CompanyJoinPage service={service} auth={{ user: { id: 'employee-a', email: 'employee@example.test' }, refreshMembership: vi.fn() }} />)
  const input = await screen.findByRole('textbox', { name: 'Tìm công ty' })
  const calls = service.listCompanies.mock.calls.length
  await userEvent.type(input, ' GreenStep ')
  expect(service.listCompanies).toHaveBeenCalledTimes(calls)
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(service.listCompanies).toHaveBeenCalledWith({ search: 'GreenStep', offset: 0, limit: 20 }, expect.any(Object)))
  expect(screen.getByRole('textbox', { name: 'Tìm công ty' })).toBe(input)
})
