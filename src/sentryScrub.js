// Scrubbing for everything sent to Sentry: beforeSend and beforeBreadcrumb.
//
// Same promise as analytics.js: students are US teens and we are in the EU,
// so Sentry never gets names, emails, answers, request bodies or login tokens.
// - Every URL loses its query string and #hash, because a login link carries
//   #access_token=… and Supabase requests carry ids and filters after the ?.
// - Email addresses in any text become [email].
// - Console breadcrumbs are dropped: they can hold anything the app logged.
// - Request bodies, cookies and headers (other than User-Agent) are removed.
// - The only user field kept is the Supabase user id.
//
// No lookbehind in these regexes: older iPhone Safari can't parse it, and a
// syntax error here would stop the whole page from loading.

// An absolute URL, then its ?query and/or #hash.
const ABSOLUTE_URL_TAIL = /(https?:\/\/[^\s"'<>?#]+)[?#][^\s"'<>)]*/gi
// A path such as /study#access_token=… at the start or after a space, quote,
// bracket or =, then its ?query and/or #hash.
const RELATIVE_URL_TAIL = /(^|[\s"'(=])(\/[^\s"'<>?#]*)[?#][^\s"'<>)]*/g
// Token-looking pairs that slipped through without a URL in front of them.
const TOKEN_PAIR = /\b(access_token|refresh_token|provider_token|token_hash|token|code)=[^\s&"'<>]+/gi
const EMAIL = /[^\s"'<>@(),;:]+@[^\s"'<>@(),;:]+\.[a-z]{2,}/gi
// Keys whose values are (or may be) request or response bodies.
const BODY_KEY = /body|^data$|payload/i

// Any text: URLs cut before ? and #, tokens and emails removed.
export const scrubText = (value) => {
  if (typeof value !== 'string' || !value) return value
  return value
    .replace(ABSOLUTE_URL_TAIL, '$1')
    .replace(RELATIVE_URL_TAIL, '$1$2')
    .replace(TOKEN_PAIR, '$1=[removed]')
    .replace(EMAIL, '[email]')
}

// Scrubs every string in an object or array, in place.
const scrubDeep = (value, depth = 0) => {
  if (typeof value === 'string') return scrubText(value)
  if (!value || typeof value !== 'object' || depth > 8) return value
  for (const key of Object.keys(value)) value[key] = scrubDeep(value[key], depth + 1)
  return value
}

// Removes body-like keys (request_body_size is a number and harmless, but a
// body itself never is).
const dropBodies = (data) => {
  if (!data || typeof data !== 'object') return data
  for (const key of Object.keys(data)) {
    if (BODY_KEY.test(key) && typeof data[key] !== 'number') delete data[key]
  }
  return data
}

// beforeBreadcrumb. Returning null drops the breadcrumb.
export const scrubSentryBreadcrumb = (crumb) => {
  if (!crumb) return crumb
  if (crumb.category === 'console' || crumb.type === 'console') return null
  if (crumb.data) dropBodies(crumb.data)
  return scrubDeep(crumb)
}

// beforeSend.
export const scrubSentryEvent = (event) => {
  if (!event) return event

  // Only the Supabase user id: no email, username, name or IP address.
  const id = event.user?.id
  if (id) event.user = { id: String(id) }
  else delete event.user

  if (event.request) {
    delete event.request.data
    delete event.request.cookies
    delete event.request.query_string
    const headers = event.request.headers ?? {}
    const ua = headers['User-Agent'] ?? headers['user-agent']
    // Referer is a URL from the last page, and the rest aren't needed.
    event.request.headers = ua ? { 'User-Agent': ua } : {}
  }

  if (Array.isArray(event.breadcrumbs)) {
    event.breadcrumbs = event.breadcrumbs.map(scrubSentryBreadcrumb).filter(Boolean)
  }

  // Everything else (messages, exception values, URLs, contexts, tags, extra,
  // stack frames) gets the same text scrubbing.
  for (const key of Object.keys(event)) {
    if (key === 'user' || key === 'breadcrumbs') continue
    event[key] = scrubDeep(event[key])
  }
  return event
}
