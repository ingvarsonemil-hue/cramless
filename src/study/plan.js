// Pure logic for picking questions and finding weak units. No React, no
// network, so it can be tested with `npm test`.

export const DAILY_QUESTIONS = 15
export const WEAK_UNIT_COUNT = 3
// 9 of 15 questions (60%) come from the 3 weakest units, 3 each.
export const PER_WEAK_UNIT = 3

const WEIGHT_ORDER = { '10–17%': 3, '6–8%': 2, '4–6%': 1 }

// answers: [{ unit_id, is_correct }]
export const unitStats = (units, answers) => {
  const stats = Object.fromEntries(units.map((u) => [u.id, { unitId: u.id, attempted: 0, correct: 0 }]))
  for (const a of answers) {
    const s = stats[a.unit_id]
    if (!s) continue
    s.attempted += 1
    if (a.is_correct) s.correct += 1
  }
  return units.map((u) => ({ ...stats[u.id], unit: u, accuracy: stats[u.id].attempted ? stats[u.id].correct / stats[u.id].attempted : null }))
}

// Weakest first. Units with no answers count as weakest. Ties go to the unit
// worth more on the exam, then the earlier unit.
export const rankUnits = (stats) =>
  [...stats].sort((a, b) => {
    const accA = a.accuracy ?? -1
    const accB = b.accuracy ?? -1
    if (accA !== accB) return accA - accB
    const weight = (WEIGHT_ORDER[b.unit.examWeight] ?? 0) - (WEIGHT_ORDER[a.unit.examWeight] ?? 0)
    if (weight !== 0) return weight
    return a.unitId - b.unitId
  })

// Units the student missed at least one question in, weakest first.
// 'wrong' (none right), 'partial' (some right) or 'right'. null if unanswered.
export const unitTone = ({ attempted, correct }) =>
  !attempted ? null : correct === 0 ? 'wrong' : correct < attempted ? 'partial' : 'right'

export const weakUnitsFromDiagnostic = (units, answers) =>
  rankUnits(unitStats(units, answers)).filter((s) => s.attempted > 0 && s.correct < s.attempted)

const shuffle = (items, random) => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Questions the student has never seen come first, then ones they last got
// wrong, then the ones they saw longest ago.
const priority = (history) => {
  if (!history) return [0, 0]
  return [history.lastCorrect ? 2 : 1, history.lastAt]
}

const pickFromUnit = (questions, count, historyById, random) =>
  shuffle(questions, random)
    .map((q) => ({ q, p: priority(historyById.get(q.id)) }))
    .sort((a, b) => a.p[0] - b.p[0] || a.p[1] - b.p[1])
    .slice(0, count)
    .map(({ q }) => q)

// history: [{ question_id, is_correct, answered_at }]
export const questionHistory = (history) => {
  const byId = new Map()
  for (const h of history) {
    const at = new Date(h.answered_at).getTime()
    const prev = byId.get(h.question_id)
    if (!prev || at >= prev.lastAt) byId.set(h.question_id, { lastAt: at, lastCorrect: h.is_correct })
  }
  return byId
}

// Returns { questions, weakUnitIds }. Questions are grouped by unit, in unit
// order, and by source within a unit so students read each source once.
export const pickDailyQuestions = ({ units, questions, history, random = Math.random }) => {
  const ranked = rankUnits(unitStats(units, history))
  const weakUnitIds = ranked.slice(0, WEAK_UNIT_COUNT).map((s) => s.unitId)
  const otherUnitIds = ranked.slice(WEAK_UNIT_COUNT).map((s) => s.unitId)

  const quota = new Map(weakUnitIds.map((id) => [id, PER_WEAK_UNIT]))
  let remaining = DAILY_QUESTIONS - PER_WEAK_UNIT * weakUnitIds.length
  // Spread the rest across the other units, weakest of them first.
  for (let i = 0; remaining > 0 && otherUnitIds.length > 0; i += 1) {
    const id = otherUnitIds[i % otherUnitIds.length]
    quota.set(id, (quota.get(id) ?? 0) + 1)
    remaining -= 1
  }

  const historyById = questionHistory(history)
  const picked = []
  for (const unit of units) {
    const count = quota.get(unit.id) ?? 0
    if (!count) continue
    const pool = questions.filter((q) => q.unit_id === unit.id)
    const chosen = pickFromUnit(pool, count, historyById, random)
    chosen.sort((a, b) => a.stimulus_id.localeCompare(b.stimulus_id) || a.position - b.position)
    picked.push(...chosen)
  }
  return { questions: picked, weakUnitIds }
}

