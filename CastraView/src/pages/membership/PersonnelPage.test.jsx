import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import PersonnelPage from './PersonnelPage'

vi.mock('../../member/TaskBoard', () => ({ default: () => <div>Task board</div> }))
const member = { userId: 'employee-a', name: 'Demo Employee', email: 'employee@example.test', role: 'member', teamIds: ['team-a', 'team-b'] }
let service
beforeEach(() => {
  service = {
    listWorkspacePersonnel: vi.fn(async () => ({ items: [member], total: 1 })),
    listTeams: vi.fn(async () => ({ items: [{ id: 'team-a', name: 'Content' }, { id: 'team-b', name: 'Research' }] })),
    getRecruitmentSettings: vi.fn(async () => ({ acceptingJoinRequests: false, publicDescription: 'Demo company' })),
    createTeam: vi.fn(async () => ({ id: 'team-c', name: 'New team' })),
    saveRecruitmentSettings: vi.fn(async () => ({})),
    updateMember: vi.fn(async () => ({})),
  }
})
const mount = () => render(<PersonnelPage workspaceId="workspace-a" userId="manager-a" service={service} />)

it('does not fetch while typing and commits the complete personnel query with Enter', async () => {
  mount()
  await screen.findByText('Demo Employee')
  const calls = service.listWorkspacePersonnel.mock.calls.length
  const input = screen.getByRole('textbox', { name: 'Tìm theo tên hoặc email' })
  await userEvent.type(input, '  Employee  ')
  expect(service.listWorkspacePersonnel).toHaveBeenCalledTimes(calls)
  expect(input).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(service.listWorkspacePersonnel).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Employee', offset: 0 }), expect.any(Object)))
  expect(screen.queryByRole('button', { name: /tìm kiếm|search/i })).not.toBeInTheDocument()
})

it('explains recruitment settings and saves the switch as configuration, not a join request', async () => {
  mount()
  const toggle = await screen.findByRole('switch', { name: 'Cho phép nhân viên tìm công ty và gửi yêu cầu' })
  expect(toggle).toHaveAttribute('aria-checked', 'false')
  expect(screen.getByText(/Đây là cài đặt của doanh nghiệp/)).toBeInTheDocument()
  await userEvent.click(toggle)
  await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt nhận yêu cầu' }))
  await waitFor(() => expect(service.saveRecruitmentSettings).toHaveBeenCalledWith({ acceptingJoinRequests: true, publicDescription: 'Demo company' }))
})

it('rejects a duplicate team without a write and submits a trimmed new name once', async () => {
  mount()
  await userEvent.click(await screen.findByRole('button', { name: 'Tạo nhóm' }))
  const dialog = screen.getByRole('dialog', { name: 'Tạo nhóm làm việc' })
  const input = within(dialog).getByRole('textbox', { name: 'Tên nhóm' })
  await userEvent.type(input, ' content ')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo nhóm' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Tên nhóm đã tồn tại')
  expect(service.createTeam).not.toHaveBeenCalled()
  await userEvent.clear(input)
  await userEvent.type(input, ' New team ')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo nhóm' }))
  await waitFor(() => expect(service.createTeam).toHaveBeenCalledExactlyOnceWith({ name: 'New team' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('keeps all existing teams when saving a member assignment', async () => {
  mount()
  await userEvent.click(await screen.findByRole('button', { name: 'Phân công' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByRole('checkbox', { name: 'Content' })).toBeChecked()
  expect(within(dialog).getByRole('checkbox', { name: 'Research' })).toBeChecked()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu phân công' }))
  await waitFor(() => expect(service.updateMember).toHaveBeenCalledWith('employee-a', { role: 'member', teamIds: ['team-a', 'team-b'] }))
})

it('loads the complete team roster using API-sized pages', async () => {
  service.listWorkspacePersonnel.mockImplementation(async ({ limit, offset }) => {
    if (limit > 50) throw new Error('Phân trang vượt giới hạn.')
    if (limit === 20) return { items: [member], total: 51 }
    return offset === 0
      ? { items: Array.from({ length: 50 }, (_, i) => ({ ...member, userId: `u-${i}` })), total: 51 }
      : { items: [{ ...member, userId: 'last', name: 'Last Employee' }], total: 51 }
  })
  mount()
  expect((await screen.findAllByText('51 thành viên')).length).toBeGreaterThan(0)
  expect(service.listWorkspacePersonnel).toHaveBeenCalledWith(
    expect.objectContaining({ tab: 'members', limit: 50, offset: 50 }), expect.any(Object),
  )
})
