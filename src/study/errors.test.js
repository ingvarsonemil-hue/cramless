import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DAILY_SESSION_LIMIT } from './days.js'
import { isNotAdmin, isSessionLimit } from './errors.js'

test('only the admin check itself counts as "not an admin"', () => {
  assert.equal(isNotAdmin({ code: '42501', message: 'Not authorized' }), true)
  assert.equal(isNotAdmin({ code: '42501', message: 'permission denied for function admin_summary' }), false)
  assert.equal(isNotAdmin({ code: '42501', message: 'permission denied for table users' }), false)
  assert.equal(isNotAdmin({ code: 'PGRST202', message: 'Could not find the function' }), false)
})

test('only the daily session limit counts as the session limit', () => {
  assert.equal(isSessionLimit({ code: 'P0001', message: 'Daily session limit reached' }), true)
  // Other rules in the database raise the same code.
  assert.equal(isSessionLimit({ code: 'P0001', message: 'Session already completed' }), false)
  assert.equal(isSessionLimit({ code: '42501', message: 'Daily session limit reached' }), false)
  assert.equal(isSessionLimit(new TypeError('Failed to fetch')), false)
  assert.equal(isSessionLimit(null), false)
})

test('the app and the database agree on the session limit', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/20270101000001_daily_session_limit.sql', import.meta.url), 'utf8')
  assert.ok(sql.includes("raise exception 'Daily session limit reached' using errcode = 'P0001'"))
  assert.match(sql, new RegExp(`as \\$\\$ select ${DAILY_SESSION_LIMIT} \\$\\$`))
})
