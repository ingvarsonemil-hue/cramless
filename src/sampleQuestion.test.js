import { test } from 'node:test'
import assert from 'node:assert/strict'
import unitSix from '../content/questions/unit-6.js'
import units from '../content/units.js'
import { SAMPLE_QUESTION, SAMPLE_UNIT_ID } from './sampleQuestion.js'

const LETTERS = ['A', 'B', 'C', 'D']

const source = () => {
  const stimulus = unitSix.find((s) => s.id === SAMPLE_QUESTION.stimulus.id)
  const question = stimulus?.questions.find((q) => q.id === SAMPLE_QUESTION.id)
  return { stimulus, question }
}

test('the landing sample question matches content/questions/unit-6.js', () => {
  const { stimulus, question } = source()
  assert.ok(stimulus && question, 'u6-plessy / u6-q15 still exist')
  assert.equal(SAMPLE_QUESTION.stimulus.intro, stimulus.intro)
  assert.equal(SAMPLE_QUESTION.stimulus.body, stimulus.body)
  assert.equal(SAMPLE_QUESTION.stimulus.citation, stimulus.citation)
  assert.equal(SAMPLE_QUESTION.prompt, question.prompt)
  assert.equal(SAMPLE_QUESTION.explanation, question.explanation)
  assert.deepEqual([...SAMPLE_QUESTION.choices].sort(), [...question.choices].sort())
})

test('the sample question marks the same right answer as the source', () => {
  const { question } = source()
  const right = question.choices[LETTERS.indexOf(question.answer)]
  assert.equal(SAMPLE_QUESTION.choices[SAMPLE_QUESTION.answerIndex], right)
})

test('the right answer is in B or C, not A', () => {
  assert.ok([1, 2].includes(SAMPLE_QUESTION.answerIndex))
})

test('the sample unit is a real unit', () => {
  assert.ok(units.some((u) => u.id === SAMPLE_UNIT_ID))
})
