import { useEffect, useId, useRef, useState } from 'react'
import { authRedirectUrl, EVENTS, identifyUser, track } from '../analytics.js'
import { supabase } from '../lib/supabase.js'
import { signupSource } from '../source.js'
import { phoneTimeZone } from './days.js'
import { AlertIcon, InfoIcon, MailIcon, PhoneIcon } from './icons.jsx'
import { readDiagnosticProgress, readLocalDiagnostic } from './localDiagnostic.js'
import { CODE_LENGTH, formatCode, normalizeCode } from './plan.js'
import { CAPTCHA_MESSAGE, CaptchaBox, CaptchaError, useCaptcha } from './turnstile.jsx'
import { H1, IconTile, INPUT, Link, Page, PRIMARY, Spacer, TEXT_LINK } from './ui.jsx'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const RESEND_SECONDS = 60
const SMALL_SECONDARY =
  'press inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-white px-2 text-[15px] font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-55'

const sendError = (error) => {
  if (error instanceof CaptchaError) return CAPTCHA_MESSAGE
  const message = String(error?.message ?? '')
  if (/captcha/i.test(message)) return CAPTCHA_MESSAGE
  if (/rate limit|too many|security purposes|after \d+ seconds/i.test(message)) return 'Too many tries. Wait a minute, then try again.'
  if (/signups not allowed|user not found/i.test(message)) return 'There’s no account for that email yet. Start from Log in instead.'
  if (/failed to fetch|network/i.test(message)) return 'That didn’t go through. Check your connection and try again.'
  return 'That didn’t go through. Try again in a minute.'
}

const ErrorText = ({ id, children }) => (
  <p id={id} role="alert" className="mt-2 flex items-start gap-2 text-[15px] leading-[1.45] font-semibold text-alarm-deep">
    <InfoIcon size={18} className="mt-0.5 shrink-0" />
    <span>{children}</span>
  </p>
)

function useCountdown() {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return [left, () => setLeft(RESEND_SECONDS)]
}

// Asks Supabase to email a 6-digit code (and a login link). Every send,
// including "send a new code", carries a fresh Turnstile token, which
// Supabase checks once captcha protection is on. Returns { error }.
const requestCode = async (email, { newAccountOk, captcha }) => {
  let captchaToken
  try {
    captchaToken = await captcha.getToken()
  } catch (error) {
    return { error }
  }
  const result = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Carries the anonymous stats ID, so the tab the link opens stays the same student.
      emailRedirectTo: authRedirectUrl(window.location.origin),
      shouldCreateUser: newAccountOk,
      ...(captchaToken ? { captchaToken } : {}),
      ...(newAccountOk ? { data: { age_13_confirmed: true, time_zone: phoneTimeZone(), source: signupSource() } } : {}),
    },
  })
  // A token works once: get a fresh one for the next send.
  captcha.reset()
  return result
}

