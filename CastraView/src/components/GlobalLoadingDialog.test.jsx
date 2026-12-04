import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import { beginLoading } from '@/lib/loadingBus'
import { createApiClient } from '@/services/apiClient'
import { GlobalLoadingDialog } from './GlobalLoadingDialog'
import { RadialSpinner } from './RadialSpinner'

describe('RadialSpinner & GlobalLoadingDialog', () => {
  it('renders 12 radial bars matching the segmented spinner design', () => {
    const { container } = render(<RadialSpinner />)
    const svg = screen.getByRole('status', { name: 'Đang tải' })
    expect(svg).toBeInTheDocument()
    expect(container.querySelectorAll('rect')).toHaveLength(12)
  })

  it('opens on beginLoading and closes only after all concurrent tasks finish', () => {
    localStorage.setItem('castravision_language', 'vi')
    render(
      <LanguageProvider>
        <GlobalLoadingDialog />
      </LanguageProvider>
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    let endFirst
    let endSecond
    act(() => {
      endFirst = beginLoading('AI Agent đang tạo nội dung...')
    })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('AI Agent đang tạo nội dung...')).toBeInTheDocument()

    act(() => {
      endSecond = beginLoading('AI Agent đang phân tích & đánh giá...')
    })
    expect(screen.getByText('AI Agent đang phân tích & đánh giá...')).toBeInTheDocument()

    act(() => {
      endSecond()
    })
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    act(() => {
      endFirst()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('automatically shows and hides GlobalLoadingDialog for POST API calls', async () => {
    let resolveFetch
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        })
    )
    const client = createApiClient({
      getSession: async () => ({
        data: { session: { access_token: 'tok', user: { id: 'u1' } } },
        error: null,
      }),
      getWorkspaceId: () => 'ws-1',
      fetchImpl: fetchMock,
    })

    render(
      <LanguageProvider>
        <GlobalLoadingDialog />
      </LanguageProvider>
    )

    let promise
    await act(async () => {
      promise = client('agent/content-validation/', {
        method: 'POST',
        body: JSON.stringify({ hook: 'Test hook content' }),
      })
    })

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('AI Agent đang phân tích & đánh giá...')).toBeInTheDocument()

    await act(async () => {
      resolveFetch({
        ok: true,
        status: 200,
        json: async () => ({ status: 'success' }),
      })
      await promise
    })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows contextual label for workspace/env-settings and closes when API call fails', async () => {
    let rejectFetch
    const fetchMock = vi.fn(
      () =>
        new Promise((_, reject) => {
          rejectFetch = reject
        })
    )
    const client = createApiClient({
      getSession: async () => ({
        data: { session: { access_token: 'tok', user: { id: 'u1' } } },
        error: null,
      }),
      getWorkspaceId: () => 'ws-1',
      fetchImpl: fetchMock,
    })

    render(
      <LanguageProvider>
        <GlobalLoadingDialog />
      </LanguageProvider>
    )

    let promise
    await act(async () => {
      promise = client('workspace/env-settings/', {
        method: 'PUT',
        body: JSON.stringify({ env_values: { FB_ACCESS_TOKEN: 'tok' } }),
      })
    })

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Đang lưu cấu hình tích hợp Workspace...')).toBeInTheDocument()

    await act(async () => {
      rejectFetch(new Error('Network down'))
      await expect(promise).rejects.toThrow('Không kết nối được backend')
    })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

