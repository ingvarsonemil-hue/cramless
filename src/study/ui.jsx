import { useEffect, useState } from 'react'
import { APP_NAME } from '../config.js'

export const navigate = (to, { replace = false } = {}) => {
  if (replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}

export const usePath = () => {
  const [path, setPath] = useState(window.location.pathname)
  useEffect(() => {
    const update = () => setPath(window.location.pathname)
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])
  return path
}

// A normal link that switches screens without a full page load.
export function Link({ to, className, children, ...rest }) {
  const handleClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    navigate(to)
  }
  return (
    <a href={to} onClick={handleClick} className={className} {...rest}>
      {children}
    </a>
  )
}

export const PRIMARY =
  'press inline-flex h-13 w-full cursor-pointer items-center justify-center rounded-[10px] bg-blue px-5 font-bold text-white hover:bg-blue-deep active:bg-blue-deep disabled:cursor-wait disabled:bg-blue-deep sm:w-auto'
export const SECONDARY =
  'press inline-flex h-13 w-full cursor-pointer items-center justify-center rounded-[10px] border-[1.5px] border-ink bg-white px-5 font-bold text-ink hover:bg-page sm:w-auto'
export const H1 = 'font-display text-[clamp(2rem,8vw,3rem)] leading-[1.05] font-black tracking-[-0.03em] text-balance'
export const H2 = 'font-display text-2xl font-black tracking-[-0.02em]'

export function Shell({ children, right }) {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-ink/20 bg-page">
        <div className="mx-auto flex min-h-14 w-full max-w-2xl items-center justify-between gap-4 px-4">
          <a href="/" className="font-display text-xl font-black">
            {APP_NAME}
          </a>
          {right}
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl px-4 pt-5 pb-16">{children}</main>
    </>
  )
}

export function Loading({ label = 'Loading…' }) {
  return (
    <p role="status" className="py-10 text-center text-muted">
      {label}
    </p>
  )
}

export function ErrorNote({ error, onRetry }) {
  return (
    <div role="alert" className="rounded-xl border-[1.5px] border-alarm bg-white p-4">
      <p className="font-semibold">Something went wrong.</p>
      <p className="mt-1 text-sm text-muted">{String(error?.message ?? error)}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={`${SECONDARY} mt-3 h-11`}>
          Try again
        </button>
      )}
    </div>
  )
}

export function Bar({ value, tone = 'blue' }) {
  const width = value === null ? 0 : Math.max(4, value)
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
      <div className={`h-full rounded-full ${tone === 'alarm' ? 'bg-alarm' : 'bg-blue'}`} style={{ width: `${width}%` }} />
    </div>
  )
}

// May 7, 2027, in the student's local time.
export const EXAM_DATE = new Date(2027, 4, 7)
export const daysUntilExam = (now = new Date()) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, Math.round((EXAM_DATE - today) / 86400000))
}
