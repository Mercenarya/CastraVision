import { describe, it, expect, vi } from 'vitest'
vi.mock('./api', () => ({ api: vi.fn() }))
import { api } from './api'
import { uploadMedia } from './mediaService'

describe('media transport', () => {
  it('uses the authenticated API and campaign Team, never client verdicts', async () => {
    api.mockResolvedValueOnce({ team_id: 'team' }).mockResolvedValueOnce({ assetId: 'asset', state: 'queued' })
    await uploadMedia({ file: new File(['a'], 'data.csv'), campaignId: 'campaign', purpose: 'campaign_import' })
    const form = api.mock.calls.at(-1)[1].body
    expect(form.get('teamId')).toBe('team')
    expect(form.has('state')).toBe(false)
    expect(api.mock.calls.at(-1)[0]).toBe('media/assets/')
  })

  it('cancels stale queued uploads and retries when hitting 429 MEDIA_QUEUE_LIMIT', async () => {
    api.mockReset()
    const rateLimitError = Object.assign(new Error('Too many queued uploads'), { status: 429, code: 'MEDIA_QUEUE_LIMIT' })
    api
      .mockRejectedValueOnce(rateLimitError)
      .mockResolvedValueOnce({ items: [{ id: 'old-1', state: 'queued' }, { id: 'done-1', state: 'allowed' }] })
      .mockResolvedValueOnce({ id: 'old-1', state: 'cancelled' })
      .mockResolvedValueOnce({ assetId: 'new-1', state: 'queued' })

    const res = await uploadMedia({ file: new File(['a'], 'image.png'), teamId: 'team', purpose: 'creative' })
    expect(res).toEqual({ assetId: 'new-1', state: 'queued' })
    expect(api).toHaveBeenCalledWith('media/assets/old-1/cancel/', { method: 'POST' })
  })
})
