import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import { workflow } from '../../services/leaderWorkflow'
import EmployeeCampaigns from './EmployeeCampaigns'

vi.mock('../../services/leaderWorkflow', () => ({ workflow: vi.fn() }))
vi.mock('../../services/metaAdsService', () => ({
  getMetaHierarchy: vi.fn(async () => ({ status: 'success', campaigns: [], flat_adsets: [], flat_ads: [] })),
}))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'en')
  workflow.mockResolvedValue({ items: [], total: 0 })
})

describe('assigned campaign keyboard search', () => {
  it('keeps input mounted during initial loading and only fetches typed text on Enter', async () => {
    let resolveInitial
    workflow.mockImplementationOnce(() => new Promise(resolve => { resolveInitial = resolve }))
    const user = userEvent.setup()
    render(<LanguageProvider><EmployeeCampaigns /></LanguageProvider>)
    const input = screen.getByRole('textbox', { name: 'Search campaigns' })
    await waitFor(() => expect(workflow).toHaveBeenCalledTimes(1))
    resolveInitial({ items: [], total: 0 })
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    await user.type(input, '  GreenStep Eco  ')
    expect(workflow).toHaveBeenCalledTimes(1)
    let finish
    workflow.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(workflow).toHaveBeenCalledTimes(2))
    expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ search: 'GreenStep Eco', offset: 0 })
    expect(screen.getByRole('textbox', { name: 'Search campaigns' })).toBe(input)
    expect(input).toHaveFocus()
    expect(screen.queryByRole('button', { name: /Enter/ })).not.toBeInTheDocument()
    finish({ items: [{ id: 'eco', name: 'DEMO — GreenStep Eco', status: 'draft', channels: ['Meta'] }], total: 1 })
    expect(await screen.findByText('DEMO — GreenStep Eco')).toBeInTheDocument()
  })

  it('resets pagination on Enter, preserves status and supports clearing the applied search', async () => {
    const user = userEvent.setup()
    workflow.mockResolvedValue({ items: [], total: 21 })
    render(<LanguageProvider><EmployeeCampaigns /></LanguageProvider>)
    const input = await screen.findByRole('textbox', { name: 'Search campaigns' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'draft')
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1].status).toBe('draft'))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1].offset).toBe(10))
    const count = workflow.mock.calls.length
    await user.type(input, 'Eco')
    expect(workflow).toHaveBeenCalledTimes(count)
    await user.keyboard('{Enter}')
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ offset: 0, search: 'Eco', status: 'draft' }))
    await user.clear(input)
    await user.keyboard('{Enter}')
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ search: '', status: 'draft' }))
  })
})
