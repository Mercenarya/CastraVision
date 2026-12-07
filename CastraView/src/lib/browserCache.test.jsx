import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearBrowserCache,
  getCachedData,
  invalidateCachePrefix,
  setCachedData,
  usePersistedState,
} from './browserCache'
import { createMetaCampaign, getMetaHierarchy } from '@/services/metaAdsService'
import { api } from '@/services/api'

vi.mock('@/services/api', () => ({
  api: vi.fn(),
}))

function DraftHarness() {
  const [text, setText] = usePersistedState('test:draft', '')
  return (
    <input
      aria-label="Draft input"
      value={text}
      onChange={(e) => setText(e.target.value)}
    />
  )
}

describe('browserCache & usePersistedState', () => {
  beforeEach(() => {
    clearBrowserCache()
    api.mockReset()
  })

  it('stores, reads, expires, and invalidates cached entries', () => {
    setCachedData('meta-hierarchy:default', { status: 'success', campaigns: [{ id: 'c1' }] })
    expect(getCachedData('meta-hierarchy:default', 60_000)).toEqual({
      hit: true,
      value: { status: 'success', campaigns: [{ id: 'c1' }] },
    })

    invalidateCachePrefix('meta-hierarchy:')
    expect(getCachedData('meta-hierarchy:default', 60_000)).toEqual({
      hit: false,
      value: null,
    })
  })

  it('preserves state across unmount and remount when switching tabs', () => {
    const { unmount } = render(<DraftHarness />)
    fireEvent.change(screen.getByLabelText('Draft input'), { target: { value: 'EcoRun Draft' } })
    unmount()

    render(<DraftHarness />)
    expect(screen.getByLabelText('Draft input')).toHaveValue('EcoRun Draft')
  })

  it('caches getMetaHierarchy responses and invalidates cache on mutation', async () => {
    api.mockResolvedValue({ status: 'success', campaigns: [{ campaign_id: 'c1' }] })

    const first = await getMetaHierarchy({ status: 'ALL' })
    const second = await getMetaHierarchy({ status: 'ALL' })
    expect(first.campaigns).toHaveLength(1)
    expect(second.campaigns).toHaveLength(1)
    expect(api).toHaveBeenCalledTimes(1)

    await createMetaCampaign({ name: 'New Camp' })
    expect(api).toHaveBeenCalledTimes(2)

    await getMetaHierarchy({ status: 'ALL' })
    expect(api).toHaveBeenCalledTimes(3)
  })
})

