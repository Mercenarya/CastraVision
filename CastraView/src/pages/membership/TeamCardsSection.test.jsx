import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import TeamCardsSection from './TeamCardsSection'
import TeamManageDialog from './TeamManageDialog'

vi.mock('@/services/metaAdsService', () => ({
  getMetaHierarchy: vi.fn(async () => ({
    status: 'success',
    campaigns: [{ campaign_id: 'mc-1', campaign_name: 'Meta Camp 1', status: 'ACTIVE' }],
  })),
}))

describe('TeamCardsSection & TeamManageDialog', () => {
  it('renders team cards and delegates campaign, renames team, and updates member role', async () => {
    const team = { id: 't1', name: 'Team Nội Dung' }
    const members = [
      {
        userId: 'u-ldr',
        name: 'Leader A',
        email: 'leader@test.vn',
        role: 'manager',
        teams: [{ id: 't1', name: 'Team Nội Dung' }],
      },
      {
        userId: 'u-emp',
        name: 'Employee B',
        email: 'emp@test.vn',
        role: 'member',
        teams: [],
      },
    ]
    const campaigns = [
      { id: 'c1', name: 'EcoRun Q4', status: 'active', team_id: null, meta_campaign_id: null },
    ]
    const service = {
      updateTeam: vi.fn(async () => ({ id: 't1', name: 'Team Sáng Tạo' })),
      updateMember: vi.fn(async () => ({})),
      assignCampaignToTeam: vi.fn(async () => ({ item: { id: 'c1', team_id: 't1' } })),
    }

    const onManageTeam = vi.fn()
    render(
      <>
        <TeamCardsSection
          teams={[team]}
          members={members}
          campaigns={campaigns}
          onCreateTeam={vi.fn()}
          onManageTeam={onManageTeam}
          onDeleteTeam={vi.fn()}
        />
        <TeamManageDialog
          team={team}
          members={members}
          campaigns={campaigns}
          service={service}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </>
    )

    expect(
      screen.getAllByText((_, node) => node?.tagName === 'SPAN' && node.textContent === '1 Leader · 0 Employee').length
    ).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Quản lý & Ủy thác/i }))
    expect(onManageTeam).toHaveBeenCalledWith(team)

    fireEvent.change(screen.getByDisplayValue('Team Nội Dung'), { target: { value: 'Team Sáng Tạo' } })
    fireEvent.click(screen.getByRole('button', { name: /Lưu tên nhóm/i }))
    await waitFor(() => expect(service.updateTeam).toHaveBeenCalledWith('t1', { name: 'Team Sáng Tạo' }))

    fireEvent.change(screen.getByLabelText('Vai trò của Leader A'), { target: { value: 'member' } })
    await waitFor(() =>
      expect(service.updateMember).toHaveBeenCalledWith('u-ldr', { role: 'member', teamIds: ['t1'] })
    )

    fireEvent.click(screen.getByRole('button', { name: 'Ủy thác cho nhóm' }))
    await waitFor(() =>
      expect(service.assignCampaignToTeam).toHaveBeenCalledWith({ campaignId: 'c1', teamId: 't1' })
    )
  })
})

