import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import handler, { config } from '../../netlify/functions/delete-account.mjs'
import { securityHeaders } from '../securityHeaders.js'
import { DELETE_ACCOUNT_URL, deleteAccount } from './deleteAccount.js'

// onDeleted is what shows the "Your account is deleted" screen (Account.jsx).
const run = async (respond, token = 'token-1') => {
  const seen = { deletedScreen: false, signedOut: false, requests: [] }
  const auth = {
    getSession: async () => ({ data: { session: token ? { access_token: token } : null } }),
    signOut: async (options) => {
      seen.signedOut = options
    },
  }
  const fetch = async (url, options) => {
    seen.requests.push({ url, ...options })
    return respond()
  }
  const error = await deleteAccount({ auth, fetch, onDeleted: () => (seen.deletedScreen = true) }).then(
    () => null,
    (err) => err,
  )
  return { ...seen, error }
}
const json = (status, body) => () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const html = (status) => () => new Response('<!doctype html><title>Cramless</title>', { status, headers: { 'content-type': 'text/html' } })

test('a confirmed deletion signs out on this phone and shows the deleted screen', async () => {
  const r = await run(json(200, { deleted: true }))
  assert.equal(r.error, null)
  assert.equal(r.deletedScreen, true)
  assert.deepEqual(r.signedOut, { scope: 'local' })
  assert.equal(r.requests.length, 1)
  assert.equal(r.requests[0].url, '/api/delete-account')
  assert.equal(r.requests[0].method, 'POST')
  assert.equal(r.requests[0].headers.authorization, 'Bearer token-1')
})

test('a failed or non-JSON response never shows the deleted screen or signs out', async () => {
  const cases = {
    'index.html with a 200 (the catch-all)': html(200),
    'empty 200': () => new Response('', { status: 200 }),
    'empty 204': () => new Response(null, { status: 204 }),
    'JSON 200 without the confirmation': json(200, {}),
    'JSON null': json(200, null),
    'deleted: false': json(200, { deleted: false }),
    'deleted as text': json(200, { deleted: 'true' }),
    'an error status that says deleted': json(500, { deleted: true }),
    'login expired': json(401, { error: 'Your login has expired. Log in again, then delete.' }),
    'HTML 404': html(404),
    'rate limited': html(429),
    'server error': json(500, { error: 'We could not delete your account. Try again in a minute.' }),
    'no connection': () => {
      throw new TypeError('Failed to fetch')
    },
  }
  for (const [name, respond] of Object.entries(cases)) {
    const r = await run(respond)
    assert.ok(r.error instanceof Error, `${name}: throws`)
    assert.ok(r.error.message, `${name}: has a message to show`)
    assert.equal(r.deletedScreen, false, `${name}: no deleted screen`)
    assert.equal(r.signedOut, false, `${name}: still signed in`)
  }
})

test('the message says what to do', async () => {
  assert.match((await run(html(429))).error.message, /Wait a minute/)
  assert.match((await run(html(200))).error.message, /could not delete your account/)
  assert.match((await run(json(401, { error: 'Your login has expired.' }))).error.message, /login has expired/)
})

test('without a login nothing is sent', async () => {
  const r = await run(json(200, { deleted: true }), null)
  assert.equal(r.requests.length, 0)
  assert.equal(r.deletedScreen, false)
  assert.match(r.error.message, /Log in again/)
})

test('the function is served where the app calls it, with 5 requests a minute per IP', () => {
  assert.equal(config.path, DELETE_ACCOUNT_URL)
  assert.equal(config.rateLimit.windowLimit, 5)
  assert.equal(config.rateLimit.windowSize, 60)
  // A plain string here would silently become one limit for the whole site.
  assert.ok(Array.isArray(config.rateLimit.aggregateBy))
  assert.deepEqual([...config.rateLimit.aggregateBy].sort(), ['domain', 'ip'])
})

test('the function refuses anything but a logged-in POST', async () => {
  process.env.SUPABASE_URL ??= 'https://example.supabase.co'
  process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test'
  const url = `https://trycramless.com${DELETE_ACCOUNT_URL}`
  assert.equal((await handler(new Request(url))).status, 405)
  assert.equal((await handler(new Request(url, { method: 'POST' }))).status, 401)
  const wrongSite = new Request(url, { method: 'POST', headers: { origin: 'https://evil.example' } })
  assert.equal((await handler(wrongSite)).status, 403)
})

test('no redirect or security header gets in the way of the function', () => {
  const toml = readFileSync(new URL('../../netlify.toml', import.meta.url), 'utf8')
  const rules = toml
    .split('[[redirects]]')
    .slice(1)
    .map((block) => ({ from: block.match(/^\s*from = "(.+)"/m)[1], force: /^\s*force = true/m.test(block) }))
  const matches = rules.filter(({ from }) =>
    from.endsWith('/*') ? DELETE_ACCOUNT_URL.startsWith(from.slice(0, -1)) : from === DELETE_ACCOUNT_URL,
  )
  // Netlify runs functions before redirects, so the unforced catch-all is fine.
  assert.deepEqual(matches, [{ from: '/*', force: false }])
  assert.equal(existsSync(new URL('../../public/_redirects', import.meta.url)), false)

  const csp = securityHeaders('https://pcdcsocekqllsubmlcwq.supabase.co')['Content-Security-Policy']
  assert.match(csp, /connect-src 'self' /)
})
