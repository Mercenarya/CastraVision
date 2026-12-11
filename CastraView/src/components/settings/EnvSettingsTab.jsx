import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useLanguage } from '@/hooks/useLanguage'
import {
  generateLongLivedMetaToken,
  getWorkspaceEnvSettings,
  saveWorkspaceEnvSettings,
  syncEnvToSupabase,
} from '@/services/envSettingsService'

export function EnvSettingsTab({ notify, actorRole = 'manager' }) {
  const { tx } = useLanguage()
  const isManager = actorRole === 'manager'

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exchangingToken, setExchangingToken] = useState(false)
  const [reloadingSystem, setReloadingSystem] = useState(false)
  const [error, setError] = useState('')
  const [tokenMessage, setTokenMessage] = useState('')
  const [meta, setMeta] = useState(null)
  const [items, setItems] = useState([])
  const [draftValues, setDraftValues] = useState({})
  const [clearKeys, setClearKeys] = useState([])
  const [revealed, setRevealed] = useState({})

  const groupLabels = {
    ai: tx('AI / LLM & RAG (.env)', 'AI / LLM & RAG (.env)'),
    meta: tx('Meta / Facebook Ads (.env)', 'Meta / Facebook Ads (.env)'),
    google: tx('Google Ads (.env)', 'Google Ads (.env)'),
    supabase: tx('Supabase & JWT (.env)', 'Supabase & JWT (.env)'),
  }

  const sourceBadges = {
    supabase: {
      label: tx('Supabase (Đã mã hóa)', 'Supabase (Encrypted)'),
      className: 'border-success/40 bg-success/10 text-success',
    },
    env: {
      label: tx('Có trong .env, chưa lưu Workspace', 'In .env, not saved to Workspace'),
      className: 'border-info/40 bg-info/10 text-info',
    },
    unset: {
      label: tx('Chưa cấu hình', 'Not configured'),
      className: 'border-border bg-muted/40 text-muted-foreground',
    },
  }

  const applyResponse = useCallback((res) => {
    setMeta({ encryption: res.encryption, storage: res.storage })
    setItems(res.items || [])
    const initialDrafts = {}
    for (const item of res.items || []) {
      initialDrafts[item.key] = item.secret ? '' : item.value || ''
    }
    setDraftValues(initialDrafts)
    setClearKeys([])
  }, [])

  const triggerSystemReload = useCallback(() => {
    setReloadingSystem(true)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('castra:workflow-changed'))
      window.dispatchEvent(new Event('castra:env-settings-updated'))
      if (!import.meta.env.VITEST) {
        window.setTimeout(() => {
          window.location.reload()
        }, 700)
        return
      }
    }
    setReloadingSystem(false)
  }, [])

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getWorkspaceEnvSettings()
      applyResponse(res)
    } catch (err) {
      setError(err?.message || tx('Không thể tải cấu hình .env từ hệ thống.', 'Unable to load .env settings.'))
    } finally {
      setLoading(false)
    }
  }, [applyResponse, tx])

  useEffect(() => {
    let active = true
    getWorkspaceEnvSettings()
      .then((res) => {
        if (active) applyResponse(res)
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Không thể tải cấu hình .env từ hệ thống.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [applyResponse])

  async function handleSave(event) {
    event?.preventDefault()
    if (saving || exchangingToken) return
    setSaving(true)
    setError('')
    setTokenMessage('')
    try {
      const valuesToSubmit = {}
      for (const item of items) {
        if (item.editable === false) continue
        const val = draftValues[item.key]
        if (item.secret) {
          if (typeof val === 'string' && val.trim()) {
            valuesToSubmit[item.key] = val.trim()
          }
        } else if (typeof val === 'string') {
          valuesToSubmit[item.key] = val.trim()
        }
      }
      const res = await saveWorkspaceEnvSettings({
        values: valuesToSubmit,
        clearKeys,
      })
      applyResponse(res)
      notify?.(tx('Đã mã hóa và lưu cấu hình .env vào Supabase. Đang tải lại hệ thống…', 'Encrypted and saved .env settings. Reloading system…'))
      triggerSystemReload()
    } catch (err) {
      setError(err?.message || tx('Không thể lưu cấu hình vào Supabase.', 'Failed to save settings to Supabase.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleSyncFromEnv() {
    if (!isManager || saving || exchangingToken) return
    setSaving(true)
    setError('')
    setTokenMessage('')
    try {
      const res = await syncEnvToSupabase()
      applyResponse(res)
      notify?.(tx('Đã nạp cấu hình từ .env, mã hóa Fernet và lưu vào Supabase.', 'Imported .env settings, encrypted and saved to Supabase.'))
      triggerSystemReload()
    } catch (err) {
      setError(err?.message || tx('Không thể đồng bộ từ .env lên Supabase.', 'Failed to sync from .env to Supabase.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleGenerateLongLivedToken() {
    if (saving || exchangingToken) return
    setExchangingToken(true)
    setError('')
    setTokenMessage('')
    try {
      const shortToken = typeof draftValues.FB_ACCESS_TOKEN === 'string' ? draftValues.FB_ACCESS_TOKEN.trim() : ''
      const res = await generateLongLivedMetaToken({ shortLivedToken: shortToken })
      if (res?.settings) {
        applyResponse(res.settings)
      }
      const msg = res?.message || tx('Đã tạo và lưu Access Token dài hạn (60 ngày) thành công.', 'Long-lived Access Token (60 days) generated and saved.')
      setTokenMessage(msg)
      notify?.(msg)
      triggerSystemReload()
    } catch (err) {
      setError(err?.message || tx('Không thể tạo Access Token dài hạn.', 'Failed to generate long-lived Access Token.'))
    } finally {
      setExchangingToken(false)
    }
  }

  function toggleClearKey(key) {
    setClearKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    )
  }

  const groupedKeys = ['ai', 'meta', 'google', 'supabase']
  const isBusy = loading || saving || exchangingToken || reloadingSystem

  return (
    <div className="space-y-6">
      <Card className="p-5 border-info/30 bg-card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-info/30 bg-info/15 text-info">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {tx('Quản lý Token & Cấu hình tích hợp (.env → Supabase)', 'Token & Integration Settings (.env → Supabase)')}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {tx(
                  'Mọi API Key và Token bí mật được mã hóa bằng Fernet (CRYPTOGRAPHY_KEY) trước khi lưu vào bảng workspace_env_settings trên Supabase.',
                  'All API keys and secret tokens are encrypted with Fernet (CRYPTOGRAPHY_KEY) before saving to Supabase workspace_env_settings.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={loadSettings}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {tx('Làm mới', 'Refresh')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={handleGenerateLongLivedToken}
              className="gap-1.5 text-xs border-info/40 text-info hover:bg-info/10"
            >
              {exchangingToken ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {exchangingToken
                ? tx('Đang tạo token dài hạn...', 'Generating long-lived token...')
                : tx('Tạo Access Token dài hạn (60 ngày)', 'Generate Long-Lived Token (60d)')}
            </Button>
            {isManager && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={handleSyncFromEnv}
                className="gap-1.5 text-xs"
              >
                <Database className="h-3.5 w-3.5" />
                {tx('Nạp từ .env & Lưu Supabase', 'Import .env & Save Supabase')}
              </Button>
            )}
          </div>
        </div>

        {!isManager && (
          <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
            {tx(
              'Phạm vi giới hạn cho Leader / Employee: Chỉ được phép chỉnh sửa FB_ACCESS_TOKEN, Token AI và Model AI. Các thông tin hạ tầng khác được khóa bởi Marketing Manager.',
              'Scoped access for Leader / Employee: Only FB_ACCESS_TOKEN, AI Tokens, and AI Models can be edited. Other infrastructure settings are locked.'
            )}
          </div>
        )}

        {meta && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-2.5 py-1 text-success">
              <Lock className="h-3 w-3" />
              {meta.encryption?.algorithm} ({meta.encryption?.key_source})
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-info/40 bg-info/10 px-2.5 py-1 text-info">
              <CheckCircle2 className="h-3 w-3" />
              {meta.storage?.saved_in_supabase
                ? tx(`Đã lưu Supabase (${meta.storage?.configured_keys_count ?? 0} khóa)`, `Saved in Supabase (${meta.storage?.configured_keys_count ?? 0} keys)`)
                : tx('Chưa có bản ghi riêng trên Supabase', 'No workspace record on Supabase yet')}
            </span>
          </div>
        )}
      </Card>

      {reloadingSystem && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-info/40 bg-info/10 p-3 text-xs font-medium text-info"
        >
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          <span>
            {tx(
              'Đang lưu cấu hình và tải lại cập nhật cho toàn bộ hệ thống…',
              'Saving settings and reloading the system…'
            )}
          </span>
        </div>
      )}

      {tokenMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 p-3 text-xs text-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{tokenMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {groupedKeys.map((group) => {
          const groupItems = items.filter((item) => item.group === group)
          if (!groupItems.length) return null
          return (
            <Card key={group} className="p-5 border-border bg-card space-y-4">
              <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                {groupLabels[group]}
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                {groupItems.map((item) => {
                  const badge = sourceBadges[item.source] || sourceBadges.unset
                  const isCleared = clearKeys.includes(item.key)
                  const isRevealed = Boolean(revealed[item.key])
                  return (
                    <div key={item.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`env-${item.key}`}
                          className="text-xs font-semibold text-foreground"
                        >
                          {item.label}{' '}
                          <span className="font-mono text-[11px] text-muted-foreground">
                            ({item.key})
                          </span>
                        </label>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          id={`env-${item.key}`}
                          type={item.secret && !isRevealed ? 'password' : 'text'}
                          autoComplete={item.secret ? 'new-password' : 'off'}
                          disabled={isBusy || isCleared || item.editable === false}
                          maxLength={item.max_len}
                          value={draftValues[item.key] ?? ''}
                          placeholder={
                            isCleared
                              ? tx('Sẽ xóa khỏi Supabase khi lưu', 'Will be cleared on save')
                              : item.secret
                                ? item.masked_value || tx('Nhập token mới để mã hóa & lưu...', 'Enter new token to encrypt & save...')
                                : tx('Nhập giá trị cấu hình...', 'Enter configuration value...')
                          }
                          onChange={(e) =>
                            setDraftValues((prev) => ({
                              ...prev,
                              [item.key]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                        />
                        {item.secret && (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="outline"
                            aria-label={isRevealed ? `Ẩn ${item.key}` : `Hiện ${item.key}`}
                            onClick={() =>
                              setRevealed((prev) => ({
                                ...prev,
                                [item.key]: !prev[item.key],
                              }))
                            }
                          >
                            {isRevealed ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        )}
                        {item.source === 'supabase' && item.editable !== false && (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant={isCleared ? 'destructive' : 'outline'}
                            aria-label={`Xóa ${item.key}`}
                            onClick={() => toggleClearKey(item.key)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          )
        })}

        <div className="flex justify-end">
          <Button type="submit" disabled={isBusy} className="gap-2">
            {saving || reloadingSystem ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {reloadingSystem
              ? tx('Đang tải lại hệ thống...', 'Reloading system...')
              : saving
                ? tx('Đang mã hóa & lưu...', 'Encrypting & saving...')
                : tx('Lưu cấu hình mã hóa vào Supabase', 'Save Encrypted Settings to Supabase')}
          </Button>
        </div>
      </form>
    </div>
  )
}

EnvSettingsTab.propTypes = {
  notify: PropTypes.func,
  actorRole: PropTypes.string,
}

export default EnvSettingsTab
