import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { LanguageProvider } from '../contexts/LanguageContext'
import SettingsPage from './SettingsPage'

vi.mock('../components/settings/BusinessProfileTab', () => ({ default: () => <p>Business profile</p> }))
vi.mock('../components/settings/AccountSecurityTab', () => ({ default: () => <p>Password security</p> }))
vi.mock('../components/BrandSafetyRules', () => ({ default: () => <p>Content review rules</p> }))

it('removes content rules only from Leader business settings while retaining account security', async () => {
  localStorage.setItem('castravision_language', 'en')
  render(<LanguageProvider><SettingsPage actorRole="leader" /></LanguageProvider>)
  expect(screen.getByText('Password security')).toBeInTheDocument()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Business Profile (Read-only)' }))
  expect(screen.getByText('Business profile')).toBeInTheDocument()
  expect(screen.queryByText('Content review rules')).not.toBeInTheDocument()
})

it('keeps shared rule management available to Marketing Manager', () => {
  localStorage.setItem('castravision_language', 'en')
  render(<LanguageProvider><SettingsPage actorRole="manager" /></LanguageProvider>)
  expect(screen.getByText('Content review rules')).toBeInTheDocument()
})
