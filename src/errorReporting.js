// Error reports with Sentry (project cramless-frontend), so crashes reach us
// before students have to tell us. Imported first in main.jsx.
//
// Errors only: no session replay, performance tracing, profiling, logs,
// release-health sessions or feedback widget. The default integrations are
// replaced by the short list below, so nothing else can switch on by itself.
//
// Privacy (see sentryScrub.js): sendDefaultPii is off, every event and
// breadcrumb is scrubbed before it leaves the browser, console breadcrumbs
// are dropped, and a signed-in student is known only by their Supabase user
// id (setErrorUser, called from StudyApp.jsx).
//
// On only in production builds that have VITE_SENTRY_DSN (from
// .env.production). The dev server never sends anything.
import * as Sentry from '@sentry/react'
import { scrubSentryBreadcrumb, scrubSentryEvent } from './sentryScrub.js'

const DSN = import.meta.env?.VITE_SENTRY_DSN
const ENABLED = Boolean(import.meta.env?.PROD && DSN)

const PRODUCTION_HOSTS = new Set(['trycramless.com', 'www.trycramless.com'])
// The draft deploy where /sentry-test throws one error on purpose.
export const SENTRY_TEST_HOST = 'sentry--trycramless.netlify.app'

// trycramless.com is production; Netlify drafts and anything else is "draft",
// so test errors are easy to filter out in Sentry.
export const sentryEnvironment = (hostname) => (PRODUCTION_HOSTS.has(hostname) ? 'production' : 'draft')

export const isSentryTestPage = ({ hostname, pathname }) =>
  hostname === SENTRY_TEST_HOST && pathname.replace(/\/+$/, '') === '/sentry-test'

export const sentryOptions = (dsn, hostname) => ({
  dsn,
  environment: sentryEnvironment(hostname),
  sendDefaultPii: false,
  defaultIntegrations: false,
  integrations: [
    Sentry.eventFiltersIntegration(),
    Sentry.functionToStringIntegration(),
    Sentry.browserApiErrorsIntegration(),
    // No console breadcrumbs (there is no console integration either), and
    // the rest are scrubbed in beforeBreadcrumb.
    Sentry.breadcrumbsIntegration({ dom: true, fetch: true, history: true, sentry: false, xhr: true }),
    Sentry.globalHandlersIntegration(),
    Sentry.linkedErrorsIntegration(),
    Sentry.dedupeIntegration(),
    Sentry.httpContextIntegration(),
  ],
  tracesSampleRate: 0,
  maxBreadcrumbs: 30,
  beforeSend: scrubSentryEvent,
  beforeBreadcrumb: scrubSentryBreadcrumb,
})

export const startErrorReporting = () => {
  if (!ENABLED || typeof window === 'undefined') return
  Sentry.init(sentryOptions(DSN, window.location.hostname))
}

// The Supabase user id of the signed-in student, or nothing when signed out.
export const setErrorUser = (userId) => {
  if (!ENABLED) return
  Sentry.setUser(userId ? { id: String(userId) } : null)
}

export const ErrorBoundary = Sentry.ErrorBoundary
export const reactErrorHandler = Sentry.reactErrorHandler

// Runs on import: main.jsx imports this module first, so Sentry is ready
// before the other modules run (imports run before main.jsx's own code).
startErrorReporting()
