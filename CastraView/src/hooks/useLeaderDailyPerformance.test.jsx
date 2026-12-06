import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { leaderDailyPerformance } from '../services/leaderDailyPerformance'
import { useLeaderDailyPerformance } from './useLeaderDailyPerformance'

vi.mock('../services/leaderDailyPerformance', () => ({ leaderDailyPerformance: vi.fn() }))
afterEach(() => { vi.useRealTimers(); vi.resetAllMocks() })

it('ends loading on timeout even if the transport does not settle after abort', async () => {
  vi.useFakeTimers()
  leaderDailyPerformance.mockImplementation(() => new Promise(() => {}))
  const { result } = renderHook(() => useLeaderDailyPerformance({ workspaceId: 'ws' }, true, 0))
  await act(async () => { await vi.advanceTimersByTimeAsync(0) })
  expect(result.current.loading).toBe(true)
  await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
  expect(result.current).toMatchObject({ loading: false, error: 'timeout' })
})

it('handles cancellation during navigation without an unhandled rejection', async () => {
  leaderDailyPerformance.mockImplementation((_params, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  const { unmount } = renderHook(() => useLeaderDailyPerformance({ workspaceId: 'ws' }, true, 0))
  await waitFor(() => expect(leaderDailyPerformance).toHaveBeenCalledTimes(1))
  await act(async () => { unmount() })
})
