import { useEffect, useId, useState } from 'react'
import { CONTACT_EMAIL } from '../config.js'
import { resetAnalytics } from '../analytics.js'
import { supabase } from '../lib/supabase.js'
import { deleteMyAccount, loadMyHistory, loadMySessions } from './api.js'
import { completedDays, currentStreak } from './days.js'
import { CheckIcon, ChevronIcon } from './icons.jsx'
import { clearAllLocal } from './localDiagnostic.js'
import { BackLink, CARD, DANGER, Disclaimer, ErrorScreen, H1, IconTile, Link, Loading, navigate, Page, SECONDARY, Sheet, Spacer, useAuth } from './ui.jsx'

const ROW = 'flex min-h-14 items-center justify-between border-b border-ink/10 px-4 font-semibold text-ink no-underline last:border-b-0'
const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`

// Board 27
function DeleteSheet({ email, counts, onCancel }) {
  const id = useId()
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await deleteMyAccount(() => {
        resetAnalytics()
        clearAllLocal()
        navigate('/account/deleted', { replace: true })
      })
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <Sheet role="alertdialog" labelledBy={`${id}-title`} describedBy={`${id}-desc`} onClose={busy ? undefined : onCancel}>
      <h2 id={`${id}-title`} className="font-display text-[30px] leading-[1.08] font-black tracking-[-0.02em]">
        Delete your account?
      </h2>
      <p id={`${id}-desc`} className="mt-3 text-[17px] leading-normal">
        This deletes right away and can’t be undone:
      </p>
      <ul className="mt-2 list-disc pl-5 leading-relaxed">
        <li>Your email, {email}</li>
        <li>
          {plural(counts.sessions, 'session')} and {plural(counts.answers, 'answer')}
        </li>
        <li>Your diagnostic results{counts.streak > 1 ? ` and ${counts.streak}-day streak` : ''}</li>
      </ul>
      <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] bg-page px-3 font-semibold">
        <input
          type="checkbox"
          checked={understood}
          onChange={(e) => setUnderstood(e.target.checked)}
          className="m-0 size-[22px] shrink-0 accent-alarm-text"
        />
        I understand my progress will be gone
      </label>
      {error && (
        <p role="alert" className="mt-3 text-[15px] font-semibold text-alarm-deep">
          {String(error.message)}
        </p>
      )}
      <button type="button" onClick={confirm} disabled={!understood || busy} className={`${DANGER} mt-4`}>
        {busy ? 'Deleting…' : 'Delete everything'}
      </button>
      <button type="button" onClick={onCancel} disabled={busy} autoFocus className={`${SECONDARY} mt-3`}>
        Keep my account
      </button>
    </Sheet>
  )
}

// Board 26
export default function Account() {
  const { session, timeZone } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [confirming, setConfirming] = useState(false)

  const load = () => {
    setError(null)
    Promise.all([loadMySessions(), loadMyHistory()]).then(([sessions, history]) => setData({ sessions, history }), setError)
  }
  useEffect(load, [])

  if (error) return <ErrorScreen error={error} onRetry={load} />
  if (!data) return <Loading />

  const email = session?.user?.email ?? ''
  const since = session?.user?.created_at ? new Date(session.user.created_at) : null
  const daily = data.sessions.filter((s) => s.kind === 'daily')
  const counts = {
    sessions: data.sessions.length,
    answers: data.history.length,
    streak: currentStreak(completedDays(data.sessions, timeZone), new Date(), timeZone),
  }

  const logOut = async () => {
    await supabase.auth.signOut()
    resetAnalytics()
    navigate('/diagnostic')
  }

  return (
    <Page right={<BackLink to="/study" />}>
      <h1 className={H1}>Account</h1>
      <section className={`${CARD} mt-5 rounded-[14px] p-4`}>
        <p className="text-sm text-muted">Logged in as</p>
        <p className="mt-0.5 text-lg font-semibold break-all">{email}</p>
        <p className="mt-2 text-sm text-muted">
          {since && `Member since ${since.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · `}
          {plural(daily.length, 'daily session')}
        </p>
      </section>
      <nav aria-label="Account links" className={`${CARD} mt-4 overflow-hidden rounded-[14px]`}>
        <a href="/privacy.html" className={ROW}>
          <span>Privacy</span>
          <ChevronIcon size={18} className="text-muted" />
        </a>
        <a href="/terms.html" className={ROW}>
          <span>Terms</span>
          <ChevronIcon size={18} className="text-muted" />
        </a>
        <a href={`mailto:${CONTACT_EMAIL}`} className={ROW}>
          <span>Contact us</span>
          <ChevronIcon size={18} className="text-muted" />
        </a>
      </nav>
      <button type="button" onClick={logOut} className={`${SECONDARY} mt-4`}>
        Log out
      </button>

      <section className="mt-7">
        <h2 className="font-display text-[22px] font-black tracking-[-0.02em]">Delete account</h2>
        <p className="mt-2 text-[15px] leading-normal">
          Removes your email and every answer you’ve given. You can make a new account later, but your progress won’t come back.
        </p>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="press mt-3 inline-flex h-14 w-full cursor-pointer items-center justify-center rounded-[10px] border-2 border-alarm-text bg-white text-[17px] font-semibold text-alarm-deep hover:bg-wrong-bg"
        >
          Delete my account
        </button>
      </section>
      <Spacer />
      <Disclaimer className="mt-5" />
      {confirming && <DeleteSheet email={email} counts={counts} onCancel={() => setConfirming(false)} />}
    </Page>
  )
}

// Board 28
export function AccountDeleted() {
  return (
    <Page right={null}>
      <IconTile>
        <CheckIcon size={30} />
      </IconTile>
      <h1 className={`${H1} mt-5`}>Your account is deleted</h1>
      <p className="mt-3 text-lg leading-[1.45]">
        Your email and all your answers are gone from our database. We also cleared your results from this device.
      </p>
      <p className="mt-3 leading-normal text-muted">
        Questions about your data? Email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="inline-block py-3 font-semibold text-ink underline underline-offset-4">
          {CONTACT_EMAIL}
        </a>
      </p>
      <Spacer />
      <Link to="/diagnostic" className={SECONDARY}>
        Back to Cramless
      </Link>
    </Page>
  )
}
