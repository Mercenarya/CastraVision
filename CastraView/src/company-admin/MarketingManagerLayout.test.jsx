import { render, screen, within } from '@testing-library/react'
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
  expect(within(screen.getByRole('banner', { name: 'Marketing Manager Header' })).getByText('Actual company')).toBeInTheDocument()
})

it('renders the live role directory with authoritative counts after search removal', async () => {
  render(<LanguageProvider><MarketingManagerLayout
    user={{ id: 'fixture', full_name: 'Manager' }}
    membership={{ workspaceId: '11111111-1111-4111-8111-111111111111', workspaceName: 'Actual company', role: 'admin' }}
    page="roles" setPage={vi.fn()}
  /></LanguageProvider>)
  expect(await screen.findByText('1 Members')).toBeInTheDocument()
  expect(screen.getAllByText('0 Members')).toHaveLength(2)
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
})

it('renders roles without a selected workspace without fabricated company metadata', () => {
  render(<LanguageProvider><MarketingManagerLayout user={{ id: 'fixture' }} page="roles" setPage={vi.fn()} /></LanguageProvider>)
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  expect(screen.queryByText('Acme Corp')).not.toBeInTheDocument()
  expect(screen.getAllByText('0 Members')).toHaveLength(3)
})
