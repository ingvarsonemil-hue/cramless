import { test } from 'node:test'
import assert from 'node:assert/strict'
import units from '../../content/units.js'
import { DAILY_QUESTIONS, diagnosticQuestions, pickDailyQuestions, rankUnits, unitStats, weakUnitsFromDiagnostic } from './plan.js'

// Build a question bank shaped like the database rows: 15 per unit.
const questions = units.flatMap((u) =>
  Array.from({ length: 15 }, (_, i) => ({
    id: `u${u.id}-q${i}`,
    unit_id: u.id,
    stimulus_id: `u${u.id}-s${Math.floor(i / 3)}`,
    position: i % 3,
    in_diagnostic: i === 0 || (u.id === 7 && i === 1),
  })),
)

const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

const answer = (unitId, correct, i = 0, at = '2026-12-01T00:00:00Z') => ({
  question_id: `u${unitId}-q${i}`,
  unit_id: unitId,
  is_correct: correct,
  answered_at: at,
})

test('unattempted units rank weakest, ties broken by exam weight', () => {
  const ranked = rankUnits(unitStats(units, [answer(3, true)]))
  assert.equal(ranked.at(-1).unitId, 3)
  // Units 4–8 (10–17%) come before 2 (6–8%), which comes before 1 and 9 (4–6%).
  assert.deepEqual(ranked.slice(0, 5).map((s) => s.unitId), [4, 5, 6, 7, 8])
  assert.deepEqual(ranked.slice(5).map((s) => s.unitId), [2, 1, 9, 3])
})

test('daily session has 15 questions, 9 from the 3 weakest units', () => {
  const history = [
    ...units.map((u) => answer(u.id, true)),
    answer(2, false, 1),
    answer(2, false, 2),
    answer(5, false, 1),
    answer(9, false, 1),
  ]
  const { questions: picked, weakUnitIds } = pickDailyQuestions({ units, questions, history, random: seeded(1) })
  assert.equal(picked.length, DAILY_QUESTIONS)
  assert.deepEqual(weakUnitIds, [2, 5, 9])
  const fromWeak = picked.filter((q) => weakUnitIds.includes(q.unit_id)).length
  assert.equal(fromWeak, 9)
  for (const u of units) assert.ok(picked.some((q) => q.unit_id === u.id), `unit ${u.id} appears`)
  assert.equal(new Set(picked.map((q) => q.id)).size, picked.length, 'no repeats')
})

test('unseen questions are picked before seen ones, and wrong before right', () => {
  const history = []
  // In unit 1, mark questions 0–12 as seen and correct, 13 as seen and wrong.
  for (let i = 0; i <= 12; i += 1) history.push(answer(1, true, i))
  history.push(answer(1, false, 13))
  const { questions: picked } = pickDailyQuestions({ units, questions, history, random: seeded(7) })
  const unit1 = picked.filter((q) => q.unit_id === 1).map((q) => q.id)
  assert.ok(unit1.includes('u1-q14'), 'unseen question first')
  if (unit1.length > 1) assert.ok(unit1.includes('u1-q13'), 'then the one answered wrong')
})

test('diagnostic weak units are the missed ones, weakest first', () => {
  const diag = diagnosticQuestions(questions)
  assert.equal(diag.length, 10)
  const answers = [answer(1, true), answer(2, false), answer(7, true), answer(7, false, 1), answer(9, false)]
  const weak = weakUnitsFromDiagnostic(units, answers).map((s) => s.unitId)
  assert.deepEqual(weak, [2, 9, 7])
})

test('a brand new student gets a full session', () => {
  const { questions: picked } = pickDailyQuestions({ units, questions, history: [], random: seeded(3) })
  assert.equal(picked.length, DAILY_QUESTIONS)
})

test('code box accepts pasted codes with or without a space', async () => {
  const { normalizeCode, formatCode } = await import('./plan.js')
  assert.equal(normalizeCode('12345678'), '12345678')
  assert.equal(normalizeCode('1234 5678'), '12345678')
  assert.equal(normalizeCode(' 1234-5678 '), '12345678')
  assert.equal(normalizeCode('Your Cramless code: 4812 7539'), '48127539')
  assert.equal(normalizeCode('123456789'), '12345678')
  assert.equal(normalizeCode(null), '')
  assert.equal(formatCode('48127539'), '4812 7539')
  assert.equal(formatCode('4812753'), '4812 753')
  assert.equal(formatCode('48'), '48')
})

test('6-digit codes still work until Supabase sends 8', async () => {
  const { isFullCode, normalizeCode, formatCode } = await import('./plan.js')
  assert.equal(normalizeCode('Your Cramless code: 481 275'), '481275')
  assert.equal(formatCode('481275'), '481 275')
  assert.deepEqual(
    ['', '12345', '123456', '1234567', '12345678'].map(isFullCode),
    [false, false, true, false, true],
  )
})

test('unit coverage counts seen questions by their latest answer', async () => {
  const { unitCoverage } = await import('./plan.js')
  const history = [
    answer(5, false, 0, '2026-12-02T00:00:00Z'),
    answer(5, true, 0, '2026-11-01T00:00:00Z'),
    answer(5, true, 1),
  ]
  assert.deepEqual(unitCoverage(questions, history, 5), { total: 15, seen: 2, lastRight: 1, lastWrong: 1 })
})

test('unit tone: all wrong, partly right, all right', async () => {
  const { unitTone } = await import('./plan.js')
  assert.equal(unitTone({ attempted: 2, correct: 0 }), 'wrong')
  assert.equal(unitTone({ attempted: 2, correct: 1 }), 'partial')
  assert.equal(unitTone({ attempted: 2, correct: 2 }), 'right')
  assert.equal(unitTone({ attempted: 0, correct: 0 }), null)
})
