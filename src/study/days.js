// Day-based logic for students: streaks, the week strip, the exam countdown.
// Everything uses the student's own phone time zone, so "today" ends at
// their local midnight. (The admin weekly count uses America/New_York; that
// is done in the database.) Pure functions, tested with `npm test`.
import { addDays, toISODate } from '../dates.js'

// May 7, 2027, in the student's local time.
export const EXAM_DATE = new Date(2027, 4, 7)

export const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
export const dayKey = (date) => toISODate(date)

export const daysUntilExam = (now = new Date()) => Math.round((EXAM_DATE - startOfDay(now)) / 86400000)
export const examHasPassed = (now = new Date()) => daysUntilExam(now) < 0

// The set of local days with at least one completed daily session.
// sessions: [{ kind, completed_at }]
export const completedDays = (sessions) =>
  new Set(sessions.filter((s) => s.kind === 'daily' && s.completed_at).map((s) => dayKey(new Date(s.completed_at))))

// Consecutive days ending on `end` (a Date), counting back.
const runEndingOn = (days, end) => {
  let n = 0
  for (let d = startOfDay(end); days.has(dayKey(d)); d = addDays(d, -1)) n += 1
  return n
}

// The current streak. A streak stays alive through today until the student
// misses a whole day: if today is not done yet, it counts back from yesterday.
export const currentStreak = (days, now = new Date()) =>
  days.has(dayKey(now)) ? runEndingOn(days, now) : runEndingOn(days, addDays(now, -1))

export const longestStreak = (days) => {
  let best = 0
  for (const key of days) {
    const [y, m, d] = key.split('-').map(Number)
    const date = new Date(y, m - 1, d)
    // Only count from the first day of each run.
    if (days.has(dayKey(addDays(date, -1)))) continue
    best = Math.max(best, countForward(days, date))
  }
  return best
}

const countForward = (days, start) => {
  let n = 0
  for (let d = start; days.has(dayKey(d)); d = addDays(d, 1)) n += 1
  return n
}

// A streak of 2+ days that ended in the last two weeks, when there is no
// current streak. Returns its length, or 0. Used for the "welcome back" home.
export const brokenStreak = (days, now = new Date()) => {
  if (currentStreak(days, now) > 0) return 0
  for (let back = 2; back <= 14; back += 1) {
    const day = addDays(now, -back)
    if (days.has(dayKey(day))) {
      const length = runEndingOn(days, day)
      return length >= 2 ? length : 0
    }
  }
  return 0
}

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// Monday to Sunday of the student's current week.
// status: done | today | missed | next | before (before their first session)
export const weekStrip = (days, now = new Date(), firstDay = null) => {
  const today = startOfDay(now)
  const monday = addDays(today, -((today.getDay() + 6) % 7))
  return LETTERS.map((label, i) => {
    const date = addDays(monday, i)
    const key = dayKey(date)
    let status
    if (days.has(key)) status = 'done'
    else if (key === dayKey(today)) status = 'today'
    else if (date > today) status = 'next'
    else if (firstDay && key >= firstDay) status = 'missed'
    else status = 'before'
    return { label, key, status }
  })
}

export const firstDayOf = (days) => [...days].sort()[0] ?? null

// Clock text for elapsed seconds, e.g. 6:05.
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const timeOfDay = (date) =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace('AM', 'am').replace('PM', 'pm')
