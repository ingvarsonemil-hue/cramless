// Day-based logic for students: streaks, the week strip, the exam countdown.
// "Today" is a day in the student's time zone (saved on their profile, from
// their phone), so it ends at their local midnight. The admin weekly count
// uses America/New_York; that is done in the database. Pure functions, tested
// with `npm test`. Days are 'YYYY-MM-DD' keys.

export const phoneTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export const isValidTimeZone = (tz) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return typeof tz === 'string' && tz.length > 0
  } catch {
    return false
  }
}

const formatters = new Map()
const partsIn = (date, tz) => {
  let f = formatters.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
    formatters.set(tz, f)
  }
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, s: +p.second }
}

// The day a moment falls on, in a time zone.
export const dayKey = (date, tz = phoneTimeZone()) => {
  const { y, m, d } = partsIn(date, tz)
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

const keyToUTC = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const utcToKey = (ms) => new Date(ms).toISOString().slice(0, 10)
export const addDaysToKey = (key, n) => utcToKey(keyToUTC(key) + n * 86400000)
const daysBetween = (a, b) => Math.round((keyToUTC(b) - keyToUTC(a)) / 86400000)
// 0 = Monday ... 6 = Sunday
const weekdayOf = (key) => (new Date(keyToUTC(key)).getUTCDay() + 6) % 7

// The moment the day containing `date` started, in a time zone.
export const startOfDay = (date, tz = phoneTimeZone()) => {
  const key = dayKey(date, tz)
  let guess = keyToUTC(key)
  for (let i = 0; i < 3; i += 1) {
    const p = partsIn(new Date(guess), tz)
    const wall = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s)
    guess += keyToUTC(key) - wall
  }
  return new Date(guess)
}

// May 7, 2027, a calendar day wherever the student is.
export const EXAM_DAY = '2027-05-07'

export const daysUntilExam = (now = new Date(), tz = phoneTimeZone()) => daysBetween(dayKey(now, tz), EXAM_DAY)
export const examHasPassed = (now = new Date(), tz = phoneTimeZone()) => daysUntilExam(now, tz) < 0

// The set of days with at least one completed daily session.
// sessions: [{ kind, completed_at }]
export const completedDays = (sessions, tz = phoneTimeZone()) =>
  new Set(sessions.filter((s) => s.kind === 'daily' && s.completed_at).map((s) => dayKey(new Date(s.completed_at), tz)))

// Consecutive days ending on `end` (a day key), counting back.
const runEndingOn = (days, end) => {
  let n = 0
  for (let k = end; days.has(k); k = addDaysToKey(k, -1)) n += 1
  return n
}

// The current streak. A streak stays alive through today until the student
// misses a whole day: if today is not done yet, it counts back from yesterday.
export const currentStreak = (days, now = new Date(), tz = phoneTimeZone()) => {
  const today = dayKey(now, tz)
  return days.has(today) ? runEndingOn(days, today) : runEndingOn(days, addDaysToKey(today, -1))
}

export const longestStreak = (days) => {
  let best = 0
  for (const key of days) {
    // Only count from the first day of each run.
    if (days.has(addDaysToKey(key, -1))) continue
    let n = 0
    for (let k = key; days.has(k); k = addDaysToKey(k, 1)) n += 1
    best = Math.max(best, n)
  }
  return best
}

// A streak of 2+ days that ended in the last two weeks, when there is no
// current streak. Returns its length, or 0. Used for the "welcome back" home.
export const brokenStreak = (days, now = new Date(), tz = phoneTimeZone()) => {
  if (currentStreak(days, now, tz) > 0) return 0
  const today = dayKey(now, tz)
  for (let back = 2; back <= 14; back += 1) {
    const day = addDaysToKey(today, -back)
    if (days.has(day)) {
      const length = runEndingOn(days, day)
      return length >= 2 ? length : 0
    }
  }
  return 0
}

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

// Monday to Sunday of the student's current week.
// status: done | today | missed | next | before (before their first session)
export const weekStrip = (days, now = new Date(), firstDay = null, tz = phoneTimeZone()) => {
  const today = dayKey(now, tz)
  const monday = addDaysToKey(today, -weekdayOf(today))
  return LETTERS.map((label, i) => {
    const key = addDaysToKey(monday, i)
    let status
    if (days.has(key)) status = 'done'
    else if (key === today) status = 'today'
    else if (key > today) status = 'next'
    else if (firstDay && key >= firstDay) status = 'missed'
    else status = 'before'
    return { label, key, status, isToday: key === today }
  })
}

export const firstDayOf = (days) => [...days].sort()[0] ?? null

// Clock text for elapsed seconds, e.g. 6:05.
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const timeOfDay = (date, tz = phoneTimeZone()) =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }).replace('AM', 'am').replace('PM', 'pm')

// Daily sessions need this many answers to count for the day. The database
// enforces the same number when a session is completed.
export const MIN_DAILY_ANSWERS = 10

// New sessions an account can start in any 24 hours, diagnostics included. The
// database enforces it (daily_session_limit()); this is only for the message.
export const DAILY_SESSION_LIMIT = 20

// Open daily sessions that should be completed now, so a failed final save
// can't lose a day: ones with every question answered, and ones from an
// earlier day with at least MIN_DAILY_ANSWERS. Today's partial session stays
// open so the student can finish it.
// open: [{ id, kind, question_ids }]; answers: [{ session_id, answered_at }]
export const sessionsToComplete = (open, answers, now = new Date(), tz = phoneTimeZone()) => {
  const today = dayKey(now, tz)
  return open
    .filter((s) => s.kind === 'daily')
    .filter((s) => {
      const mine = answers.filter((a) => a.session_id === s.id)
      if (mine.length < MIN_DAILY_ANSWERS) return false
      if (s.question_ids?.length && mine.length >= s.question_ids.length) return true
      const last = mine.reduce((max, a) => (a.answered_at > max ? a.answered_at : max), '')
      return dayKey(new Date(last), tz) < today
    })
    .map((s) => s.id)
}
