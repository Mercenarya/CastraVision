import { createClient } from '@supabase/supabase-js'

const DEFAULT_SUPABASE_URL = 'https://oviqgptccjjdaaqxabwv.supabase.co'
const DEFAULT_SUPABASE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im92aXFncHRjY2pqZGFhcXhhYnd2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEwOTgxOTksImV4cCI6MjEwNjY3NDE5OX0.PpRUaXGOzlZwDLjnmg3sLIliFpP4WVPC6D-iXCkOhAE'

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

const url = (rawUrl && !rawUrl.includes('example.supabase.co'))
  ? rawUrl
  : DEFAULT_SUPABASE_URL

const publishableKey = rawKey || DEFAULT_SUPABASE_KEY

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
