import { test } from 'node:test'
import assert from 'node:assert/strict'
import { brokenStreak, completedDays, currentStreak, daysUntilExam, examHasPassed, longestStreak, weekStrip } from './days.js'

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
