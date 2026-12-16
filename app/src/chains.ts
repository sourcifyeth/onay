// The chains that the app knows, and how it reads each one. The RPC
// settings of the user are saved in the webview. Each chain in Helios mode
// has a Helios client in Rust, which this module starts and stops.

import { invoke } from '@tauri-apps/api/core'
import type { ChainConfig } from './chainList.ts'
import { errorText } from './gates/gate.ts'
import { explainSyncError } from './gates/explain.ts'
import type { ChainReady, ChainReadyArgs, StartChainArgs, StopChainArgs } from './messages.ts'
import { afterRead, type Health } from './rpc/health.ts'
import { loadRpcSettings, parseRpcSettings, type RpcSettings } from './rpc/settings.ts'
import { chainsOf } from './rpc/sources.ts'
import { watchHelios, type Watch } from './rpc/watch.ts'

export type { ChainConfig }

const STORAGE_KEY = 'onay.rpc'
// The chain list of an older version of the app.
const OLD_STORAGE_KEY = 'onay.chains'
// How long the home page shows that an endpoint refused a read.
const LIMIT_MEMORY = 120_000

let settings = load()
let chains = chainsOf(settings)
let byId = new Map(chains.map((chain) => [chain.id, chain]))
const listeners = new Set<() => void>()
// The start of each Helios client. It rejects if the client did not start.
const heliosStarts = new Map<number, Promise<void>>()
const watches = new Map<number, Watch>()

let health: Record<number, Health> = {}
const healthListeners = new Set<() => void>()

function setHealth(id: number, next: Health | undefined) {
  if (next === health[id]) return
  health = { ...health }
  if (next) health[id] = next
  else delete health[id]
  for (const listener of healthListeners) listener()
}

for (const chain of chains) startHelios(chain)
// The network is back.
if (typeof window !== 'undefined') window.addEventListener('online', () => watches.forEach((watch) => watch.retry()))

export const chainStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: () => chains,
}

export const rpcSettingsStore = {
  subscribe: chainStore.subscribe,
  getSnapshot: () => settings,
}

// Can the app read each chain now, by chain id. A chain with no entry
// had no read yet.
export const chainHealthStore = {
  subscribe(listener: () => void) {
    healthListeners.add(listener)
    return () => healthListeners.delete(listener)
  },
  getSnapshot: () => health,
}

// One read of a chain ended. `error` is null for a good read. A rate
// limit is over after some time, so the state of it does not stay.
export function noteChainRead(id: number, error: string | null) {
  const next = afterRead(health[id], error)
  setHealth(id, next)
  if (next?.state !== 'limited' || error === null) return
  setTimeout(() => health[id] === next && setHealth(id, { state: 'ready' }), LIMIT_MEMORY)
}

export function chainById(id: number): ChainConfig | undefined {
  return byId.get(id)
}

export function chainName(id: number): string {
  return chainById(id)?.name ?? `chain ${id}`
}

// Resolves when the Helios client of the chain runs.
export function heliosStarted(id: number): Promise<void> {
  return heliosStarts.get(id) ?? Promise.reject(new Error(`Helios does not run for chain ${id}`))
}

// Saves the settings, then starts or restarts the Helios clients whose
// endpoints changed.
export function saveRpcSettings(next: RpcSettings) {
  const before = byId
  settings = parseRpcSettings(next)
  chains = chainsOf(settings)
  byId = new Map(chains.map((chain) => [chain.id, chain]))
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // The change stays until the app closes.
  }
  for (const listener of listeners) listener()

  for (const chain of chains) {
    const old = before.get(chain.id)
    if (!old || heliosKey(old) !== heliosKey(chain)) {
      startHelios(chain)
      // The state of an endpoint does not hold for the next one.
      if (chain.mode !== 'helios') setHealth(chain.id, undefined)
    }
  }
  for (const old of before.values()) {
    if (old.mode === 'helios' && byId.get(old.id)?.mode !== 'helios') {
      watches.get(old.id)?.stop()
      watches.delete(old.id)
      heliosStarts.delete(old.id)
      setHealth(old.id, undefined)
      void invoke('stop_chain', { chainId: old.id } satisfies StopChainArgs)
    }
  }
}

// The fields that the Helios client uses. A change of an explorer does
// not restart it.
export const heliosKey = (chain: ChainConfig) => JSON.stringify([chain.mode, chain.executionRpc, chain.consensusRpc])

function startHelios(chain: ChainConfig) {
  if (chain.mode !== 'helios') return
  const args: StartChainArgs = {
    chainId: chain.id,
    consensusRpc: chain.consensusRpc ?? '',
    executionRpc: chain.executionRpc,
  }
  watches.get(chain.id)?.stop()
  const watch = watchHelios({
    start: () => {
      const start = invoke<void>('start_chain', args)
      // A gate reports the error when it waits for this chain.
      start.catch(() => {})
      heliosStarts.set(chain.id, start)
      return start
    },
    ready: () => invoke<ChainReady>('chain_ready', { chainId: chain.id } satisfies ChainReadyArgs),
    show: (next) => setHealth(chain.id, next),
    explain: (error) => explainSyncError(errorText(error), chain),
    later: (run, after) => {
      const timer = setTimeout(run, after)
      return () => clearTimeout(timer)
    },
  })
  watches.set(chain.id, watch)
}

// The user asks for a new try of a Helios client that does not run.
export const retryHelios = (id: number) => watches.get(id)?.retry()

function load(): RpcSettings {
  try {
    return loadRpcSettings(localStorage.getItem(STORAGE_KEY), localStorage.getItem(OLD_STORAGE_KEY))
  } catch {
    return loadRpcSettings(null, null)
  }
}
