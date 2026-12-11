// The chains that the app knows: the list of Sourcify, on which the app can
// check the source code of a contract, and the endpoints that the app
// starts with. The list is a claim of Sourcify, and the symbol of a native
// coin is a claim of the chain list of ethereum-lists/chains. This module
// has no browser or Tauri calls, so the tests run it.

import { CATALOG_DATA } from './catalogData.ts'

export type CatalogChain = {
  id: number
  name: string
  // The symbol of the native coin, such as POL. Null: not known.
  coin: string | null
  // Etherscan has the chain.
  etherscan: boolean
  // The Blockscout instance of the chain, if any.
  blockscout: string | null
  // The PRO API gateway of Blockscout has the chain.
  pro: boolean
  // The name of the chain in a dRPC endpoint.
  drpc: string | null
  // A QuickNode endpoint of the chain, from the end of the endpoint name
  // on, with `<token>` in the place of the token.
  quicknode: string | null
  // An endpoint that needs no key, if the chain file has one.
  open: string | null
}

// The chains that Helios proves on this machine, with the consensus
// endpoint that the app starts with. Helios mode supports only the
// Ethereum chains (Helios 0.12.1):
// - Linea: Helios removes its support in 0.12.1. Linea blocks do not carry
//   the sequencer signature that Helios checks, and the sync stops.
//   https://github.com/a16z/helios/pull/833
//   https://github.com/a16z/helios/pull/878
// - OP Stack: the Helios server gets no blocks on the mainnet chains, so
//   the default servers do not answer.
//   https://github.com/a16z/helios/pull/801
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
export const HELIOS_CONSENSUS: Record<number, string> = {
  1: 'https://ethereum-beacon-api.publicnode.com',
  11155111: 'http://unstable.sepolia.beacon-api.nimbus.team',
  560048: 'https://ethereum-hoodi-beacon-api.publicnode.com',
}

export const isHeliosChain = (id: number) => Object.hasOwn(HELIOS_CONSENSUS, id)

// The free endpoints that the app starts with. They come before the open
// endpoint of the chain file.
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
export const FREE_RPCS: Record<number, string> = {
  1: 'https://eth.blockrazor.xyz',
  11155111: 'https://rpc.sepolia.ethpandaops.io',
  560048: 'https://hoodi.drpc.org',
  42161: 'https://arb1.arbitrum.io/rpc',
}

// The chains that Helios proves come first, then the others by chain id.
export const CATALOG: CatalogChain[] = [...CATALOG_DATA].sort(
  (a, b) => Number(isHeliosChain(b.id)) - Number(isHeliosChain(a.id)) || a.id - b.id,
)

const byId = new Map(CATALOG.map((chain) => [chain.id, chain]))

export const catalogChain = (id: number): CatalogChain | undefined => byId.get(id)

// How the page names the native coin of a chain that has no known symbol.
export const UNKNOWN_COIN = 'native coin'

// The native coin of a chain as the Clear Signing library takes it.
// Null: no known symbol, so the library shows its amounts raw.
export function nativeCurrencyOf(id: number): { name: string; symbol: string; decimals: number } | null {
  const coin = byId.get(id)?.coin
  return coin ? { name: coin === 'ETH' ? 'Ether' : coin, symbol: coin, decimals: 18 } : null
}

// The chains with a logo in `public/chains/`, from the icon set of Trust
// Wallet. The app ships the files, so a logo needs no request.
const CHAIN_ICONS = new Set([
  1, 10, 25, 56, 100, 137, 143, 146, 204, 250, 324, 999, 1088, 1101, 1329, 5000, 8453, 9745, 42161, 42220, 43114, 59144,
  81457, 534352, 1313161554,
])
// A test network of Ethereum has the logo of Ethereum.
const ICON_OF: Record<number, number> = { 11155111: 1, 560048: 1, 17000: 1 }

// The path of the logo of a chain. Null: the app has none.
export function chainIconOf(id: number | null): string | null {
  if (id === null) return null
  const icon = ICON_OF[id] ?? id
  return CHAIN_ICONS.has(icon) ? `chains/${icon}.png` : null
}

// The logo of the native coin: ether has the logo of Ethereum on each
// chain, and another coin has the logo of its chain.
export const coinIconOf = (id: number): string | null => chainIconOf(coinOf(id) === 'ETH' ? 1 : id)

// The symbol of the native coin of a chain. It has 18 decimals.
export const coinOf = (id: number | null): string => (id === null ? undefined : byId.get(id)?.coin) ?? UNKNOWN_COIN

// The free endpoint of a chain, if any: the one of the app, else the open
// one of the chain file.
export const freeRpcOf = (chain: Pick<CatalogChain, 'id' | 'open'>): string | null => FREE_RPCS[chain.id] ?? chain.open
