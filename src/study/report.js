// Rules behind the admin weekly report, in the browser. The database has the
// same rules in supabase/migrations/20261214000000_weekly_report.sql
// (source_group and et_week_start); change both together.

// A source is "tiktok" when it is "tiktok", starts with "tiktok" (tiktok-v3),
// or is "tt" followed by a digit, - or _ (tt1, tt_2). Everything else,
// including "direct" and no source at all, is "other".
const TIKTOK = /^(tiktok|tt[0-9_-])/

export const sourceGroup = (source) => (TIKTOK.test(String(source ?? '').toLowerCase()) ? 'tiktok' : 'other')

// Weeks run Monday 00:00 to Sunday 23:59 in America/New_York. Returns the
// Monday of the week a moment falls in, as 'YYYY-MM-DD'.
const ET_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export const etWeekStart = (moment) => {
  const parts = Object.fromEntries(ET_DATE.formatToParts(new Date(moment)).map((p) => [p.type, p.value]))
  const day = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)))
  const sinceMonday = (day.getUTCDay() + 6) % 7
  day.setUTCDate(day.getUTCDate() - sinceMonday)
  return day.toISOString().slice(0, 10)
}

// The Mondays of the last `weeks` weeks, newest first, the current week
// included: the rows admin_weekly_report returns.
export const reportWeekStarts = (now, weeks = 12) => {
  const n = Math.max(1, Math.min(weeks, 104))
  const current = new Date(`${etWeekStart(now)}T00:00:00Z`)
  return Array.from({ length: n }, (_, i) => {
    const day = new Date(current)
    day.setUTCDate(day.getUTCDate() - 7 * i)
    return day.toISOString().slice(0, 10)
  })
}
