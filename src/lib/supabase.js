import { createClient } from '@supabase/supabase-js'

// Only the public anon (or publishable) key belongs here. It is safe in the
// browser because Row Level Security decides what each user can read and
// write. Never put a service role or secret key in a VITE_ variable: Vite
// copies every VITE_ variable into the public JavaScript.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseConfigured = Boolean(url && anonKey)

// What the email link put after the # (a login, or an error such as an
// expired link). Read before Supabase clears it from the address bar.
export const initialAuthHash = typeof window === 'undefined' ? '' : window.location.hash

export const supabase = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        // The implicit flow puts the session in the link itself, so a magic
        // link still works when it opens in a different browser from the one
        // the student asked for it in (for example Mail instead of TikTok).
        flowType: 'implicit',
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null
