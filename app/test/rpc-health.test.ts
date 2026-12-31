import assert from 'node:assert/strict'
import { test } from 'node:test'

import { afterRead, type Health } from '../src/rpc/health.ts'

test('a read that the endpoint refuses for its rate limit changes the state', () => {
  const ready: Health = { state: 'ready' }
  for (const error of ['HTTP 429', 'Too Many Requests', 'the endpoint says: rate limit exceeded']) {
    assert.deepEqual(afterRead(ready, error), { state: 'limited', reason: error })
    assert.deepEqual(afterRead(undefined, error), { state: 'limited', reason: error })
  }
})

test('another error does not change the state', () => {
  const syncing: Health = { state: 'syncing' }
  assert.equal(afterRead(syncing, 'execution reverted'), syncing)
  assert.equal(afterRead(undefined, 'no answer in time'), undefined)
})

test('a good read ends the limited state only', () => {
  assert.deepEqual(afterRead({ state: 'limited', reason: 'HTTP 429' }, null), { state: 'ready' })
  const failed: Health = { state: 'failed', reason: 'Helios did not start' }
  assert.equal(afterRead(failed, null), failed)
  assert.equal(afterRead(undefined, null), undefined)
})
