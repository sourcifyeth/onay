// The tabs of the app window: the page after a close and after a new request.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { activeKey, afterChange, afterClose, SECTIONS, sectionOf, type Active } from '../src/frame/tabs.ts'

const request = (key: string): Active => ({ kind: 'request', key })
const HOME: Active = { kind: 'home' }

test('afterClose: the tab on the right, then the tab on the left, then the home page', () => {
  const keys = ['a', 'b', 'c']
  assert.deepEqual(afterClose(keys, 'b', request('b')), request('c'))
  assert.deepEqual(afterClose(keys, 'c', request('c')), request('b'))
  assert.deepEqual(afterClose(['a'], 'a', request('a')), HOME)
  // The close of another tab keeps the page.
  assert.deepEqual(afterClose(keys, 'a', request('c')), request('c'))
  const settings: Active = { kind: 'settings', section: 'rpcs' }
  assert.equal(afterClose(keys, 'a', settings), settings)
})

test('afterChange: a new request takes the focus, and a request that is gone gives its place', () => {
  assert.deepEqual(afterChange(HOME, [], ['a']), request('a'))
  assert.deepEqual(afterChange({ kind: 'settings', section: 'app' }, ['a'], ['a', 'b', 'c']), request('c'))
  assert.deepEqual(afterChange(request('a'), ['a', 'b'], ['a', 'b']), request('a'))
  assert.deepEqual(afterChange(request('b'), ['a', 'b', 'c'], ['a', 'c']), request('c'))
  assert.deepEqual(afterChange(request('b'), ['a', 'b', 'c'], ['a']), request('a'))
  assert.deepEqual(afterChange(request('b'), ['a', 'b'], []), HOME)
  const paste: Active = { kind: 'paste' }
  assert.equal(afterChange(paste, ['a'], []), paste)
})

test('the key of a page, and the section of a field', () => {
  assert.equal(activeKey(request('a')), 'a')
  assert.equal(activeKey(HOME), 'home')
  assert.equal(activeKey({ kind: 'settings', section: 'lists' }), 'settings')
  assert.equal(sectionOf('etherscan-key'), 'sources')
  assert.equal(sectionOf('goplus'), 'sources')
  assert.equal(SECTIONS.length, 8)
  assert.equal(new Set(SECTIONS.map((section) => section.id)).size, 8)
})
