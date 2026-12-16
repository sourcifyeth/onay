import assert from 'node:assert/strict'
import { test } from 'node:test'

import { explorersOf } from '../src/context/explorers.ts'
import { CATALOG, catalogChain, FREE_RPCS, HELIOS_CONSENSUS } from '../src/rpc/catalog.ts'
import { NO_SETTINGS, type RpcSettings } from '../src/rpc/settings.ts'
import {
  chainConfigOf,
  chainsOf,
  comparedSources,
  defaultExplorers,
  ETHERSCAN_NO_SITE,
  knownChain,
  labelOf,
  maskedUrl,
  sourcesOf,
  usedSource,
} from '../src/rpc/sources.ts'

const mainnet = catalogChain(1)!
const base = catalogChain(8453)!
const settings = (change: Partial<RpcSettings>): RpcSettings => ({ ...NO_SETTINGS, ...change })

test('a fresh install reads the Helios chains through the free endpoints of the app', () => {
  const chains = chainsOf(NO_SETTINGS)
  assert.equal(chains.length, CATALOG.length)
  assert.deepEqual(chains[0], {
    id: 1,
    name: 'Ethereum Mainnet',
    mode: 'helios',
    executionRpc: FREE_RPCS[1],
    consensusRpc: HELIOS_CONSENSUS[1],
    etherscan: 'https://etherscan.io',
    blockscout: 'https://eth.blockscout.com',
    blockscoutPro: true,
  })
  for (const id of Object.keys(HELIOS_CONSENSUS)) {
    const chain = chains.find((item) => item.id === Number(id))!
    assert.equal(chain.mode, 'helios')
    assert.equal(chain.executionRpc, FREE_RPCS[Number(id)])
  }
  assert.equal(chains.find((chain) => chain.id === 42161)?.executionRpc, FREE_RPCS[42161])
})

test('a chain with no source has an empty endpoint', () => {
  const none = CATALOG.find((chain) => chain.open === null && !(chain.id in FREE_RPCS))!
  assert.deepEqual(sourcesOf(none, NO_SETTINGS), [])
  assert.equal(usedSource(none, NO_SETTINGS), null)
  assert.equal(chainConfigOf(none, NO_SETTINGS).executionRpc, '')
  assert.equal(chainConfigOf(none, NO_SETTINGS).mode, 'rpc')
})

test('a custom RPC comes before a provider, and a provider before a free endpoint', () => {
  const mine = settings({
    providers: [
      { id: 'alchemy', secret: 'alchemy-key-1' },
      { id: 'drpc', secret: 'drpc-key-123' },
    ],
    customRpcs: [
      { id: 'custom-1', chainId: 8453, url: 'https://base.my.node/rpc', headers: [{ name: 'x-key', value: 'v' }] },
      { id: 'custom-2', chainId: 1, url: 'https://eth.my.node', headers: [] },
    ],
  })
  const sources = sourcesOf(base, mine)
  assert.deepEqual(
    sources.map((source) => [source.key, labelOf(source)]),
    [
      ['custom-1', 'base.my.node · custom'],
      ['alchemy', 'Alchemy · your key'],
      ['drpc', 'dRPC · your key'],
      ['free', `${new URL(base.open!).host} · free, no key`],
    ],
  )
  assert.equal(sources[1].url, 'https://base-mainnet.g.alchemy.com/v2/alchemy-key-1')
  assert.equal(sources[1].shown, 'https://base-mainnet.g.alchemy.com/v2/••••')
  const config = chainConfigOf(base, mine)
  assert.equal(config.executionRpc, 'https://base.my.node/rpc')
  assert.deepEqual(config.headers, [{ name: 'x-key', value: 'v' }])
})

