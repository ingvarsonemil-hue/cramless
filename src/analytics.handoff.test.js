// One student stays one PostHog person across page loads before login: the
// anonymous ID goes along in study-app links opened in a new tab and in the
// login email link, and never once the student is identified. Its own file,
// because analytics.js keeps one PostHog per page load.
import assert from 'node:assert/strict'
import test from 'node:test'

const AID = '0b8f3a52-6c1e-4d7a-9f20-3e5b6c7d8e9f'
const USER_ID = '7d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
const AFTER_RESET = '019a2b3c-4d5e-7f60-8a9b-0c1d2e3f4a5b'

const replaced = []
globalThis.window = {
  location: { pathname: '/login', search: `?src=tiktok&aid=${AID}`, hash: '' },
  history: { state: null, replaceState: (_state, _title, url) => replaced.push(url) },
}

const calls = []
let distinctId = null
const fakePosthog = {
  init: (key, config) => {
    calls.push(['init', key, config.bootstrap, config.persistence])
    distinctId = config.bootstrap?.distinctID ?? null
  },
  get_distinct_id: () => distinctId,
  identify: (id) => {
    calls.push(['identify', id])
    distinctId = id
  },
  reset: () => {
    calls.push(['reset'])
    distinctId = AFTER_RESET
  },
}
const loaded = () => new Promise((resolve) => setTimeout(resolve, 0))

const { anonymousId, authRedirectUrl, identifyUser, resetAnalytics, startStudyAnalytics, withAid } = await import('./analytics.js')

test('a page opened with ?aid= continues that ID and cleans the address bar', async () => {
  startStudyAnalytics({ key: 'phc_test', load: async () => ({ default: fakePosthog }) })
  await loaded()
  assert.deepEqual(replaced, ['/login?src=tiktok'])
  assert.deepEqual(calls[0], ['init', 'phc_test', { distinctID: AID, isIdentifiedID: false }, 'memory'])
  assert.equal(anonymousId(), AID)
})

test('before login, new-tab links and the email link carry the same ID', () => {
  // ui.jsx Link: href={withAid(to, anonymousId())}
  assert.equal(withAid('/login', anonymousId()), `/login?aid=${AID}`)
  // Login.jsx: emailRedirectTo: authRedirectUrl(window.location.origin)
  assert.equal(authRedirectUrl('https://trycramless.com'), `https://trycramless.com/study?aid=${AID}`)
})

test('after identify, no ID goes in links: the Supabase user id never lands in a URL', async () => {
  identifyUser(USER_ID)
  await loaded()
  assert.deepEqual(calls.at(-1), ['identify', USER_ID])
  assert.equal(anonymousId(), null)
  assert.equal(withAid('/account', anonymousId()), '/account')
  assert.equal(authRedirectUrl('https://trycramless.com'), 'https://trycramless.com/study')
})

test('log out or deletion starts a new anonymous ID, which links then carry', async () => {
  resetAnalytics()
  await loaded()
  assert.deepEqual(calls.at(-1), ['reset'])
  assert.equal(anonymousId(), AFTER_RESET)
  assert.equal(withAid('/login', anonymousId()), `/login?aid=${AFTER_RESET}`)
})
