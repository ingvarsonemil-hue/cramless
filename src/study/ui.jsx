import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { anonymousId, withAid } from '../analytics.js'
import { APP_NAME, CONTACT_EMAIL } from '../config.js'
import { AlertIcon, OfflineIcon, PersonIcon } from './icons.jsx'

// ---------------------------------------------------------------------------
// Navigation (a tiny router: the study app has a handful of screens)
// ---------------------------------------------------------------------------

export const navigate = (to, { replace = false } = {}) => {
  if (replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}

const currentLocation = () => ({ path: window.location.pathname, search: window.location.search })

export const useLocation = () => {
  const [location, setLocation] = useState(currentLocation)
  useEffect(() => {
    const update = () => setLocation(currentLocation())
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])
  return location
}

// A normal link that switches screens without a full page load. Opened in a
// new tab it is a full page load, so its address carries the anonymous stats
// ID (see analytics.js); a plain tap switches screens without it.
export function Link({ to, className, children, ...rest }) {
  const handleClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    navigate(to)
  }
  return (
    <a href={withAid(to, anonymousId())} onClick={handleClick} className={className} {...rest}>
      {children}
    </a>
  )
}

// ---------------------------------------------------------------------------
// Who is logged in, shared by every screen
// ---------------------------------------------------------------------------

export const AuthContext = createContext({ session: null })
export const useAuth = () => useContext(AuthContext)

