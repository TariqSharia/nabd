import { createClient } from '@supabase/supabase-js'

// The project URL and publishable key are public by design: the database rules (RLS) are
// what protect the data. They can be overridden with VITE_SUPABASE_URL / VITE_SUPABASE_KEY.
const url = import.meta.env.VITE_SUPABASE_URL ?? 'https://ebullodbmgqojfvkwiok.supabase.co'
const key = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_6Jkb0VVojjWAVpenaf_e0w_JXFBx2rJ'

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
})
