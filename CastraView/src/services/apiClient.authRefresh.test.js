import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from './apiClient'

describe('apiClient 401 handling', () => {
  it('preserves structured policy details so the form can identify the blocked field', async () => {
    const details = { fieldErrors: { 'payload.body': ['PLATFORM_ABUSE_003'] }, ruleIds: ['PLATFORM_ABUSE_003'] }
    const api = createApiClient({
      getSession: async () => ({ data: { session: { access_token: 'fixture', user: { id: 'u' } } } }),
      getWorkspaceId: () => 'ws',
      fetchImpl: async () => ({ ok: false, status: 422, json: async () => ({ error: { code: 'CONTENT_POLICY_BLOCKED', message: 'Content rejected', details } }) }),
    })
    await expect(api('leader/submit/', { method: 'POST', body: '{}' })).rejects.toMatchObject({ code: 'CONTENT_POLICY_BLOCKED', status: 422, details })
  })
  it('does not refresh or invalidate auth when response reading is cancelled', async () => {
    const controller = new AbortController()
    const onUnauthorized = vi.fn()
    const refreshSession = vi.fn()
    const api = createApiClient({
      getSession: async () => ({ data: { session: { access_token: 'fixture', user: { id: 'u' } } } }),
      getWorkspaceId: () => 'ws', refreshSession, onUnauthorized,
      fetchImpl: async () => ({ ok: false, status: 401, json: async () => {
        controller.abort()
        throw controller.signal.reason
      } }),
    })
    await expect(api('workspace/teams/', { signal: controller.signal }))
      .rejects.toMatchObject({ name: 'AbortError' })
    expect(refreshSession).not.toHaveBeenCalled()
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
  it('does not call onUnauthorized when backend returns META_TOKEN_EXPIRED 401', async () => {
    const onUnauthorized = vi.fn()
    const refreshSession = vi.fn()
    const fetchImpl = vi.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({
        error: { code: 'META_TOKEN_EXPIRED', message: 'Meta Access Token đã hết hạn.' },
      }),
    }))

    const api = createApiClient({
      getSession: async () => ({ data: { session: { access_token: 'jwt-1', user: { id: 'u1' } } }, error: null }),
      refreshSession,
      getWorkspaceId: () => 'ws-1',
      fetchImpl,
      onUnauthorized,
    })

    await expect(api('marketing/meta-hierarchy/')).rejects.toMatchObject({
      status: 401,
      code: 'META_TOKEN_EXPIRED',
    })
    expect(onUnauthorized).not.toHaveBeenCalled()
    expect(refreshSession).not.toHaveBeenCalled()
  })

  it('refreshes Supabase session once on session 401 and retries request', async () => {
    const onUnauthorized = vi.fn()
    const refreshSession = vi.fn(async () => ({
      data: { session: { access_token: 'jwt-2', user: { id: 'u1' } } },
      error: null,
    }))
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: { code: 'INVALID_TOKEN', message: 'Expired' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: 'success', campaigns: [] }),
      })

    const api = createApiClient({
      getSession: async () => ({ data: { session: { access_token: 'jwt-1', user: { id: 'u1' } } }, error: null }),
      refreshSession,
      getWorkspaceId: () => 'ws-1',
      fetchImpl,
      onUnauthorized,
    })

    const res = await api('marketing/meta-hierarchy/')
    expect(res.status).toBe('success')
    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(fetchImpl.mock.calls[1][1].headers.Authorization).toBe('Bearer jwt-2')
    expect(onUnauthorized).not.toHaveBeenCalled()
  })
})

