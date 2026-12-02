import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Unreadable, UNREADABLE_MS } from '../src/unreadable.ts'

test('a report shows its site while it is recent', () => {
  const unreadable = new Unreadable()
  assert.equal(unreadable.current(0), null)
  unreadable.report('https://dapp.example', 1000)
  assert.deepEqual(unreadable.current(1000 + UNREADABLE_MS), { origin: 'https://dapp.example' })
  assert.equal(unreadable.current(1001 + UNREADABLE_MS), null)
})

test('a report is unshown until the window showed it, and a new one is unshown again', () => {
  const unreadable = new Unreadable()
  assert.equal(unreadable.unshown(0), false)
  unreadable.report('https://dapp.example', 0)
  assert.equal(unreadable.unshown(1), true)
  unreadable.markShown()
  assert.equal(unreadable.unshown(2), false)
  unreadable.report('https://other.example', 3)
  assert.equal(unreadable.unshown(4), true)
  assert.deepEqual(unreadable.current(4), { origin: 'https://other.example' })
})

test('clear drops the report', () => {
  const unreadable = new Unreadable()
  unreadable.report('https://dapp.example', 0)
  unreadable.clear()
  assert.equal(unreadable.current(1), null)
  assert.equal(unreadable.unshown(1), false)
})
