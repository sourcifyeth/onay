// What the "Simulation Results" section shows: the balance changes of the
// account as two columns, and the allowances. Built from the effects of
// the run, the token lists and the prices. This module has no browser or
// Tauri calls, so the tests run it as it is.

import { dollars, NATIVE, type Prices } from '../context/prices.ts'
import type { AssetChange, Effects, Permission, TokenFacts } from '../gates/effects.ts'
import type { Hex } from '../messages.ts'
import { isUnlimited } from '../simulationCard.ts'
import { amountText, checksum } from './words.ts'
import { coinIconOf, coinOf } from '../rpc/catalog.ts'

// What the page knows about one token.
export type TokenView = {
  symbol: string
  // The name that the token contract gives, or the name of the native coin
  // in the chain list of the app.
  name: string | null
  // Null for the native coin.
  address: string | null
  // The token lists of the user that hold the token.
  lists: string[]
  nft: boolean
  icon: string | null
}

// 'native' is the coin of the network. An NFT has no state: token lists
// hold only fungible tokens.
export type TokenState = 'native' | 'none' | 'listed' | 'unlisted'

export const tokenState = (token: TokenView): TokenState =>
  token.address === null ? 'native' : token.nft ? 'none' : token.lists.length > 0 ? 'listed' : 'unlisted'

export type ChangeView = {
  sign: '−' | '+'
  // The amount, or the id of an NFT: "#3941".
  amount: string
  token: TokenView
  // In US dollars. Null if no price is known.
  usd: number | null
}

export type AllowanceView = {
  token: TokenView
  spender: string
  // 'unlimited', 'all', 'none', an amount, or the id of one NFT.
  amount: string
  revoked: boolean
}

// The token icons of Trust Wallet, by the folder of each chain.
const ICONS = 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains'
const ICON_FOLDERS: Record<number, string> = {
  1: 'ethereum',
  10: 'optimism',
  56: 'smartchain',
  100: 'xdai',
  137: 'polygon',
  146: 'sonic',
  204: 'opbnb',
  250: 'fantom',
  324: 'zksync',
  1101: 'polygonzkevm',
  5000: 'mantle',
  8453: 'base',
  42161: 'arbitrum',
  42220: 'celo',
  43114: 'avalanchec',
  59144: 'linea',
  81457: 'blast',
  534352: 'scroll',
}

// The icon of a token. Null for a chain with no folder.
export function iconOf(chainId: number, token: string): string | null {
  const folder = ICON_FOLDERS[chainId]
  return folder ? `${ICONS}/${folder}/assets/${checksum(token)}/logo.png` : null
}

export type TokenSources = {
  chainId: number
  // The token lists that hold each token, by its address in lower case.
  listed: Map<Hex, string[]>
}

export function nativeToken(chainId: number): TokenView {
  const { symbol, name } = coinOf(chainId)
  return { symbol, name, address: null, lists: [], nft: false, icon: coinIconOf(chainId) }
}

export function tokenView(
  token: Hex,
  facts: TokenFacts | undefined,
  nft: boolean,
  { chainId, listed }: TokenSources,
): TokenView {
  return {
    symbol: facts?.symbol ?? (nft ? (facts?.name ?? 'NFT') : 'unknown token'),
    name: facts?.name ?? null,
    address: checksum(token),
    lists: nft ? [] : (listed.get(token.toLowerCase() as Hex) ?? []),
    nft,
    icon: nft ? null : iconOf(chainId, token),
  }
}

// A dollar value in whole cents.
export const cents = (value: number) => Number(value.toFixed(2))

const abs = (value: bigint) => (value < 0n ? -value : value)

function changeOf(change: AssetChange, effects: Effects, sources: TokenSources, prices: Prices | null): ChangeView {
  const sign = change.delta < 0n ? '−' : '+'
  const size = abs(change.delta)
  const { asset } = change
  if (asset.kind === 'native') {
    const price = prices?.get(NATIVE)
    const { decimals } = coinOf(sources.chainId)
    return {
      sign,
      amount: amountText(size, decimals),
      token: nativeToken(sources.chainId),
      usd: price === undefined ? null : cents(dollars(size, decimals, price)),
    }
  }
  const facts = effects.tokens[asset.token]
  if (asset.kind === 'nft') {
    const id = asset.id === null ? `${size} ${size === 1n ? 'NFT' : 'NFTs'}` : `#${asset.id}`
    return {
      sign,
      amount: size === 1n || asset.id === null ? id : `${size} × ${id}`,
      token: tokenView(asset.token, facts, true, sources),
      usd: null,
    }
  }
  const decimals = facts?.decimals ?? null
  const price = prices?.get(asset.token.toLowerCase() as Hex)
  return {
    sign,
    amount: amountText(size, decimals ?? 0),
    token: tokenView(asset.token, facts, false, sources),
    usd: price === undefined || decimals === null ? null : cents(dollars(size, decimals, price)),
  }
}

// The balance changes: the native coin first, then the tokens, then the
// NFTs, each group in the order of the run.
export function changesOf(effects: Effects, sources: TokenSources, prices: Prices | null): ChangeView[] {
  const rank = (change: AssetChange) => (change.asset.kind === 'native' ? 0 : change.asset.kind === 'erc20' ? 1 : 2)
  return effects.assets
    .map((change, index) => ({ change, index }))
    .sort((a, b) => rank(a.change) - rank(b.change) || a.index - b.index)
    .map(({ change }) => changeOf(change, effects, sources, prices))
}

function allowanceAmount(permission: Permission, facts: TokenFacts | undefined): string {
  if (permission.kind === 'all') return permission.after === 0n ? 'none' : 'all'
  if (permission.kind === 'one') return `#${permission.id}`
  if (permission.after === 0n) return 'none'
  if (isUnlimited(permission)) return 'unlimited'
  return amountText(permission.after, facts?.decimals ?? 0)
}

// The allowances that the run sets or removes.
export function allowancesOf(effects: Effects, sources: TokenSources): AllowanceView[] {
  return effects.permissions.map((permission) => {
    const facts = effects.tokens[permission.token]
    return {
      token: tokenView(permission.token, facts, permission.kind !== 'amount', sources),
      spender: checksum(permission.spender),
      amount: allowanceAmount(permission, facts),
      revoked: permission.after === 0n,
    }
  })
}

// The sum of one column in US dollars, and how many of its rows have no
// price.
export function totalOf(rows: ChangeView[]): { usd: number; unpriced: number } {
  let usd = 0
  let unpriced = 0
  for (const row of rows) {
    if (row.usd === null) unpriced++
    else usd += row.usd
  }
  return { usd, unpriced }
}

// The text of the total: "≈ $12.00", "≈ $12.00 + no price", "unknown".
export function totalText(rows: ChangeView[], dollar: (value: number) => string): string {
  const { usd, unpriced } = totalOf(rows)
  if (rows.length > 0 && unpriced > 0) return unpriced < rows.length ? `≈ ${dollar(usd)} + no price` : 'unknown'
  return `≈ ${dollar(usd)}`
}

// The tokens that need a price.
export function pricedTokens(effects: Effects | null): Hex[] {
  const tokens: Hex[] = [NATIVE]
  for (const { asset } of effects?.assets ?? []) if (asset.kind === 'erc20') tokens.push(asset.token)
  return tokens
}
