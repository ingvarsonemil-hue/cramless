import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase.js'
import Admin from './Admin.jsx'
import Diagnostic from './Diagnostic.jsx'
import Home from './Home.jsx'
import Login from './Login.jsx'
import Session from './Session.jsx'
import { syncLocalDiagnostic } from './sync.js'
import { H1, Link, Loading, navigate, PRIMARY, Shell, usePath } from './ui.jsx'

const TITLES = {
  '/diagnostic': 'Free APUSH diagnostic',
  '/login': 'Log in',
  '/study': 'Your study plan',
  '/session': 'Today’s session',
  '/admin': 'Admin',
}
// Screens that need an account.
const PRIVATE = new Set(['/study', '/session', '/admin'])

function NotFound() {
  return (
    <div>
      <h1 className={H1}>Page not found</h1>
      <a href="/" className={`${PRIMARY} mt-5`}>
        Go to the home page
      </a>
    </div>
  )
}

function NotConfigured() {
  return (
    <div>
      <h1 className={H1}>Almost ready</h1>
      <p className="mt-3">
        The study app is not connected to its database yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see the
        README) and rebuild.
      </p>
    </div>
  )
}

export default function StudyApp() {
  const path = usePath().replace(/\/+$/, '') || '/'
  const [session, setSession] = useState(undefined)
  const [syncState, setSyncState] = useState(null)

  useEffect(() => {
    document.title = `${TITLES[path] ?? 'Not found'}: Cramless`
  }, [path])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  // Once logged in, save any diagnostic taken in this browser.
  const userId = session?.user?.id
  useEffect(() => {
    if (!userId) return
    setSyncState('syncing')
    // Let Supabase finish its own login work before making requests.
    const t = setTimeout(() => {
      syncLocalDiagnostic().then(
        () => setSyncState('done'),
        () => setSyncState('error'),
      )
    }, 0)
    return () => clearTimeout(t)
  }, [userId])

  // Send people to the right screen for their login state.
  useEffect(() => {
    if (session === undefined) return
    if (!session && PRIVATE.has(path)) navigate('/login', { replace: true })
    if (session && path === '/login') navigate('/study', { replace: true })
  }, [session, path])

  const signOut = async () => {
    await supabase.auth.signOut()
    navigate('/diagnostic')
  }

  const right = session ? (
    <div className="flex items-center gap-1">
      {path !== '/study' && (
        <Link to="/study" className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4">
          Progress
        </Link>
      )}
      <button type="button" onClick={signOut} className="inline-flex min-h-11 cursor-pointer items-center px-2 font-semibold text-muted">
        Log out
      </button>
    </div>
  ) : session === null && path !== '/login' ? (
    <Link to="/login" className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4">
      Log in
    </Link>
  ) : null

  let screen
  if (!TITLES[path]) screen = <NotFound />
  else if (!supabaseConfigured) screen = <NotConfigured />
  else if (session === undefined || (PRIVATE.has(path) && !session) || (path === '/login' && session)) screen = <Loading />
  else if (path === '/diagnostic') screen = <Diagnostic session={session} />
  else if (path === '/login') screen = <Login />
  else if (path === '/study') screen = <Home syncState={syncState} />
  else if (path === '/session') screen = syncState === 'syncing' ? <Loading label="Saving your diagnostic…" /> : <Session />
  else if (path === '/admin') screen = <Admin />

  return <Shell right={right}>{screen}</Shell>
}
