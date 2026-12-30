// Error reports start on import, first, so they catch errors in everything below.
import { ErrorBoundary, isSentryTestPage, reactErrorHandler } from './errorReporting.js'
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/gabarito/latin-900.css'
import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-600.css'
import './index.css'
import App from './App.jsx'
import ErrorScreen from './ErrorScreen.jsx'
import { EVENTS, startLandingAnalytics, startStudyAnalytics, track } from './analytics.js'
import { rememberSource } from './source.js'
import { captureStartNow } from './startNow.js'

// Remember ?src= (for example ?src=tiktok) on this device, wherever the student lands.
rememberSource()

// The landing page loads on its own. The study app (diagnostic, login,
// sessions) is a separate download so the landing page stays fast.
const StudyApp = lazy(() => import('./study/StudyApp.jsx'))
const isLanding = window.location.pathname === '/' || window.location.pathname === '/index.html'

// Only on the sentry draft deploy: /sentry-test crashes on purpose, to check
// that an error report reaches Sentry and the error screen shows.
function SentryTestCrash() {
  throw new Error('Sentry test error from the sentry draft deploy')
}

// Anonymous usage stats (see analytics.js). The landing page makes a random
// anonymous ID and hands it to /diagnostic in the link, so one student's
// funnel stays connected without cookies or storage.
let aid = null
if (isLanding) {
  aid = startLandingAnalytics()
  track(EVENTS.landingViewed)
} else {
  startStudyAnalytics()
  captureStartNow()
}

let screen
if (isSentryTestPage(window.location)) screen = <SentryTestCrash />
else if (isLanding) screen = <App aid={aid} />
else
  screen = (
    <Suspense fallback={null}>
      <StudyApp />
    </Suspense>
  )

// The boundary reports render errors and shows a calm reload screen.
// onUncaughtError catches anything that still gets past it.
createRoot(document.getElementById('root'), { onUncaughtError: reactErrorHandler() }).render(
  <StrictMode>
    <ErrorBoundary fallback={<ErrorScreen />}>{screen}</ErrorBoundary>
  </StrictMode>,
)
