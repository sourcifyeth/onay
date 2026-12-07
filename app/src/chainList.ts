// The chain list: the built-in chains, and the check of a saved list.
// This module has no browser or Tauri calls, so the tests run it.

import { EXPLORER_HOSTS } from './context/explorers.ts'

export type ChainConfig = {
  id: number
  name: string
  // 'helios': the light client checks each answer with a proof.
  // 'rpc': the answers come from the endpoint without a check.
  mode: 'helios' | 'rpc'
  // In Helios mode, it must have `eth_getProof`.
  executionRpc: string
  // Helios mode only: a beacon node with the light client API.
  consensusRpc?: string
  // Added by the user, so the user can remove it.
  custom?: boolean
  // The block explorers, as https URLs. Not set: the built-in host for
  // the chain id, if any. Empty: no such explorer for this chain.
  etherscan?: string
  blockscout?: string
  // Set only if the API of the Blockscout instance is on another host.
  blockscoutApi?: string
}

export const EXPLORER_FIELDS = ['etherscan', 'blockscout', 'blockscoutApi'] as const

const explorers = (id: number) => ({
  etherscan: EXPLORER_HOSTS[id].etherscan,
  blockscout: EXPLORER_HOSTS[id].blockscout,
})

// Helios mode supports only the Ethereum chains (Helios 0.12.1):
// - Linea: Helios removes its support in 0.12.1. Linea blocks do not carry
//   the sequencer signature that Helios checks, and the sync stops.
//   https://github.com/a16z/helios/pull/833
//   https://github.com/a16z/helios/pull/878
// - OP Stack: the Helios server gets no blocks on the mainnet chains, so
//   the default servers do not answer.
//   https://github.com/a16z/helios/pull/801
//
// The execution endpoint of a Helios chain must answer eth_getProof for
// blocks a few behind its head, because Helios asks at its own head, which
// lags the node. Publicnode serves proofs for the newest block only, so it
// is not used here. The endpoint must also answer a review without a key:
// the page sends 20 to 50 requests, and Helios sends its own.
//
// Checked on 2026-12-07 with the requests that Helios sends (blocks, block
// receipts, proofs and code by block hash 10 and 64 blocks behind the head,
// access lists, transactions, receipts, logs), and with two rounds of 150
// requests in 60 seconds:
// - Mainnet: eth.drpc.org answers about 3 requests without a key. Then it
//   refuses each request for some tens of seconds (error code 15).
//   BlockRazor answers each kind of request, and 600 of 600 in four rounds.
//   bloXroute (eth.rpc.blxrbdn.com) is faster but has no eth_getLogs.
//   MEV Blocker answers HTTP 429 in the rounds.
// - Sepolia: the Tenderly gateway answers HTTP 429 to the first request.
//   The node of ethpandaops answers each kind of request, and 297 of 300.
//   The 3 are rate limit errors (-32005), which Helios asks again.
// - Hoodi: hoodi.drpc.org answers each kind of request, and 299 of 300.
//
// Sepolia activated Glamsterdam (Gloas) on 2026-10-06. Checked on
// 2026-11-02, see issue #35:
// - publicnode runs Lighthouse 8.3.1, which makes no light-client data for
//   Gloas blocks. It answers 404 to every bootstrap.
// - Lodestar serves the Gloas data, but changes the finality update once
//   per epoch only, as the spec says. Helios 0.12.1 takes its head from the
//   finality update alone, so the head falls up to 6 minutes behind.
// - Nimbus serves the Gloas data and changes the finality update every
//   slot, so the head of Helios stays recent. This node is a test node of
//   the Nimbus team, over HTTP only. Helios checks all the data that it
//   sends, so the node cannot forge the chain.
export const DEFAULT_CHAINS: ChainConfig[] = [
  {
    id: 1,
    name: 'Ethereum Mainnet',
    mode: 'helios',
    executionRpc: 'https://eth.blockrazor.xyz',
    consensusRpc: 'https://ethereum-beacon-api.publicnode.com',
    ...explorers(1),
  },
  {
    id: 11155111,
    name: 'Sepolia',
    mode: 'helios',
    executionRpc: 'https://rpc.sepolia.ethpandaops.io',
    consensusRpc: 'http://unstable.sepolia.beacon-api.nimbus.team',
    ...explorers(11155111),
  },
  {
    id: 560048,
    name: 'Hoodi',
    mode: 'helios',
    executionRpc: 'https://hoodi.drpc.org',
    consensusRpc: 'https://ethereum-hoodi-beacon-api.publicnode.com',
    ...explorers(560048),
  },
  { id: 42161, name: 'Arbitrum One', mode: 'rpc', executionRpc: 'https://arb1.arbitrum.io/rpc', ...explorers(42161) },
]

