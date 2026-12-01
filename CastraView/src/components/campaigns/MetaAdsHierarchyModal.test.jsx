import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MetaAdsHierarchyModal } from './MetaAdsHierarchyModal'
import { getMetaHierarchy } from '@/services/metaAdsService'

vi.mock('@/services/metaAdsService', () => ({ getMetaHierarchy: vi.fn(), createMetaCampaign: vi.fn(), updateMetaCampaign: vi.fn(), deleteMetaCampaign: vi.fn(), createMetaAdSet: vi.fn(), updateMetaAdSet: vi.fn(), deleteMetaAdSet: vi.fn(), createMetaAd: vi.fn(), updateMetaAd: vi.fn(), deleteMetaAd: vi.fn() }))
it('cannot create advertisements or show fake live metrics when the connection is unavailable', async () => {
  getMetaHierarchy.mockRejectedValue(new Error('Chưa có kết nối Meta Ads được xác minh riêng'))
  render(<MetaAdsHierarchyModal isOpen onClose={() => {}} />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa có kết nối')
  expect(screen.getByRole('button', { name: 'Tạo Chiến dịch mới' })).toBeDisabled()
  expect(screen.queryByText('Live Meta API')).not.toBeInTheDocument()
  expect(screen.queryByText('Tổng chi tiêu')).not.toBeInTheDocument()
  expect(screen.queryByText(/act_1459980572331391/)).not.toBeInTheDocument()
})
