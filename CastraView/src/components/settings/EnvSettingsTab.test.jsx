import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/contexts/LanguageContext'
import SettingsPage from '@/pages/SettingsPage'
import * as envSettingsService from '@/services/envSettingsService'

vi.mock('@/services/envSettingsService', () => ({
  getWorkspaceEnvSettings: vi.fn(),
  saveWorkspaceEnvSettings: vi.fn(),
  syncEnvToSupabase: vi.fn(),
  generateLongLivedMetaToken: vi.fn(),
}))

const SCOPED_ITEMS = [
  { key: 'OPENAI_API_KEY', group: 'ai', label: 'OpenAI API Key', secret: true, max_len: 512, editable: true, source: 'unset', value: '', masked_value: '' },
  { key: 'OPENAI_MODEL', group: 'ai', label: 'OpenAI Model', secret: false, max_len: 120, editable: true, source: 'env', value: 'gpt-5.6-luna', masked_value: '' },
  { key: 'FB_ACCESS_TOKEN', group: 'meta', label: 'Meta Access Token', secret: true, max_len: 2048, editable: true, source: 'supabase', value: '', masked_value: 'EAAG•••••1234' },
]

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.setItem('castravision_language', 'vi')
  envSettingsService.getWorkspaceEnvSettings.mockResolvedValue({
    status: 'success',
    restricted_scope: true,
    encryption: { algorithm: 'Fernet', key_source: 'CRYPTOGRAPHY_KEY' },
    storage: { saved_in_supabase: true, configured_keys_count: 3 },
    items: SCOPED_ITEMS,
  })
  envSettingsService.generateLongLivedMetaToken.mockResolvedValue({
    status: 'success',
    message: 'Đã tạo và lưu Long-lived Access Token (~60 ngày) thành công.',
    remain: 60,
    settings: {
      status: 'success',
      restricted_scope: true,
      encryption: { algorithm: 'Fernet', key_source: 'CRYPTOGRAPHY_KEY' },
      storage: { saved_in_supabase: true, configured_keys_count: 3 },
      items: SCOPED_ITEMS,
    },
  })
})

it('exposes scoped .env tab to leader and employee, hides admin-only sync, and generates long-lived token', async () => {
  const user = userEvent.setup()
  render(
    <LanguageProvider>
      <SettingsPage
        actorRole="leader"
        user={{ id: 'u-1', email: 'leader@demo.vn' }}
        membership={{ workspaceId: '11111111-1111-4111-8111-111111111111', workspaceName: 'Demo' }}
      />
    </LanguageProvider>
  )

  const tabBtn = await screen.findByRole('button', { name: /Cấu hình \.env & Token/i })
  await user.click(tabBtn)

  expect(await screen.findByText(/Phạm vi giới hạn cho Leader \/ Employee/i)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Nạp từ \.env & Lưu Supabase/i })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: /Tạo Access Token dài hạn/i }))
  expect(envSettingsService.generateLongLivedMetaToken).toHaveBeenCalledTimes(1)
  expect(await screen.findByText(/Long-lived Access Token \(~60 ngày\)/i)).toBeInTheDocument()
})

it('does not expose .env tab to system_admin', () => {
  render(
    <LanguageProvider>
      <SettingsPage actorRole="system_admin" user={{ id: 'sa-1', email: 'sa@demo.vn' }} />
    </LanguageProvider>
  )
  expect(screen.queryByRole('button', { name: /Cấu hình \.env & Token/i })).not.toBeInTheDocument()
})

