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
})
