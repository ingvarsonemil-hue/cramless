import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isNotAdmin } from './errors.js'

test('only the admin check itself counts as "not an admin"', () => {
  assert.equal(isNotAdmin({ code: '42501', message: 'Not authorized' }), true)
  assert.equal(isNotAdmin({ code: '42501', message: 'permission denied for function admin_summary' }), false)
  assert.equal(isNotAdmin({ code: '42501', message: 'permission denied for table users' }), false)
  assert.equal(isNotAdmin({ code: 'PGRST202', message: 'Could not find the function' }), false)
})
