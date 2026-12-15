import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getAddress } from 'ethers'
import { NATIVE, type Prices } from '../src/context/prices.ts'
import type { AssetChange, Effects, Permission } from '../src/gates/effects.ts'
import type { Hex } from '../src/messages.ts'
import {
  allowancesOf,
  cents,
  changesOf,
  iconOf,
  nativeToken,
  pricedTokens,
  tokenState,
  tokenView,
  totalOf,
  totalText,
  type ChangeView,
  type TokenSources,
} from '../src/review/simulation.ts'
import { dollarText } from '../src/review/words.ts'

const YOU: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const USDC: Hex = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const MUTE: Hex = '0x1000000000000000000000000000000000000001'
const APES: Hex = '0x2000000000000000000000000000000000000002'
const SPENDER: Hex = '0x4000000000000000000000000000000000000004'
const MAX = (1n << 256n) - 1n
const ETH = 10n ** 18n
const ICONS = 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains'

const SOURCES: TokenSources = { chainId: 1, listed: new Map<Hex, string[]>([[USDC, ['Uniswap Labs Default']]]) }

// MUTE answers no call: it has no symbol, no name and no decimals.
const tokens: Effects['tokens'] = {
  [USDC]: { symbol: 'USDC', name: 'USD Coin', decimals: 6 },
  [MUTE]: { symbol: null, name: null, decimals: null },
  [APES]: { symbol: 'BAYC', name: 'BoredApeYachtClub', decimals: null },
}

const effects = (assets: AssetChange[], permissions: Permission[] = []): Effects => ({
  you: YOU,
  assets,
  permissions,
  tokens,
  warnings: [],
  unchecked: 0,
  probes: 0,
})

const usdc = tokenView(USDC, tokens[USDC], false, SOURCES)
const apes = tokenView(APES, tokens[APES], true, SOURCES)

test('tokenState: the native coin, an NFT, a token on a list, and a token on no list', () => {
  assert.equal(tokenState(nativeToken(1)), 'native')
  assert.equal(tokenState(apes), 'none')
  assert.equal(tokenState(usdc), 'listed')
  assert.equal(tokenState(tokenView(MUTE, tokens[MUTE], false, SOURCES)), 'unlisted')
})

test('iconOf: the icon of a token, null for a chain with no folder', () => {
  assert.equal(iconOf(8453, USDC), `${ICONS}/base/assets/${getAddress(USDC)}/logo.png`)
  assert.equal(iconOf(11155111, USDC), null)
})

test('nativeToken: the coin of the chain, with the logo of Ethereum for ether', () => {
  assert.deepEqual(
    [1, 8453, 137, 56].map((id) => [nativeToken(id).symbol, nativeToken(id).name, nativeToken(id).icon]),
    [
      ['ETH', 'Ether', 'chains/1.png'],
      ['ETH', 'Ether', 'chains/1.png'],
      ['POL', 'POL', 'chains/137.png'],
      ['BNB', 'BNB Chain Native Token', 'chains/56.png'],
    ],
  )
  // A chain with no known coin has a neutral word, and no address.
  assert.deepEqual(nativeToken(999_999_999_999), {
    symbol: 'native coin',
    name: 'Native coin',
    address: null,
    lists: [],
    nft: false,
    icon: null,
  })
})

test('changesOf: the native coin counts with the decimals of its chain', () => {
  // The Tron RPC counts in sun: 2,500,000 is 2.5 TRX.
  const tron: TokenSources = { chainId: 728126428, listed: new Map() }
  const run = effects([{ asset: { kind: 'native' }, delta: -2_500_000n }])
  assert.deepEqual(changesOf(run, tron, new Map([[NATIVE, 0.3]])), [
    { sign: '−', amount: '2.5', token: nativeToken(728126428), usd: 0.75 },
  ])
  assert.equal(nativeToken(728126428).symbol, 'TRX')
})

test('tokenView: the facts of the token, its lists by the address in lower case, and its icon', () => {
  assert.deepEqual(tokenView(getAddress(USDC) as Hex, tokens[USDC], false, SOURCES), {
    symbol: 'USDC',
    name: 'USD Coin',
    address: getAddress(USDC),
    lists: ['Uniswap Labs Default'],
    nft: false,
    icon: `${ICONS}/ethereum/assets/${getAddress(USDC)}/logo.png`,
  })
})

test('tokenView: a token with no answer is an unknown token, and an NFT falls back to its name', () => {
  assert.equal(tokenView(MUTE, tokens[MUTE], false, SOURCES).symbol, 'unknown token')
  assert.equal(tokenView(MUTE, undefined, false, SOURCES).symbol, 'unknown token')
  assert.equal(tokenView(APES, { ...tokens[APES], symbol: null }, true, SOURCES).symbol, 'BoredApeYachtClub')
  assert.equal(tokenView(APES, undefined, true, SOURCES).symbol, 'NFT')
})

test('tokenView: an NFT has no lists and no icon, also at a listed address', () => {
  const nft = tokenView(USDC, tokens[USDC], true, SOURCES)
  assert.deepEqual([nft.lists, nft.icon, nft.nft], [[], null, true])
})

