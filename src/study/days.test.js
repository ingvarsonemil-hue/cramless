import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brokenStreak, completedDays, currentStreak, daysUntilExam, examHasPassed, longestStreak, sessionsToComplete, startOfDay, weekStrip } from './days.js'

// Local-time helpers: the app uses the student's own time zone.
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h)
const daily = (...dates) => dates.map((d) => ({ kind: 'daily', completed_at: d.toISOString() }))

test('streak counts back from today, or from yesterday if today is not done yet', () => {
  const days = completedDays(daily(at(2026, 12, 1), at(2026, 12, 2), at(2026, 12, 3)))
  assert.equal(currentStreak(days, at(2026, 12, 3, 20)), 3)
  assert.equal(currentStreak(days, at(2026, 12, 4, 9)), 3, 'still alive the next morning')
  assert.equal(currentStreak(days, at(2026, 12, 5, 9)), 0, 'a whole missed day ends it')
})

test('diagnostics and unfinished sessions do not count toward the streak', () => {
  const days = completedDays([
    { kind: 'diagnostic', completed_at: at(2026, 12, 2).toISOString() },
    { kind: 'daily', completed_at: null },
    ...daily(at(2026, 12, 3)),
  ])
  assert.equal(currentStreak(days, at(2026, 12, 3)), 1)
})

test('a late-night session counts for the local day it was finished on', () => {
  // 11:50 pm local is still "today" for the student, whatever UTC says.
  const days = completedDays(daily(at(2026, 12, 2, 23), at(2026, 12, 3, 0)))
  assert.equal(currentStreak(days, at(2026, 12, 3, 10)), 2)
})

test('longest and broken streaks', () => {
  const days = completedDays(daily(at(2026, 11, 20), at(2026, 11, 21), at(2026, 11, 25), at(2026, 11, 26), at(2026, 11, 27)))
  assert.equal(longestStreak(days), 3)
  assert.equal(brokenStreak(days, at(2026, 11, 29)), 3, 'missed yesterday: show the 3-day streak that ended')
  assert.equal(brokenStreak(days, at(2026, 11, 28)), 0, 'not broken yet on the day after')
  assert.equal(brokenStreak(days, at(2026, 12, 20)), 0, 'too long ago to mention')
})

test('week strip runs Monday to Sunday with today, done, missed and upcoming days', () => {
  // Friday Dec 4, 2026. Done Mon and Wed; first ever session was Monday.
  const days = completedDays(daily(at(2026, 11, 30), at(2026, 12, 2)))
  const strip = weekStrip(days, at(2026, 12, 4), '2026-11-30')
  assert.deepEqual(strip.map((d) => d.label).join(''), 'MTWTFSS')
  assert.deepEqual(strip.map((d) => d.status), ['done', 'missed', 'done', 'missed', 'today', 'next', 'next'])
})

test('exam countdown and exam passed', () => {
  assert.equal(daysUntilExam(at(2027, 5, 6)), 1)
  assert.equal(daysUntilExam(at(2027, 5, 7, 23)), 0)
  assert.equal(examHasPassed(at(2027, 5, 7, 23)), false)
  assert.equal(examHasPassed(at(2027, 5, 8, 0)), true)
  assert.equal(daysUntilExam(at(2026, 12, 2)), 156)
})

test('days follow the saved time zone, not the computer running the code', () => {
  // 04:30 UTC on Dec 3 is still Dec 2 in New York, already Dec 3 in London.
  const late = new Date('2026-12-03T04:30:00Z')
  const days = completedDays([{ kind: 'daily', completed_at: late.toISOString() }], 'America/New_York')
  assert.ok(days.has('2026-12-02'))
  assert.ok(completedDays([{ kind: 'daily', completed_at: late.toISOString() }], 'Europe/London').has('2026-12-03'))
  assert.equal(currentStreak(days, new Date('2026-12-03T15:00:00Z'), 'America/New_York'), 1)
  assert.equal(currentStreak(days, new Date('2026-12-04T15:00:00Z'), 'America/New_York'), 0)
})

test('start of day is local midnight, also on daylight saving days', () => {
  assert.equal(startOfDay(new Date('2026-12-03T04:30:00Z'), 'America/New_York').toISOString(), '2026-12-02T05:00:00.000Z')
  assert.equal(startOfDay(new Date('2027-03-14T18:00:00Z'), 'America/New_York').toISOString(), '2027-03-14T05:00:00.000Z')
  assert.equal(startOfDay(new Date('2027-03-15T18:00:00Z'), 'America/New_York').toISOString(), '2027-03-15T04:00:00.000Z')
  assert.equal(startOfDay(new Date('2026-12-03T09:59:00Z'), 'Pacific/Kiritimati').toISOString(), '2026-12-02T10:00:00.000Z')
})

test('week strip and exam countdown use the saved time zone', () => {
  const now = new Date('2027-05-07T03:00:00Z') // May 6, 11 pm in New York; May 7 in Tokyo
  assert.equal(daysUntilExam(now, 'America/New_York'), 1)
  assert.equal(daysUntilExam(now, 'Asia/Tokyo'), 0)
  const strip = weekStrip(new Set(), now, null, 'America/New_York')
  assert.equal(strip.find((d) => d.status === 'today').key, '2027-05-06')
})

test('open sessions completed on load', () => {
  const tz = 'America/New_York'
  const now = new Date('2026-12-03T15:00:00Z')
  const ids = Array.from({ length: 15 }, (_, i) => `q${i}`)
  const answers = (session, n, at) => Array.from({ length: n }, (_, i) => ({ session_id: session, answered_at: at, question_id: ids[i] }))
  const open = [
    { id: 'all-today', kind: 'daily', question_ids: ids },
    { id: 'partial-today', kind: 'daily', question_ids: ids },
    { id: 'partial-yesterday', kind: 'daily', question_ids: ids },
    { id: 'few-yesterday', kind: 'daily', question_ids: ids },
    { id: 'diag', kind: 'diagnostic', question_ids: [] },
  ]
  const all = [
    ...answers('all-today', 15, '2026-12-03T14:00:00Z'),
    ...answers('partial-today', 12, '2026-12-03T14:00:00Z'),
    ...answers('partial-yesterday', 11, '2026-12-03T04:50:00Z'), // 11:50 pm Dec 2 in New York
    ...answers('few-yesterday', 9, '2026-12-02T15:00:00Z'),
    ...answers('diag', 10, '2026-12-02T15:00:00Z'),
  ]
  assert.deepEqual(sessionsToComplete(open, all, now, tz), ['all-today', 'partial-yesterday'])
})
