import assert from 'node:assert/strict'
import test from 'node:test'
import { aidFromSearch, authRedirectUrl, POSTHOG_HOST, posthogConfig, safeUrl, scrubEvent, withAid, withoutAid } from './analytics.js'

const AID = '0b8f3a52-6c1e-4d7a-9f20-3e5b6c7d8e9f'

test('PostHog runs on the EU cloud with everything but our own events turned off', () => {
  const c = posthogConfig()
  assert.equal(POSTHOG_HOST, 'https://eu.i.posthog.com')
  assert.equal(c.api_host, POSTHOG_HOST)
  assert.equal(c.persistence, 'memory')
  for (const off of ['autocapture', 'capture_pageview', 'capture_pageleave', 'capture_heatmaps', 'enable_heatmaps', 'capture_exceptions', 'capture_performance', 'capture_dead_clicks', 'rageclick']) {
    assert.equal(c[off], false, off)
  }
  for (const on of ['disable_session_recording', 'disable_surveys', 'disable_external_dependency_loading', 'advanced_disable_flags']) {
    assert.equal(c[on], true, on)
  }
  assert.equal(c.bootstrap, undefined)
})

test('the landing page ID carries over as an anonymous ID', () => {
  assert.deepEqual(posthogConfig(AID).bootstrap, { distinctID: AID, isIdentifiedID: false })
})

test('?aid= is added to the diagnostic link and kept next to ?src=', () => {
  assert.equal(withAid('/diagnostic', AID), `/diagnostic?aid=${AID}`)
  assert.equal(withAid('/diagnostic?src=tiktok', AID), `/diagnostic?src=tiktok&aid=${AID}`)
  assert.equal(withAid('/diagnostic?src=tiktok', null), '/diagnostic?src=tiktok')
})

test('only a well-formed ?aid= is used, and it leaves the address bar', () => {
  assert.equal(aidFromSearch(`?src=tiktok&aid=${AID}`), AID)
  assert.equal(aidFromSearch('?aid=someone@example.com'), null)
  assert.equal(aidFromSearch(''), null)
  assert.equal(withoutAid({ pathname: '/diagnostic', search: `?src=tiktok&aid=${AID}`, hash: '' }), '/diagnostic?src=tiktok')
  assert.equal(withoutAid({ pathname: '/diagnostic', search: `?aid=${AID}`, hash: '' }), '/diagnostic')
})

test('URLs sent to PostHog keep only the path and ?src=, never a login token', () => {
  assert.equal(safeUrl('https://trycramless.com/study#access_token=abc&refresh_token=def'), 'https://trycramless.com/study')
  assert.equal(safeUrl('https://trycramless.com/diagnostic?src=tiktok&email=a@b.c'), 'https://trycramless.com/diagnostic?src=tiktok')
  const event = scrubEvent({
    event: 'signed_in',
    properties: { $current_url: 'https://trycramless.com/study#access_token=abc', src: 'tiktok' },
    $set_once: { $initial_current_url: 'https://trycramless.com/?src=tt1&x=1' },
  })
  assert.equal(event.properties.$current_url, 'https://trycramless.com/study')
  assert.equal(event.properties.src, 'tiktok')
  assert.equal(event.$set_once.$initial_current_url, 'https://trycramless.com/?src=tt1')
})

test('the login email link lands on /study with the anonymous ID', () => {
  const origin = 'https://trycramless.com'
  assert.equal(authRedirectUrl(origin, AID), `${origin}/study?aid=${AID}`)
  // No ID (stats off, or already identified): the plain address as before.
  assert.equal(authRedirectUrl(origin, null), `${origin}/study`)
  assert.equal(authRedirectUrl(origin, 'not-an-id'), `${origin}/study`)
})

test('the email link’s ?aid= is read, then removed without touching the login #hash', () => {
  // Supabase adds the login after the # of the redirect address.
  const landed = new URL(`https://trycramless.com/study?aid=${AID}#access_token=abc&type=magiclink`)
  assert.equal(aidFromSearch(landed.search), AID)
  assert.equal(withoutAid(landed), '/study#access_token=abc&type=magiclink')
})
