import assert from 'node:assert/strict'
import test from 'node:test'
import { securityHeaders } from './securityHeaders.js'

const URL = 'https://pcdcsocekqllsubmlcwq.supabase.co'

test('the policy lets the study app reach Supabase', () => {
  const csp = securityHeaders(URL)['Content-Security-Policy']
  assert.match(csp, /connect-src 'self' https:\/\/pcdcsocekqllsubmlcwq\.supabase\.co;/)
})

test('a trailing slash or path still gives the bare origin', () => {
  const csp = securityHeaders(`${URL}/`)['Content-Security-Policy']
  assert.match(csp, /connect-src 'self' https:\/\/pcdcsocekqllsubmlcwq\.supabase\.co;/)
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
