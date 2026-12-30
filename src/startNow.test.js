import assert from 'node:assert/strict'
import test from 'node:test'
import { aidFromSearch, safeUrl, withAid } from './analytics.js'
import { sourceFromSearch, withSource } from './source.js'
import { captureStartNow, clearStartNow, firstStage, hasStartNow, isStartNow, withoutStartNow, withStartNow } from './startNow.js'

const AID = '0b8f3a52-6c1e-4d7a-9f20-3e5b6c7d8e9f'

const open = (address) => {
  const { pathname, search, hash } = new URL(address, 'https://trycramless.com')
  const replaced = []
  globalThis.window = {
    location: { pathname, search, hash },
    history: { state: null, replaceState: (_state, _title, url) => replaced.push(url) },
  }
  clearStartNow()
  captureStartNow()
  return replaced
}

test('the landing page link keeps ?src= and ?aid= next to ?start=1', () => {
  const link = withStartNow(withAid(withSource('/diagnostic', '?src=tiktok'), AID))
  assert.equal(link, `/diagnostic?src=tiktok&aid=${AID}&start=1`)
  const { search } = new URL(link, 'https://trycramless.com')
  assert.equal(sourceFromSearch(search), 'tiktok')
  assert.equal(aidFromSearch(search), AID)
  assert.equal(withStartNow('/diagnostic'), '/diagnostic?start=1')
})

test('opened from the landing page: skips the intro and cleans the address bar', () => {
  assert.deepEqual(open('/diagnostic?src=tiktok&start=1'), ['/diagnostic?src=tiktok'])
  assert.equal(isStartNow(), true)
  assert.equal(firstStage({ hasProgress: false, startNow: isStartNow() }), 'starting')
})

test('opened directly: shows the intro and leaves the address alone', () => {
  for (const address of ['/diagnostic', '/diagnostic?src=tiktok', '/diagnostic?start=0']) {
    assert.deepEqual(open(address), [], address)
    assert.equal(firstStage({ hasProgress: false, startNow: isStartNow() }), 'intro', address)
  }
})

test('saved answers open the resume screen, from the landing page or not', () => {
  assert.equal(firstStage({ hasProgress: true, startNow: true }), 'resume')
  assert.equal(firstStage({ hasProgress: true, startNow: false }), 'resume')
})

test('the skip works for one opening, and only on /diagnostic', () => {
  open('/diagnostic/?start=1')
  assert.equal(isStartNow(), true)
  clearStartNow()
  assert.equal(isStartNow(), false)
  open('/study?start=1')
  assert.equal(isStartNow(), false)
})

test('removing ?start= keeps the rest, and it never reaches PostHog', () => {
  assert.equal(hasStartNow('?start=1'), true)
  assert.equal(withoutStartNow({ pathname: '/diagnostic', search: '?start=1', hash: '#x' }), '/diagnostic#x')
  assert.equal(safeUrl('https://trycramless.com/diagnostic?src=tiktok&start=1'), 'https://trycramless.com/diagnostic?src=tiktok')
})
