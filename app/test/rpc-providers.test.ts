import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CATALOG, catalogChain, FREE_RPCS, freeRpcOf, HELIOS_CONSENSUS, isHeliosChain } from '../src/rpc/catalog.ts'
import {
  ALCHEMY_NETWORKS,
  coverage,
  endpointOf,
  INFURA_NETWORKS,
  isSecret,
  PROVIDERS,
  readSecret,
  shownKey,
  shownSecret,
} from '../src/rpc/providers.ts'

const mainnet = catalogChain(1)!
const base = catalogChain(8453)!

test('the chain list has each chain once, and the Helios chains first', () => {
  assert.ok(CATALOG.length > 100)
  assert.equal(new Set(CATALOG.map((chain) => chain.id)).size, CATALOG.length)
  assert.deepEqual(
    CATALOG.slice(0, 3).map((chain) => chain.id),
    [1, 560048, 11155111],
  )
  for (const id of Object.keys(HELIOS_CONSENSUS)) assert.ok(catalogChain(Number(id)), id)
  assert.ok(isHeliosChain(1))
  assert.ok(!isHeliosChain(8453))
})

test('each URL of the chain list is a plain https URL', () => {
  for (const chain of CATALOG) {
    for (const url of [chain.blockscout, chain.open]) {
      if (url !== null) assert.match(url, /^https:\/\/[^\s{}<>"'`\\]+$/, `${chain.id} ${url}`)
    }
    if (chain.drpc !== null) assert.match(chain.drpc, /^[a-z0-9-]+$/)
    if (chain.quicknode !== null)
      assert.match(chain.quicknode, /^\.[a-z0-9.-]*quiknode\.pro\/<token>\/[A-Za-z0-9/_-]*$/)
  }
})

test('the free endpoint of the app comes before the open endpoint of the chain file', () => {
  assert.equal(freeRpcOf(mainnet), FREE_RPCS[1])
  assert.equal(freeRpcOf(base), base.open)
  assert.equal(freeRpcOf({ id: 5, open: null }), null)
})

test('a key gives the endpoint of each chain that the provider has', () => {
  assert.equal(endpointOf('drpc', 'abcdefgh', mainnet), 'https://lb.drpc.live/ethereum/abcdefgh')
  assert.equal(endpointOf('alchemy', 'abcdefgh', base), 'https://base-mainnet.g.alchemy.com/v2/abcdefgh')
  assert.equal(endpointOf('infura', 'abcdefgh', mainnet), 'https://mainnet.infura.io/v3/abcdefgh')
  // Mainnet has the form that QuickNode gives for a multichain endpoint.
  assert.equal(
    endpointOf('quicknode', 'my-name:0123456789ab', mainnet),
    'https://my-name.ethereum-mainnet.quiknode.pro/0123456789ab/',
  )
  assert.equal(endpointOf('quicknode', 'not a secret', mainnet), null)
  assert.equal(
    endpointOf('quicknode', 'my-name:0123456789ab', base),
    'https://my-name.base-mainnet.quiknode.pro/0123456789ab/',
  )
  const none = { ...mainnet, id: 999_999, drpc: null, quicknode: null }
  for (const { id } of PROVIDERS) assert.equal(endpointOf(id, 'abcdefgh', none), null, id)
})

test('the masked endpoint holds no key and no token', () => {
  assert.equal(endpointOf('drpc', 'abcdefgh', mainnet, true), 'https://lb.drpc.live/ethereum/••••')
  // The name of a QuickNode endpoint shows: it gives no access.
  const masked = endpointOf('quicknode', 'my-name:0123456789ab', base, true)!
  assert.equal(masked, 'https://my-name.base-mainnet.quiknode.pro/••••/')
  assert.ok(!masked.includes('0123456789ab'))
})

test('a key with a character of a URL is refused', () => {
  assert.deepEqual(readSecret('drpc', '  AbC_123-xyz  '), { ok: true, secret: 'AbC_123-xyz' })
  for (const bad of ['', 'short', 'a/b/c/d/e/f', 'key?x=1&y=2', 'key with space', 'x'.repeat(129)]) {
    assert.equal(readSecret('alchemy', bad).ok, false, bad)
    assert.ok(!isSecret('alchemy', bad), bad)
  }
})

test('QuickNode: the base URL and the auth token give the name and the token', () => {
  const secret = { ok: true, secret: 'my-name:0123456789ab' }
  // The two fields, as the dashboard of QuickNode shows them.
  for (const url of [
    'https://my-name.ethereum-mainnet.quiknode.pro',
    ' https://my-name.ethereum-mainnet.quiknode.pro/ ',
    'https://my-name.base-mainnet.quiknode.pro',
    'https://my-name.quiknode.pro',
  ]) {
    assert.deepEqual(readSecret('quicknode', url, ' 0123456789ab '), secret, url)
  }
  // The older form: one URL with the token as its path.
  assert.deepEqual(readSecret('quicknode', 'https://my-name.quiknode.pro/0123456789ab/'), secret)
  assert.deepEqual(readSecret('quicknode', 'https://my-name.base-mainnet.quiknode.pro/0123456789ab'), secret)
  assert.deepEqual(
    readSecret('quicknode', 'https://my-name.avalanche-mainnet.quiknode.pro/0123456789ab/ext/bc/C/rpc/'),
    secret,
  )
  // The token field wins over a token in the URL.
  assert.deepEqual(readSecret('quicknode', 'https://my-name.quiknode.pro/ffffffffffff/', '0123456789ab'), secret)
  assert.ok(isSecret('quicknode', 'my-name:0123456789ab'))
  assert.ok(!isSecret('quicknode', 'https://my-name.quiknode.pro/0123456789ab/'))
})

test('QuickNode: a URL of another host, a missing token and a token with a URL character are refused', () => {
  for (const bad of [
    'my-name:0123456789ab',
    'my-name.ethereum-mainnet.quiknode.pro',
    'http://my-name.quiknode.pro',
    'https://my-name.quiknode.pro.evil.com',
    'https://my-name.quiknode.pro@evil.com',
    'https://evil.com/?https://my-name.quiknode.pro',
    'https://my-name.quiknode.pro/0123456789ab/?x=1',
    'https://a.b.c.quiknode.pro',
  ]) {
    assert.equal(readSecret('quicknode', bad, '0123456789ab').ok, false, bad)
  }
  assert.deepEqual(readSecret('quicknode', 'https://my-name.ethereum-mainnet.quiknode.pro'), {
    ok: false,
    problem: 'Give the auth token of the endpoint.',
  })
  for (const token of ['short', '0123456789ab/../x', '0123456789ab?x=1', '0123 456789ab', 'x'.repeat(129)]) {
    assert.equal(readSecret('quicknode', 'https://my-name.quiknode.pro', token).ok, false, token)
  }
})

test('a key shows as dots with its end, and in full only with reveal', () => {
  assert.equal(shownKey('abcdefgh1234', false), '••••••••1234')
  assert.equal(shownKey('abcdefgh1234', true), 'abcdefgh1234')
  assert.equal(shownSecret('drpc', 'abcdefgh1234', false), '••••••••1234')
  assert.equal(shownSecret('drpc', 'abcdefgh1234', true), 'abcdefgh1234')
  // QuickNode: the whole URL, as its dashboard shows it, with the token hidden.
  const hidden = shownSecret('quicknode', 'my-name:0123456789ab', false)
  assert.equal(hidden, 'https://my-name.ethereum-mainnet.quiknode.pro/••••••••89ab/')
  assert.ok(!hidden.includes('0123456789ab'))
  assert.equal(
    shownSecret('quicknode', 'my-name:0123456789ab', true),
    'https://my-name.ethereum-mainnet.quiknode.pro/0123456789ab/',
  )
  assert.equal(shownSecret('quicknode', 'not a secret', true), '••••')
})

test('the coverage counts the chains of the list that a provider has', () => {
  assert.equal(coverage('drpc', CATALOG), CATALOG.filter((chain) => chain.drpc).length)
  assert.equal(coverage('quicknode', CATALOG), CATALOG.filter((chain) => chain.quicknode).length)
  assert.equal(coverage('alchemy', CATALOG), CATALOG.filter((chain) => ALCHEMY_NETWORKS[chain.id]).length)
  assert.equal(coverage('infura', [mainnet, { ...mainnet, id: 999_999 }]), 1)
  assert.ok(INFURA_NETWORKS[1])
})
