import assert from 'node:assert/strict'
import test from 'node:test'
import { claimHeardAbout, HEARD_ABOUT_OPTIONS } from './heardAbout.js'
import { clearAllLocal, clearDiagnosticProgress } from './localDiagnostic.js'

const useStorage = (overrides = {}) => {
  const saved = new Map()
  globalThis.localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, String(value)),
    removeItem: (key) => saved.delete(key),
    ...overrides,
  }
  return saved
}

test('asked after question 1, once per device', () => {
  useStorage()
  assert.equal(claimHeardAbout(0), true)
  assert.equal(claimHeardAbout(0), false)
})

test('never asked after a later question, and that does not use it up', () => {
  useStorage()
  assert.equal(claimHeardAbout(1), false)
  assert.equal(claimHeardAbout(9), false)
  assert.equal(claimHeardAbout(0), true)
})

test('not asked again after a retake or after the account is deleted', () => {
  useStorage()
  claimHeardAbout(0)
  clearDiagnosticProgress()
  assert.equal(claimHeardAbout(0), false)
  clearAllLocal()
  assert.equal(claimHeardAbout(0), false)
})

test('only the fact that it was asked is saved, not an answer', () => {
  const saved = useStorage()
  claimHeardAbout(0)
  assert.deepEqual([...saved], [['cramless_heard_about_asked_v1', 'true']])
})

test('not asked when the browser cannot remember it', () => {
  const blocked = () => {
    throw new Error('blocked')
  }
  useStorage({ setItem: blocked })
  assert.equal(claimHeardAbout(0), false)
  useStorage({ getItem: blocked, setItem: blocked })
  assert.equal(claimHeardAbout(0), false)
})

test('the options are the six agreed ones', () => {
  assert.deepEqual(HEARD_ABOUT_OPTIONS, ['TikTok', 'Instagram', 'Google', 'Friend or classmate', 'Teacher', 'Other'])
})
