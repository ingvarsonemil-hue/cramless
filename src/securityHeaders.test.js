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
    "connect-src 'self' https://pcdcsocekqllsubmlcwq.supabase.co https://eu.i.posthog.com",
  )
  // No PostHog scripts (recordings, surveys, toolbar) and no US cloud.
  assert.doesNotMatch(directive(csp, 'script-src'), /posthog/)
  assert.doesNotMatch(csp, /us\.i\.posthog|-assets\.i\.posthog|\*\.posthog/)
})

test('adding PostHog did not loosen the Supabase check: no URL still stops the build', () => {
  assert.throws(() => securityHeaders(undefined), /VITE_SUPABASE_URL is not set/)
  assert.throws(() => securityHeaders('https://eu.i.posthog.com'), /must be https:\/\/<ref>\.supabase\.co/)
})

const DSN = 'https://0123456789abcdef0123456789abcdef@o4500000000000001.ingest.de.sentry.io/4500000000000002'
const SENTRY = 'https://o4500000000000001.ingest.de.sentry.io'

test('with a Sentry DSN, exactly its ingest origin is added to connect-src', () => {
  const csp = securityHeaders(URL, DSN)['Content-Security-Policy']
  assert.equal(
    directive(csp, 'connect-src'),
    `connect-src 'self' https://pcdcsocekqllsubmlcwq.supabase.co https://eu.i.posthog.com ${SENTRY}`,
  )
  // The SDK is bundled, so no Sentry script host, and no wildcard.
  assert.doesNotMatch(directive(csp, 'script-src'), /sentry/)
  assert.doesNotMatch(csp, /\*\.sentry|\*\.ingest/)
})

test('without a Sentry DSN, connect-src stays as it was', () => {
  for (const none of [undefined, '']) {
    const csp = securityHeaders(URL, none)['Content-Security-Policy']
    assert.doesNotMatch(csp, /sentry/)
  }
})

test('a DSN that is not a Sentry ingest DSN stops the build', () => {
  for (const bad of [
    'https://YOUR-ORG.sentry.io/settings/projects/cramless-frontend/keys/',
    'https://abc@evil.example.com/1',
    'http://abc@o1.ingest.de.sentry.io/2',
    'https://o1.ingest.de.sentry.io/2',
    'not a url',
  ]) {
    assert.throws(() => securityHeaders(URL, bad), /VITE_SENTRY_DSN must be a Sentry DSN/, bad)
  }
})

test('adding Sentry did not loosen the Supabase check: no Supabase URL still stops the build', () => {
  for (const missing of [undefined, '', null]) {
    assert.throws(() => securityHeaders(missing, DSN), /VITE_SUPABASE_URL is not set/)
  }
  assert.throws(() => securityHeaders(SENTRY, DSN), /must be https:\/\/<ref>\.supabase\.co/)
})
