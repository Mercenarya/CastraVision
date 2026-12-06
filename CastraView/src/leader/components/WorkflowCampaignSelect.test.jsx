import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import WorkflowCampaignSelect from './WorkflowCampaignSelect'

vi.mock('../../hooks/useLeaderWorkflow', () => ({
  useWorkflowQuery: () => ({
    data: {
      items: [{ id: 'camp-int-1', name: 'Chiến dịch nội bộ A', currency: 'VND' }],
      total: 1,
    },
    loading: false,
    error: '',
    reload: vi.fn(),
  }),
}))

vi.mock('@/services/metaAdsService', () => ({
  getMetaHierarchy: vi.fn(async () => ({
    status: 'success',
    campaigns: [
      { campaign_id: 'meta-c1', campaign_name: 'Meta Campaign 1', status: 'ACTIVE' },
      { campaign_id: 'meta-c2', campaign_name: 'Meta Campaign 2', status: 'PAUSED' },
    ],
    flat_adsets: [
      { adset_id: 'as-1', campaign_id: 'meta-c1', adset_name: 'Nhóm Khách Trẻ HCM', status: 'ACTIVE' },
      { adset_id: 'as-2', campaign_id: 'meta-c2', adset_name: 'Nhóm Hà Nội', status: 'PAUSED' },
    ],
  })),
}))

describe('WorkflowCampaignSelect', () => {
  it('merges Meta Ads campaigns and filters Ad Sets belonging to selected campaign', async () => {
    localStorage.setItem('castravision_language', 'vi')
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onSelectCampaign = vi.fn()
    const onAdSetChange = vi.fn()

    const { rerender } = render(
      <LanguageProvider>
        <WorkflowCampaignSelect
          value=""
          onChange={onChange}
          onSelectCampaign={onSelectCampaign}
          adSetId=""
          onAdSetChange={onAdSetChange}
          showAdSetSelect
        />
      </LanguageProvider>
    )

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Meta Campaign 1 (ACTIVE)' })).toBeInTheDocument()
    })

    await user.selectOptions(screen.getByRole('combobox', { name: 'Chiến dịch' }), 'meta:meta-c1')
    expect(onChange).toHaveBeenCalledWith('meta:meta-c1')
    expect(onSelectCampaign).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'meta:meta-c1', name: 'Meta Campaign 1', isMetaOnly: true })
    )

    rerender(
      <LanguageProvider>
        <WorkflowCampaignSelect
          value="meta:meta-c1"
          onChange={onChange}
          onSelectCampaign={onSelectCampaign}
          adSetId=""
          onAdSetChange={onAdSetChange}
          showAdSetSelect
        />
      </LanguageProvider>
    )

    const adSetSelect = screen.getByRole('combobox', { name: 'Nhóm quảng cáo (Ad Set)' })
    expect(screen.getByRole('option', { name: 'Nhóm Khách Trẻ HCM (ACTIVE)' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Nhóm Hà Nội (PAUSED)' })).not.toBeInTheDocument()

    await user.selectOptions(adSetSelect, 'as-1')
    expect(onAdSetChange).toHaveBeenCalledWith(
      'as-1',
      expect.objectContaining({ adset_id: 'as-1', adset_name: 'Nhóm Khách Trẻ HCM' })
    )
  })
})

