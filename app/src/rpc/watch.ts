// Keeps one Helios client alive. Helios can fail when it starts, for
// example with no network. Then this module tries again by itself, and at
// once when the user or the network asks for it. This module takes the
// Tauri calls and the timer as parameters, so the tests run it as it is.

import type { Health } from './health.ts'

// The wait before each new try. The last one repeats.
export const RETRY_AFTER = [15_000, 30_000, 60_000]
// A sync that takes longer counts as failed. It can still end well until
// the next try.
export const SYNC_PATIENCE = 120_000
// A client that failed answers at once. One that gives no answer in this
// time starts again.
export const ASK_PATIENCE = 5_000

export type WatchParts = {
  // Starts a client. A client that runs for the chain stops.
  start: () => Promise<void>
  // Resolves when the client is in sync. Rejects if it failed.
  ready: () => Promise<unknown>
  show: (health: Health) => void
  explain: (error: unknown) => string
  // Runs a function after a time, and gives the function that stops it.
  later: (run: () => void, after: number) => () => void
}

export type Watch = {
  // Tries again now, if Helios does not run.
  retry: () => void
  stop: () => void
}

export function watchHelios({ start, ready, show, explain, later }: WatchParts): Watch {
  // The number of the newest try. An older one changes nothing.
  let newest = 0
  let failures = 0
  let down = false
  let timers: (() => void)[] = []
  const clear = () => {
    for (const cancel of timers) cancel()
    timers = []
  }
  const wait = (run: () => void, after: number) => timers.push(later(run, after))

  const fail = (reason: string) => {
    down = true
    show({ state: 'failed', reason })
    wait(() => attempt(true), RETRY_AFTER[Math.min(failures, RETRY_AFTER.length - 1)])
    failures += 1
  }

  function attempt(again: boolean) {
    const mine = ++newest
    const current = () => mine === newest
    clear()
    wait(() => fail('Helios did not sync in time'), SYNC_PATIENCE)
    const fresh = () => (current() ? start().then(ready) : undefined)
    const answer = again ? answerSoon().catch(fresh) : start().then(ready)
    answer.then(
      () => {
        if (!current()) return
        clear()
        failures = 0
        down = false
        show({ state: 'ready' })
      },
      (error: unknown) => {
        if (!current()) return
        clear()
        fail(explain(error))
      },
    )
  }

  // Helios gets over a block that did not load, so a new start is not
  // always necessary. A sync that failed needs one.
  const answerSoon = () =>
    new Promise<unknown>((resolve, reject) => {
      wait(() => reject(new Error('no answer')), ASK_PATIENCE)
      ready().then(resolve, reject)
    })

  show({ state: 'syncing' })
  attempt(false)
  return {
    retry() {
      if (!down) return
      down = false
      failures = 0
      show({ state: 'syncing' })
      attempt(true)
    },
    stop() {
      newest += 1
      clear()
    },
  }
}
