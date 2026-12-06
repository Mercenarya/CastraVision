import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { TrendingKeywordExplorer } from './TrendingKeywordExplorer'

const searchMock = vi.fn()

vi.mock('@/services/trendingService', () => ({
  searchTrendingKeywords: (...args) => searchMock(...args),
}))

describe('TrendingKeywordExplorer', () => {
  it('submits keyword with months/head filters, renders Top & Rising charts, and applies AI strategy proposal', async () => {
    searchMock.mockResolvedValueOnce({
      status: 'success',
      campaign_name: 'EcoRun Q4',
      keywords: ['Serum'],
      months: 6,
      head: 5,
      geo: 'VN',
      top: [
        { keyword: 'Serum', query: 'serum vitamin c', value: 100, type: 'top' },
        { keyword: 'Serum', query: 'serum ha', value: 65, type: 'top' },
      ],
      rising: [
        { keyword: 'Serum', query: 'serum b5 phuc hoi', value: 5000, type: 'rising' },
        { keyword: 'Serum', query: 'serum peel da', value: 240, type: 'rising' },
      ],
      ai_recommendation: {
        provider: 'ai',
        evaluation: 'Từ khóa serum b5 phuc hoi đang tăng trưởng đột biến.',
        recommended_objective: 'Tăng chuyển đổi EcoRun Q4 từ nhóm từ khóa xu hướng',
        recommended_audience: 'Khách hàng 22-35 quan tâm serum b5 phuc hoi',
        hook_angles: ['Hook 3s đầu: serum b5 phuc hoi'],
        retargeting_angles: ['So sánh serum vitamin c'],
      },
    })

    const onSelectKeyword = vi.fn()
    const onApplyStrategy = vi.fn()
    render(
      <TrendingKeywordExplorer
        campaignName="EcoRun Q4"
        onSelectKeyword={onSelectKeyword}
        onApplyStrategy={onApplyStrategy}
      />
    )

    const input = screen.getByPlaceholderText('Ví dụ: giày chạy bộ, sneaker')
    fireEvent.change(input, { target: { value: 'Serum' } })

    const monthSelect = screen.getByLabelText('Số tháng lọc xu hướng')
    fireEvent.change(monthSelect, { target: { value: '6' } })

    const headSelect = screen.getByLabelText('Số lượng Head')
    fireEvent.change(headSelect, { target: { value: '5' } })

    fireEvent.click(screen.getByRole('button', { name: /Tìm xu hướng/i }))

    await waitFor(() => {
      expect(searchMock).toHaveBeenCalledWith({
        keywords: 'Serum',
        months: 6,
        head: 5,
        geo: 'VN',
        campaignName: 'EcoRun Q4',
        autoAi: true,
      })
    })

    expect(screen.getByText('Top — Tìm kiếm nhiều nhất')).toBeInTheDocument()
    expect(screen.getByText('Rising — Tăng trưởng đột biến')).toBeInTheDocument()
    expect(screen.getByText('100/100')).toBeInTheDocument()
    expect(screen.getByText('Breakout')).toBeInTheDocument()
    expect(screen.getByText('+240%')).toBeInTheDocument()
    expect(screen.getByText(/AI Đánh giá & Đề xuất Strategy/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /1\. serum b5 phuc hoi/i }))
    expect(onSelectKeyword).toHaveBeenCalledWith('serum b5 phuc hoi')

    fireEvent.click(screen.getByRole('button', { name: /Áp dụng đề xuất Strategy vào form/i }))
    expect(onApplyStrategy).toHaveBeenCalledWith({
      objective: 'Tăng chuyển đổi EcoRun Q4 từ nhóm từ khóa xu hướng',
      audience: 'Khách hàng 22-35 quan tâm serum b5 phuc hoi',
    })
  })
})
