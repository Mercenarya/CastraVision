import { useCallback, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  getWorkspaceEnvSettings,
  saveWorkspaceEnvSettings,
  syncEnvToSupabase,
} from '@/services/envSettingsService'

const GROUP_LABELS = {
  ai: 'AI / LLM & RAG (.env)',
  meta: 'Meta / Facebook Ads (.env)',
  google: 'Google Ads (.env)',
  supabase: 'Supabase & JWT (.env)',
}

const SOURCE_BADGES = {
  supabase: {
    label: 'Supabase (Đã mã hóa)',
    className: 'border-success/40 bg-success/10 text-success',
  },
  env: {
    label: 'Có trong .env, chưa lưu Workspace',
    className: 'border-info/40 bg-info/10 text-info',
  },
  unset: {
    label: 'Chưa cấu hình',
    className: 'border-border bg-muted/40 text-muted-foreground',
  },
}

export function EnvSettingsTab({ notify }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [meta, setMeta] = useState(null)
  const [items, setItems] = useState([])
  const [draftValues, setDraftValues] = useState({})
  const [clearKeys, setClearKeys] = useState([])
  const [revealed, setRevealed] = useState({})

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

  const loadSettings = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getWorkspaceEnvSettings()
      applyResponse(res)
    } catch (err) {
      setError(err?.message || 'Không thể tải cấu hình .env từ hệ thống.')
    } finally {
      setLoading(false)
    }
  }, [applyResponse])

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
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const valuesToSubmit = {}
      for (const item of items) {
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
      notify?.('Đã mã hóa và lưu cấu hình .env vào Supabase.')
    } catch (err) {
      setError(err?.message || 'Không thể lưu cấu hình vào Supabase.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSyncFromEnv() {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const res = await syncEnvToSupabase()
      applyResponse(res)
      notify?.('Đã nạp cấu hình từ .env, mã hóa Fernet và lưu vào Supabase.')
    } catch (err) {
      setError(err?.message || 'Không thể đồng bộ từ .env lên Supabase.')
    } finally {
      setSaving(false)
    }
  }

  function toggleClearKey(key) {
    setClearKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    )
  }

  const groupedKeys = ['ai', 'meta', 'google', 'supabase']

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
                Quản lý Token &amp; Cấu hình tích hợp (.env → Supabase)
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Mọi API Key và Token bí mật được mã hóa bằng Fernet (CRYPTOGRAPHY_KEY) trước khi lưu vào bảng{' '}
                <code className="font-mono text-info">workspace_env_settings</code> trên Supabase (bảo vệ bởi RLS).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || saving}
              onClick={loadSettings}
              className="gap-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Làm mới
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || saving}
              onClick={handleSyncFromEnv}
              className="gap-1.5 text-xs"
            >
              <Database className="h-3.5 w-3.5" />
              Nạp từ .env &amp; Lưu Supabase
            </Button>
          </div>
        </div>

        {meta && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success/10 px-2.5 py-1 text-success">
              <Lock className="h-3 w-3" />
              {meta.encryption?.algorithm} ({meta.encryption?.key_source})
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-info/40 bg-info/10 px-2.5 py-1 text-info">
              <CheckCircle2 className="h-3 w-3" />
              {meta.storage?.saved_in_supabase
                ? `Đã lưu Supabase (${meta.storage?.configured_keys_count ?? 0} khóa)`
                : 'Chưa có bản ghi riêng trên Supabase'}
            </span>
          </div>
        )}
      </Card>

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
                {GROUP_LABELS[group]}
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                {groupItems.map((item) => {
                  const badge = SOURCE_BADGES[item.source] || SOURCE_BADGES.unset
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
                          disabled={loading || saving || isCleared}
                          maxLength={item.max_len}
                          value={draftValues[item.key] ?? ''}
                          placeholder={
                            isCleared
                              ? 'Sẽ xóa khỏi Supabase khi lưu'
                              : item.secret
                                ? item.masked_value || 'Nhập token mới để mã hóa & lưu...'
                                : 'Nhập giá trị cấu hình...'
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
                        {item.source === 'supabase' && (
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
          <Button type="submit" disabled={loading || saving} className="gap-2">
            <Save className="h-4 w-4" />
            {saving ? 'Đang mã hóa & lưu...' : 'Lưu cấu hình mã hóa vào Supabase'}
          </Button>
        </div>
      </form>
    </div>
  )
}

EnvSettingsTab.propTypes = {
  notify: PropTypes.func,
}

export default EnvSettingsTab
