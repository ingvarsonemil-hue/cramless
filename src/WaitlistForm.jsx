import { useEffect, useId, useRef, useState } from 'react'
import { toISODate } from './dates.js'
import { submitWaitlist } from './waitlist.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SUCCESS = 'You’re on the list. We’ll email you when your spot opens.'

const inputClass =
  'block h-12 w-full min-w-0 rounded-md border-[1.5px] border-ink bg-white px-3 text-base text-ink aria-invalid:border-alarm'

function Field({ id, label, error, children }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold">
          {error}
        </p>
      )}
    </div>
  )
}

export default function WaitlistForm({ buttonLabel, withSubject, joined, onJoined, dark }) {
  const id = useId()
  const successRef = useRef(null)
  const submittedHere = useRef(false)
  const [email, setEmail] = useState('')
  const [examDate, setExamDate] = useState('')
  const [subject, setSubject] = useState('')
  const [botField, setBotField] = useState('')
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (joined && submittedHere.current) successRef.current?.focus()
  }, [joined])

  if (joined) {
    return (
      <p ref={successRef} tabIndex={-1} role="status" className="text-lg font-semibold outline-none">
        {dark ? SUCCESS : <span className="bg-marker px-1 box-decoration-clone">{SUCCESS}</span>}
      </p>
    )
  }

  const today = toISODate(new Date())

  const validate = (cleanEmail) => {
    const next = {}
    if (!EMAIL_PATTERN.test(cleanEmail)) next.email = 'Enter a valid email.'
    if (!examDate) next.examDate = 'Enter your next exam date.'
    else if (examDate < today) next.examDate = 'Pick today or a later date.'
    return next
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (sending) return
    const cleanEmail = email.trim().toLowerCase()
    const nextErrors = validate(cleanEmail)
    setErrors(nextErrors)
    setFailed(false)
    if (Object.keys(nextErrors).length > 0) {
      event.currentTarget.elements[nextErrors.email ? 'email' : 'exam_date'].focus()
      return
    }

    // Bots fill the hidden field. Show them success and send nothing.
    if (botField) {
      onJoined({ persist: false })
      return
    }

    setSending(true)
    try {
      await submitWaitlist({ email: cleanEmail, examDate, subject: subject.trim() })
      submittedHere.current = true
      onJoined({ persist: true })
    } catch {
      setFailed(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={`${id}-email`} label="Email" error={errors.email}>
          <input
            id={`${id}-email`}
            className={inputClass}
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@gmail.com"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? `${id}-email-error` : undefined}
          />
        </Field>
        <Field id={`${id}-date`} label="Next exam date" error={errors.examDate}>
          <input
            id={`${id}-date`}
            className={inputClass}
            type="date"
            name="exam_date"
            min={today}
            value={examDate}
            onChange={(event) => setExamDate(event.target.value)}
            required
            aria-invalid={Boolean(errors.examDate)}
            aria-describedby={errors.examDate ? `${id}-date-error` : undefined}
          />
        </Field>
        {withSubject && (
          <div className="sm:col-span-2">
            <Field id={`${id}-subject`} label="Subject (optional)">
              <input
                id={`${id}-subject`}
                className={inputClass}
                type="text"
                name="subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="AP US History"
              />
            </Field>
          </div>
        )}
      </div>

      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>
          Leave this empty
          <input
            type="text"
            name="bot-field"
            tabIndex={-1}
            autoComplete="off"
            value={botField}
            onChange={(event) => setBotField(event.target.value)}
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={sending}
        className="press mt-4 h-13 w-full cursor-pointer rounded-[10px] bg-blue px-5 font-bold text-white hover:bg-blue-deep active:bg-blue-deep disabled:cursor-wait disabled:bg-blue-deep sm:w-auto"
      >
        {sending ? 'Sending...' : buttonLabel}
      </button>
      {failed && (
        <p role="alert" className="mt-3 text-sm font-semibold">
          That did not go through. Check your connection and try again.
        </p>
      )}
      <p className={`mt-3 text-sm ${dark ? 'text-white' : 'text-muted'}`}>
        Free to join. No account.{' '}
        <a href="/privacy.html" className="font-semibold underline underline-offset-4">
          Privacy
        </a>
      </p>
    </form>
  )
}
