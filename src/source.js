// Where a student came from: the ?src= value on the link they opened, for
// example ?src=tiktok or ?src=tt1. It is carried from the landing page to
// /diagnostic in the URL, remembered on this device (the first value seen
// wins), and sent with the account signup, where Supabase keeps it in the
// user's metadata (auth.users.raw_user_meta_data ->> 'source').
const KEY = 'cramless_src_v1'

// Lowercase letters, digits, - and _, at most 40 characters. Anything else is dropped.
export const cleanSource = (value) => {
  const clean = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 40)
  return clean || null
}

export const sourceFromSearch = (search = window.location.search) => cleanSource(new URLSearchParams(search).get('src'))

// Adds ?src= to a path when the current page has one.
export const withSource = (path, search = window.location.search) => {
  const src = sourceFromSearch(search)
  return src ? `${path}?src=${encodeURIComponent(src)}` : path
}

// Storage can throw in private windows and in-app browsers.
export const rememberSource = (search = window.location.search) => {
  const src = sourceFromSearch(search)
  if (!src) return
  try {
    if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, src)
  } catch {
    // Not saved; the URL still carries it for this visit.
  }
}

const savedSource = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

// The value sent with a new account: remembered, else this URL, else 'direct'.
export const signupSource = (search = window.location.search) => savedSource() ?? sourceFromSearch(search) ?? 'direct'

export const forgetSource = () => {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // nothing to clear
  }
}
