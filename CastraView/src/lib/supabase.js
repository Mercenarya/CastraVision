import { createClient } from '@supabase/supabase-js'

function sanitizeKey(val) {
  if (!val) return ''
  let s = val.trim()
  if (s.includes('=')) {
    const parts = s.split('=')
    s = parts[parts.length - 1].trim()
  }
  return s
}

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const rawKey = sanitizeKey(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

const url = (rawUrl && !rawUrl.includes('example.supabase.co')) ? rawUrl : ''
const publishableKey = rawKey

export const supabaseConfigurationError = (!url || !publishableKey)
  ? 'Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_PUBLISHABLE_KEY.'
  : ''

export const supabase = supabaseConfigurationError
  ? null
  : createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })

export function requireSupabase() {
  if (!supabase) throw new Error(supabaseConfigurationError)
  return supabase
}
