import { LanguageProvider } from './contexts/LanguageContext'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./lib/supabase', () => ({
  requireSupabase: () => ({
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'test-access-token' } },
        error: null,
      }),
    },
  }),
}))

import { ContentScreen, ImportScreen } from './App'
import RoleDashboard from './pages/RoleDashboardPage'
vi.mock('./services/api', () => ({ api: vi.fn() }))
import { api } from './services/api'

const profile = {
  business_name: 'Cafe Ông Bụt',
  industry: 'Food & Beverage',
  product_service: 'Cà phê pha máy',
  target_customers: 'nhân viên văn phòng',
}

const strategy = {
  strategy: {
    message: 'Khởi đầu ngày mới bằng một ly cà phê chất lượng.',
    segment: 'Người đi làm 22–35 tuổi',
  },
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('RoleDashboard', () => {
  it('renders styled Admin actions and opens the selected feature', async () => {
    const setPage = vi.fn()
    const user = userEvent.setup()
    render(<RoleDashboard role="admin" profile={profile} imports={[]} strategy={null} setPage={setPage} />)

    const members = screen.getByRole('button', { name: /Xem hồ sơ/ })
    await user.click(members)
    expect(setPage).toHaveBeenCalledWith('profile')
  })
})

describe('ContentScreen', () => {
  it('allows users to edit and save a channel card', async () => {
    const user = userEvent.setup()
    render(<ContentScreen result={strategy} profile={profile} setPage={vi.fn()} notify={vi.fn()} />)

    await user.click(screen.getAllByRole('button', { name: '✎ Edit' })[0])
    const title = screen.getByRole('textbox')
    await user.clear(title)
    await user.type(title, 'Cà phê ngon cho ngày mới')
    await user.click(screen.getByRole('button', { name: '✓ Done' }))

    expect(screen.getByText('Cà phê ngon cho ngày mới')).toBeVisible()
  })

  it('refreshes template drafts from the current strategy', async () => {
    const notify = vi.fn()
    const user = userEvent.setup()
    render(<ContentScreen result={strategy} profile={profile} setPage={vi.fn()} notify={notify} />)

    expect(screen.getByRole('heading', { name: /Discover the Difference/ })).toBeVisible()
    await user.click(screen.getByRole('button', { name: /Generate Drafts/ }))

    expect(screen.getByText(/A new choice tailored for you/)).toBeVisible()
    expect(notify).toHaveBeenCalledWith('Creative copy drafts refreshed.')
  })
})

describe('ImportScreen', () => {
  it('previews an upload before committing its data', async () => {
    const response = {
      source: 'sandbox', import_id: 12, filename: 'sandbox.json', row_count: 9,
      success_count: 9, failed_count: 0, errors: [], preview: [],
    }
    api.mockImplementation(path => Promise.resolve(path === 'leader/campaigns/'
      ? { items: [{ id: 'qa-campaign', name: 'QA Campaign', currency: 'USD' }], total: 1 }
      : path === 'leader/campaign/' ? { team_id: 'qa-team' }
      : path === 'media/assets/' ? { assetId: 'qa-asset', state: 'queued' }
      : path === 'media/assets/qa-asset/' ? { id: 'qa-asset', state: 'allowed', filename: 'campaign.csv', size_bytes: 100 }
      : { ...response, error_count: 0 }))
    const onImported = vi.fn().mockResolvedValue(undefined)
    const notify = vi.fn()
    const user = userEvent.setup()
    localStorage.setItem('castravision_language', 'vi')
    const { container } = render(<LanguageProvider><ImportScreen imports={[]} onImported={onImported} notify={notify} /></LanguageProvider>)
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Chiến dịch' }), 'qa-campaign')

    await user.upload(container.querySelector('input[type=file]'), new File(['channel,period\nMeta,2026-09'], 'campaign.csv', { type: 'text/csv' }))
    await user.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    expect(screen.queryByRole('button', { name: /Nhập dữ liệu/i })).not.toBeInTheDocument()
    expect(screen.getByText('Đang chờ quét')).toBeVisible()
    const commit = await screen.findByRole('button', { name: /Nhập dữ liệu/i }, { timeout: 4000 })
    expect(commit).toBeEnabled()
    expect(onImported).not.toHaveBeenCalled()
    await user.click(commit)

    await waitFor(() => expect(onImported).toHaveBeenCalledOnce())
    expect(onImported).toHaveBeenCalledOnce()
    expect(notify).toHaveBeenCalledWith('Đã nhập thành công 9 bản ghi dữ liệu.')
    expect(api).toHaveBeenLastCalledWith('campaign-imports/upload/', expect.objectContaining({ method: 'POST' }))
  })
})
