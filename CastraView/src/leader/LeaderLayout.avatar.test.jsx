import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LanguageProvider } from '../contexts/LanguageContext'
import LeaderLayout from './LeaderLayout'

vi.mock('./LeaderSidebar', () => ({ default: () => <nav>Navigation</nav> }))

it('binds the saved avatar URL to the actual Leader header', () => {
  render(<LanguageProvider><LeaderLayout user={{ full_name: 'Trần Hoàng Nam', avatar_url: 'https://example.test/leader.png' }} profile={{ business_name: 'GreenStep' }} page="overview" /></LanguageProvider>)
  expect(screen.getByRole('img', { name: 'Trần Hoàng Nam' })).toHaveAttribute('src', 'https://example.test/leader.png')
})
