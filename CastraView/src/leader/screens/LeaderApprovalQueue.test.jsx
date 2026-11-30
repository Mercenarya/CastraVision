import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import { workflow, downloadCsv } from '../../services/leaderWorkflow'
import LeaderApprovalQueue from './LeaderApprovalQueue'

vi.mock('../../services/leaderWorkflow', () => ({ workflow: vi.fn(), downloadCsv: vi.fn() }))

const row = { id: 'submitted-demo', title: 'DEMO29 submitted', status: 'pending', target_type: 'ad_content', version: 2, created_at: '2026-11-28T10:00:00Z', author_name: 'Employee', campaign_name: 'GreenStep' }

function mount(props = {}) {
  return render(<LanguageProvider><LeaderApprovalQueue {...props} /></LanguageProvider>)
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'en')
  workflow.mockResolvedValue({ items: [], total: 0 })
})

describe('approval queue explicit search', () => {
  it.each([false, true])('uses keyboard Enter without a Search button (mine=%s)', async mine => {
    const user = userEvent.setup()
    mount({ mine })
    const input = await screen.findByRole('textbox')
    await user.type(input, 'Eco')
    expect(workflow).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: /^Search$/ })).not.toBeInTheDocument()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ search: 'Eco', mine }))
  })
  it('repeats the same search to discover a newly submitted proposal without broadening scope', async () => {
    const user = userEvent.setup()
    mount()
    const input = await screen.findByRole('textbox')
    await user.type(input, 'DEMO29{Enter}')
    await waitFor(() => expect(workflow).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    workflow.mockResolvedValueOnce({ items: [row], total: 1 })
    await user.type(input, '{Enter}')
    expect(await screen.findByText(row.title)).toBeInTheDocument()
    expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ mine: false, search: 'DEMO29', offset: 0, limit: 10 })
  })
  it('does not fetch while typing; Enter submits the whole query and keeps input mounted during loading', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    mount({ onSelect })
    const input = await screen.findByRole('textbox')
    await user.type(input, '  DEMO29  ')
    expect(workflow).toHaveBeenCalledTimes(1)
    let resolveSearch
    workflow.mockImplementationOnce(() => new Promise(resolve => { resolveSearch = resolve }))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(workflow).toHaveBeenCalledTimes(2))
    expect(workflow.mock.calls[1][1]).toMatchObject({ search: 'DEMO29', offset: 0, mine: false })
    expect(screen.getByRole('textbox')).toBe(input)
    expect(input).toHaveFocus()
    expect(screen.getByRole('status')).toBeInTheDocument()
    resolveSearch({ items: [row], total: 1 })
    expect(await screen.findByText(row.title)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Review/ }))
    expect(onSelect).toHaveBeenCalledWith(row.id)
  })

  it('Enter applies the input; export uses the displayed query; reset clears draft and applied search', async () => {
    const user = userEvent.setup()
    mount()
    const input = await screen.findByRole('textbox')
    await user.type(input, 'DEMO29')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ search: 'DEMO29' }))
    const calls = workflow.mock.calls.length
    await user.clear(input)
    await user.type(input, 'not submitted')
    expect(workflow).toHaveBeenCalledTimes(calls)
    await user.click(screen.getByRole('button', { name: /Export queue/ }))
    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1))
    expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ search: 'DEMO29', limit: 100 })
    await user.click(screen.getByRole('button', { name: /Reset/ }))
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1]).toMatchObject({ search: '', offset: 0 }))
    expect(input).toHaveValue('')
  })

  it('keeps filters usable when no matching proposal exists or a request fails', async () => {
    const user = userEvent.setup()
    mount()
    const input = await screen.findByRole('textbox')
    await user.type(input, 'private draft')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(workflow.mock.calls.at(-1)[1].search).toBe('private draft'))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    workflow.mockRejectedValueOnce(new Error('Network unavailable'))
    await user.clear(input)
    await user.type(input, 'DEMO29')
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable')
    expect(screen.getByRole('textbox')).toHaveValue('DEMO29')
  })
})
