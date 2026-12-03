import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import WorkflowAccount from './WorkflowAccount'
import { workflow } from '../../services/leaderWorkflow'
import { changeAccountPassword } from '../../services/accountSecurityService'

vi.mock('../../services/leaderWorkflow', () => ({ workflow: vi.fn() }))
vi.mock('../../services/accountSecurityService', () => ({ changeAccountPassword: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: {}, requireSupabase: vi.fn() }))

describe('Leader settings after UI import', () => {
  it('exposes the real password-update service alongside the profile form', async () => {
    localStorage.setItem('castravision_language', 'vi')
    changeAccountPassword.mockResolvedValue(undefined)
    render(<LanguageProvider><WorkflowAccount context={{ actor: { id: 'leader-user', email: 'leader@example.test', fullName: 'Leader', avatarUrl: '' }, workspace: { id: 'workspace-a', name: 'GreenStep' }, role: 'manager' }} /></LanguageProvider>)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'Fixture-current-Only')
    await user.type(screen.getByLabelText('Mật khẩu mới', { exact: true }), 'Fixture-new-Only-2026')
    await user.type(screen.getByLabelText('Xác nhận mật khẩu mới'), 'Fixture-new-Only-2026')
    await user.click(screen.getByRole('button', { name: /Đổi Mật khẩu/ }))
    await waitFor(() => expect(changeAccountPassword).toHaveBeenCalledWith('leader-user', 'Fixture-current-Only', 'Fixture-new-Only-2026'))
  })

  it('does not offer an unscanned URL input and keeps profile saving usable', async () => {
    localStorage.setItem('castravision_language', 'vi')
    workflow.mockResolvedValue({})
    render(<LanguageProvider><WorkflowAccount context={{ actor: { id: 'leader-user', email: 'leader@example.test', fullName: 'Leader', avatarUrl: '' }, workspace: { id: 'workspace-a', name: 'GreenStep' }, role: 'manager' }} /></LanguageProvider>)
    const user = userEvent.setup()
    expect(screen.queryByRole('textbox', { name: 'URL ảnh đại diện (HTTPS)' })).not.toBeInTheDocument()
    expect(screen.getByText(/Không nhận URL ảnh đại diện mới chưa quét/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
    await waitFor(() => expect(workflow).toHaveBeenCalledWith('save_profile', { fullName: 'Leader', avatarUrl: '' }))
  })
  it('keeps profile saving through the scoped RPC inside the new Settings tabs', async () => {
    workflow.mockResolvedValue({ fullName: 'Updated Leader' })
    const changed = vi.fn()
    const user = userEvent.setup()
    render(<WorkflowAccount context={{
      actor: { id: 'leader-user', email: 'leader@example.test', fullName: 'Demo Leader', avatarUrl: '' },
      workspace: { id: 'workspace-a', name: 'Demo Workspace' }, role: 'manager',
    }} onChanged={changed} />, { wrapper: LanguageProvider })
    const name = screen.getByRole('textbox', { name: 'Họ tên' })
    await user.clear(name)
    await user.type(name, 'Updated Leader')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
    await waitFor(() => expect(changed).toHaveBeenCalledOnce())
    expect(workflow).toHaveBeenCalledWith('save_profile', { fullName: 'Updated Leader', avatarUrl: '' })
    expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu hồ sơ.')
  })
})
