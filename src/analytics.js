// Anonymous usage stats with PostHog (EU cloud), to see where students drop
// off between the landing page and a finished daily session.
//
// Privacy, because students are US teens and we are in the EU:
// - Only the events below are sent: no autocapture, page views, session
//   recordings, heatmaps, surveys, exception or performance capture.
// - persistence 'memory': no cookies, no localStorage, no sessionStorage. The
//   anonymous ID lives in page memory and is gone on the next page load.
// - Never send names, emails or answers. Event properties are only the ones
//   passed in this app (src, a score, unit ids, a count, and the tapped option
//   for where they heard about Cramless), and URLs are cut to
//   the path and ?src= before sending, so a login link's #access_token or any
//   other query value never leaves the browser.
// - identify() gets the Supabase user id and nothing else.
//
// The landing page and the study app are separate page loads, so the landing
// page passes its random anonymous ID to /diagnostic as ?aid=, and the study
// app starts with it and removes it from the address bar. The same ID rides
// along wherever a new page load can start before login: study-app links
// opened in a new tab, and the login link in the code email (which often
// opens in another tab or browser). That keeps one student one person in
// PostHog without storing anything in the browser. A hard reload still starts
// a new ID, since the ID is only in page memory.
//
// Only an anonymous ID ever goes in a URL: once identify() has run, there is
// none to pass on, so the Supabase user id never appears in a link.
//
// posthog-js loads as a separate download after the page, so it never slows
// the landing page. Calls made before it loads wait in a queue.
import { signupSource } from './source.js'

export const POSTHOG_HOST = 'https://eu.i.posthog.com'
const KEY = import.meta.env?.VITE_POSTHOG_KEY

export const EVENTS = Object.freeze({
  landingViewed: 'landing_viewed',
  diagnosticIntroViewed: 'diagnostic_intro_viewed',
  diagnosticStarted: 'diagnostic_started',
  heardAbout: 'heard_about',
  diagnosticCompleted: 'diagnostic_completed',
  loginCodeRequested: 'login_code_requested',
  signedIn: 'signed_in',
  dailySessionStarted: 'daily_session_started',
  dailySessionCompleted: 'daily_session_completed',
})

const AID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// A valid ?aid= from the URL, else null.
export const aidFromSearch = (search) => {
  const aid = new URLSearchParams(search).get('aid')
  return aid && AID.test(aid) ? aid : null
}

// Adds ?aid= to a link, keeping anything already there (such as ?src=).
export const withAid = (path, aid) => {
  if (!aid) return path
  const [base, query = ''] = path.split('?')
  const params = new URLSearchParams(query)
  params.set('aid', aid)
  return `${base}?${params}`
}

// The address bar without ?aid=, for history.replaceState.
export const withoutAid = ({ pathname, search, hash }) => {
  const params = new URLSearchParams(search)
  params.delete('aid')
  const query = params.toString()
  return `${pathname}${query ? `?${query}` : ''}${hash}`
}

// A URL cut to origin + path, plus ?src= when it has one. Drops every other
// query value and the #hash (where a login link carries its token).
export const safeUrl = (value) => {
  if (typeof value !== 'string' || !value) return value
  try {
    const url = new URL(value)
    const src = url.searchParams.get('src')
    return `${url.origin}${url.pathname}${src ? `?src=${encodeURIComponent(src)}` : ''}`
  } catch {
    return null
  }
}

const URL_PROPS = ['$current_url', '$referrer', '$initial_current_url', '$initial_referrer']

// Runs on every event just before it is sent.
export const scrubEvent = (event) => {
  if (!event) return event
  for (const bag of [event.properties, event.$set, event.$set_once]) {
    if (!bag) continue
    for (const prop of URL_PROPS) if (prop in bag) bag[prop] = safeUrl(bag[prop])
  }
  return event
}

export const posthogConfig = (aid) => ({
  api_host: POSTHOG_HOST,
  persistence: 'memory',
  person_profiles: 'identified_only',
  ...(aid ? { bootstrap: { distinctID: aid, isIdentifiedID: false } } : {}),
  autocapture: false,
  capture_pageview: false,
  capture_pageleave: false,
  rageclick: false,
  capture_dead_clicks: false,
  capture_exceptions: false,
  capture_performance: false,
  capture_heatmaps: false,
  enable_heatmaps: false,
  disable_session_recording: true,
  disable_surveys: true,
  disable_web_experiments: true,
  disable_product_tours: true,
  disable_conversations: true,
  advanced_disable_flags: true,
  disable_external_dependency_loading: true,
  mask_personal_data_properties: true,
  before_send: scrubEvent,
})

let queue = []
let client = null
let loading = null
// This page's anonymous ID, while there is one (null once identified).
let anonId = null

const validAid = (id) => (typeof id === 'string' && AID.test(id) ? id : null)
const newAid = () => validAid(globalThis.crypto?.randomUUID?.() ?? null)

// The anonymous ID to pass on to the next page load, or null.
export const anonymousId = () => anonId

// Where the login link in the code email (and the signup confirmation link)
// lands: /study, with this page's anonymous ID so the new tab continues it.
export const authRedirectUrl = (origin, aid = anonId) => withAid(`${origin}/study`, validAid(aid))

const run = (fn) => {
  if (client) fn(client)
  else if (loading) queue.push(fn)
}

// Starts PostHog once per page load. `aid` is the anonymous ID to use; the
// landing page makes a new one, the study app takes it from ?aid= or makes
// one. `key` and `load` are only replaced in tests.
export const startAnalytics = (aid, { key = KEY, load = () => import('posthog-js') } = {}) => {
  if (loading || !key || typeof window === 'undefined') return
  anonId = validAid(aid)
  loading = load()
    .then(({ default: posthog }) => {
      posthog.init(key, posthogConfig(anonId))
      client = posthog
      for (const fn of queue) fn(posthog)
      queue = []
    })
    .catch(() => {
      // Blocked or offline: the app works the same without stats.
      queue = []
      loading = null
    })
}

// Every event carries where the student came from.
export const track = (event, props = {}) => run((ph) => ph.capture(event, { src: signupSource(), ...props }))

// Only the Supabase user id, never an email.
export const identifyUser = (userId) => {
  if (!userId) return
  anonId = null
  run((ph) => ph.get_distinct_id() !== userId && ph.identify(userId))
}

// On log out and account deletion: forget the user and start a new anonymous ID.
export const resetAnalytics = () =>
  run((ph) => {
    ph.reset()
    anonId = validAid(ph.get_distinct_id())
  })

// The landing page's anonymous ID: a new random one.
export const startLandingAnalytics = () => {
  startAnalytics(newAid())
  return anonId
}

// For the study app: continue the ?aid= this page was opened with (from the
// landing page, a link opened in a new tab, or the login email), and take it
// out of the address bar. Without one, start a new random ID.
export const startStudyAnalytics = (options) => {
  const aid = aidFromSearch(window.location.search)
  if (aid) window.history.replaceState(window.history.state, '', withoutAid(window.location))
  startAnalytics(aid ?? newAid(), options)
}
