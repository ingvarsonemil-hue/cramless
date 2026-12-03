import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { APP_NAME, CONTACT_EMAIL, SITE_URL, TAGLINE } from './src/config.js'

const CONTACT_LINE = CONTACT_EMAIL
  ? `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`
  : 'a contact address that will be added here before launch'

// Fills the {{TOKENS}} in the HTML pages from src/config.js.
const htmlConfig = () => ({
  name: 'html-config',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html
        .replaceAll('{{APP_NAME}}', APP_NAME)
        .replaceAll('{{TAGLINE}}', TAGLINE)
        .replaceAll('{{SITE_URL}}', SITE_URL)
        .replaceAll('{{CONTACT_LINE}}', CONTACT_LINE),
  },
})

// The privacy page must name a real contact before the site goes live.
// Set ALLOW_PLACEHOLDER=1 to build without one for local checks.
const requireContact = () => ({
  name: 'require-contact',
  apply: 'build',
  buildStart() {
    if (!CONTACT_EMAIL && !process.env.ALLOW_PLACEHOLDER) {
      throw new Error('Set CONTACT_EMAIL in src/config.js before building for production.')
    }
  },
})

// Netlify handles POST / in production. Locally, log the payload and return 200.
const logFormPosts = (server) => {
  server.middlewares.use((req, res, next) => {
    if (req.method !== 'POST' || req.url.split('?')[0] !== '/') return next()
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      console.log('[waitlist]', body)
      res.statusCode = 200
      res.end('ok')
    })
  })
}

const localForms = () => ({
  name: 'local-forms',
  configureServer: logFormPosts,
  configurePreviewServer: logFormPosts,
})

// Security headers. The Content-Security-Policy is built here, not in
// netlify.toml, so it can allow exactly this site's Supabase project.
const securityHeaders = (supabaseUrl) => {
  const supabaseOrigin = supabaseUrl ? new URL(supabaseUrl).origin : ''
  const connect = ["'self'", supabaseOrigin].filter(Boolean).join(' ')
  return {
    'Content-Security-Policy': `default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src ${connect}; form-action 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'`,
  }
}

// Writes dist/_headers for Netlify, and sends the same headers from
// `npm run preview` so the policy can be tested locally.
const headersFile = (supabaseUrl) => {
  const headers = securityHeaders(supabaseUrl)
  return {
    name: 'headers-file',
    generateBundle() {
      const lines = ['/*', ...Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`), '']
      this.emitFile({ type: 'asset', fileName: '_headers', source: lines.join('\n') })
    },
    configurePreviewServer(server) {
      server.middlewares.use((_req, res, next) => {
        for (const [k, v] of Object.entries(headers)) res.setHeader(k, v)
        next()
      })
    },
  }
}

// Stops a build that would put a secret Supabase key in the public JavaScript.
const isSecretKey = (key) => {
  if (!key) return false
  if (key.startsWith('sb_secret_')) return true
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString())
    return payload.role === 'service_role'
  } catch {
    return false
  }
}

const checkEnv = (env) => {
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith('VITE_')) continue
    if (/SERVICE|SECRET/i.test(name) || isSecretKey(value)) {
      throw new Error(
        `${name} looks like a Supabase service role or secret key. Only the anon or publishable key may be used in the browser.`,
      )
    }
  }
  if (env.VITE_SUPABASE_URL && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.VITE_SUPABASE_URL.replace(/\/$/, ''))) {
    console.warn(`[supabase] VITE_SUPABASE_URL is not a standard https://<ref>.supabase.co address: ${env.VITE_SUPABASE_URL}`)
  }
  if (env.VITE_SUPABASE_URL && !env.VITE_TURNSTILE_SITE_KEY) {
    console.warn('[turnstile] VITE_TURNSTILE_SITE_KEY is not set. Login works only while captcha protection is off in Supabase.')
  }
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
    console.warn('[supabase] VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not set. The landing page works; the study app will say it is not connected.')
  }
}

export default defineConfig(({ mode }) => {
  // loadEnv reads .env files and VITE_ variables set in the shell or Netlify.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  checkEnv(env)
  return {
    plugins: [react(), tailwindcss(), htmlConfig(), requireContact(), localForms(), headersFile(env.VITE_SUPABASE_URL)],
    build: {
      rollupOptions: {
        input: { main: 'index.html', privacy: 'privacy.html' },
      },
    },
  }
})
