// The native coin of each chain of the app, for `pull.mjs`. The coin comes from the chain list of
// ethereum-lists/chains, and a table that a person keeps corrects it. The list has one entry for
// each chain id. Two networks can use the same id, so an entry can be the one of another network:
// chain 999 is "Wanchain Testnet" there, and HyperEVM for Sourcify. The script joins the two by the
// id, so it also compares the names, and it stops at each difference that no person checked.
import type { Coin } from '../../src/rpc/catalog.ts'

// A chain of the list of ethereum-lists, with the fields that the script reads.
export type Listed = { chainId: number; name: string; nativeCurrency?: unknown }

// The coin that a person checked, for a chain where the list is wrong or has no entry. Null: the
// sources do not agree, so the app names no coin. Each line says why, and what gave the answer.
export const OVERRIDES: Record<number, Coin | null> = {
  // The id is "Japan Open Chain Mainnet" (JOC) in the list. Sourcify names "Astar Shibuya" (SBY)
  // and asks its explorer, but the RPCs of its chain file are the ones of Japan Open Chain.
  81: null,
  // The id is "Wanchain Testnet" (WAN) in the list. HYPE: viem, chainlist.org, Blockscout.
  999: { name: 'HYPE', symbol: 'HYPE', decimals: 18 },
  // Not in the list. Morph is a rollup that pays gas in ether: chainlist.org.
  2910: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  // Not in the list. chainlist.org.
  57057: { name: 'Testnet Syscoin', symbol: 'TSYS', decimals: 18 },
  // The id is "CHEESE Blockchain" (CHEESE) in the list. Sourcify names "Alchemy Sepolia" (ETH) and
  // asks its explorer, but the RPCs of its chain file are the ones of CHEESE.
  69420: null,
  // The network changed its name from ONE Chain to Cross. CROSS: the config of its own explorer.
  612044: { name: 'CROSS', symbol: 'CROSS', decimals: 18 },
  612055: { name: 'CROSS', symbol: 'CROSS', decimals: 18 },
  // Not in the list. chainlist.org.
  688689: { name: 'PHRS', symbol: 'PHRS', decimals: 18 },
  // The Tron RPC counts in sun, with 6 decimals: `eth_getBalance` gives the same number as the
  // balance in sun of the Tron API, on each of the three networks (2026-12-15).
  728126428: { name: 'Tron', symbol: 'TRX', decimals: 6 },
  2494104990: { name: 'Tron', symbol: 'TRX', decimals: 6 },
  3448148188: { name: 'Tron', symbol: 'TRX', decimals: 6 },
}

// The chains whose two names differ and are the same network: a person compared them.
export const SAME_NETWORK = new Set([
  // Bitkub Chain, "KUB Mainnet" and "KUB Testnet" in the list.
  96, 25925,
  // HashKey Chain, "HSKChain" in the list.
  177,
  // BXN, "BlackFort Exchange Network" in the list.
  488, 4888,
  // The test network of Telcoin, "Adiri" in the list.
  2017,
  // Creditcoin, "CTC Chain" in the list.
  102030, 102031, 102032,
])

export const MAX_COIN_NAME = 40

// The coin of a list entry. Null: the entry has no coin, or a field has a form that the page must
// not show. A symbol is plain letters, digits, a dot or a dollar sign.
export function coinOfEntry(value: unknown): Coin | null {
  const coin = value as { name?: unknown; symbol?: unknown; decimals?: unknown } | null
  if (typeof coin !== 'object' || coin === null) return null
  const { name, symbol, decimals } = coin
  if (typeof symbol !== 'string' || !/^[A-Za-z0-9.$]{1,12}$/.test(symbol)) return null
  if (typeof decimals !== 'number' || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) return null
  const plain =
    typeof name === 'string'
      ? name
          .replace(/[^\x20-\x7e]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
      : ''
  return { name: plain.slice(0, MAX_COIN_NAME) || symbol, symbol, decimals }
}

// Words that say nothing about which network a name means.
const GENERIC = new Set([
  'mainnet',
  'testnet',
  'devnet',
  'network',
  'chain',
  'the',
  'smart',
  'evm',
  'one',
  'alpha',
  'beta',
  'layer',
  'protocol',
  'hub',
  'sepolia',
  'hoodi',
  'holesky',
  'goerli',
])

const wordsOf = (name: string): string[] =>
  name
    .toLowerCase()
    .replace(/([a-z])([0-9])/g, '$1 $2')
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 2 && !GENERIC.has(word))

const joined = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')

// True if two names can mean the same network: they share a word, or one holds the other.
export function sameName(a: string, b: string): boolean {
  const words = new Set(wordsOf(a))
  if (wordsOf(b).some((word) => words.has(word))) return true
  const [x, y] = [joined(a), joined(b)]
  return x !== '' && y !== '' && (x.includes(y) || y.includes(x))
}

// The coin of one chain of Sourcify, and a problem that a person must look at. A chain with a
// problem gets no coin.
export function coinFor(
  id: number,
  name: string,
  listed: Map<number, Listed>,
  overrides: Record<number, Coin | null> = OVERRIDES,
  same: Set<number> = SAME_NETWORK,
): { coin: Coin | null; problem: string | null } {
  if (Object.hasOwn(overrides, id)) return { coin: overrides[id], problem: null }
  const entry = listed.get(id)
  if (!entry) return { coin: null, problem: null }
  const coin = coinOfEntry(entry.nativeCurrency)
  if (!coin) return { coin: null, problem: null }
  if (!same.has(id) && !sameName(name, entry.name)) {
    return { coin: null, problem: `${id} · Sourcify names "${name}", the list names "${entry.name}" (${coin.symbol})` }
  }
  // An amount with a wrong count of decimals is wrong by a large factor.
  if (coin.decimals !== 18) {
    return { coin: null, problem: `${id} · "${name}" has ${coin.decimals} decimals in the list (${coin.symbol})` }
  }
  return { coin, problem: null }
}
