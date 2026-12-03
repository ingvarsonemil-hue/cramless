import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanSource, sourceFromSearch, withSource } from './source.js'

test('src values are cleaned', () => {
  assert.equal(cleanSource('TikTok'), 'tiktok')
  assert.equal(cleanSource(' tt_1-a '), 'tt_1-a')
  assert.equal(cleanSource('<script>'), 'script')
  assert.equal(cleanSource(''), null)
  assert.equal(cleanSource(null), null)
  assert.equal(cleanSource('x'.repeat(80)).length, 40)
})

test('the diagnostic link keeps ?src=', () => {
  assert.equal(sourceFromSearch('?src=tiktok&utm=1'), 'tiktok')
  assert.equal(withSource('/diagnostic', '?src=TikTok'), '/diagnostic?src=tiktok')
  assert.equal(withSource('/diagnostic', ''), '/diagnostic')
  assert.equal(withSource('/diagnostic', '?src=%3C%3E'), '/diagnostic')
})
