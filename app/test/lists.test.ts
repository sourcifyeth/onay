// The address lists of the profile: each parser on an excerpt of the real
// file (2026-10-27), the hits, and the store with a fake storage.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { ListEntry } from '../src/clear-signing/tokenLists.ts'
import {
  chainsToFetch,
  createAddressListStore,
  erc7730Hits,
  fetchSource,
  hitsFor,
  isListUrl,
  isStale,
  LIST_SOURCES,
  MAX_LIST_CHAINS,
  MAX_OWN_LISTS,
  missingFor,
  missingText,
  missingTokenLists,
  newOwnState,
  newState,
  ownId,
  ownListName,
  PQ1_FILE,
  parseOfac,
  parsePq1,
  parseSafe,
  parseScamSniffer,
  parseStates,
  parseUniswap,
  REFRESH_AFTER,
  SAFE_FILES,
  sourceFor,
  sourceOf,
  STORAGE_KEY,
  tokenListHits,
  type ListState,
  type Storage,
} from '../src/context/lists.ts'
import type { Fetch } from '../src/gates/gate.ts'
import type { Hex } from '../src/messages.ts'

const SAFE_130 = '0xd9db270c1b5e3bd161e8c8503c55ceabee709552'
const SAFE_130_EIP155 = '0x69f4d1788e39c87893c980c06edf4b7f686e2938'
const SAFE_141 = '0x41675c099f32341bf84bfc5382af534df5c7461a'
const ROUTER = '0x23617e59a5925b2a4bf75d73ff6711cd0b29de85'
const SANCTIONED = '0x0330070fd38ec3bb94f58fa55d40368271e9e54a'
const SCAM = '0x101ce0cedd142f199c9ef61739ae59b6611a0fc0'

// src/assets/v1.3.0/gnosis_safe.json: a list of types for some chains, one
// type for others, and an ABI.
const gnosisSafe = {
  released: true,
  contractName: 'GnosisSafe',
  version: '1.3.0',
  deployments: {
    canonical: { address: '0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552', codeHash: '0xbba6' },
    eip155: { address: '0x69f4D1788e39c87893C980c06EdF4b7f686e2938', codeHash: '0xbba6' },
    zksync: { address: '0xB00ce5CCcdEf57e539ddcEd01DF43a13855d9910', codeHash: '0x551b' },
  },
  networkAddresses: { '1': ['canonical', 'eip155'], '3': 'canonical', '10': ['eip155', 'canonical'], '324': 'zksync' },
  abi: [{ type: 'function', name: 'execTransaction' }],
}

// src/assets/v1.4.1/safe.json.
const safe141 = {
  released: true,
  contractName: 'Safe',
  version: '1.4.1',
  deployments: {
    canonical: { address: '0x41675C099F32341bf84BFc5382aF534df5C7461a', codeHash: '0x1fe2' },
    zksync: { address: '0xC35F063962328aC65cED5D4c3fC5dEf8dec68dFa', codeHash: '0xfa4d' },
  },
  networkAddresses: { '1': 'canonical', '5': 'canonical', '10': 'canonical' },
  abi: [],
}

// deployments/json/1.json of Uniswap/contracts.
const uniswap1 = {
  chainId: '1',
  latest: {
    UniversalRouter: {
      address: '0x23617e59A5925b2A4Bf75d73ff6711cD0b29De85',
      proxy: false,
      deploymentTxn: '0x350510f7398242ffc778c086ae6bbe9cc744c33a04468f1a7978e54164638257',
      timestamp: 1789681571000,
      commitHash: '802fe4c',
    },
    Permit2: { address: '0x000000000022D473030F116dDEE9F6B43aC78BA3', proxy: false },
    Broken: { address: 'none' },
  },
  history: [
    {
      contracts: { 'PermissionedPositionManager#cb38eb1a': { address: '0xd7be746b6b29f6185a01013e944313e1704c971f' } },
    },
  ],
}