test('changesOf: the native coin first, then the tokens, then the NFTs, each in the order of the run', () => {
  const nft = { kind: 'nft', standard: 'erc721', token: APES, id: 3941n } as const
  const run = effects([
    { asset: nft, delta: 1n },
    { asset: { kind: 'erc20', token: MUTE }, delta: 7n },
    { asset: { kind: 'erc20', token: USDC }, delta: -2_500_000n },
    { asset: { kind: 'native' }, delta: -(15n * 10n ** 17n) },
  ])
  const prices: Prices = new Map([
    [NATIVE, 2000],
    [USDC, 1],
  ])
  assert.deepEqual(changesOf(run, SOURCES, prices), [
    { sign: '−', amount: '1.5', token: nativeToken(1), usd: 3000 },
    { sign: '+', amount: '7', token: tokenView(MUTE, tokens[MUTE], false, SOURCES), usd: null },
    { sign: '−', amount: '2.5', token: usdc, usd: 2.5 },
    { sign: '+', amount: '#3941', token: apes, usd: null },
  ])
})

test('changesOf: a dollar value needs a price and the decimals of the token', () => {
  const run = effects([
    { asset: { kind: 'native' }, delta: ETH },
    { asset: { kind: 'erc20', token: USDC }, delta: 1_234_567n },
    { asset: { kind: 'erc20', token: MUTE }, delta: 7n },
  ])
  const usd = (prices: Prices | null) => changesOf(run, SOURCES, prices).map((change) => change.usd)
  assert.deepEqual(usd(null), [null, null, null])
  assert.deepEqual(usd(new Map()), [null, null, null])
  // MUTE has a price and no decimals. The value is in whole cents.
  assert.deepEqual(
    usd(
      new Map([
        [USDC, 1],
        [MUTE, 5],
      ]),
    ),
    [null, 1.23, null],
  )
})

test('changesOf: an NFT shows its id, a count before the id, or a count with no id', () => {
  const nft = { kind: 'nft', standard: 'erc1155', token: APES, id: 5n } as const
  const amounts = (assets: AssetChange[]) => changesOf(effects(assets), SOURCES, null).map((change) => change.amount)
  assert.deepEqual(
    amounts([
      { asset: nft, delta: -1n },
      { asset: nft, delta: -3n },
      { asset: { ...nft, id: null }, delta: 1n },
      { asset: { ...nft, id: null }, delta: 2n },
    ]),
    ['#5', '3 × #5', '1 NFT', '2 NFTs'],
  )
})

const permission = (change: Partial<Permission> = {}): Permission => ({
  token: USDC,
  spender: SPENDER,
  kind: 'amount',
  before: 0n,
  after: 1_000_000n,
  balance: null,
  supply: null,
  ...change,
})

test('allowancesOf: an amount, unlimited, and none for a revoke', () => {
  const run = effects([], [permission(), permission({ after: MAX }), permission({ before: MAX, after: 0n })])
  assert.deepEqual(allowancesOf(run, SOURCES), [
    { token: usdc, spender: getAddress(SPENDER), amount: '1', revoked: false },
    { token: usdc, spender: getAddress(SPENDER), amount: 'unlimited', revoked: false },
    { token: usdc, spender: getAddress(SPENDER), amount: 'none', revoked: true },
  ])
})

test('allowancesOf: an amount at or above the total supply is unlimited', () => {
  const [allowance] = allowancesOf(effects([], [permission({ after: 500n, supply: 500n })]), SOURCES)
  assert.equal(allowance.amount, 'unlimited')
})

test('allowancesOf: all NFTs of a collection, one NFT, and their revokes', () => {
  const run = effects(
    [],
    [
      permission({ token: APES, kind: 'all', after: 1n }),
      permission({ token: APES, kind: 'all', before: 1n, after: 0n }),
      permission({ token: APES, kind: 'one', after: 1n, id: 7n }),
      permission({ token: APES, kind: 'one', before: 1n, after: 0n, id: 7n }),
    ],
  )
  const allowances = allowancesOf(run, SOURCES)
  assert.deepEqual(
    allowances.map(({ amount, revoked }) => [amount, revoked]),
    [
      ['all', false],
      ['none', true],
      ['#7', false],
      ['#7', true],
    ],
  )
  assert.deepEqual(allowances[0].token, apes)
})

const row = (usd: number | null): ChangeView => ({ sign: '+', amount: '1', token: usdc, usd })

test('totalOf: the sum of the priced rows, and the count of the rows with no price', () => {
  assert.deepEqual(totalOf([row(10), row(null), row(2.5), row(null)]), { usd: 12.5, unpriced: 2 })
  assert.deepEqual(totalOf([]), { usd: 0, unpriced: 0 })
})

test('totalText: the sum, the sum with a note for a row with no price, unknown with no price at all', () => {
  assert.equal(totalText([row(10), row(2)], dollarText), '≈ $12.00')
  assert.equal(totalText([row(10), row(null), row(2)], dollarText), '≈ $12.00 + no price')
  assert.equal(totalText([row(null), row(null)], dollarText), 'unknown')
  assert.equal(totalText([], dollarText), '≈ $0.00')
})

test('pricedTokens: the native coin and each ERC-20 token of the run, not the NFTs', () => {
  const run = effects([
    { asset: { kind: 'nft', standard: 'erc721', token: APES, id: 1n }, delta: 1n },
    { asset: { kind: 'erc20', token: USDC }, delta: 1n },
    { asset: { kind: 'native' }, delta: 1n },
  ])
  assert.deepEqual(pricedTokens(run), [NATIVE, USDC])
  assert.deepEqual(pricedTokens(null), [NATIVE])
})

test('cents: a dollar value with two digits after the point', () => {
  assert.equal(cents(12.3456), 12.35)
  assert.equal(cents(3000), 3000)
})
