import assert from 'node:assert/strict'
import test from 'node:test'
import { isSentryTestPage, sentryEnvironment, sentryOptions } from './errorReporting.js'
import { scrubSentryBreadcrumb, scrubSentryEvent } from './sentryScrub.js'

const DSN = 'https://0123456789abcdef0123456789abcdef@o4500000000000001.ingest.de.sentry.io/4500000000000002'

test('errors only: no replay, tracing, profiling, feedback, sessions or console capture', () => {
  const options = sentryOptions(DSN, 'trycramless.com')
  assert.equal(options.sendDefaultPii, false)
  assert.equal(options.defaultIntegrations, false)
  assert.equal(options.tracesSampleRate, 0)
  for (const key of ['replaysSessionSampleRate', 'replaysOnErrorSampleRate', 'profilesSampleRate', 'enableLogs']) {
    assert.equal(options[key], undefined, key)
  }
  const names = options.integrations.map((i) => i.name)
  assert.deepEqual(names.sort(), [
    'Breadcrumbs',
    'BrowserApiErrors',
    'Dedupe',
    'EventFilters',
    'FunctionToString',
    'GlobalHandlers',
    'HttpContext',
    'LinkedErrors',
  ])
  assert.equal(options.beforeSend, scrubSentryEvent)
  assert.equal(options.beforeBreadcrumb, scrubSentryBreadcrumb)
})

test('trycramless.com is production; drafts are draft', () => {
  assert.equal(sentryEnvironment('trycramless.com'), 'production')
  assert.equal(sentryEnvironment('www.trycramless.com'), 'production')
  assert.equal(sentryEnvironment('sentry--trycramless.netlify.app'), 'draft')
})

test('the test crash happens only at /sentry-test on the sentry draft', () => {
  assert.equal(isSentryTestPage({ hostname: 'sentry--trycramless.netlify.app', pathname: '/sentry-test' }), true)
  assert.equal(isSentryTestPage({ hostname: 'sentry--trycramless.netlify.app', pathname: '/sentry-test/' }), true)
  assert.equal(isSentryTestPage({ hostname: 'trycramless.com', pathname: '/sentry-test' }), false)
  assert.equal(isSentryTestPage({ hostname: 'sentry--trycramless.netlify.app', pathname: '/study' }), false)
})
