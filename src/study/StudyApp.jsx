import { useEffect, useState } from 'react'
import { EVENTS, identifyUser, track } from '../analytics.js'
import { setErrorUser } from '../errorReporting.js'
import { initialAuthHash, supabase, supabaseConfigured } from '../lib/supabase.js'
import Account, { AccountDeleted } from './Account.jsx'
import Admin from './Admin.jsx'
import Diagnostic from './Diagnostic.jsx'
import Home from './Home.jsx'
import Login, { LinkExpired, LoggingIn } from './Login.jsx'
import Session from './Session.jsx'
import { resolveTimeZone } from './api.js'
import { isSessionLimit } from './errors.js'
import { syncLocalDiagnostic } from './sync.js'
import { AuthContext, H1, Loading, navigate, NotFound, Page, useLocation } from './ui.jsx'

const TITLES = {
  '/diagnostic': 'Free APUSH diagnostic',
  '/login': 'Log in',
  '/study': 'Your study plan',
  '/session': 'Today’s session',
  '/account': 'Account',
  '/account/deleted': 'Account deleted',
  '/admin': 'Admin',
}
// Screens that need an account.
const PRIVATE = new Set(['/study', '/session', '/account', '/admin'])

// The email link lands with either a login (#access_token=…) or an error
// (#error=…&error_code=otp_expired) after the #.
const hashParams = new URLSearchParams(initialAuthHash.replace(/^#/, ''))
const arrivedFromLink = hashParams.has('access_token')
const linkFailed = hashParams.has('error') || hashParams.has('error_code')
let linkCounted = false

function NotConfigured() {
  return (
    <Page right={null}>
      <h1 className={H1}>Almost ready</h1>
      <p className="mt-3">
        The study app is not connected to its database yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see the
        README) and rebuild.
      </p>
    </Page>
  )
}

export default function StudyApp() {
  const { path: rawPath } = useLocation()
  const path = rawPath.replace(/\/+$/, '') || '/'
  const [session, setSession] = useState(undefined)
  const [syncState, setSyncState] = useState(null)
  const [showExpired, setShowExpired] = useState(linkFailed)
  const [timeZone, setTimeZone] = useState(null)

  useEffect(() => {
    document.title = `${TITLES[path] ?? 'Page not found'}: Cramless`
  }, [path])

  useEffect(() => {
    if (!supabase) return
    if (linkFailed) window.history.replaceState(null, '', window.location.pathname)
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  // Once logged in, save any diagnostic taken on this phone.
  const userId = session?.user?.id
  // Stats know a logged-in student by their Supabase user id only.
  // A login code is counted in Login.jsx; a login link lands here instead.
  // Error reports get the same id, and lose it on log out or deletion.
  useEffect(() => {
    identifyUser(userId)
    setErrorUser(userId)
    if (userId && arrivedFromLink && !linkCounted) {
      linkCounted = true
      track(EVENTS.signedIn)
    }
  }, [userId])
  useEffect(() => {
    if (!userId) {
      setTimeZone(null)
      return
    }
    setSyncState('syncing')
    // Let Supabase finish its own login work before making requests.
    const t = setTimeout(() => {
      syncLocalDiagnostic().then(
        () => setSyncState('done'),
        (error) => setSyncState(isSessionLimit(error) ? 'limit' : 'error'),
      )
      resolveTimeZone().then(setTimeZone)
    }, 0)
    return () => clearTimeout(t)
  }, [userId])

  // Send people to the right screen for their login state.
  useEffect(() => {
    if (session === undefined) return
    if (!session && PRIVATE.has(path)) navigate('/login', { replace: true })
    if (session && path === '/login') navigate('/study', { replace: true })
  }, [session, path])

  let screen
  if (!TITLES[path]) screen = <NotFound />
  else if (!supabaseConfigured) screen = <NotConfigured />
  else if (showExpired && !session) screen = <LinkExpired onDone={() => setShowExpired(false)} />
  else if (arrivedFromLink && (session === undefined || syncState === 'syncing')) screen = <LoggingIn saving={syncState === 'syncing'} />
  else if (session === undefined || (PRIVATE.has(path) && !session) || (path === '/login' && session)) screen = <Loading />
  // Streaks and "today" need the student's saved time zone.
  else if (PRIVATE.has(path) && !timeZone) screen = <Loading />
  else if (path === '/diagnostic') screen = <Diagnostic />
  else if (path === '/login') screen = <Login />
  else if (path === '/study') screen = <Home syncState={syncState} />
  else if (path === '/session') screen = syncState === 'syncing' ? <Loading label="Saving your diagnostic…" /> : <Session />
  else if (path === '/account') screen = <Account />
  else if (path === '/account/deleted') screen = <AccountDeleted />
  else if (path === '/admin') screen = <Admin />

  return <AuthContext.Provider value={{ session, timeZone }}>{screen}</AuthContext.Provider>
}
