import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import LiveManagerCompetitors from './LiveManagerCompetitors'
import { listCompetitors, saveCompetitorResearch } from '@/services/managerTools'

vi.mock('@/services/managerTools', () => ({ listCompetitors: vi.fn(), addCompetitor: vi.fn(), saveCompetitorResearch: vi.fn() }))
const research = { schemaVersion: 1, observedOn: '2026-11-30', website: 'https://ananas.vn/', market: 'Vietnam', positioning: 'Public listing', products: [{ name: 'Basas', price: 580000, currency: 'VND', sourceUrl: 'https://ananas.vn/product-list/', priceNote: 'Sample only' }], findings: [{ topic: 'Material', detail: 'Company description', basis: 'company_statement', sourceUrl: 'https://ananas.vn/' }], opportunities: [] }
beforeEach(() => {
  vi.clearAllMocks()
  listCompetitors.mockResolvedValue({ items: [{ id: 'one', keyword: 'Ananas', research }, { id: 'two', keyword: 'Legacy demo', research: null }], hasMore: false })
})
it('shows sourced profiles, price currency and manual evidence; Enter filters without refetching', async () => {
  const user = userEvent.setup()
  render(<LiveManagerCompetitors workspaceId="greenstep" />)
  expect(await screen.findByRole('link', { name: 'Website chính thức' })).toHaveAttribute('href', 'https://ananas.vn/')
  expect(screen.getByText(/Thương hiệu tự công bố/)).toBeInTheDocument()
  expect(screen.getAllByText(/580.000/).length).toBeGreaterThan(0)
  const input = screen.getByRole('textbox', { name: /Lọc đối thủ/ })
  await user.type(input, 'Ananas')
  expect(screen.getByText('Legacy demo')).toBeInTheDocument()
  await user.keyboard('{Enter}')
  expect(screen.queryByText('Legacy demo')).not.toBeInTheDocument()
  expect(listCompetitors).toHaveBeenCalledTimes(1)
})
it('keeps an edited research draft on save failure; workspace change discards it', async () => {
  const user = userEvent.setup()
  saveCompetitorResearch.mockRejectedValue(new Error('Save failed'))
  const view = render(<LiveManagerCompetitors workspaceId="a" />)
  await user.click(await screen.findByRole('button', { name: 'Cập nhật hồ sơ' }))
  const market = screen.getByLabelText('Thị trường và phân khúc')
  await user.clear(market)
  await user.type(market, 'Changed market')
  await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ có nguồn' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Save failed')
  expect(market).toHaveValue('Changed market')
  expect(saveCompetitorResearch).toHaveBeenCalledWith('one', expect.objectContaining({ market: 'Changed market' }))
  listCompetitors.mockResolvedValue({ items: [], hasMore: false })
  view.rerender(<LiveManagerCompetitors workspaceId="b" />)
  await waitFor(() => expect(screen.queryByRole('form', { name: /Hồ sơ nghiên cứu/ })).not.toBeInTheDocument())
  expect(screen.queryByText('Ananas')).not.toBeInTheDocument()
})
