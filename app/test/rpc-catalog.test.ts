import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'

import { CATALOG, chainIconOf, coinIconOf, coinOf, nativeCurrencyOf, UNKNOWN_COIN } from '../src/rpc/catalog.ts'

test('coinOf: the native coin of each chain, and a neutral word for a chain with none', () => {
  assert.deepEqual([1, 10, 56, 100, 137, 8453, 42161, 43114].map(coinOf), [
    'ETH',
    'ETH',
    'BNB',
    'XDAI',
    'POL',
    'ETH',
    'ETH',
    'AVAX',
  ])
  assert.equal(coinOf(999_999_999_999), UNKNOWN_COIN)
  assert.equal(coinOf(null), UNKNOWN_COIN)
  // A symbol is short and has no space, so it fits in a line of the page.
  for (const chain of CATALOG) assert.match(chain.coin ?? 'ETH', /^[A-Za-z0-9.$]{1,12}$/)
})

test('nativeCurrencyOf: what the Clear Signing library takes, null with no known coin', () => {
  assert.deepEqual(nativeCurrencyOf(8453), { name: 'Ether', symbol: 'ETH', decimals: 18 })
  assert.deepEqual(nativeCurrencyOf(137), { name: 'POL', symbol: 'POL', decimals: 18 })
  assert.equal(nativeCurrencyOf(999_999_999_999), null)
})

test('chainIconOf: each logo of the table is a file of the app, and each file is in the table', () => {
  const files = readdirSync(new URL('../public/chains/', import.meta.url)).sort()
  const known = CATALOG.map((chain) => chainIconOf(chain.id)).filter((icon) => icon !== null)
  for (const icon of known) assert.ok(files.includes(icon.slice('chains/'.length)), icon)
  // A file for a chain that the app does not have is of no use.
  for (const file of files) assert.ok(known.includes(`chains/${file}`), file)
  assert.equal(chainIconOf(8453), 'chains/8453.png')
  // A test network of Ethereum has the logo of Ethereum.
  assert.equal(chainIconOf(11155111), 'chains/1.png')
  assert.equal(chainIconOf(999_999_999_999), null)
  assert.equal(chainIconOf(null), null)
})

test('coinIconOf: ether has the logo of Ethereum on each chain', () => {
  assert.equal(coinIconOf(42161), 'chains/1.png')
  assert.equal(coinIconOf(43114), 'chains/43114.png')
})
