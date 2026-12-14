import { test } from 'node:test'
import assert from 'node:assert/strict'
import { etWeekStart, reportWeekStarts, sourceGroup } from './report.js'

test('tiktok sources count as tiktok', () => {
  for (const src of ['tiktok', 'TikTok', 'tiktok-v3', 'tiktok_2', 'tiktokads', 'tt1', 'tt_2', 'tt-launch', 'tt0']) {
    assert.equal(sourceGroup(src), 'tiktok', src)
  }
})

test('everything else counts as other, including direct and no source', () => {
  for (const src of ['direct', '', null, undefined, 'tt', 'ttx', 'instagram', 'mytiktok', 'x-tiktok', 'youtube1']) {
    assert.equal(sourceGroup(src), 'other', String(src))
  }
})

// Times below are UTC. US Eastern is UTC-5 in winter (EST), UTC-4 in summer (EDT).
test('a week starts Monday 00:00 US Eastern', () => {
  // Monday Dec 14 2026, 00:00 EST = 05:00 UTC.
  assert.equal(etWeekStart('2026-12-14T05:00:00Z'), '2026-12-14')
  // One second earlier is still Sunday Dec 13 in New York: the week before.
  assert.equal(etWeekStart('2026-12-14T04:59:59Z'), '2026-12-07')
})

test('a week ends Sunday 23:59 US Eastern, even when UTC is already Monday', () => {
  // Monday 03:00 UTC is Sunday 10 p.m. in New York.
  assert.equal(etWeekStart('2026-12-14T03:00:00Z'), '2026-12-07')
  assert.equal(etWeekStart('2026-12-20T23:59:59-05:00'), '2026-12-14')
  assert.equal(etWeekStart('2026-12-21T00:00:00-05:00'), '2026-12-21')
})

test('week boundaries follow daylight saving time', () => {
  // Summer: Monday Jul 13 2026, 00:00 EDT = 04:00 UTC.
  assert.equal(etWeekStart('2026-07-13T04:00:00Z'), '2026-07-13')
  assert.equal(etWeekStart('2026-07-13T03:59:59Z'), '2026-07-06')
  // Clocks go back on Sunday Nov 1 2026; the week still ends at midnight EST.
  assert.equal(etWeekStart('2026-11-02T04:59:59Z'), '2026-10-26')
  assert.equal(etWeekStart('2026-11-02T05:00:00Z'), '2026-11-02')
  // Clocks go forward on Sunday Mar 8 2026.
  assert.equal(etWeekStart('2026-03-09T03:59:59Z'), '2026-03-02')
  assert.equal(etWeekStart('2026-03-09T04:00:00Z'), '2026-03-09')
})

test('the report covers the last 12 weeks, newest first, this week included', () => {
  const weeks = reportWeekStarts('2026-12-14T12:00:00Z')
  assert.equal(weeks.length, 12)
  assert.equal(weeks[0], '2026-12-14')
  assert.equal(weeks[1], '2026-12-07')
  assert.equal(weeks[11], '2026-09-28')
  // Sunday night in New York still belongs to the week before.
  assert.equal(reportWeekStarts('2026-12-14T03:00:00Z', 1)[0], '2026-12-07')
})
