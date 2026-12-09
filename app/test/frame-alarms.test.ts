// The alarm of each request, as the tabs read it.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createAlarmStore } from '../src/frame/alarms.ts'

test('the alarm store: a report changes the snapshot only when the alarm changes', () => {
  const store = createAlarmStore()
  let changes = 0
  const stop = store.subscribe(() => (changes += 1))
  const empty = store.getSnapshot()
  store.report('a', true)
  store.report('a', true)
  store.report('b', false)
  assert.equal(changes, 2)
  assert.notEqual(store.getSnapshot(), empty)
  assert.deepEqual(store.getSnapshot(), { a: true, b: false })
  store.forget('a')
  store.forget('a')
  assert.equal(changes, 3)
  assert.deepEqual(store.getSnapshot(), { b: false })
  stop()
  store.report('b', true)
  assert.equal(changes, 3)
})
