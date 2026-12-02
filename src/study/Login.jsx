import { useId, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { readLocalDiagnostic } from './localDiagnostic.js'
import { H1, PRIMARY, SECONDARY } from './ui.jsx'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const INPUT =
  'block h-12 w-full min-w-0 rounded-md border-[1.5px] border-ink bg-white px-3 text-base text-ink aria-invalid:border-alarm'

const friendly = (error) => {
  const message = String(error?.message ?? '')
  if (/rate limit|too many|security purposes/i.test(message)) return 'Too many tries. Wait a minute, then try again.'
  if (/expired|invalid/i.test(message)) return 'That code is wrong or has expired. Check it, or send a new one.'
  return 'That did not go through. Check your connection and try again.'
}

export default function Login() {
  const id = useId()
  const [email, setEmail] = useState('')
  const [over13, setOver13] = useState(false)
  const [code, setCode] = useState('')
  const [stage, setStage] = useState('email')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const hasLocalDiagnostic = Boolean(readLocalDiagnostic())

  const sendLink = async (event) => {
    event?.preventDefault()
    const clean = email.trim().toLowerCase()
    const next = {}
    if (!EMAIL_PATTERN.test(clean)) next.email = 'Enter a valid email.'
    if (!over13) next.over13 = 'You need to be 13 or older to make an account.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    const { error } = await supabase.auth.signInWithOtp({
      email: clean,
      options: {
        emailRedirectTo: `${window.location.origin}/study`,
        data: { age_13_confirmed: true },
      },
    })
    setBusy(false)
    if (error) setErrors({ form: friendly(error) })
    else {
      setEmail(clean)
      setStage('code')
    }
  }

  const verifyCode = async (event) => {
    event.preventDefault()
    const token = code.replace(/\D/g, '')
    if (token.length < 6) {
      setErrors({ code: 'Enter the code from the email.' })
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
    setBusy(false)
    // On success, StudyApp sees the new session and moves on.
    if (error) setErrors({ code: friendly(error) })
  }

  if (stage === 'code') {
    return (
      <div>
        <h1 className={H1}>Check your email</h1>
        <p className="mt-3 text-lg">
          We sent a login link and a code to <strong className="break-all">{email}</strong>.
        </p>
        <p className="mt-2 text-muted">
          Opened this from TikTok or Instagram? Type the code here instead of tapping the link, so your diagnostic
          comes with you.
        </p>
        <form onSubmit={verifyCode} noValidate className="mt-5">
          <label htmlFor={`${id}-code`} className="mb-1 block text-sm font-semibold">
            Code from the email
          </label>
          <input
            id={`${id}-code`}
            className={`${INPUT} font-mono text-xl tracking-[0.3em]`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-invalid={Boolean(errors.code)}
            aria-describedby={errors.code ? `${id}-code-error` : undefined}
          />
          {errors.code && (
            <p id={`${id}-code-error`} className="mt-1 text-sm font-semibold">
              {errors.code}
            </p>
          )}
          <button type="submit" disabled={busy} className={`${PRIMARY} mt-4`}>
            {busy ? 'Checking…' : 'Log in'}
          </button>
        </form>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={sendLink} disabled={busy} className={SECONDARY}>
            Send a new code
          </button>
          <button
            type="button"
            onClick={() => {
              setStage('email')
              setCode('')
              setErrors({})
            }}
            className={SECONDARY}
          >
            Use a different email
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h1 className={H1}>{hasLocalDiagnostic ? 'Save your results' : 'Log in'}</h1>
      <p className="mt-3 text-lg">
        No password. We email you a link and a code. New here? This makes your account.
      </p>
      <form onSubmit={sendLink} noValidate className="mt-5">
        <label htmlFor={`${id}-email`} className="mb-1 block text-sm font-semibold">
          Email
        </label>
        <input
          id={`${id}-email`}
          className={INPUT}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@gmail.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? `${id}-email-error` : undefined}
        />
        {errors.email && (
          <p id={`${id}-email-error`} className="mt-1 text-sm font-semibold">
            {errors.email}
          </p>
        )}

        <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={over13}
            onChange={(e) => setOver13(e.target.checked)}
            className="mt-0.5 size-6 shrink-0 accent-blue"
            aria-invalid={Boolean(errors.over13)}
            aria-describedby={errors.over13 ? `${id}-age-error` : undefined}
          />
          <span>I’m 13 or older.</span>
        </label>
        {errors.over13 && (
          <p id={`${id}-age-error`} className="mt-1 text-sm font-semibold">
            {errors.over13}
          </p>
        )}

        <button type="submit" disabled={busy} className={`${PRIMARY} mt-5`}>
          {busy ? 'Sending…' : 'Email me a login link'}
        </button>
        {errors.form && (
          <p role="alert" className="mt-3 text-sm font-semibold">
            {errors.form}
          </p>
        )}
        <p className="mt-3 text-sm text-muted">
          We save your email and your answers so you can see your progress.{' '}
          <a href="/privacy.html" className="font-semibold underline underline-offset-4">
            Privacy
          </a>
        </p>
      </form>
    </div>
  )
}
