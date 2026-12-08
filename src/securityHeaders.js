// Security headers for dist/_headers, built by vite.config.js.
//
// The Content-Security-Policy must allow this site's Supabase project in
// connect-src, or the study app can't load a single question and students see
// "You're offline". So a build with no Supabase URL stops here instead of
// quietly writing connect-src 'self'. This happened once: a local build
// without the Netlify settings went to production.

const SUPABASE_ORIGIN = /^https:\/\/[a-z0-9-]+\.supabase\.co$/

// PostHog serves its ingestion API and lazy-loaded scripts from subdomains of
// posthog.com (for example eu.i.posthog.com and eu-assets.i.posthog.com).
const POSTHOG_SOURCE = 'https://*.posthog.com'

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

export const securityHeaders = (supabaseUrl) => {
  const connect = `'self' ${supabaseOrigin(supabaseUrl)} ${POSTHOG_SOURCE}`
  return {
    'Content-Security-Policy': `default-src 'self'; script-src 'self' https://challenges.cloudflare.com ${POSTHOG_SOURCE}; worker-src 'self' blob:; frame-src https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src ${connect}; form-action 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'`,
  }
}
