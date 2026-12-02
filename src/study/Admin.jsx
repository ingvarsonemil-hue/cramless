import { useEffect, useState } from 'react'
import { adminWeeklyActives } from './api.js'
import { ErrorNote, H1, H2, Loading } from './ui.jsx'

const formatWeek = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

export default function Admin() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const load = () => {
    setError(null)
    adminWeeklyActives().then(setData, setError)
  }
  useEffect(load, [])

  if (error) {
    if (error.code === '42501' || /not authorized/i.test(error.message ?? '')) {
      return (
        <div>
          <h1 className={H1}>Not available</h1>
          <p className="mt-3">This page is only for admins. Ask the owner to add your email to the admins table.</p>
        </div>
      )
    }
    return <ErrorNote error={error} onRetry={load} />
  }
  if (!data) return <Loading />

  return (
    <div>
      <p className="font-semibold text-muted">Admin</p>
      <h1 className={`${H1} mt-1`}>{data.last7} weekly active</h1>
      <p className="mt-2 text-muted">Students who completed at least one session in the last 7 days.</p>

      <section className="mt-8">
        <h2 className={H2}>By week</h2>
        <p className="mt-1 text-sm text-muted">Weeks start Monday (UTC). Active means at least one completed session that week.</p>
        {data.weeks.length === 0 ? (
          <p className="mt-3">No completed sessions yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border-[1.5px] border-ink/20 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ink/20">
                <tr>
                  <th scope="col" className="px-3 py-2">Week of</th>
                  <th scope="col" className="px-3 py-2 text-right">Active</th>
                  <th scope="col" className="px-3 py-2 text-right">Did a daily</th>
                  <th scope="col" className="px-3 py-2 text-right">Sessions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {data.weeks.map((w) => (
                  <tr key={w.week_start}>
                    <td className="px-3 py-2 whitespace-nowrap">{formatWeek(w.week_start)}</td>
                    <td className="px-3 py-2 text-right font-bold">{w.active_students}</td>
                    <td className="px-3 py-2 text-right">{w.daily_session_students}</td>
                    <td className="px-3 py-2 text-right">{w.completed_sessions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
