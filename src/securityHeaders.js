// Security headers for dist/_headers, built by vite.config.js.
//
// The Content-Security-Policy must allow this site's Supabase project in
// connect-src, or the study app can't load a single question and students see
// "You're offline". So a build with no Supabase URL stops here instead of
// quietly writing connect-src 'self'. This happened once: a local build
// without the Netlify settings went to production.

const SUPABASE_ORIGIN = /^https:\/\/[a-z0-9-]+\.supabase\.co$/

// PostHog (EU cloud) for anonymous usage stats, see src/analytics.js. Events
// are sent to eu.i.posthog.com and nothing else: analytics.js turns off
// feature flags and remote config (which would read from eu-assets) and every
// feature that would load a script, so script-src stays as is.
export const POSTHOG_ORIGINS = ['https://eu.i.posthog.com']

// Sentry error reports, see src/errorReporting.js. Only the exact ingest host
// from VITE_SENTRY_DSN is allowed, and only when a DSN is set. Sentry needs no
// script-src: the SDK is bundled into the app.
const SENTRY_DSN = /^https:\/\/[0-9a-f]+@o\d+\.ingest\.(?:de\.|us\.)?sentry\.io\/\d+$/

export const sentryOrigin = (dsn) => {
  if (!dsn) return null
  if (!SENTRY_DSN.test(dsn)) {
    throw new Error(
      'VITE_SENTRY_DSN must be a Sentry DSN like https://<key>@o<org>.ingest.de.sentry.io/<project> ' +
        '(Sentry > Project settings > Client Keys).',
    )
  }
  return new URL(dsn).origin
}

export const supabaseOrigin = (supabaseUrl) => {
  if (!supabaseUrl) {
    throw new Error(
      'VITE_SUPABASE_URL is not set, so the Content-Security-Policy would block Supabase and the study app would not load. ' +
        'Build with the Netlify settings (netlify build) or set VITE_SUPABASE_URL.',
    )
  }
  let origin
  try {
    origin = new URL(supabaseUrl).origin
  } catch {
    throw new Error(`VITE_SUPABASE_URL is not a URL: ${supabaseUrl}`)
  }
  if (!SUPABASE_ORIGIN.test(origin)) {
    throw new Error(`VITE_SUPABASE_URL must be https://<ref>.supabase.co, got ${supabaseUrl}`)
  }
  return origin
}

export const securityHeaders = (supabaseUrl, sentryDsn) => {
  // Supabase first, so a missing Supabase URL still stops the build.
  const supabase = supabaseOrigin(supabaseUrl)
  const sentry = sentryOrigin(sentryDsn)
  const connect = [`'self'`, supabase, ...POSTHOG_ORIGINS, ...(sentry ? [sentry] : [])].join(' ')
  return {
    'Content-Security-Policy': `default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src ${connect}; form-action 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'`,
  }
}