export function isHttpsUrl(value: string): boolean {
  if (!/^https:\/\/\S+$/.test(value)) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

// An explorer field is empty or an https URL.
export const isExplorerField = (value: string) => value === '' || isHttpsUrl(value)

function isChainConfig(value: unknown): value is ChainConfig {
  const chain = value as Partial<ChainConfig> | null
  return (
    typeof chain?.id === 'number' &&
    typeof chain.name === 'string' &&
    (chain.mode === 'helios' || chain.mode === 'rpc') &&
    typeof chain.executionRpc === 'string'
  )
}

// The chain with its explorer fields checked: a bad value is dropped,
// not the chain.
function withValidExplorers(chain: ChainConfig): ChainConfig {
  const result = { ...chain }
  for (const field of EXPLORER_FIELDS) {
    const value: unknown = result[field]
    if (value !== undefined && (typeof value !== 'string' || !isExplorerField(value))) delete result[field]
  }
  return result
}

// Endpoints that were a default once, by chain id. The app saves the whole
// list, so a saved chain can hold one that the user never chose.
const RETIRED_EXECUTION_RPCS: Record<number, string[]> = {
  1: ['https://eth.drpc.org'],
  11155111: ['https://sepolia.gateway.tenderly.co'],
}
const RETIRED_CONSENSUS_RPCS: Record<number, string[]> = {
  11155111: ['https://ethereum-sepolia-beacon-api.publicnode.com'],
}

// The built-in chains with the saved edits, then the chains that the user
// added. A built-in chain of a newer version shows up with its defaults,
// a field that an older save does not have gets its default, and a retired
// default endpoint changes to the current one.
export function loadChains(stored: string | null): ChainConfig[] {
  let saved: ChainConfig[] = []
  try {
    const parsed: unknown = JSON.parse(stored ?? 'null')
    if (Array.isArray(parsed)) saved = parsed.filter(isChainConfig).map(withValidExplorers)
  } catch {
    // Use the defaults.
  }
  const builtIn = DEFAULT_CHAINS.map((chain) => {
    const edit = saved.find((other) => other.id === chain.id && !other.custom)
    if (!edit) return chain
    const merged = { ...edit }
    if (RETIRED_EXECUTION_RPCS[chain.id]?.includes(merged.executionRpc)) {
      merged.executionRpc = chain.executionRpc
    }
    if (RETIRED_CONSENSUS_RPCS[chain.id]?.includes(merged.consensusRpc ?? '')) {
      merged.consensusRpc = chain.consensusRpc
    }
    for (const field of EXPLORER_FIELDS) {
      if (merged[field] === undefined && chain[field] !== undefined) merged[field] = chain[field]
    }
    return merged
  })
  const custom = saved.filter((chain) => chain.custom && !DEFAULT_CHAINS.some((other) => other.id === chain.id))
  return [...builtIn, ...custom]
}

// The built-in settings of a chain, or undefined for a chain of the user.
export function builtInChain(chain: ChainConfig): ChainConfig | undefined {
  if (chain.custom) return undefined
  return DEFAULT_CHAINS.find((other) => other.id === chain.id)
}

export type ResettableField = 'executionRpc' | 'consensusRpc' | (typeof EXPLORER_FIELDS)[number]

// True if the field differs from the built-in setting. A field that is not
// set means the built-in setting. A chain of the user gives false.
export function differsFromBuiltIn(chain: ChainConfig, field: ResettableField): boolean {
  const builtIn = builtInChain(chain)
  if (!builtIn) return false
  return (chain[field] ?? builtIn[field] ?? '') !== (builtIn[field] ?? '')
}

// The chain with the field set back to the built-in setting.
export function resetField(chain: ChainConfig, field: ResettableField): ChainConfig {
  const builtIn = builtInChain(chain)
  if (!builtIn) return chain
  const result = { ...chain }
  if (builtIn[field] === undefined) delete result[field]
  else result[field] = builtIn[field]
  return result
}