export const useOnline = () => {
  const [online, setOnline] = useState(() => navigator.onLine !== false)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

export const PRIMARY =
  'press inline-flex h-14 w-full cursor-pointer items-center justify-center rounded-[10px] bg-blue px-5 text-[17px] font-semibold text-white no-underline hover:bg-blue-deep active:bg-blue-deep disabled:cursor-wait disabled:bg-blue-deep'
export const SECONDARY =
  'press inline-flex h-14 w-full cursor-pointer items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-white px-5 text-[17px] font-semibold text-ink no-underline hover:bg-page'
export const DANGER =
  'press inline-flex h-14 w-full cursor-pointer items-center justify-center rounded-[10px] bg-alarm-text px-5 text-[17px] font-semibold text-white hover:bg-alarm-deep disabled:cursor-not-allowed disabled:opacity-55'
export const TEXT_LINK =
  'inline-flex min-h-12 items-center justify-center font-semibold underline underline-offset-4 hover:text-blue'
export const H1 = 'font-display text-[40px] leading-[1.04] font-black tracking-[-0.03em]'
export const H1_BIG = 'font-display text-[44px] leading-[1.02] font-black tracking-[-0.03em]'
export const H2 = 'font-display text-2xl font-black tracking-[-0.02em]'
export const CARD = 'rounded-2xl border-[1.5px] border-ink/15 bg-white'
export const MUTED = 'text-muted'
export const INPUT =
  'block h-[52px] w-full min-w-0 rounded-lg border-[1.5px] border-ink bg-white px-4 text-base text-ink aria-invalid:border-2 aria-invalid:border-alarm-text'
// Header links are at least 48px tall and 64px wide so they are easy to tap.
const HEADER_LINK =
  '-mr-3 inline-flex min-h-12 min-w-16 items-center justify-center gap-2 px-3 font-semibold text-ink no-underline hover:text-blue'

// ---------------------------------------------------------------------------
// Page frame
// ---------------------------------------------------------------------------

export function OfflineBanner() {
  return (
    <div role="status" className="flex items-center gap-3 bg-ink px-4 py-3 text-[15px] font-semibold text-white">
      <OfflineIcon size={18} className="text-marker" />
      No connection. Waiting to reconnect…
    </div>
  )
}

export function HeaderAuthLink() {
  const { session } = useAuth()
  if (session === undefined) return null
  return session ? (
    <Link to="/account" className={HEADER_LINK}>
      <PersonIcon size={20} />
      Account
    </Link>
  ) : (
    <Link to="/login" className={HEADER_LINK}>
      Log in
    </Link>
  )
}

export function BackLink({ to = '/study', label = 'Back' }) {
  return (
    <Link to={to} className={`${HEADER_LINK} underline underline-offset-4`}>
      {label}
    </Link>
  )
}

// The standard screen: header with the wordmark and one action on the right.
// `header` replaces the whole header (question screens use their own).
// The page fills the phone, so a <Spacer /> pushes buttons to the bottom.
export function Page({ children, right = <HeaderAuthLink />, header, className = '' }) {
  const online = useOnline()
  return (
    <div className="flex min-h-svh flex-col">
      {!online && <OfflineBanner />}
      {header ?? (
        <header className="sticky top-0 z-10 border-b border-ink/20 bg-page">
          <div className="mx-auto flex h-14 w-full max-w-xl items-center justify-between gap-4 px-4">
            <a href="/" className="font-display text-[22px] font-black text-ink no-underline">
              {APP_NAME}
            </a>
            {right}
          </div>
        </header>
      )}
      <main className={`mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-6 pb-8 ${className}`}>{children}</main>
    </div>
  )
}

// Pushes what follows it to the bottom of a `fill` page.
export const Spacer = () => <div className="min-h-6 flex-1" />

export function Loading({ label = 'Loading…' }) {
  return (
    <Page>
      <p role="status" className="py-16 text-center text-muted">
        {label}
      </p>
    </Page>
  )
}

export const IconTile = ({ children, tone = 'white' }) => {
  const tones = {
    white: 'border-[1.5px] border-ink/20 bg-white text-ink',
    marker: 'bg-marker text-ink',
    alarm: 'bg-alarm-soft text-alarm-text',
  }
  return <div className={`flex size-14 items-center justify-center rounded-[14px] ${tones[tone]}`}>{children}</div>
}

export const Disclaimer = ({ className = '' }) => (
  <p className={`text-center text-[13px] text-muted ${className}`}>Cramless is not affiliated with College Board or AP.</p>
)

// ---------------------------------------------------------------------------
// General screens: error (21), offline (22), not found (23)
// ---------------------------------------------------------------------------

const describe = (error) => {
  if (!error) return 'Unknown error'
  const status = error.status ?? error.code
  const message = String(error.message ?? error)
  const extra = [error.details, error.hint].filter(Boolean).join(' · ')
  return [status, message, extra].filter(Boolean).join(' · ')
}

export const isOfflineError = (error) =>
  navigator.onLine === false || /failed to fetch|networkerror|network request failed|load failed/i.test(String(error?.message ?? ''))

export function ErrorScreen({ error, onRetry }) {
  if (isOfflineError(error)) return <OfflineScreen onRetry={onRetry} />
  return (
    <Page>
      <div role="alert" className="flex flex-1 flex-col">
        <IconTile tone="alarm">
          <AlertIcon size={30} />
        </IconTile>
        <h1 className={`${H1} mt-5`}>Something went wrong on our end</h1>
        <p className="mt-3 text-lg leading-[1.45]">It’s not you. Try again in a moment. Answers you already gave are saved.</p>
        <details className={`${CARD} mt-5 rounded-xl px-4`}>
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">Details for support</summary>
          <p className="mb-4 font-mono text-sm text-muted">{describe(error)}</p>
        </details>
        <Spacer />
        {onRetry && (
          <button type="button" onClick={onRetry} className={PRIMARY}>
            Try again
          </button>
        )}
        <a href="/study" className={`${SECONDARY} mt-3`}>
          Go to home
        </a>
        <p className="mt-4 text-center text-sm text-muted">
          Still broken? Email{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="inline-block py-3 font-semibold text-ink underline underline-offset-4">
            {CONTACT_EMAIL}
          </a>
        </p>
      </div>
    </Page>
  )
}

export function OfflineScreen({ onRetry, unsaved = false }) {
  const online = useOnline()
  // Try again by itself when the connection comes back. Only on a real
  // offline-to-online change: a blocked network (school Wi-Fi) still reports
  // online, and retrying right away there would loop forever.
  const wasOnline = useRef(online)
  useEffect(() => {
    if (online && !wasOnline.current && onRetry) onRetry()
    wasOnline.current = online
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online])
  return (
    <Page>
      <IconTile>
        <OfflineIcon size={30} />
      </IconTile>
      <h1 className={`${H1} mt-5`}>You’re offline</h1>
      <p className="mt-3 text-lg leading-[1.45]">
        Cramless needs a connection to save your answers.{unsaved ? ' Your last answer wasn’t saved yet.' : ''}
      </p>
      <section className={`${CARD} mt-5 rounded-xl p-4`}>
        <p className="font-semibold">Try this</p>
        <ul className="mt-2 list-disc pl-5 leading-relaxed">
          <li>Turn off airplane mode</li>
          <li>Switch between Wi-Fi and cell data</li>
          <li>On school Wi-Fi? Some networks block new sites</li>
        </ul>
      </section>
      <Spacer />
      {onRetry && (
        <button type="button" onClick={onRetry} className={PRIMARY}>
          Try again
        </button>
      )}
      <p className="mt-3 text-center text-sm text-muted">We’ll also pick up where you left off once you’re back.</p>
    </Page>
  )
}

export function NotFound() {
  const { session } = useAuth()
  return (
    <Page>
      <p aria-hidden="true" className="font-display text-[120px] leading-[0.9] font-black tracking-[-0.05em] text-blue">
        404
      </p>
      <h1 className={`${H1} mt-4`}>This page is lost to history</h1>
      <p className="mt-3 text-lg leading-[1.45]">The link may be old or mistyped. Here’s where you probably meant to go.</p>
      <Spacer />
      <Link to="/diagnostic" className={PRIMARY}>
        Take the free diagnostic
      </Link>
      <Link to={session ? '/study' : '/login'} className={`${SECONDARY} mt-3`}>
        Go to my study plan
      </Link>
    </Page>
  )
}

// A small progress bar.
export function Bar({ value, tone = 'blue', height = 'h-2' }) {
  const width = value === null ? 0 : Math.max(3, value)
  return (
    <div className={`${height} w-full overflow-hidden rounded-full bg-ink/10`} aria-hidden="true">
      <div className={`h-full rounded-full ${tone === 'alarm' ? 'bg-alarm' : 'bg-blue'}`} style={{ width: `${width}%` }} />
    </div>
  )
}

// A row of segments, one per question: filled ones are answered.
export function Segments({ total, filled, label, color = 'bg-blue', height = 'h-2' }) {
  return (
    <div role="img" aria-label={label} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`${height} rounded-full ${i < filled ? color : 'bg-ink/15'}`} />
      ))}
    </div>
  )
}

// A bottom sheet over a dimmed screen (quit, delete).
export function Sheet({ labelledBy, describedBy, role = 'dialog', onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-30">
      <div className="absolute inset-0 bg-ink/55" onClick={onClose} aria-hidden="true" />
      <section
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[92svh] w-full max-w-xl overflow-y-auto rounded-t-[20px] bg-white px-4 pt-3 pb-7"
      >
        <div className="mx-auto mb-5 h-[5px] w-10 rounded-full bg-ink/20" aria-hidden="true" />
        {children}
      </section>
    </div>
  )
}