test('the compared sources: the used one first, then the next ones, each on another host, three at most', () => {
  const mine = settings({
    providers: [
      { id: 'alchemy', secret: 'alchemy-key-1' },
      { id: 'drpc', secret: 'drpc-key-123' },
    ],
    customRpcs: [
      { id: 'custom-1', chainId: 8453, url: 'https://base.my.node/rpc', headers: [{ name: 'x-key', value: 'v' }] },
      { id: 'custom-2', chainId: 8453, url: 'https://base.my.node/other', headers: [] },
    ],
  })
  const keys = (change: Partial<RpcSettings>) =>
    comparedSources(base, { ...mine, ...change }).map((source) => source.key)
  // The second custom RPC is on the host of the first, and the free endpoint would be the fourth.
  assert.deepEqual(keys({}), ['custom-1', 'alchemy', 'drpc'])
  assert.deepEqual(keys({ edits: { 8453: { rpc: 'free' } } }), ['free', 'custom-1', 'alchemy'])
  assert.deepEqual(keys({ providers: [], customRpcs: [] }), ['free'])

  const config = chainConfigOf(base, { ...mine, edits: { 8453: { rpc: 'drpc' } } })
  assert.equal(config.executionRpc, 'https://lb.drpc.live/base/drpc-key-123')
  assert.deepEqual(config.more, [
    { url: 'https://base.my.node/rpc', headers: [{ name: 'x-key', value: 'v' }] },
    { url: 'https://base-mainnet.g.alchemy.com/v2/alchemy-key-1' },
  ])
  // One source: nothing to compare. Helios proves each answer, so it compares nothing.
  assert.equal(chainConfigOf(base, NO_SETTINGS).more, undefined)
  assert.equal(chainConfigOf(mainnet, mine).more, undefined)
  assert.deepEqual(comparedSources({ ...base, open: null }, NO_SETTINGS), [])
})

test('the choice of the user wins, and a choice that is gone falls back to the first source', () => {
  const mine = settings({ providers: [{ id: 'drpc', secret: 'drpc-key-123' }], edits: { 8453: { rpc: 'free' } } })
  assert.equal(usedSource(base, mine)?.key, 'free')
  assert.equal(chainConfigOf(base, mine).headers, undefined)
  assert.equal(usedSource(base, { ...mine, edits: { 8453: { rpc: 'custom-9' } } })?.key, 'drpc')
})

test('Helios cannot send a header, so such a custom RPC is no source of a Helios chain', () => {
  const mine = settings({
    customRpcs: [
      { id: 'custom-1', chainId: 1, url: 'https://eth.my.node', headers: [{ name: 'x-key', value: 'v' }] },
      { id: 'custom-2', chainId: 1, url: 'https://eth.other.node', headers: [] },
    ],
  })
  assert.deepEqual(
    sourcesOf(mainnet, mine).map((source) => source.key),
    ['custom-2', 'free'],
  )
})

test('the consensus endpoint of the user wins over the built-in one', () => {
  assert.equal(chainConfigOf(mainnet, NO_SETTINGS).consensusRpc, HELIOS_CONSENSUS[1])
  const mine = settings({ edits: { 1: { consensusRpc: 'https://my.beacon' } } })
  assert.equal(chainConfigOf(mainnet, mine).consensusRpc, 'https://my.beacon')
  assert.equal(chainConfigOf(base, NO_SETTINGS).consensusRpc, undefined)
})

test('a chain that the user added has only its custom RPCs', () => {
  const mine = settings({
    providers: [{ id: 'drpc', secret: 'drpc-key-123' }],
    customRpcs: [{ id: 'custom-1', chainId: 777, url: 'http://localhost:8545', headers: [] }],
    added: [{ id: 777, name: 'Mine' }],
  })
  const chain = knownChain(777, mine)!
  assert.deepEqual(chainConfigOf(chain, mine), {
    id: 777,
    name: 'Mine',
    mode: 'rpc',
    executionRpc: 'http://localhost:8545',
    etherscan: '',
    blockscout: '',
    custom: true,
  })
  assert.equal(chainsOf(mine).length, CATALOG.length + 1)
  assert.equal(knownChain(778, mine), undefined)
})

