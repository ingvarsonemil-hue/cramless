import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/gabarito/latin-900.css'
import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-600.css'
import '@fontsource/figtree/latin-700.css'
import './index.css'
import App from './App.jsx'
import { rememberSource } from './source.js'

// Remember ?src= (for example ?src=tiktok) on this device, wherever the student lands.
rememberSource()

// The landing page loads on its own. The study app (diagnostic, login,
// sessions) is a separate download so the landing page stays fast.
const StudyApp = lazy(() => import('./study/StudyApp.jsx'))
const isLanding = window.location.pathname === '/' || window.location.pathname === '/index.html'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isLanding ? (
      <App />
    ) : (
      <Suspense fallback={null}>
        <StudyApp />
      </Suspense>
    )}
  </StrictMode>,
)
