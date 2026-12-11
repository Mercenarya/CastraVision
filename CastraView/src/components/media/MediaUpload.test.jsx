import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
vi.mock('@/services/mediaService', () => ({ uploadMedia: vi.fn(), getMediaAsset: vi.fn() }))
import { uploadMedia, getMediaAsset } from '@/services/mediaService'
import MediaUpload from './MediaUpload'

describe('quarantine upload UI', () => {
  beforeEach(() => vi.resetAllMocks())
  afterEach(() => vi.useRealTimers())

  it('attaches only after polling receives an allowed verdict, without embedding raw image bytes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    uploadMedia.mockResolvedValue({ assetId: 'asset', state: 'queued' })
    getMediaAsset.mockResolvedValue({ id: 'asset', state: 'allowed' })
    const onAllowed = vi.fn()
    render(<MediaUpload campaignId="campaign" purpose="creative" onAllowed={onAllowed} />)
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [new File(['fixture'], 'image.png', { type: 'image/png' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    await act(async () => { await Promise.resolve() })
    expect(onAllowed).not.toHaveBeenCalled()
    await act(async () => { await vi.advanceTimersByTimeAsync(2100) })
    expect(onAllowed).toHaveBeenCalledTimes(1)
    expect(onAllowed.mock.calls[0][0]).toMatchObject({ id: 'asset', state: 'allowed' })
    expect(onAllowed.mock.calls[0][0]).not.toHaveProperty('previewDataUrl')
  })

  it('rejects legacy local-validation-only approval responses', async () => {
    uploadMedia.mockResolvedValue({ assetId: 'fake', state: 'allowed', local_validation_only: true })
    const onAllowed = vi.fn()
    render(<MediaUpload campaignId="campaign" purpose="creative" onAllowed={onAllowed} />)
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [new File(['fixture'], 'image.png', { type: 'image/png' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    await waitFor(() => expect(screen.getByText('Quét lỗi — file vẫn bị cách ly')).toBeInTheDocument())
    expect(onAllowed).not.toHaveBeenCalled()
  })

  it('keeps queued uploads quarantined until the server scan completes', async () => {
    uploadMedia.mockResolvedValue({ assetId: 'asset', state: 'queued' })
    getMediaAsset.mockResolvedValue({ id: 'asset', state: 'review_required' })
    const onAllowed = vi.fn()
    render(<MediaUpload campaignId="campaign" purpose="creative" onAllowed={onAllowed} />)
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [new File(['fixture'], 'image.png', { type: 'image/png' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    await waitFor(() => expect(screen.getByText('Đang chờ quét')).toBeInTheDocument())
    expect(onAllowed).not.toHaveBeenCalled()
  })

  it.each([undefined, 'scanning', 'error', 'blocked'])('does not approve an unknown or unsafe state: %s', async state => {
    uploadMedia.mockResolvedValue({ assetId: 'asset', state })
    getMediaAsset.mockResolvedValue({ id: 'asset', state: 'blocked' })
    const onAllowed = vi.fn()
    render(<MediaUpload campaignId="campaign" purpose="creative" onAllowed={onAllowed} />)
    fireEvent.change(screen.getByLabelText('Tệp cần kiểm tra'), { target: { files: [new File(['fixture'], 'image.png', { type: 'image/png' })] } })
    fireEvent.click(screen.getByRole('button', { name: 'Tải lên và kiểm tra' }))
    await waitFor(() => expect(uploadMedia).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tải lên và kiểm tra' })).not.toBeDisabled())
    expect(onAllowed).not.toHaveBeenCalled()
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
