import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
vi.mock('@/services/mediaService', () => ({ uploadMedia: vi.fn(), getMediaAsset: vi.fn() }))
import { uploadMedia, getMediaAsset } from '@/services/mediaService'
import MediaUpload from './MediaUpload'

describe('quarantine upload UI', () => {
  it('does not treat upload completion as permission to use the asset', async () => {
    uploadMedia.mockResolvedValue({ assetId: 'asset', state: 'queued' })
    getMediaAsset.mockResolvedValue({ id: 'asset', state: 'review_required', result_code: 'VISUAL_UNCALIBRATED' })
    const onAllowed = vi.fn()
    render(<MediaUpload campaignId="campaign" purpose="creative" onAllowed={onAllowed} />)
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [new File(['fixture'], 'image.png')] } })
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    await waitFor(() => expect(screen.getByText('Cần xem xét — chưa được phép dùng')).toBeInTheDocument())
    expect(onAllowed).not.toHaveBeenCalled()
  })
})
