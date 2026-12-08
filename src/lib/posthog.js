import posthog from 'posthog-js'

// PostHog is initialized once, here. Import this module (src/main.jsx does, for
// every page) and call methods on the default export from anywhere:
//   import posthog from './lib/posthog.js'
// The project token is public, like the Supabase anon key. A missing token never
// breaks the app: production stays a no-op, development fails loudly.
const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN
const host = import.meta.env.VITE_POSTHOG_HOST

export const posthogConfigured = Boolean(token && host)

if (posthogConfigured) {
  posthog.init(token, {
    api_host: host,
    defaults: '2026-08-30',
    // Uncaught errors and unhandled promise rejections (window.onerror and
    // onunhandledrejection) are sent as $exception events from this one place.
    capture_exceptions: true,
    // Logs come only from explicit posthog.logger calls. console.* capture
    // (logs.captureConsoleLogs) stays off so the app's own console output is
    // not exported.
    logs: {
      serviceName: 'cramless-web',
      environment: import.meta.env.MODE,
    },
  })
} else if (import.meta.env.DEV) {
  const missing = !token ? 'VITE_POSTHOG_PROJECT_TOKEN' : 'VITE_POSTHOG_HOST'
  throw new Error(
    `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
  )
}

export default posthog