// Boards 7 and 7b: type or paste the code.
function CodeStep({ email, onChangeEmail }) {
  const id = useId()
  const [digits, setDigits] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [cooldown, startCooldown] = useCountdown()
  const [sending, setSending] = useState(false)
  const inputRef = useRef(null)
  const captcha = useCaptcha()

  useEffect(() => {
    startCooldown()
    inputRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const verify = async (token) => {
    if (token.length < CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits from the email.`)
      return
    }
    setBusy(true)
    setError(null)
    const { data, error: err } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
    setBusy(false)
    // On success, StudyApp sees the new login, identifies the user and moves on.
    if (!err) {
      identifyUser(data?.user?.id)
      track(EVENTS.signedIn)
    }
    if (err) {
      setError(
        /failed to fetch|network/i.test(String(err.message))
          ? 'That didn’t go through. Check your connection and try again.'
          : /rate limit|too many/i.test(String(err.message))
            ? 'Too many tries. Wait a minute, then try again.'
            : 'That code doesn’t match. Check the newest email from us, since each new code replaces the last one.',
      )
      inputRef.current?.focus()
    }
  }

  // A paste replaces whatever is in the box, so "123 456" or "123-456"
  // pasted over an old code still gives the new one.
  const onPaste = (event) => {
    const pasted = normalizeCode(event.clipboardData?.getData('text'))
    if (!pasted) return
    event.preventDefault()
    setDigits(pasted)
    setError(null)
    if (pasted.length === CODE_LENGTH) verify(pasted)
  }

  const onChange = (event) => {
    const next = normalizeCode(event.target.value)
    setDigits(next)
    setError(null)
    // A pasted or autofilled code logs in straight away.
    const type = event.nativeEvent?.inputType
    if (next.length === CODE_LENGTH && (type === 'insertFromPaste' || type === undefined || type === 'insertReplacementText')) {
      verify(next)
    }
  }

  const resend = async () => {
    setNotice(null)
    setError(null)
    setSending(true)
    const { error: err } = await requestCode(email, { newAccountOk: false, captcha })
    setSending(false)
    if (err) setError(sendError(err))
    else {
      setDigits('')
      setNotice('New code sent. Use the newest email.')
      startCooldown()
      inputRef.current?.focus()
    }
  }

  return (
    <Page right={null}>
      <IconTile>
        <MailIcon size={30} />
      </IconTile>
      <h1 className={`${H1} mt-5`}>Check your email</h1>
      <p className="mt-3 text-lg leading-[1.45]">
        We sent a code and a login link to <strong className="break-all">{email}</strong>.
      </p>

      <form
        className="mt-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          verify(digits)
        }}
      >
        <label htmlFor={`${id}-code`} className="mb-2 block text-sm font-semibold">
          6-digit code
        </label>
        <input
          ref={inputRef}
          id={`${id}-code`}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          enterKeyHint="go"
          value={formatCode(digits)}
          onChange={onChange}
          onPaste={onPaste}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${INPUT} h-[60px] font-mono text-[28px] font-semibold tracking-[0.2em]`}
        />
        {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
        {notice && !error && (
          <p role="status" className="mt-2 text-[15px] font-semibold">
            {notice}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${PRIMARY} mt-4`}>
          {busy ? 'Checking…' : error ? 'Try again' : 'Log in'}
        </button>
      </form>

      {error ? (
        <p className="mt-4 text-[15px] leading-[1.45] text-muted">Codes work for 1 hour. Still stuck? Get a fresh one below.</p>
      ) : (
        <div className="mt-5 rounded-xl border-[1.5px] border-ink/15 bg-white p-4">
          <p className="text-[15px] font-semibold">Opened Cramless from TikTok or Instagram?</p>
          <p className="mt-1 text-[15px] leading-[1.45] text-muted">
            Type the code here. The link opens a different browser, and your diagnostic won’t come with you.
          </p>
        </div>
      )}

      <Spacer />
      <CaptchaBox captcha={captcha} />
      <p className="mt-3 mb-1 text-center text-sm text-muted">Nothing after a minute? Check spam.</p>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={resend} disabled={cooldown > 0 || sending} className={SMALL_SECONDARY}>
          {cooldown > 0 ? `New code in ${cooldown}s` : sending ? 'Sending…' : 'Send a new code'}
        </button>
        <button type="button" onClick={onChangeEmail} className={SMALL_SECONDARY}>
          Change email
        </button>
      </div>
    </Page>
  )
}

// Board 6
function EmailStep({ initialEmail, onSent }) {
  const id = useId()
  const [email, setEmail] = useState(initialEmail)
  const [over13, setOver13] = useState(false)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const captcha = useCaptcha()
  const local = readLocalDiagnostic()
  const inProgress = !local && readDiagnosticProgress()

  const submit = async (event) => {
    event.preventDefault()
    const clean = email.trim().toLowerCase()
    const next = {}
    if (!EMAIL_PATTERN.test(clean)) next.email = 'Enter a valid email.'
    if (!over13) next.over13 = 'You need to be 13 or older to make an account.'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    const { error } = await requestCode(clean, { newAccountOk: true, captcha })
    setBusy(false)
    if (error) setErrors({ form: sendError(error) })
    else {
      track(EVENTS.loginCodeRequested)
      onSent(clean)
    }
  }

  return (
    <Page right={null}>
      <h1 className={H1}>{local ? 'Save your results' : 'Log in'}</h1>
      <p className="mt-3 text-lg leading-[1.45]">No password. We email you a 6-digit code. New here? This makes your account.</p>
      <form onSubmit={submit} noValidate className="mt-6">
        <label htmlFor={`${id}-email`} className="mb-2 block text-sm font-semibold">
          Email
        </label>
        <input
          id={`${id}-email`}
          type="email"
          name="email"
          className={INPUT}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@gmail.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? `${id}-email-error` : undefined}
        />
        {errors.email && <ErrorText id={`${id}-email-error`}>{errors.email}</ErrorText>}

        <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3 rounded-[10px] bg-white px-3 font-semibold">
          <input
            type="checkbox"
            checked={over13}
            onChange={(e) => setOver13(e.target.checked)}
            className="m-0 size-[22px] shrink-0 accent-blue"
            aria-invalid={Boolean(errors.over13)}
            aria-describedby={errors.over13 ? `${id}-age-error` : undefined}
          />
          I’m 13 or older
        </label>
        {errors.over13 && <ErrorText id={`${id}-age-error`}>{errors.over13}</ErrorText>}

        <CaptchaBox captcha={captcha} />
        <button type="submit" disabled={busy} className={`${PRIMARY} mt-5`}>
          {busy ? 'Sending…' : 'Email me a code'}
        </button>
        {errors.form && <ErrorText>{errors.form}</ErrorText>}
      </form>

      {(local || inProgress) && (
        <p className="mt-4 flex items-start gap-2 text-[15px] leading-[1.45]">
          <PhoneIcon size={18} className="mt-0.5 shrink-0 text-muted" />
          <span>
            {local
              ? 'Your diagnostic results move to your account as soon as you log in.'
              : 'Your diagnostic in progress stays on this phone. Finish it any time.'}
          </span>
        </p>
      )}
      <p className="mt-4 text-sm text-muted">
        We save your email and your answers so you can track progress. By continuing, you agree to the{' '}
        <a href="/terms.html" className="py-3 font-semibold text-ink underline underline-offset-4">
          Terms
        </a>{' '}
        and{' '}
        <a href="/privacy.html" className="py-3 font-semibold text-ink underline underline-offset-4">
          Privacy Policy
        </a>
        .
      </p>
    </Page>
  )
}

// Board 9: the email link expired or was used already.
export function LinkExpired({ onDone }) {
  const id = useId()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [sentTo, setSentTo] = useState(null)
  const captcha = useCaptcha()

  if (sentTo) return <CodeStep email={sentTo} onChangeEmail={() => setSentTo(null)} />

  const submit = async (event) => {
    event.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!EMAIL_PATTERN.test(clean)) {
      setError('Enter a valid email.')
      return
    }
    setBusy(true)
    const { error: err } = await requestCode(clean, { newAccountOk: false, captcha })
    setBusy(false)
    if (err) setError(sendError(err))
    else {
      track(EVENTS.loginCodeRequested)
      setSentTo(clean)
    }
  }

  return (
    <Page right={null}>
      <IconTile tone="alarm">
        <AlertIcon size={30} />
      </IconTile>
      <h1 className={`${H1} mt-5`}>That link didn’t work</h1>
      <p className="mt-3 text-lg leading-[1.45]">It has expired or was already used. Each login link works once, for a short time.</p>
      <form onSubmit={submit} noValidate className="mt-6">
        <label htmlFor={`${id}-email`} className="mb-2 block text-sm font-semibold">
          Email
        </label>
        <input
          id={`${id}-email`}
          type="email"
          className={INPUT}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@gmail.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
        <CaptchaBox captcha={captcha} />
        <button type="submit" disabled={busy} className={`${PRIMARY} mt-4`}>
          {busy ? 'Sending…' : 'Send me a new code'}
        </button>
      </form>
      <p className="mt-4 text-[15px] leading-[1.45] text-muted">
        Typing the code from the email works every time, even inside TikTok.
      </p>
      <Spacer />
      <Link to="/diagnostic" onClick={onDone} className={`${TEXT_LINK} text-blue`}>
        Back to the diagnostic
      </Link>
    </Page>
  )
}

// Board 8: shown after tapping the email link, while the login finishes and
// the diagnostic from this phone is saved.
export function LoggingIn({ saving }) {
  return (
    <Page right={null}>
      <div role="status" className="flex flex-1 flex-col items-center justify-center pb-20 text-center">
        <span className="spinner size-12 rounded-full border-4 border-blue/20 border-t-blue" aria-hidden="true" />
        <h1 className="mt-7 font-display text-[32px] leading-[1.08] font-black tracking-[-0.02em]">Logging you in…</h1>
        {saving && <p className="mt-3 text-[17px] text-muted">Saving your diagnostic to your account.</p>}
      </div>
    </Page>
  )
}

export default function Login() {
  const [sentTo, setSentTo] = useState(null)
  const [lastEmail, setLastEmail] = useState('')
  if (sentTo) {
    return (
      <CodeStep
        email={sentTo}
        onChangeEmail={() => {
          setLastEmail(sentTo)
          setSentTo(null)
        }}
      />
    )
  }
  return <EmailStep initialEmail={lastEmail} onSent={setSentTo} />
}
