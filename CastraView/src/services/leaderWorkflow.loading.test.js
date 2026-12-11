import { afterEach, expect, it, vi } from 'vitest'
import { createApiClient } from './apiClient'
import { subscribeLoading } from '../lib/loadingBus'
import { workflow } from './leaderWorkflow'

const transport = vi.hoisted(() => ({ api: null }))
vi.mock('./api', () => ({ api: (...args) => transport.api(...args) }))
afterEach(() => { transport.api = null })

it('background workflow reads never open a focus-stealing modal, while writes remain blocking', async () => {
  const states = []
  const unsubscribe = subscribeLoading(value => states.push(value.active))
  transport.api = createApiClient({
    getSession: async () => ({ data: { session: { access_token: 'fixture', user: { id: 'u' } } } }),
    getWorkspaceId: () => 'workspace',
    fetchImpl: async () => ({ ok: true, json: async () => ({ items: [], total: 0 }) }),
  })
  try {
    await workflow('campaigns', { search: 'Eco' })
    await workflow('proposals', { search: 'Eco' })
    expect(states).not.toContain(true)
    await workflow('submit', { title: 'QA draft' })
    expect(states).toContain(true)
    expect(states.at(-1)).toBe(false)
  } finally { unsubscribe() }
})
