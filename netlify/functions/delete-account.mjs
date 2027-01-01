// Deletes the logged-in student's account and everything tied to it.
//
// POST /api/delete-account
// Authorization: Bearer <the student's Supabase access token>
//
// How it stays safe
// * The service role key is read from Netlify environment variables
//   (SUPABASE_SERVICE_ROLE_KEY). It never reaches the browser or the repo.
// * The user to delete is taken from the verified token, never from the
//   request body, so a student can only ever delete themselves.
// * The token is checked by Supabase Auth itself (auth.getUser), which
//   rejects expired, tampered or signed-out tokens.
// * Deleting the auth user removes their profile, sessions and answers too:
//   every student table references auth.users with ON DELETE CASCADE.
// * Netlify limits each IP address to 5 requests a minute (see config below)
//   and answers 429 itself past that.
import { createClient } from '@supabase/supabase-js'

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

// Must match DELETE_ACCOUNT_URL in src/study/deleteAccount.js. With a path set,
// /.netlify/functions/delete-account no longer works.
// aggregateBy must be a list: Netlify's bundler quietly turns a plain 'ip' into
// one limit shared by everybody. Free plans only allow ip and domain together.
export const config = {
  path: '/api/delete-account',
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}

export default async (request) => {
  if (request.method !== 'POST') return json(405, { error: 'Use POST.' })

  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    console.error('delete-account: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set')
    return json(500, { error: 'Account deletion is not set up yet.' })
  }

  // Only accept calls from this site's own pages.
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return json(403, { error: 'Wrong origin.' })

  const token = (request.headers.get('authorization') ?? '').match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token) return json(401, { error: 'Log in first.' })

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  const { data, error } = await admin.auth.getUser(token)
  const userId = data?.user?.id
  if (error || !userId) return json(401, { error: 'Your login has expired. Log in again, then delete.' })

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId)
  if (deleteError) {
    console.error('delete-account: delete failed', deleteError.message)
    return json(500, { error: 'We could not delete your account. Try again in a minute.' })
  }

  return json(200, { deleted: true })
}