test('the explorers of a chain: the built-in table, then the chain list, then the edit of the user', () => {
  assert.deepEqual(defaultExplorers(mainnet), {
    etherscan: 'https://etherscan.io',
    blockscout: 'https://eth.blockscout.com',
    blockscoutApi: '',
  })
  const listed = CATALOG.find(
    (chain) => chain.etherscan && chain.blockscout && ![1, 10, 8453, 42161, 59144, 560048, 11155111].includes(chain.id),
  )!
  assert.deepEqual(defaultExplorers(listed), {
    etherscan: ETHERSCAN_NO_SITE,
    blockscout: listed.blockscout,
    blockscoutApi: '',
  })
  assert.deepEqual(explorersOf(chainConfigOf(listed, NO_SETTINGS)), {
    etherscan: ETHERSCAN_NO_SITE,
    blockscout: listed.blockscout,
    blockscoutApi: listed.blockscout,
  })
  const edited = settings({
    edits: { 1: { etherscan: '', blockscout: 'https://scout.example', blockscoutApi: 'https://api.scout.example' } },
  })
  assert.deepEqual(explorersOf(chainConfigOf(mainnet, edited)), {
    etherscan: null,
    blockscout: 'https://scout.example',
    blockscoutApi: 'https://api.scout.example',
  })
  const linea = catalogChain(59144)
  if (linea)
    assert.equal(explorersOf(chainConfigOf(linea, NO_SETTINGS)).blockscoutApi, 'https://api-explorer.linea.build')
})

test('the PRO API of Blockscout: for a chain that it has, and not for an instance of the user', () => {
  assert.equal(mainnet.pro, true)
  assert.equal(chainConfigOf(mainnet, NO_SETTINGS).blockscoutPro, true)
  assert.equal(
    explorersOf(chainConfigOf(mainnet, NO_SETTINGS), 'proapi_key').blockscoutApi,
    'https://api.blockscout.com/1',
  )
  const own = settings({ edits: { 1: { blockscout: 'https://scout.example' } } })
  assert.equal(chainConfigOf(mainnet, own).blockscoutPro, undefined)
  assert.equal(explorersOf(chainConfigOf(mainnet, own), 'proapi_key').blockscoutApi, 'https://scout.example')
  const noPro = CATALOG.find((chain) => !chain.pro && chain.blockscout)!
  assert.equal(chainConfigOf(noPro, NO_SETTINGS).blockscoutPro, undefined)
})

test('the URL of a custom RPC shows only the parts that are surely no key', () => {
  assert.equal(maskedUrl('https://node.example/rpc'), 'https://node.example/rpc')
  assert.equal(maskedUrl('http://localhost:8545'), 'http://localhost:8545/')
  assert.equal(maskedUrl('https://api.avax.network/ext/bc/C/rpc'), 'https://api.avax.network/ext/bc/C/rpc')
  assert.equal(
    maskedUrl('https://eth-mainnet.g.alchemy.com/v2/abcdefghijklmnop1234'),
    'https://eth-mainnet.g.alchemy.com/v2/••••',
  )
  // A short key, a key with dots, and a key in base64.
  assert.equal(maskedUrl('https://node.example/rpc/abc123DEF456xyz'), 'https://node.example/rpc/••••')
  assert.equal(maskedUrl('https://node.example/v1/abcd.efgh.ijkl'), 'https://node.example/v1/••••')
  assert.equal(maskedUrl('https://node.example/rpc?key=abc+def/ghi==jkl'), 'https://node.example/rpc?key=••••')
  // Each value of the query, and a name of a field that is no plain word.
  assert.equal(maskedUrl('https://node.example/rpc?apikey=abcd&x=1'), 'https://node.example/rpc?apikey=••••&x=••••')
  assert.equal(maskedUrl('https://node.example/rpc?abc123key'), 'https://node.example/rpc?••••=••••')
  assert.equal(maskedUrl('https://user:abcdefghijklmnop1234@node.example/'), 'https://••••@node.example/')
  // A key as a label of the host.
  assert.equal(maskedUrl('https://abcdef0123456789abcd.node.example:8443/'), 'https://••••.node.example:8443/')
  assert.equal(
    maskedUrl('https://example-endpoint-name.quiknode.pro/abc123/'),
    'https://example-endpoint-name.quiknode.pro/••••/',
  )
  // A path that is no valid encoding does not throw.
  assert.equal(maskedUrl('https://node.example/%zz'), 'https://node.example/••••')
  assert.equal(maskedUrl('https://node.example/caf%E9'), 'https://node.example/••••')
  assert.equal(maskedUrl('not a url'), '••••')
})