// sanctioned_addresses_USDT.json: EVM and TRON addresses, mixed case.
const ofacUsdt = [
  '0x175d44451403Edf28469dF03A9280c1197ADb92c',
  '0x19aa5fe80d33a56d56c78e82ea5e50e5d80b4dff',
  'TYD6a4PAAfAgegEdDf9oZUnW4DFmS8jeFT',
]
const ofacEth = ['0x0330070FD38Ec3bB94F58FA55D40368271E9e54A', '0x038989cbb1710c72b9920dc4fa529158f463e72c']

// blacklist/address.json of ScamSniffer.
const scamSniffer = ['0x101ce0cedd142f199c9ef61739ae59b6611a0fc0', '0x43412801d29861ecc4c4d86e5becfd16af86a67b']

// secure/data/erc20.json of ethereumphone/pq1 (2026-11-05), and two bad rows.
const pq1 = [
  { chain_id: 1, address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', name: 'USD Coin', symbol: 'USDC', decimals: 6 },
  {
    chain_id: 1,
    address: '0x0f6B862E05A9B528b0002261f9EB616e6c4452e9',
    name: 'Unified Smart Defi Token',
    symbol: 'ՍSDT',
    decimals: 18,
  },
  {
    chain_id: 8453,
    address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
    name: 'USD Coin',
    symbol: 'USDC',
    decimals: 6,
  },
  {
    chain_id: 56,
    address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
    name: 'USD Coin',
    symbol: 'USDC',
    decimals: 18,
  },
  { chain_id: '1', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', symbol: 'USDT' },
  null,
]

test('Safe: one entry for each type on each chain of the settings; the ABI is not kept', () => {
  const entries = parseSafe(gnosisSafe, { url: 'x' }, [1, 10, 42161])
  assert.deepEqual(entries, [
    { chainId: 1, address: SAFE_130, label: 'GnosisSafe v1.3.0' },
    { chainId: 1, address: SAFE_130_EIP155, label: 'GnosisSafe v1.3.0' },
    { chainId: 10, address: SAFE_130_EIP155, label: 'GnosisSafe v1.3.0' },
    { chainId: 10, address: SAFE_130, label: 'GnosisSafe v1.3.0' },
  ])
  assert.ok(!JSON.stringify(entries).includes('execTransaction'))
  assert.deepEqual(parseSafe(safe141, { url: 'x' }, [5]), [{ chainId: 5, address: SAFE_141, label: 'Safe v1.4.1' }])
  assert.throws(() => parseSafe({ ...safe141, version: undefined }, { url: 'x' }, [1]), /no contract name/)
  assert.throws(() => parseSafe([], { url: 'x' }, [1]), /not an object/)
})

test('Safe: the 18 core files, with the file names of v1.3.0', () => {
  assert.equal(SAFE_FILES.length, 18)
  assert.ok(SAFE_FILES.includes('v1.3.0/gnosis_safe_l2.json'))
  assert.ok(SAFE_FILES.includes('v1.3.0/proxy_factory.json'))
  assert.ok(SAFE_FILES.includes('v1.5.0/safe_proxy_factory.json'))
  assert.ok(!SAFE_FILES.includes('v1.3.0/safe.json'))
})

test('Uniswap: the latest contracts of the chain of the file', () => {
  const file = { url: 'x', chainId: 1 }
  assert.deepEqual(parseUniswap(uniswap1, file), [
    { chainId: 1, address: ROUTER, label: 'UniversalRouter' },
    { chainId: 1, address: '0x000000000022d473030f116ddee9f6b43ac78ba3', label: 'Permit2' },
  ])
  assert.throws(() => parseUniswap(uniswap1, { url: 'x', chainId: 10 }), /another chain/)
})

test('OFAC and ScamSniffer: EVM addresses only, on every chain', () => {
  const usdt = parseOfac(ofacUsdt, { url: 'https://example/sanctioned_addresses_USDT.json' })
  assert.deepEqual(usdt, [
    { chainId: null, address: '0x175d44451403edf28469df03a9280c1197adb92c', label: 'sanctioned · USDT' },
    { chainId: null, address: '0x19aa5fe80d33a56d56c78e82ea5e50e5d80b4dff', label: 'sanctioned · USDT' },
  ])
  assert.deepEqual(parseScamSniffer(scamSniffer)[0], { chainId: null, address: SCAM, label: 'scam address' })
  assert.throws(() => parseScamSniffer({ addresses: [] }), /not an array/)
})

test('PQ1: the tokens of the chains of the settings, each with its name and symbol', () => {
  assert.equal(sourceOf('pq1').kind, 'allow')
  assert.deepEqual(parsePq1(pq1, { url: PQ1_FILE }, [1, 8453]), [
    { chainId: 1, address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', label: 'token', name: 'USD Coin (USDC)' },
    {
      chainId: 1,
      address: '0x0f6b862e05a9b528b0002261f9eb616e6c4452e9',
      label: 'token',
      name: 'Unified Smart Defi Token (ՍSDT)',
    },
    { chainId: 8453, address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', label: 'token', name: 'USD Coin (USDC)' },
  ])
  // A token with no name and no symbol, and a name that is not text.
  const bare = [
    { chain_id: 1, address: SANCTIONED },
    { chain_id: 1, address: SCAM, name: 7, symbol: 'X\u202eY\nZ' },
  ]
  assert.deepEqual(parsePq1(bare, { url: PQ1_FILE }, [1]), [
    { chainId: 1, address: SANCTIONED, label: 'token' },
    { chainId: 1, address: SCAM, label: 'token', name: 'XY Z' },
  ])
  assert.deepEqual(parsePq1(pq1, { url: PQ1_FILE }, [42161]), [])
  assert.throws(() => parsePq1({ tokens: pq1 }, { url: PQ1_FILE }, [1]), /not an array/)
})

// A fake network over the files of each source.
function network(files: Record<string, { status?: number; body: unknown }>) {
  const calls: string[] = []
  const fetch: Fetch = async (url) => {
    calls.push(url)
    const file = Object.entries(files).find(([end]) => url.endsWith(end))?.[1]
    if (!file) return new Response('404: Not Found', { status: 404 })
    return new Response(JSON.stringify(file.body), { status: file.status ?? 200 })
  }
  return { fetch, calls }
}

test('fetchSource: a chain without a Uniswap file has no entries; another error fails the source', async () => {
  const uniswap = sourceOf('uniswap')
  const net = network({ '/1.json': { body: uniswap1 } })
  const entries = await fetchSource(uniswap, [1, 560048], net.fetch)
  assert.equal(entries.length, 2)
  assert.deepEqual(net.calls, [
    'https://raw.githubusercontent.com/Uniswap/contracts/main/deployments/json/1.json',
    'https://raw.githubusercontent.com/Uniswap/contracts/main/deployments/json/560048.json',
  ])
  const ofac = sourceOf('ofac')
  await assert.rejects(fetchSource(ofac, [1], network({ '_ETH.json': { body: ofacEth } }).fetch), /HTTP 404/)
  const all = network({
    '_ETH.json': { body: ofacEth },
    '_USDC.json': { body: [] },
    '_USDT.json': { body: ofacUsdt },
    '_ARB.json': { body: ['0x4f47bc496083c727c5fbe3ce9cdf2b0f6496270c'] },
    '_BSC.json': { body: ['0x4F47BC496083C727C5FBE3CE9CDF2B0F6496270C'] },
  })
  const sanctioned = await fetchSource(ofac, [1], all.fetch)
  // The same address on two lists is one entry.
  assert.equal(sanctioned.length, 5)
  await assert.rejects(
    fetchSource(sourceOf('scamsniffer'), [1], network({ 'address.json': { body: { not: 'a list' } } }).fetch),
    /address.json · the file is not an array/,
  )
})

const state = (id: ListState['id'], entries: ListState['entries'], enabled = true): ListState => ({
  ...newState(id),
  enabled,
  fetchedAt: 1,
  entries,
})

test('hitsFor: by chain and on every chain, case-insensitive, enabled sources only', () => {
  const states = [
    state('safe', parseSafe(gnosisSafe, { url: 'x' }, [1, 10])),
    state('uniswap', parseUniswap(uniswap1, { url: 'x', chainId: 1 })),
    state('ofac', parseOfac(ofacEth, { url: 'sanctioned_addresses_ETH.json' })),
    state('scamsniffer', parseScamSniffer(scamSniffer), false),
  ]
  assert.deepEqual(hitsFor(states, 10, SAFE_130.toUpperCase().replace('0X', '0x') as Hex), [
    {
      list: 'Safe deployments',
      kind: 'allow',
      label: 'GnosisSafe v1.3.0',
      link: 'https://github.com/safe-global/safe-deployments',
    },
  ])
  assert.deepEqual(hitsFor(states, 42161, SAFE_130), [])
  assert.deepEqual(
    hitsFor(states, 1, ROUTER).map((hit) => hit.label),
    ['UniversalRouter'],
  )
  assert.deepEqual(hitsFor(states, 10, ROUTER), [])
  const sanctioned = hitsFor(states, 42161, '0x0330070FD38Ec3bB94F58FA55D40368271E9e54A')
  assert.deepEqual(
    sanctioned.map((hit) => [hit.list, hit.kind, hit.label]),
    [['OFAC sanctions', 'block', 'sanctioned · ETH']],
  )
  // ScamSniffer is off.
  assert.deepEqual(hitsFor(states, 1, SCAM), [])
})

test('erc7730Hits: the owner of each descriptor of the address, no fetch', () => {
  const index = {
    calldataIndex: { 'eip155:1:0xff51a5898e281db6dfc7855790607438df2ca44b': 'registry/safe/calldata-Safe-1.5.0.json' },
    typedDataIndex: {
      'eip155:1:0xff51a5898e281db6dfc7855790607438df2ca44b': { SafeTx: [{ path: 'registry/safe/eip712-Safe.json' }] },
      'eip155:1:0x000000000022d473030f116ddee9f6b43ac78ba3': {
        PermitSingle: [{ path: 'registry/uniswap/eip712-permit2.json' }],
      },
    },
  } as unknown as Parameters<typeof erc7730Hits>[0]
  assert.deepEqual(erc7730Hits(index, 1, '0xFf51A5898e281Db6DfC7855790607438dF2ca44b'), [
    {
      list: 'ERC-7730 registry',
      kind: 'allow',
      label: 'safe',
      link: 'https://github.com/ethereum/clear-signing-erc7730-registry/tree/master/registry/safe',
    },
  ])
  assert.deepEqual(
    erc7730Hits(index, 1, '0x000000000022d473030f116ddee9f6b43ac78ba3').map((hit) => hit.label),
    ['uniswap'],
  )
  assert.deepEqual(erc7730Hits(index, 10, '0xff51a5898e281db6dfc7855790607438df2ca44b'), [])
})

test('tokenListHits: through the token lists of the user', () => {
  const entries: ListEntry[] = [
    {
      url: 'https://tokens.uniswap.org',
      list: {
        name: 'Uniswap Labs Default',
        version: { major: 1, minor: 0, patch: 0 },
        timestamp: '',
        tokens: [
          {
            chainId: 1,
            address: '0xdac17f958d2ee523a2206206994597c13d831ec7',
            name: 'Tether USD',
            symbol: 'USDT',
            decimals: 6,
          },
        ],
      },
      held: null,
      fetchedAt: 1,
      error: null,
    },
  ]
  assert.deepEqual(tokenListHits(entries, 1, '0xdAC17F958D2ee523a2206206994597C13D831ec7'), [
    {
      list: 'Uniswap Labs Default',
      kind: 'allow',
      label: 'token',
      link: 'https://tokens.uniswap.org',
      name: 'Tether USD (USDT)',
    },
  ])
  // A token with no name and no symbol gets no name.
  const bare = entries.map((entry) => ({
    ...entry,
    list: { ...entry.list!, tokens: entry.list!.tokens.map((token) => ({ ...token, name: '', symbol: '' })) },
  }))
  assert.deepEqual(tokenListHits(bare, 1, '0xdac17f958d2ee523a2206206994597c13d831ec7'), [
    { list: 'Uniswap Labs Default', kind: 'allow', label: 'token', link: 'https://tokens.uniswap.org' },
  ])
  assert.deepEqual(tokenListHits(entries, 10, '0xdac17f958d2ee523a2206206994597c13d831ec7'), [])
})

test('isStale: after a day, or when a chain is not in the last fetch', () => {
  const fetched = { ...newState('uniswap'), fetchedAt: 1000, chains: [1, 10] }
  assert.equal(isStale(newState('ofac'), [1], 0), true)
  assert.equal(isStale(fetched, [10, 1], 1000 + REFRESH_AFTER - 1), false)
  assert.equal(isStale(fetched, [1, 10], 1000 + REFRESH_AFTER), true)
  // Fewer chains than the last fetch: not stale. One more chain: stale.
  assert.equal(isStale(fetched, [1], 2000), false)
  assert.equal(isStale(fetched, [1, 8453], 2000), true)
  // A source for every chain does not depend on the chains.
  const ofac = { ...newState('ofac'), fetchedAt: 1000, chains: [1] }
  assert.equal(isStale(ofac, [1, 10], 2000), false)
  // A saved copy of the PQ1 list with no names is from an older version.
  const token = { chainId: 1, address: SCAM as Hex, label: 'token' }
  const old = { ...newState('pq1'), fetchedAt: 1000, chains: [1], entries: [token] }
  assert.equal(isStale(old, [1], 2000), true)
  assert.equal(isStale({ ...old, entries: [token, { ...token, name: 'USD Coin (USDC)' }] }, [1], 2000), false)
  assert.equal(isStale({ ...old, entries: [] }, [1], 2000), false)
})

test('chainsToFetch: the asked chains and the chains of the last fetch, with a cap', () => {
  const fetched = { ...newState('uniswap'), fetchedAt: 1000, chains: [1, 10] }
  assert.deepEqual(chainsToFetch(fetched, [8453, 1]), [8453, 1, 10])
  const many = Array.from({ length: 300 }, (_, index) => index + 1)
  assert.equal(chainsToFetch(fetched, many).length, MAX_LIST_CHAINS)
})

const OWN_URL = 'https://lists.example.org/team/allow.json'

test('a list of the user: its URL, its name and its source', () => {
  assert.equal(isListUrl(OWN_URL), true)
  for (const bad of ['http://lists.example.org/a.json', 'https://', 'https://a b/c', 'file:///etc/passwd', 7, null]) {
    assert.equal(isListUrl(bad), false, String(bad))
  }
  assert.equal(ownListName(OWN_URL), 'lists.example.org/team/allow.json')
  // A long path keeps its first two parts: on GitHub they say whose list it is.
  assert.equal(
    ownListName('https://raw.githubusercontent.com/alice/good/main/lists/addresses.json'),
    'raw.githubusercontent.com/alice/good/…/addresses.json',
  )
  assert.equal(ownListName('https://lists.example.org/allow.json'), 'lists.example.org/allow.json')
  assert.equal(ownListName('https://lists.example.org'), 'lists.example.org')
  const source = sourceFor(newOwnState({ url: OWN_URL, kind: 'block' }))
  assert.equal(source.id, ownId(OWN_URL))
  assert.equal(source.kind, 'block')
  assert.equal(source.perChain, false)
  assert.deepEqual(source.files([1, 10]), [{ url: OWN_URL }])
  assert.deepEqual(source.parse([SANCTIONED, 'not an address', 5], { url: OWN_URL }, [1]), [
    { chainId: null, address: SANCTIONED, label: 'address' },
  ])
  assert.throws(() => source.parse({ addresses: [SANCTIONED] }, { url: OWN_URL }, [1]))
  assert.equal(sourceFor(newState('ofac')), sourceOf('ofac'))
})

test('a list of the user: a hit has the kind of the list, and no link', () => {
  const own: ListState = {
    ...newOwnState({ url: OWN_URL, kind: 'allow' }),
    fetchedAt: 1,
    entries: [{ chainId: null, address: SANCTIONED as Hex, label: 'address' }],
  }
  assert.deepEqual(hitsFor([own], 8453, SANCTIONED.toUpperCase().replace('0X', '0x') as Hex), [
    { list: 'lists.example.org/team/allow.json', kind: 'allow', label: 'address', link: null },
  ])
  assert.deepEqual(hitsFor([{ ...own, enabled: false }], 1, SANCTIONED), [])
})

test('two lists of the user with the same name: each one gives its hit', () => {
  const entries = [{ chainId: null, address: SANCTIONED as Hex, label: 'address' }]
  const allow = {
    ...newOwnState({ url: 'https://lists.example.org/a/b/one/x.json', kind: 'allow' }),
    fetchedAt: 1,
    entries,
  }
  const block = {
    ...newOwnState({ url: 'https://lists.example.org/a/b/two/x.json', kind: 'block' }),
    fetchedAt: 1,
    entries,
  }
  assert.equal(sourceFor(allow).name, sourceFor(block).name)
  assert.deepEqual(
    hitsFor([allow, block], 1, SANCTIONED as Hex).map((hit) => hit.kind),
    ['allow', 'block'],
  )
  // One list still gives one hit for one label.
  assert.equal(hitsFor([{ ...allow, entries: [...entries, ...entries] }], 1, SANCTIONED as Hex).length, 1)
})

test('parseStates: keeps the lists of the user, and drops the bad ones', () => {
  const own = { ...newOwnState({ url: OWN_URL, kind: 'block' }), fetchedAt: 5 }
  const states = parseStates([
    own,
    own,
    { ...own, id: 'own:https://other.example.org/x.json' },
    { ...newOwnState({ url: 'http://plain.example.org/x.json', kind: 'allow' }) },
    { id: 'own:https://lists.example.org/y.json', own: { url: 'https://lists.example.org/y.json', kind: 'maybe' } },
  ])
  assert.equal(states.length, LIST_SOURCES.length + 1)
  assert.deepEqual(states.at(-1), own)
  const many = Array.from({ length: MAX_OWN_LISTS + 5 }, (_, index) =>
    newOwnState({ url: `https://lists.example.org/${index}.json`, kind: 'allow' }),
  )
  assert.equal(parseStates(many).length, LIST_SOURCES.length + MAX_OWN_LISTS)
})

test('missingFor: an enabled source without data for the chain, and why', () => {
  const entry = { chainId: null, address: SANCTIONED as Hex, label: 'sanctioned · ETH' }
  const states: ListState[] = [
    // A failed first fetch.
    { ...newState('ofac'), error: 'sanctioned_addresses_ETH.json · HTTP 503' },
    // A failed fetch that keeps the last good copy is not missing.
    { ...newState('scamsniffer'), fetchedAt: 5, error: 'HTTP 500', entries: [entry] },
    // Fetched for chain 1 only.
    { ...newState('uniswap'), fetchedAt: 5, chains: [1] },
    // Off: not asked.
    { ...newState('safe'), enabled: false },
  ]
  assert.deepEqual(missingFor(states, 10), [
    { list: 'OFAC sanctions', reason: 'sanctioned_addresses_ETH.json · HTTP 503' },
    { list: 'Uniswap deployments', reason: 'not fetched for chain 10' },
  ])
  assert.deepEqual(missingFor(states, 1), [
    { list: 'OFAC sanctions', reason: 'sanctioned_addresses_ETH.json · HTTP 503' },
  ])
  // An error after a good fetch with no entries.
  const empty = { ...newState('scamsniffer'), fetchedAt: 5, error: 'HTTP 500' }
  assert.deepEqual(missingFor([empty], 1), [{ list: 'ScamSniffer', reason: 'HTTP 500' }])
  assert.deepEqual(missingFor([newState('ofac')], 1), [{ list: 'OFAC sanctions', reason: 'not fetched yet' }])
  assert.equal(
    missingText(missingFor([newState('ofac'), empty], 1)),
    'OFAC sanctions not loaded: not fetched yet · ScamSniffer not loaded: HTTP 500',
  )
})

test('missingTokenLists: a token list of the user without a list', () => {
  const entries: ListEntry[] = [
    { url: 'https://tokens.uniswap.org', list: null, held: null, fetchedAt: null, error: 'HTTP 500' },
    { url: 'https://example.org/list.json', list: null, held: null, fetchedAt: null, error: null },
  ]
  assert.deepEqual(missingTokenLists(entries), [
    { list: 'tokens.uniswap.org', reason: 'HTTP 500' },
    { list: 'example.org', reason: 'not fetched yet' },
  ])
})

test('parseStates: one state for each source; bad entries and fields are dropped', () => {
  const states = parseStates([
    {
      id: 'ofac',
      enabled: false,
      fetchedAt: 5,
      chains: [1, 'x'],
      error: null,
      entries: [
        { chainId: null, address: SANCTIONED, label: 'sanctioned · ETH' },
        { chainId: 0, address: SANCTIONED, label: 'bad chain' },
        { chainId: 1, address: 'TYD6a4PAAfAgegEdDf9oZUnW4DFmS8jeFT', label: 'tron' },
        { chainId: 1, address: SANCTIONED },
      ],
    },
    { id: 'unknown source', enabled: false },
  ])
  assert.deepEqual(
    states.map((item) => item.id),
    LIST_SOURCES.map((source) => source.id),
  )
  const ofac = states.find((item) => item.id === 'ofac')!
  assert.equal(ofac.enabled, false)
  assert.deepEqual(ofac.chains, [1])
  assert.deepEqual(ofac.entries, [{ chainId: null, address: SANCTIONED, label: 'sanctioned · ETH' }])
  assert.ok(states.filter((item) => item.id !== 'ofac').every((item) => item.enabled && item.fetchedAt === null))
  assert.equal(parseStates('garbage').length, LIST_SOURCES.length)
})

const throwing: Storage = {
  getItem() {
    throw new Error('no storage')
  },
  setItem() {
    throw new Error('no storage')
  },
}

test('the store: works with a storage that throws, and refreshes the stale sources', async () => {
  const net = network({
    'address.json': { body: scamSniffer },
    '_ETH.json': { body: ofacEth },
    '_USDC.json': { body: [] },
    '_USDT.json': { body: ofacUsdt },
    '_ARB.json': { body: [] },
    '_BSC.json': { body: [] },
    '/1.json': { body: uniswap1 },
    '/erc20.json': { body: pq1 },
    ...Object.fromEntries(SAFE_FILES.map((path) => [path, { body: safe141 }])),
  })
  const store = createAddressListStore({ storage: () => throwing, fetch: net.fetch, now: () => 1000 })
  let changes = 0
  store.subscribe(() => (changes += 1))
  await store.refreshStale([1])
  assert.ok(changes >= 4)
  const byId = Object.fromEntries(store.getSnapshot().map((item) => [item.id, item]))
  assert.equal(byId.scamsniffer.entries.length, 2)
  assert.equal(byId.ofac.entries.length, 4)
  assert.equal(byId.uniswap.entries.length, 2)
  assert.equal(byId.pq1.entries.length, 2)
  assert.deepEqual(byId.pq1.chains, [1])
  assert.deepEqual(byId.safe.entries, [{ chainId: 1, address: SAFE_141, label: 'Safe v1.4.1' }])
  assert.ok(store.getSnapshot().every((item) => item.fetchedAt === 1000 && item.error === null))
  // Fresh: no second fetch.
  const sent = net.calls.length
  await store.refreshStale([1])
  assert.equal(net.calls.length, sent)
})

test('the store: a failed fetch keeps the last copy and the error; a disabled source is not fetched', async () => {
  const saved = new Map<string, string>()
  const storage: Storage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
  }
  const old = [state('scamsniffer', parseScamSniffer(scamSniffer))]
  saved.set(STORAGE_KEY, JSON.stringify(old.map((item) => ({ ...item, fetchedAt: 0 }))))
  const now = REFRESH_AFTER + 1
  const net = network({ 'address.json': { status: 500, body: {} } })
  const store = createAddressListStore({ storage: () => storage, fetch: net.fetch, now: () => now })
  for (const source of LIST_SOURCES) if (source.id !== 'scamsniffer') store.setEnabled(source.id, false)
  await store.refreshStale([1])
  assert.ok(net.calls.every((url) => url.endsWith('blacklist/address.json')))
  const scam = store.getSnapshot().find((item) => item.id === 'scamsniffer')!
  assert.equal(scam.entries.length, 2)
  assert.equal(scam.fetchedAt, 0)
  assert.match(scam.error ?? '', /HTTP 500/)
  // The saved copy holds the parsed entries only, and survives a reload.
  const reloaded = createAddressListStore({ storage: () => storage, fetch: net.fetch, now: () => now })
  const again = reloaded.getSnapshot()
  assert.equal(again.find((item) => item.id === 'scamsniffer')?.entries.length, 2)
  assert.equal(again.find((item) => item.id === 'safe')?.enabled, false)
})

test('the store: adds, fetches and removes the lists of the user', async () => {
  const saved = new Map<string, string>()
  const storage: Storage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
  }
  const net = network({ 'team/allow.json': { body: [SANCTIONED] }, 'team/broken.json': { body: { no: 'array' } } })
  const store = createAddressListStore({ storage: () => storage, fetch: net.fetch, now: () => 1000 })
  const broken = 'https://lists.example.org/team/broken.json'
  store.addOwn([OWN_URL, OWN_URL, 'http://plain.example.org/x.json', broken], 'allow')
  await store.settled()
  const own = store.getSnapshot().filter((item) => item.own)
  assert.deepEqual(
    own.map((item) => [item.id, item.own?.kind, item.entries.length, item.error === null]),
    [
      [ownId(OWN_URL), 'allow', 1, true],
      [ownId(broken), 'allow', 0, false],
    ],
  )
  // The same URL is not added again, also not with the other kind.
  store.addOwn([OWN_URL], 'block')
  assert.equal(store.getSnapshot().filter((item) => item.own).length, 2)
  // The lists survive a reload.
  const reloaded = createAddressListStore({ storage: () => storage, fetch: net.fetch, now: () => 1000 })
  assert.equal(reloaded.getSnapshot().find((item) => item.id === ownId(OWN_URL))?.entries.length, 1)
  reloaded.removeOwn(ownId(OWN_URL))
  reloaded.removeOwn('ofac')
  assert.deepEqual(
    reloaded.getSnapshot().map((item) => item.id),
    [...LIST_SOURCES.map((source) => source.id), ownId(broken)],
  )
})

test('the store: a refresh keeps the chains of the last fetch', async () => {
  // A chain with no Uniswap file answers HTTP 404, and has no entries.
  const net = network({ '/1.json': { body: uniswap1 } })
  const store = createAddressListStore({ storage: () => throwing, fetch: net.fetch, now: () => 1000 })
  await store.refresh('uniswap', [1, 10])
  await store.refresh('uniswap', [8453])
  assert.deepEqual(store.getSnapshot().find((item) => item.id === 'uniswap')?.chains, [8453, 1, 10])
  assert.deepEqual(
    net.calls.slice(2).map((url) => url.split('/').at(-1)),
    ['8453.json', '1.json', '10.json'],
  )
})

test('the store: settled waits for the fetches that run now', async () => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  const fetch: Fetch = async () => {
    await held
    return new Response(JSON.stringify(scamSniffer))
  }
  const store = createAddressListStore({ storage: () => throwing, fetch, now: () => 1000 })
  await store.settled()
  void store.refresh('scamsniffer', [1])
  let done = false
  const settled = store.settled().then(() => (done = true))
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(done, false)
  release()
  await settled
  assert.equal(store.getSnapshot().find((item) => item.id === 'scamsniffer')?.entries.length, 2)
})