export const diagnosticQuestions = (questions) =>
  questions
    .filter((q) => q.in_diagnostic)
    .sort((a, b) => a.unit_id - b.unit_id || a.stimulus_id.localeCompare(b.stimulus_id) || a.position - b.position)

// Returns the order to show choices in: an array of original indexes.
export const choiceOrder = (random = Math.random) => shuffle([0, 1, 2, 3], random)

export const percent = (correct, attempted) => (attempted ? Math.round((correct / attempted) * 100) : null)

// The login code box accepts a pasted code with or without a space, or a
// whole line like "Your Cramless code: 1234 5678". Keeps the first 8 digits.
// Codes are 6 or 8 digits, whichever "Email OTP length" in Supabase says, so
// that setting can change without breaking a login under way.
export const CODE_LENGTHS = [6, 8]
export const normalizeCode = (value) => String(value ?? '').replace(/\D/g, '').slice(0, Math.max(...CODE_LENGTHS))
export const isFullCode = (digits) => CODE_LENGTHS.includes(digits.length)
// Shown as "123 456" or "1234 5678" so it is easy to compare with the email.
export const formatCode = (digits) => {
  const half = digits.length > 6 ? 4 : 3
  return digits.length > half ? `${digits.slice(0, half)} ${digits.slice(half)}` : digits
}

// How much of a unit the student has seen before. history: answers.
// Returns { total, seen, lastRight, lastWrong }.
export const unitCoverage = (questions, history, unitId) => {
  const byId = questionHistory(history)
  const pool = questions.filter((q) => q.unit_id === unitId)
  let seen = 0
  let lastRight = 0
  for (const q of pool) {
    const h = byId.get(q.id)
    if (!h) continue
    seen += 1
    if (h.lastCorrect) lastRight += 1
  }
  return { total: pool.length, seen, lastRight, lastWrong: seen - lastRight }
}

// Accuracy per unit from answers before `since`, and from all answers.
// Returns rows for units answered at or after `since`, biggest move first.
export const unitMoves = (units, history, since) => {
  const before = unitStats(units, history.filter((h) => new Date(h.answered_at) < since))
  const now = unitStats(units, history)
  const touched = new Set(history.filter((h) => new Date(h.answered_at) >= since).map((h) => h.unit_id))
  return units
    .filter((u) => touched.has(u.id))
    .map((u, i) => ({
      unit: u,
      before: percent(before.find((s) => s.unitId === u.id).correct, before.find((s) => s.unitId === u.id).attempted),
      after: percent(now.find((s) => s.unitId === u.id).correct, now.find((s) => s.unitId === u.id).attempted),
      order: i,
    }))
    .sort((a, b) => (b.after ?? 0) - (b.before ?? 0) - ((a.after ?? 0) - (a.before ?? 0)) || a.order - b.order)
}

// For the exam-passed screen: the unit that improved most from the student's
// first answers in it to their latest ones. Needs at least 6 answers.
export const biggestImprovement = (units, history) => {
  let best = null
  for (const u of units) {
    const mine = history.filter((h) => h.unit_id === u.id).sort((a, b) => new Date(a.answered_at) - new Date(b.answered_at))
    if (mine.length < 6) continue
    const half = Math.floor(mine.length / 2)
    const early = percent(mine.slice(0, half).filter((h) => h.is_correct).length, half)
    const late = percent(mine.slice(-half).filter((h) => h.is_correct).length, half)
    const gain = late - early
    if (gain > 0 && (!best || gain > best.gain)) best = { unit: u, gain }
  }
  return best
}
