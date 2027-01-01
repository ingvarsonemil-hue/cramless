import { test } from 'node:test'
import assert from 'node:assert/strict'
import units from '../content/units.js'
import { EXAMPLE_RESULT } from './exampleResult.js'
import { weakUnitsFromDiagnostic } from './study/plan.js'

test('the example asks as many questions per unit as the real diagnostic', async () => {
  for (const { unitId, asked } of EXAMPLE_RESULT) {
    const { default: sets } = await import(`../content/questions/unit-${unitId}.js`)
    const real = sets.flatMap((s) => s.questions).filter((q) => q.diagnostic).length
    assert.equal(asked, real, `Unit ${unitId}`)
  }
})

test('the example lists all 9 units in course order', () => {
  assert.deepEqual(EXAMPLE_RESULT.map((r) => r.unitId), units.map((u) => u.id))
})

test('the example marks the same units, in the same order, as the results page', () => {
  const answers = EXAMPLE_RESULT.flatMap(({ unitId, asked, missed }) =>
    Array.from({ length: asked }, (_, i) => ({ unit_id: unitId, is_correct: i >= missed })),
  )
  // The results page marks the first 3 (focus in src/study/Diagnostic.jsx).
  const real = weakUnitsFromDiagnostic(units, answers).slice(0, 3).map((s) => s.unitId)
  const marked = EXAMPLE_RESULT.filter((r) => r.rank).sort((a, b) => a.rank - b.rank)
  assert.deepEqual(marked.map((r) => r.unitId), real)
  assert.deepEqual(marked.map((r) => r.rank), [1, 2, 3])
})
