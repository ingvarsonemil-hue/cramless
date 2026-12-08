import assert from 'node:assert/strict'
import test from 'node:test'
import { securityHeaders } from './securityHeaders.js'

const URL = 'https://pcdcsocekqllsubmlcwq.supabase.co'

test('the policy lets the study app reach Supabase', () => {
  const csp = securityHeaders(URL)['Content-Security-Policy']
  assert.match(csp, /connect-src 'self' https:\/\/pcdcsocekqllsubmlcwq\.supabase\.co[ ;]/)
})

test('a trailing slash or path still gives the bare origin', () => {
  const csp = securityHeaders(`${URL}/`)['Content-Security-Policy']
  assert.match(csp, /connect-src 'self' https:\/\/pcdcsocekqllsubmlcwq\.supabase\.co[ ;]/)
})

test('no Supabase URL stops the build instead of writing connect-src self only', () => {
  for (const missing of [undefined, '', null]) {
    assert.throws(() => securityHeaders(missing), /VITE_SUPABASE_URL is not set/)
  }
})

test('a URL that is not a Supabase project stops the build', () => {
  assert.throws(() => securityHeaders('not a url'), /not a URL/)
  assert.throws(() => securityHeaders('http://pcdcsocekqllsubmlcwq.supabase.co'), /must be https/)
  assert.throws(() => securityHeaders('https://example.com'), /must be https/)
})

const directive = (csp, name) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `))

test('the policy lets PostHog EU receive stats, and nothing more', () => {
  const csp = securityHeaders(URL)['Content-Security-Policy']
  assert.equal(
    directive(csp, 'connect-src'),
    "connect-src 'self' https://pcdcsocekqllsubmlcwq.supabase.co https://eu.i.posthog.com https://eu-assets.i.posthog.com",
  )
  // No PostHog scripts (recordings, surveys, toolbar) and no US cloud.
  assert.doesNotMatch(directive(csp, 'script-src'), /posthog/)
  assert.doesNotMatch(csp, /us\.i\.posthog|us-assets|\*\.posthog/)
})

test('adding PostHog did not loosen the Supabase check: no URL still stops the build', () => {
  assert.throws(() => securityHeaders(undefined), /VITE_SUPABASE_URL is not set/)
  assert.throws(() => securityHeaders('https://eu.i.posthog.com'), /must be https:\/\/<ref>\.supabase\.co/)
})
