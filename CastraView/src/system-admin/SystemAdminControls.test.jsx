import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CompanyManagementScreen } from './screens/CompanyManagementScreen'
import { PlatformNotifications } from './PlatformNotifications'
import { PlatformOverviewScreen } from './screens/PlatformOverviewScreen'
import { LanguageProvider } from '../contexts/LanguageContext'

const companies = Array.from({ length: 10 }, (_, i) => ({
  id: `company-${i}`, name: `Company ${i}`, accountEmail: `manager${i}@example.test`,
  status: i % 2 ? 'Inactive' : 'Active', employeeCount: i,
  createdAt: `2026-11-${String(i + 1).padStart(2, '0')}`, provisionedOn: '2026-11-01',
}))
const metrics = { totalRegistered: 10, activeTenants: 5, inactiveTenants: 5, aggregateHeadcount: 45, allocatedSeats: null }
const props = { companies, metrics, onSelectCompany: vi.fn(), onNavigate: vi.fn(), onRefresh: vi.fn() }

it('filters status and account email and handles empty results', async () => {
  const user = userEvent.setup()
  render(<CompanyManagementScreen {...props} />)
  await user.click(screen.getByRole('button', { name: 'Inactive (5)', exact: true }))
  const table = screen.getByRole('table')
  expect(within(table).getAllByRole('row')).toHaveLength(6)
  expect(within(table).queryByText('Company 0')).not.toBeInTheDocument()
  const search = screen.getByPlaceholderText('Search companies by name or account email...')
  await user.type(search, 'manager3@')
  expect(within(table).getByText('Company 3')).toBeInTheDocument()
  expect(within(table).getAllByRole('row')).toHaveLength(2)
  await user.type(search, 'missing')
  expect(within(table).getByText('No companies found')).toBeInTheDocument()
})

it('sorts and paginates the actual company rows', async () => {
  const user = userEvent.setup()
  render(<CompanyManagementScreen {...props} />)
  const firstName = () => screen.getByRole('table').querySelector('tbody tr .sa-company-name').textContent
  expect(firstName()).toBe('Company 9')
  await user.click(screen.getByRole('button', { name: 'Next Page' }))
  expect(firstName()).toBe('Company 1')
  await user.selectOptions(screen.getByRole('combobox'), 'name-asc')
  expect(firstName()).toBe('Company 0')
  expect(screen.getByRole('button', { name: 'Previous Page' })).toBeDisabled()
  await user.selectOptions(screen.getByRole('combobox'), 'emp-desc')
  expect(firstName()).toBe('Company 9')
})

it('shows aggregate membership instead of an unconfigured seat quota', () => {
  render(<CompanyManagementScreen {...props} />)
  expect(screen.getByText('TỔNG THÀNH VIÊN')).toBeInTheDocument()
  expect(screen.getByText('45')).toBeInTheDocument()
  expect(screen.queryByText('ALLOCATED TOTAL SEATS')).not.toBeInTheDocument()
  expect(screen.queryByText('Unavailable')).not.toBeInTheDocument()
})

it('keeps the directory on a valid page after a refreshed list becomes shorter', async () => {
  const user = userEvent.setup()
  const view = render(<CompanyManagementScreen {...props} />)
  await user.click(screen.getByRole('button', { name: 'Next Page' }))
  view.rerender(<CompanyManagementScreen {...props} companies={[companies[0]]} />)
  expect(within(screen.getByRole('table')).getByText('Company 0')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Previous Page' })).toBeDisabled()
})

it('keeps dashboard pagination valid after its company data becomes shorter', async () => {
  localStorage.setItem('castravision_language', 'en')
  const user = userEvent.setup()
  const view = render(<LanguageProvider><PlatformOverviewScreen {...props} /></LanguageProvider>)
  await user.click(screen.getByRole('button', { name: 'Next', exact: true }))
  view.rerender(<LanguageProvider><PlatformOverviewScreen {...props} companies={[companies[0]]} /></LanguageProvider>)
  expect(within(screen.getByRole('table')).getByText('Company 0')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled()
})

it('loads platform events and persists read receipts through the service', async () => {
  const user = userEvent.setup()
  const event = { id: 'event-1', action: 'company_created', createdAt: '2026-12-05T00:00:00Z', isRead: false }
  const service = {
    notifications: vi.fn(async () => ({ items: [event] })),
    readNotification: vi.fn(async () => ({ items: [{ ...event, isRead: true }] })),
  }
  render(<PlatformNotifications service={service} />)
  await user.click(screen.getByRole('button', { name: 'Thông báo nền tảng' }))
  expect(await screen.findByText('company_created')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc' })).not.toBeInTheDocument())
  expect(service.readNotification).toHaveBeenCalledWith('event-1')
})
