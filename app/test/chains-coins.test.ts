import assert from 'node:assert/strict'
import { test } from 'node:test'

import { coinFor, coinOfEntry, MAX_COIN_NAME, OVERRIDES, sameName, type Listed } from '../tools/chains/coins.ts'

const ETHER = { name: 'Ether', symbol: 'ETH', decimals: 18 }
const listed = (...entries: Listed[]) => new Map(entries.map((entry) => [entry.chainId, entry]))

test('coinOfEntry: the name, the symbol and the decimals of a list entry', () => {
  assert.deepEqual(coinOfEntry(ETHER), ETHER)
  assert.deepEqual(coinOfEntry({ name: 'Bridged USDC', symbol: 'USDC.e', decimals: 6 }), {
    name: 'Bridged USDC',
    symbol: 'USDC.e',
    decimals: 6,
  })
  // A name with no letters that the page can show gives the symbol.
  assert.equal(coinOfEntry({ symbol: 'POL', decimals: 18 })?.name, 'POL')
  assert.equal(coinOfEntry({ name: '‮\n', symbol: 'POL', decimals: 18 })?.name, 'POL')
  // A name is one line of plain letters, with a limit.
  assert.equal(coinOfEntry({ name: ' Ether\n‮(real)  coin ', symbol: 'ETH', decimals: 18 })?.name, 'Ether(real) coin')
  assert.equal(coinOfEntry({ name: 'x'.repeat(99), symbol: 'X', decimals: 18 })?.name.length, MAX_COIN_NAME)
})

test('coinOfEntry: null for an entry that the page must not show', () => {
  assert.equal(coinOfEntry(undefined), null)
  assert.equal(coinOfEntry(null), null)
  assert.equal(coinOfEntry('ETH'), null)
  assert.equal(coinOfEntry({ name: 'Ether', decimals: 18 }), null)
  assert.equal(coinOfEntry({ name: 'Ether', symbol: 'E T H', decimals: 18 }), null)
  assert.equal(coinOfEntry({ name: 'Ether', symbol: '<b>', decimals: 18 }), null)
  assert.equal(coinOfEntry({ name: 'Ether', symbol: 'x'.repeat(13), decimals: 18 }), null)
  for (const decimals of ['18', 1.5, -1, 37, NaN, undefined]) {
    assert.equal(coinOfEntry({ name: 'Ether', symbol: 'ETH', decimals }), null)
  }
})

test('sameName: two names of one network share a word, or one holds the other', () => {
  assert.ok(sameName('Ethereum Mainnet', 'Ethereum Mainnet'))
  assert.ok(sameName('OP Mainnet', 'OP Mainnet'))
  assert.ok(sameName('Arbitrum One', 'Arbitrum One Mainnet'))
  assert.ok(sameName('BNB Smart Chain Mainnet', 'BNB Smart Chain'))
  assert.ok(sameName('ZkSync Era Mainnet', 'zkSync Mainnet'))
  assert.ok(sameName('X Layer Mainnet', 'XLayer'))
  // A word that says nothing about the network does not count.
  assert.ok(!sameName('HyperEVM Mainnet', 'Wanchain Testnet'))
  assert.ok(!sameName('Astar Shibuya', 'Japan Open Chain Mainnet'))
  assert.ok(!sameName('Alchemy Sepolia', 'CHEESE Blockchain'))
  assert.ok(!sameName('Cross Mainnet', 'ONE Chain Mainnet'))
  assert.ok(!sameName('Mainnet', 'Testnet'))
})

test('coinFor: the coin of the list for a chain with the same name', () => {
  const list = listed({ chainId: 10, name: 'OP Mainnet', nativeCurrency: ETHER })
  assert.deepEqual(coinFor(10, 'OP Mainnet', list, {}, new Set()), { coin: ETHER, problem: null })
  // No entry, or an entry with no good coin: no coin, and nothing to check.
  assert.deepEqual(coinFor(11, 'Other', list, {}, new Set()), { coin: null, problem: null })
  const bad = listed({ chainId: 10, name: 'OP Mainnet', nativeCurrency: { symbol: 'E T H', decimals: 18 } })
  assert.deepEqual(coinFor(10, 'OP Mainnet', bad, {}, new Set()), { coin: null, problem: null })
})

test('coinFor: a chain id of another network is a problem until a person checks it', () => {
  const wan = { name: 'Wancoin', symbol: 'WAN', decimals: 18 }
  const list = listed({ chainId: 999, name: 'Wanchain Testnet', nativeCurrency: wan })
  assert.deepEqual(coinFor(999, 'HyperEVM Mainnet', list, {}, new Set()), {
    coin: null,
    problem: '999 · Sourcify names "HyperEVM Mainnet", the list names "Wanchain Testnet" (WAN)',
  })
  // A person says that the two names are one network.
  assert.deepEqual(coinFor(999, 'HyperEVM Mainnet', list, {}, new Set([999])), { coin: wan, problem: null })
  // A person gives the coin, or says that no source is good enough.
  const hype = { name: 'HYPE', symbol: 'HYPE', decimals: 18 }
  assert.deepEqual(coinFor(999, 'HyperEVM Mainnet', list, { 999: hype }, new Set()), { coin: hype, problem: null })
  assert.deepEqual(coinFor(999, 'HyperEVM Mainnet', list, { 999: null }, new Set()), { coin: null, problem: null })
  // The correction also gives a coin to a chain that the list does not have.
  assert.deepEqual(coinFor(2910, 'Morph Hoodi', list, { 2910: ETHER }, new Set()), { coin: ETHER, problem: null })
})

test('coinFor: decimals other than 18 are a problem until a person checks them', () => {
  const trx = { name: 'Tron', symbol: 'TRX', decimals: 6 }
  const list = listed({ chainId: 728126428, name: 'Tron Mainnet', nativeCurrency: trx })
  assert.deepEqual(coinFor(728126428, 'Tron Mainnet', list, {}, new Set()), {
    coin: null,
    problem: '728126428 · "Tron Mainnet" has 6 decimals in the list (TRX)',
  })
  assert.deepEqual(coinFor(728126428, 'Tron Mainnet', list, { 728126428: trx }, new Set()), {
    coin: trx,
    problem: null,
  })
})

test('OVERRIDES: each correction has the form of a coin of the list', () => {
  for (const coin of Object.values(OVERRIDES)) {
    if (coin !== null) assert.deepEqual(coinOfEntry(coin), coin)
  }
  // The Tron RPC counts in sun.
  assert.equal(OVERRIDES[728126428]?.decimals, 6)
})
