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
