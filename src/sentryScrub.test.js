import assert from 'node:assert/strict'
import test from 'node:test'
import { scrubSentryBreadcrumb, scrubSentryEvent, scrubText } from './sentryScrub.js'

const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.secret'

test('URLs lose their query string and #hash', () => {
  assert.equal(scrubText(`https://trycramless.com/study#access_token=${TOKEN}&type=magiclink`), 'https://trycramless.com/study')
  assert.equal(scrubText('https://x.supabase.co/rest/v1/answers?user_id=eq.123&select=*'), 'https://x.supabase.co/rest/v1/answers')
  assert.equal(scrubText('/diagnostic?src=tiktok&aid=abc'), '/diagnostic')
  assert.equal(scrubText('Failed to fetch /study#access_token=abc now'), 'Failed to fetch /study now')
  assert.equal(scrubText('GET https://a.b/c?d=e failed'), 'GET https://a.b/c failed')
  assert.equal(scrubText('https://trycramless.com/study'), 'https://trycramless.com/study')
})

test('tokens without a URL and email addresses are removed', () => {
  assert.equal(scrubText(`bad access_token=${TOKEN}`), 'bad access_token=[removed]')
  assert.equal(scrubText('No user for sam.student+ap@gmail.com.'), 'No user for [email].')
})

test('console breadcrumbs are dropped', () => {
  assert.equal(scrubSentryBreadcrumb({ category: 'console', message: 'answer: B' }), null)
  assert.equal(scrubSentryBreadcrumb({ type: 'console', message: 'x' }), null)
})

test('navigation and fetch breadcrumbs keep only clean URLs and no bodies', () => {
  const nav = scrubSentryBreadcrumb({
    category: 'navigation',
    data: { from: `/login#access_token=${TOKEN}`, to: '/study?aid=1' },
  })
  assert.deepEqual(nav.data, { from: '/login', to: '/study' })

  const fetch = scrubSentryBreadcrumb({
    category: 'fetch',
    data: {
      method: 'POST',
      url: 'https://x.supabase.co/rest/v1/answers?on_conflict=id',
      status_code: 400,
      body: '{"answer":"B"}',
      request_body_size: 14,
    },
  })
  assert.deepEqual(fetch.data, {
    method: 'POST',
    url: 'https://x.supabase.co/rest/v1/answers',
    status_code: 400,
    request_body_size: 14,
  })
})

const event = () => ({
  message: 'Login failed for kid@school.org',
  user: { id: 'f7c2d1e0-1111-2222-3333-444455556666', email: 'kid@school.org', username: 'kid', ip_address: '1.2.3.4' },
  request: {
    url: `https://trycramless.com/study?aid=1#access_token=${TOKEN}`,
    query_string: 'aid=1',
    cookies: { a: 'b' },
    data: { answer: 'B', email: 'kid@school.org' },
    headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://trycramless.com/login?x=1' },
  },
  exception: {
    values: [
      {
        type: 'TypeError',
        value: 'Cannot read /session?id=9',
        stacktrace: { frames: [{ filename: 'https://trycramless.com/assets/index-abc.js?v=1', function: 'Quiz' }] },
      },
    ],
  },
  breadcrumbs: [
    { category: 'console', message: 'kid@school.org picked B' },
    { category: 'navigation', data: { from: '/', to: '/study#access_token=abc' } },
  ],
  contexts: { react: { componentStack: 'at Quiz (https://trycramless.com/assets/q.js?x=1)' } },
  tags: { url: 'https://trycramless.com/x?y=z' },
})

test('an event keeps only the Supabase user id', () => {
  assert.deepEqual(scrubSentryEvent(event()).user, { id: 'f7c2d1e0-1111-2222-3333-444455556666' })
  const signedOut = event()
  delete signedOut.user.id
  assert.equal('user' in scrubSentryEvent(signedOut), false)
})

test('an event has no request body, cookies, query, referer, tokens or emails anywhere', () => {
  const out = scrubSentryEvent(event())
  assert.deepEqual(out.request, { url: 'https://trycramless.com/study', headers: { 'User-Agent': 'Mozilla/5.0' } })
  assert.equal(out.message, 'Login failed for [email]')
  assert.equal(out.exception.values[0].value, 'Cannot read /session')
  assert.equal(out.exception.values[0].stacktrace.frames[0].filename, 'https://trycramless.com/assets/index-abc.js')
  assert.deepEqual(out.breadcrumbs, [{ category: 'navigation', data: { from: '/', to: '/study' } }])
  assert.equal(out.contexts.react.componentStack, 'at Quiz (https://trycramless.com/assets/q.js)')
  assert.equal(out.tags.url, 'https://trycramless.com/x')

  const json = JSON.stringify(out)
  for (const leak of ['kid@school.org', 'access_token=a', TOKEN, '"answer"', '?', '#', 'cookies', '1.2.3.4']) {
    assert.equal(json.includes(leak), false, `leaked ${leak}`)
  }
})
