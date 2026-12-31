import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Health } from '../src/rpc/health.ts'
import { ASK_PATIENCE, RETRY_AFTER, SYNC_PATIENCE, watchHelios } from '../src/rpc/watch.ts'

// A Helios client with answers that the test gives, and a clock that the
// test moves.
function fake() {
  const asks: { resolve: () => void; reject: (error: Error) => void }[] = []
  const shown: Health[] = []
  let timers: { at: number; run: () => void }[] = []
  let now = 0
  const side = { starts: 0, startError: null as string | null }
  const settle = () => new Promise<void>((resolve) => setImmediate(resolve))
  const watch = watchHelios({
    start: async () => {
      side.starts += 1
      if (side.startError) throw new Error(side.startError)
    },
    ready: () => new Promise<void>((resolve, reject) => asks.push({ resolve, reject })),
    show: (health) => shown.push(health),
    explain: (error) => (error as Error).message,
    later: (run, after) => {
      const timer = { at: now + after, run }
      timers.push(timer)
      return () => (timers = timers.filter((one) => one !== timer))
    },
  })
  return {
    side,
    shown,
    watch,
    asks,
    timers: () => timers.length,
    states: () => shown.map((health) => health.state),
    async answer(error?: string) {
      await settle()
      const ask = asks.at(-1)!
      if (error) ask.reject(new Error(error))
      else ask.resolve()
      await settle()
    },
    async pass(time: number) {
      now += time
      const due = timers.filter((timer) => timer.at <= now)
      timers = timers.filter((timer) => timer.at > now)
      for (const timer of due) timer.run()
      await settle()
    },
  }
}

test('a client that syncs is ready, and nothing waits after that', async () => {
  const helios = fake()
  await helios.answer()
  assert.deepEqual(helios.states(), ['syncing', 'ready'])
  assert.equal(helios.side.starts, 1)
  assert.equal(helios.timers(), 0)
  // There is nothing to try again.
  helios.watch.retry()
  assert.deepEqual(helios.states(), ['syncing', 'ready'])
})

test('a client that got over the failure is ready with no new start', async () => {
  const helios = fake()
  await helios.answer('no network')
  assert.deepEqual(helios.shown.at(-1), { state: 'failed', reason: 'no network' })
  await helios.pass(RETRY_AFTER[0] - 1)
  assert.equal(helios.asks.length, 1)
  await helios.pass(1)
  await helios.answer()
  assert.deepEqual(helios.states(), ['syncing', 'failed', 'ready'])
  assert.equal(helios.side.starts, 1)
})

test('a client that still fails starts again, and the wait grows up to its limit', async () => {
  const helios = fake()
  await helios.answer('no network')
  for (const [at, wait] of [...RETRY_AFTER, RETRY_AFTER.at(-1)!].entries()) {
    await helios.pass(wait - 1)
    assert.equal(helios.side.starts, at + 1)
    await helios.pass(1)
    // The old client, then the new one.
    await helios.answer('no network')
    assert.equal(helios.side.starts, at + 2)
    await helios.answer('no network')
  }
  // No "syncing" in between: the page does not flicker.
  assert.deepEqual(new Set(helios.states().slice(1)), new Set(['failed']))
})

test('a client with no answer to the question starts again', async () => {
  const helios = fake()
  await helios.answer('no network')
  await helios.pass(RETRY_AFTER[0])
  assert.equal(helios.side.starts, 1)
  await helios.pass(ASK_PATIENCE)
  assert.equal(helios.side.starts, 2)
  await helios.answer()
  assert.equal(helios.states().at(-1), 'ready')
})

test('a start that fails is tried again too', async () => {
  const helios = fake()
  await helios.answer('no network')
  helios.side.startError = 'no such network'
  await helios.pass(RETRY_AFTER[0])
  await helios.answer('no network')
  assert.deepEqual(helios.shown.at(-1), { state: 'failed', reason: 'no such network' })
  helios.side.startError = null
  await helios.pass(RETRY_AFTER[1])
  await helios.answer('no network')
  await helios.answer()
  assert.equal(helios.states().at(-1), 'ready')
})

test('the user tries again: at once, and the page says that Helios syncs', async () => {
  const helios = fake()
  await helios.answer('no network')
  helios.watch.retry()
  // A second click changes nothing.
  helios.watch.retry()
  assert.deepEqual(helios.states(), ['syncing', 'failed', 'syncing'])
  assert.equal(helios.asks.length, 2)
  await helios.answer()
  assert.equal(helios.states().at(-1), 'ready')
  assert.equal(helios.timers(), 0)
})

test('a slow sync shows as failed, and it still ends well', async () => {
  const helios = fake()
  await helios.pass(SYNC_PATIENCE)
  assert.deepEqual(helios.shown.at(-1), { state: 'failed', reason: 'Helios did not sync in time' })
  await helios.answer()
  assert.equal(helios.states().at(-1), 'ready')
  assert.equal(helios.side.starts, 1)
  assert.equal(helios.timers(), 0)
})

test('a sync that hangs starts again', async () => {
  const helios = fake()
  await helios.pass(SYNC_PATIENCE)
  await helios.pass(RETRY_AFTER[0])
  await helios.pass(ASK_PATIENCE)
  assert.equal(helios.side.starts, 2)
  await helios.answer()
  assert.equal(helios.states().at(-1), 'ready')
})

test('a stopped watch changes nothing and tries nothing', async () => {
  const helios = fake()
  await helios.answer('no network')
  helios.watch.stop()
  assert.equal(helios.timers(), 0)
  const late = fake()
  late.watch.stop()
  await late.answer('no network')
  assert.deepEqual(late.states(), ['syncing'])
  assert.equal(late.timers(), 0)
})
