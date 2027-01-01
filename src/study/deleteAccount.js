// Deletes the logged-in student's account through the Netlify function, which
// checks their login token and deletes only that user. No React and no imports,
// so it can be tested with `npm test`.

// Must match `path` in netlify/functions/delete-account.mjs.
export const DELETE_ACCOUNT_URL = '/api/delete-account'

const FAILED = 'We could not delete your account. Try again in a minute.'

// auth: supabase.auth. onDeleted runs only after the function has answered
// { "deleted": true }. Anything else throws: an error status, a rate limit, or
// a page that is not JSON (the site's catch-all answers 200 with index.html).
export const deleteAccount = async ({ auth, onDeleted, fetch = globalThis.fetch }) => {
  const { data } = await auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Log in again, then delete.')
  const res = await fetch(DELETE_ACCOUNT_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || body?.deleted !== true) {
    // Netlify sends the 429 itself, without our JSON.
    const message = res.status === 429 ? 'Too many tries. Wait a minute, then try again.' : FAILED
    const error = new Error(typeof body?.error === 'string' ? body.error : message)
    error.status = res.status
    throw error
  }
  // The user no longer exists, so only clear the login on this phone.
  await auth.signOut({ scope: 'local' })
  onDeleted()
}
