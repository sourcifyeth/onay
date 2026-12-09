import assert from 'node:assert/strict'
import { test } from 'node:test'

import { CATALOG, catalogChain, FREE_RPCS, freeRpcOf, HELIOS_CONSENSUS, isHeliosChain } from '../src/rpc/catalog.ts'
import {
  ALCHEMY_NETWORKS,
  coverage,
  endOf,
  endpointOf,
  INFURA_NETWORKS,
  isSecret,
  PROVIDERS,
  readSecret,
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
  assert.equal(endpointOf('quicknode', 'my-name:0123456789ab', mainnet), 'https://my-name.quiknode.pro/0123456789ab/')
  assert.equal(
    endpointOf('quicknode', 'my-name:0123456789ab', base),
    'https://my-name.base-mainnet.quiknode.pro/0123456789ab/',
  )
  const none = { ...mainnet, id: 999_999, drpc: null, quicknode: null }
  for (const { id } of PROVIDERS) assert.equal(endpointOf(id, 'abcdefgh', none), null, id)
})

test('the masked endpoint holds no part of the secret', () => {
  assert.equal(endpointOf('drpc', 'abcdefgh', mainnet, true), 'https://lb.drpc.live/ethereum/••••')
  const masked = endpointOf('quicknode', 'my-name:0123456789ab', base, true)!
  assert.equal(masked, 'https://••••.base-mainnet.quiknode.pro/••••/')
  assert.ok(!masked.includes('my-name') && !masked.includes('0123456789ab'))
})

test('a key with a character of a URL is refused', () => {
  assert.deepEqual(readSecret('drpc', '  AbC_123-xyz  '), { ok: true, secret: 'AbC_123-xyz' })
  for (const bad of ['', 'short', 'a/b/c/d/e/f', 'key?x=1&y=2', 'key with space', 'x'.repeat(129)]) {
    assert.equal(readSecret('alchemy', bad).ok, false, bad)
    assert.ok(!isSecret('alchemy', bad), bad)
  }
})

test('the URL of a QuickNode endpoint gives its name and its token, for each network', () => {
  const secret = { ok: true, secret: 'my-name:0123456789ab' }
  assert.deepEqual(readSecret('quicknode', 'https://my-name.quiknode.pro/0123456789ab/'), secret)
  assert.deepEqual(readSecret('quicknode', 'https://my-name.base-mainnet.quiknode.pro/0123456789ab'), secret)
  assert.ok(isSecret('quicknode', 'my-name:0123456789ab'))
  for (const bad of [
    'my-name:0123456789ab',
    'http://my-name.quiknode.pro/0123456789ab/',
    'https://my-name.quiknode.pro.evil.com/0123456789ab/',
    'https://my-name.quiknode.pro/0123456789ab/extra',
    'https://evil.com/?https://my-name.quiknode.pro/0123456789ab/',
  ]) {
    assert.equal(readSecret('quicknode', bad).ok, false, bad)
  }
  assert.ok(!isSecret('quicknode', 'https://my-name.quiknode.pro/0123456789ab/'))
})

test('the page shows only the end of a secret', () => {
  assert.equal(endOf('drpc', 'abcdefgh1234'), '1234')
  assert.equal(endOf('quicknode', 'my-name:0123456789ab'), '89ab')
})

test('the coverage counts the chains of the list that a provider has', () => {
  assert.equal(coverage('drpc', CATALOG), CATALOG.filter((chain) => chain.drpc).length)
  assert.equal(coverage('quicknode', CATALOG), CATALOG.filter((chain) => chain.quicknode).length)
  assert.equal(coverage('alchemy', CATALOG), CATALOG.filter((chain) => ALCHEMY_NETWORKS[chain.id]).length)
  assert.equal(coverage('infura', [mainnet, { ...mainnet, id: 999_999 }]), 1)
  assert.ok(INFURA_NETWORKS[1])
})
