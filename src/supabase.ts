import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function configured() {
  if (!url || !key || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.search && !parsed.hash
  } catch { return false }
}

// A publishable key identifies the application; RLS authorizes each request.
// The SDK persists its session on this browser. Never store passwords ourselves.
export const supabase = configured() && url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  : null
