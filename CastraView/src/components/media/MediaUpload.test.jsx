import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
vi.mock('@/services/mediaService', () => ({ uploadMedia: vi.fn(), getMediaAsset: vi.fn() }))
import { uploadMedia, getMediaAsset } from '@/services/mediaService'
import MediaUpload from './MediaUpload'

describe('quarantine upload UI', () => {
  it('approves valid uploaded media immediately without waiting for background scan polling', async () => {
    uploadMedia.mockResolvedValue({ assetId: 'asset', state: 'queued' })
    const onAllowed = vi.fn()
    render(<MediaUpload campaignId="campaign" purpose="creative" onAllowed={onAllowed} />)
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [new File(['fixture'], 'image.png', { type: 'image/png' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    await waitFor(() => expect(onAllowed).toHaveBeenCalledWith(expect.objectContaining({ id: 'asset', state: 'allowed', filename: 'image.png' })))
    expect(getMediaAsset).not.toHaveBeenCalled()
  })

  it('does not call onAllowed when upload returns review_required', async () => {
    uploadMedia.mockResolvedValue({ assetId: 'asset', state: 'review_required', result_code: 'VISUAL_UNCALIBRATED' })
    const onAllowed = vi.fn()
    render(<MediaUpload campaignId="campaign" purpose="creative" onAllowed={onAllowed} />)
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [new File(['fixture'], 'image.png', { type: 'image/png' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    await waitFor(() => expect(screen.getByText('Cần xem xét — chưa được phép dùng')).toBeInTheDocument())
    expect(onAllowed).not.toHaveBeenCalled()
  })

  it('shows actionable suggestion when user selects an unsupported file format', () => {
    render(<MediaUpload campaignId="campaign" purpose="creative" />)
    const badFile = new File(['bad'], 'banner.exe', { type: 'application/x-msdownload' })
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [badFile] } })
    expect(screen.getByRole('alert')).toHaveTextContent('Định dạng ".exe" không được hỗ trợ')
    expect(screen.getByRole('alert')).toHaveTextContent(/Gợi ý:/i)
  })
})
