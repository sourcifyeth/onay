// Can the app read a chain now? The home page shows the answer. For a
// Helios chain the state starts with the sync of the light client. For
// each chain, a read that an endpoint refuses for its rate limit changes
// the state, and the next good read changes it back. This module has no
// browser or Tauri calls, so the tests run it.

import { isRateLimit } from '../gates/explain.ts'

export type Health =
  // Helios syncs with the chain.
  | { state: 'syncing' }
  | { state: 'ready' }
  // Helios did not start, or did not sync.
  | { state: 'failed'; reason: string }
  // The endpoint refused a read for its rate limit.
  | { state: 'limited'; reason: string }

// The health after one read of the chain. `error` is null for a good
// read. The same object comes back when nothing changes.
export function afterRead(health: Health | undefined, error: string | null): Health | undefined {
  if (error !== null) return isRateLimit(error) ? { state: 'limited', reason: error.slice(0, 300) } : health
  return health?.state === 'limited' ? { state: 'ready' } : health
}
