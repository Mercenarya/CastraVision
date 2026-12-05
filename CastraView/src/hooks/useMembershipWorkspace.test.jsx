import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useMembershipWorkspace } from './useMembershipWorkspace'

const query = { tab: 'members', search: '' }
function fixture() {
  return {
    listWorkspacePersonnel: vi.fn(async () => ({ items: [], total: 0 })),
    listTeams: vi.fn(async () => ({ items: [{ id: 'team-a', name: 'Content' }] })),
    getRecruitmentSettings: vi.fn(async () => ({ acceptingJoinRequests: false })),
  }
}

it('retains configuration and modal inputs during background refresh without a loading flash', async () => {
  const service = fixture()
  const { result } = renderHook(() => useMembershipWorkspace({ workspaceId: 'workspace-a', userId: 'manager-a', service, query }))
  await waitFor(() => expect(result.current.loading).toBe(false))
  let finish
  service.listWorkspacePersonnel.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  let pending
  act(() => { pending = result.current.refresh() })
  expect(result.current.loading).toBe(false)
  expect(result.current.data.teams[0].name).toBe('Content')
  await act(async () => { finish({ items: [], total: 0 }); await pending })
})

it('never exposes the previous workspace resources while a different workspace loads', async () => {
  const service = fixture()
  const { result, rerender } = renderHook(({ workspaceId }) => useMembershipWorkspace({ workspaceId, userId: 'manager-a', service, query }), { initialProps: { workspaceId: 'workspace-a' } })
  await waitFor(() => expect(result.current.data?.teams[0].name).toBe('Content'))
  service.listTeams.mockImplementationOnce(() => new Promise(() => {}))
  rerender({ workspaceId: 'workspace-b' })
  expect(result.current.data).toBeNull()
  expect(result.current.loading).toBe(true)
})

it('does not cancel and restart requests for an equivalent query object', async () => {
  const service = fixture()
  const { result, rerender } = renderHook(({ parameters }) => useMembershipWorkspace({
    workspaceId: 'workspace-a', userId: 'manager-a', service, query: parameters,
  }), { initialProps: { parameters: { ...query } } })
  await waitFor(() => expect(result.current.loading).toBe(false))
  rerender({ parameters: { ...query } })
  await act(async () => {})
  expect(service.listWorkspacePersonnel).toHaveBeenCalledTimes(1)
})

it('handles a request cancelled on unmount without an unhandled rejection', async () => {
  const service = fixture()
  service.listWorkspacePersonnel.mockImplementation((_query, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  const { unmount } = renderHook(() => useMembershipWorkspace({
    workspaceId: 'workspace-a', userId: 'manager-a', service, query,
  }))
  await waitFor(() => expect(service.listWorkspacePersonnel).toHaveBeenCalledTimes(1))
  await act(async () => { unmount() })
})
