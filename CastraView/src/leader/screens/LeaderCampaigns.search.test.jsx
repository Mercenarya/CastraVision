import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import LeaderCampaigns from './LeaderCampaigns'
import { workflow } from '@/services/leaderWorkflow'

vi.mock('@/services/leaderWorkflow', () => ({ workflow: vi.fn(async () => ({ items: [], total: 0 })), downloadCsv: vi.fn() }))
vi.mock('@/services/metaAdsService', () => ({
  getMetaHierarchy: vi.fn(async () => ({ status: 'success', campaigns: [], flat_ads: [], flat_adsets: [] })),
  updateMetaCampaignStatus: vi.fn(), updateMetaAdSetStatus: vi.fn(), updateMetaAdStatus: vi.fn(), createMetaCampaign: vi.fn(), deleteMetaCampaign: vi.fn(),
}))
it('does not reload campaign data for individual keystrokes and applies Enter search', async () => {
  render(<LeaderCampaigns context={{ teams: [] }} />)
  await waitFor(() => expect(workflow).toHaveBeenCalledTimes(1))
  const input = screen.getByRole('textbox', { name: 'Tìm kiếm' })
  await userEvent.type(input, ' GreenStep ')
  expect(workflow).toHaveBeenCalledTimes(1)
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(workflow).toHaveBeenCalledWith('campaigns', expect.objectContaining({ search: 'GreenStep', offset: 0 }), expect.any(Object)))
  expect(screen.getByRole('textbox', { name: 'Tìm kiếm' })).toBe(input)
})
