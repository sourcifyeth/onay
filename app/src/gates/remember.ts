// One answer for each chain read, for the time of one review. The page
// asks the same question more than once: the lookups and the rendering
// run again when the run of the request gives more. This module has no
// browser or Tauri calls, so the tests run it.

import type { ChainRead } from './helios.ts'

// Two equal reads share one request, also while it is on the way. A read
// that failed is asked again. Use it only for the time of one review:
// a read with no block in its parameters keeps its first answer.
export function remember(read: ChainRead): ChainRead {
  const answers = new Map<string, Promise<unknown>>()
  return (method, params) => {
    const key = `${method} ${JSON.stringify(params)}`
    const kept = answers.get(key)
    if (kept) return kept
    const answer = read(method, params)
    answers.set(key, answer)
    answer.catch(() => answers.delete(key))
    return answer
  }
}
