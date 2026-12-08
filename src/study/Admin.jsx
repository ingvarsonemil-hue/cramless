import { useEffect, useState } from 'react'
import { resetAnalytics } from '../analytics.js'
import { supabase } from '../lib/supabase.js'
import { loadAdmin } from './api.js'
import { isNotAdmin } from './errors.js'
import { ErrorScreen, Loading, navigate, NotFound } from './ui.jsx'

// Weeks are Monday dates in America/New_York, sent as plain dates.
const formatWeek = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Board 25. Plain on purpose. The numbers come from database functions that
// refuse anyone not listed in public.admins, so hiding this page is not what
// protects the data.
export default function Admin() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const load = () => {
    setError(null)
    loadAdmin().then(setData, setError)
  }
  useEffect(load, [])

  if (error) {
    // Not an admin: show the same page as any unknown address. Only the
    // admin functions' own "Not authorized" means that. Other errors with
    // the same Postgres code (42501, e.g. "permission denied for function"
    // or "for table users") are setup problems and are shown with details.
    if (isNotAdmin(error)) return <NotFound />
    return <ErrorScreen error={error} onRetry={load} />
  }
  if (!data) return <Loading />

  const { summary, weeks } = data
  const pct = Math.min(100, Math.round((summary.last_7_days / summary.goal) * 100))

  return (
    <div className="min-h-svh bg-white">
      <header className="border-b border-ink/20">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-4">
          <span className="font-display text-[22px] font-black">
            Cramless <span className="font-sans text-sm font-semibold text-muted">admin</span>
          </span>
          <button
            type="button"
            onClick={async () => {
              await supabase.auth.signOut()
              resetAnalytics()
              navigate('/login')
            }}
            className="-mr-3 min-h-12 min-w-16 cursor-pointer border-0 bg-transparent px-3 font-semibold text-ink hover:text-blue"
          >
            Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pt-5 pb-8">
        <h1 className="font-display text-2xl font-black tracking-[-0.02em]">Weekly actives</h1>
        <p className="mt-1 text-sm leading-[1.45] text-muted">
          Students who completed at least one daily session. Diagnostic-only visitors are not counted.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <section className="rounded-xl border-[1.5px] border-ink/15 px-4 py-4">
            <p className="text-sm text-muted">Last 7 days</p>
            <p className="mt-0.5 text-[40px] leading-tight font-semibold tabular-nums">
              {summary.last_7_days} <span className="text-lg font-semibold text-muted">of {summary.goal} goal</span>
            </p>
            <div
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-ink/10"
              role="progressbar"
              aria-valuenow={summary.last_7_days}
              aria-valuemin={0}
              aria-valuemax={summary.goal}
              aria-label={`${summary.last_7_days} of ${summary.goal} weekly actives`}
            >
              <div className="h-full bg-blue" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">Rolling 7 days, ending now. This week so far: {summary.this_week}.</p>
          </section>
          <section className="rounded-xl border-[1.5px] border-ink/15 px-4 py-4">
            <p className="text-sm text-muted">Weeks in a row at {summary.goal}+</p>
            <p className="mt-0.5 text-[40px] leading-tight font-semibold tabular-nums">{summary.weeks_in_a_row_at_goal}</p>
            <p className="mt-2 text-sm leading-[1.45] text-muted">
              Finished weeks, counting back from last week. This week counts once it reaches {summary.goal}.
            </p>
          </section>
        </div>

        <h2 className="mt-6 mb-2 text-[17px] font-semibold">By week</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[15px] tabular-nums">
            <thead>
              <tr className="border-b-[1.5px] border-ink/20 text-[13px] text-muted">
                <th scope="col" className="px-2 py-3 text-left">
                  Week of
                </th>
                <th scope="col" className="px-2 py-3 text-right">
                  Active
                </th>
                <th scope="col" className="px-2 py-3 text-right">
                  Sessions
                </th>
                <th scope="col" className="px-2 py-3 text-right">
                  Diagnostic only*
                </th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.week_start} className="border-b border-ink/10">
                  <td className="px-2 py-3 text-left">
                    {formatWeek(w.week_start)}
                    {w.week_start === summary.this_week_start && <span className="text-muted"> (now)</span>}
                  </td>
                  <td className={`px-2 py-3 text-right font-semibold ${w.active_students >= summary.goal ? 'text-blue-deep' : ''}`}>
                    {w.active_students}
                  </td>
                  <td className="px-2 py-3 text-right">{w.completed_sessions}</td>
                  <td className="px-2 py-3 text-right">{w.diagnostic_only}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[13px] leading-normal text-muted">
          Weeks run Monday 12:00 a.m. to Sunday 11:59 p.m. US Eastern time. Sessions = completed daily sessions.
          *Diagnostic only: logged-in students who finished the diagnostic but no daily session that week. Shown for
          context, never added to Active.
        </p>
      </main>
    </div>
  )
}
