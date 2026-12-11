import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import MediaUpload from './MediaUpload'
import * as mediaService from '@/services/mediaService'

vi.mock('@/services/mediaService', () => ({
  uploadMedia: vi.fn(),
  getMediaAsset: vi.fn(),
}))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'vi')
})

it('rejects legacy local_validation_only responses and never calls onAllowed', async () => {
  const user = userEvent.setup()
  const onAllowed = vi.fn()
  mediaService.uploadMedia.mockResolvedValue({
    assetId: 'asset-legacy',
    state: 'allowed',
    local_validation_only: true,
  })

  render(
    <LanguageProvider>
      <MediaUpload campaignId="c1" teamId="t1" purpose="creative" onAllowed={onAllowed} />
    </LanguageProvider>
  )

  const file = new File(['hello'], 'clean.png', { type: 'image/png' })
  const input = document.querySelector('input[type="file"]')
  await user.upload(input, file)
  await user.click(screen.getByRole('button', { name: /Tải lên/i }))

  expect(await screen.findByRole('alert')).toHaveTextContent(/local_validation_only/)
  expect(onAllowed).not.toHaveBeenCalled()
})

it('keeps blocked VISUAL_POLICY_BLOCKED assets quarantined and never calls onAllowed', async () => {
  const user = userEvent.setup()
  const onAllowed = vi.fn()
  mediaService.uploadMedia.mockResolvedValue({
    assetId: 'asset-blocked',
    state: 'blocked',
    result_code: 'VISUAL_POLICY_BLOCKED',
  })

  render(
    <LanguageProvider>
      <MediaUpload campaignId="c1" teamId="t1" purpose="creative" onAllowed={onAllowed} />
    </LanguageProvider>
  )

  const file = new File(['hello'], 'test.png', { type: 'image/png' })
  const input = document.querySelector('input[type="file"]')
  await user.upload(input, file)
  await user.click(screen.getByRole('button', { name: /Tải lên/i }))

  expect(await screen.findByText(/strict-chest-v2/)).toBeInTheDocument()
  expect(onAllowed).not.toHaveBeenCalled()
})
