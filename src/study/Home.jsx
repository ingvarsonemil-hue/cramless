import { useEffect, useState } from 'react'
import { loadContent, loadMyHistory, loadMySessions } from './api.js'
import { percent, rankUnits, unitStats, WEAK_UNIT_COUNT } from './plan.js'
import { Bar, daysUntilExam, ErrorNote, H1, H2, Link, Loading, PRIMARY } from './ui.jsx'

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export default function Home({ syncState }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const load = () => {
    setError(null)
    Promise.all([loadContent(), loadMyHistory(), loadMySessions()]).then(
      ([content, history, sessions]) => setData({ ...content, history, sessions }),
      setError,
    )
  }
  // Reload once a diagnostic from this browser has been saved.
  useEffect(load, [syncState])

  if (error) return <ErrorNote error={error} onRetry={load} />
  if (!data || syncState === 'syncing') return <Loading label={syncState === 'syncing' ? 'Saving your diagnostic…' : undefined} />

  const stats = unitStats(data.units, data.history)
  const weakIds = new Set(
    data.history.length ? rankUnits(stats).slice(0, WEAK_UNIT_COUNT).map((s) => s.unitId) : [],
  )
  const now = new Date()
  const daily = data.sessions.filter((s) => s.kind === 'daily')
  const doneToday = daily.some((s) => sameDay(new Date(s.completed_at), now))
  const thisWeek = daily.filter((s) => now - new Date(s.completed_at) < 7 * 86400000).length
  const hasDiagnostic = data.sessions.some((s) => s.kind === 'diagnostic')
  const days = daysUntilExam(now)

  return (
    <div>
      <p className="font-semibold text-muted">
        {days} {days === 1 ? 'day' : 'days'} until the APUSH exam (May 7)
      </p>
      <h1 className={`${H1} mt-1`}>{doneToday ? 'Today’s session is done.' : 'Today’s 15 minutes'}</h1>
      <p className="mt-2 text-lg">
        {doneToday
          ? 'Nice. Come back tomorrow, or do another round now.'
          : '15 questions, most of them from your weakest units.'}
      </p>
      {syncState === 'error' && (
        <p role="alert" className="mt-3 text-sm font-semibold">
          We could not save the diagnostic from this browser. Your sessions still work.
        </p>
      )}
      <Link to="/session" className={`${PRIMARY} mt-5`}>
        {doneToday ? 'Do another session' : 'Start today’s session'}
      </Link>
      {!hasDiagnostic && (
        <p className="mt-3 text-sm text-muted">
          Haven’t taken the diagnostic?{' '}
          <Link to="/diagnostic" className="font-semibold underline underline-offset-4">
            Take it first
          </Link>{' '}
          so the first session knows where to focus.
        </p>
      )}

      <p className="mt-6 text-sm font-semibold text-muted">
        {thisWeek} daily {thisWeek === 1 ? 'session' : 'sessions'} in the last 7 days
      </p>

      <section className="mt-8">
        <h2 className={H2}>Progress by unit</h2>
        <p className="mt-1 text-sm text-muted">Percent right across all your answers.</p>
        <ul className="mt-3 grid gap-2">
          {stats.map((s) => {
            const pct = percent(s.correct, s.attempted)
            const weak = weakIds.has(s.unitId)
            return (
              <li key={s.unitId} className="rounded-xl border-[1.5px] border-ink/20 bg-white p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-bold">
                    Unit {s.unitId} <span className="font-normal text-muted">{s.unit.period}</span>
                  </span>
                  <span className="shrink-0 font-bold">{pct === null ? '–' : `${pct}%`}</span>
                </div>
                <div className="mt-2">
                  <Bar value={pct} tone={weak ? 'alarm' : 'blue'} />
                </div>
                <p className="mt-1.5 text-sm text-muted">
                  {s.attempted ? `${s.correct} of ${s.attempted} right` : 'Not practiced yet'}
                  {weak && ' · Focus unit'}
                </p>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
