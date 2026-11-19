import { defineConfig } from 'vite'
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

export default defineConfig({
  plugins: [react(), tailwindcss(), htmlConfig(), requireContact(), localForms()],
  build: {
    rollupOptions: {
      input: { main: 'index.html', privacy: 'privacy.html' },
    },
  },
})
