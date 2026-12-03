// Cloudflare Turnstile for the "email me a code" requests, so a script can't
// send thousands of login emails. Supabase checks each token with the
// Turnstile secret key, which lives only in the Supabase dashboard.
//
// Managed mode with appearance "interaction-only": most students see nothing;
// if Cloudflare is unsure, a checkbox appears in place. Tokens last 5 minutes
// and work once, so a fresh one is fetched after every send.
import { useEffect, useRef, useState } from 'react'

export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const LOAD_TIMEOUT_MS = 15000
const TOKEN_TIMEOUT_MS = 30000
const SECONDARY_SMALL =
  'press inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-white px-2 text-[15px] font-bold text-ink'

export class CaptchaError extends Error {}

let loading = null
const loadTurnstile = () => {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    const fail = (reason) => {
      clearTimeout(timer)
      script.remove()
      loading = null
      reject(new CaptchaError(reason))
    }
    const timer = setTimeout(() => fail('Turnstile took too long to load'), LOAD_TIMEOUT_MS)
    script.onload = () => {
      clearTimeout(timer)
      if (window.turnstile) resolve(window.turnstile)
      else fail('Turnstile loaded without its API')
    }
    script.onerror = () => fail('Turnstile could not load')
    document.head.appendChild(script)
  })
  return loading
}

// status: 'off' (no site key set) | 'loading' | 'ready' | 'error'
export function useCaptcha() {
  const enabled = Boolean(TURNSTILE_SITE_KEY)
  const boxRef = useRef(null)
  const widget = useRef(null)
  const token = useRef(null)
  const waiting = useRef([])
  const [status, setStatus] = useState(enabled ? 'loading' : 'off')
  const [attempt, setAttempt] = useState(0)

  const settle = (value, error) => {
    for (const { resolve, reject, timer } of waiting.current.splice(0)) {
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(value)
    }
  }

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    setStatus('loading')
    loadTurnstile().then(
      (turnstile) => {
        if (cancelled || !boxRef.current) return
        widget.current = turnstile.render(boxRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: 'interaction-only',
          'refresh-expired': 'auto',
          callback: (value) => {
            token.current = value
            setStatus('ready')
            settle(value)
          },
          'expired-callback': () => {
            token.current = null
          },
          'error-callback': () => {
            token.current = null
            setStatus('error')
            settle(null, new CaptchaError('Turnstile reported an error'))
          },
          'timeout-callback': () => {
            token.current = null
          },
        })
      },
      () => {
        if (cancelled) return
        setStatus('error')
        settle(null, new CaptchaError('Turnstile could not load'))
      },
    )
    return () => {
      cancelled = true
      if (widget.current !== null) window.turnstile?.remove(widget.current)
      widget.current = null
      token.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, attempt])

  // A token for one request. Resolves undefined when Turnstile is off.
  const getToken = () => {
    if (!enabled) return Promise.resolve(undefined)
    if (status === 'error') return Promise.reject(new CaptchaError('Turnstile is not working'))
    if (token.current) {
      const value = token.current
      token.current = null
      return Promise.resolve(value)
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.current = waiting.current.filter((w) => w.timer !== timer)
        reject(new CaptchaError('No Turnstile token in time'))
      }, TOKEN_TIMEOUT_MS)
      waiting.current.push({
        resolve: (value) => {
          token.current = null
          resolve(value)
        },
        reject,
        timer,
      })
    })
  }

  // After a token was used: ask Turnstile for a fresh one.
  const reset = () => {
    token.current = null
    if (widget.current !== null) window.turnstile?.reset(widget.current)
  }

  // Start over: reload the script if it failed, or render a new widget.
  const retry = () => setAttempt((n) => n + 1)

  return { enabled, status, boxRef, getToken, reset, retry }
}

// The place the checkbox appears when Cloudflare needs one, and the message
// with a retry button when Turnstile can't run.
export function CaptchaBox({ captcha }) {
  if (!captcha.enabled) return null
  return (
    <>
      <div ref={captcha.boxRef} className="mt-3 empty:mt-0" />
      {captcha.status === 'error' && (
        <div role="alert" className="mt-3 rounded-xl bg-alarm-soft p-3.5 text-alarm-deep">
          <p className="text-[15px] leading-[1.45] font-semibold">
            The spam check that protects login didn’t load. Check your connection, then try again. On school Wi-Fi?
            Try cell data.
          </p>
          <button type="button" onClick={captcha.retry} className={`${SECONDARY_SMALL} mt-2.5`}>
            Try again
          </button>
        </div>
      )}
    </>
  )
}

export const CAPTCHA_MESSAGE = 'The spam check didn’t finish. Tap the checkbox if you see one, or try again.'
