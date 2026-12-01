import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import MarketingManagerLayout from './MarketingManagerLayout'
import { LanguageProvider } from '../contexts/LanguageContext'

vi.mock('../services/marketingManager', () => ({
  managerSummary: vi.fn(async () => ({ admins: 1, leaders: 0, employees: 0, pending: 1, recent: { total: 0, items: [] } })),
}))
vi.mock('../pages/membership/MembershipNotifications', () => ({ default: () => null }))

it('renders header cleanly without search input and shows workspace name', () => {
  render(
    <LanguageProvider>
      <MarketingManagerLayout
        user={{ id: 'fixture', full_name: 'Manager' }}
        membership={{ workspaceId: '11111111-1111-4111-8111-111111111111', workspaceName: 'Actual company', role: 'admin' }}
        page="overview"
        setPage={vi.fn()}
      />
    </LanguageProvider>
  )
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  expect(screen.getByText('Actual company')).toBeInTheDocument()
})
