import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  isHeader,
  isRemoteHttp,
  isRpcUrl,
  loadRpcSettings,
  migrateChains,
  nextRpcId,
  NO_SETTINGS,
  MAX_CUSTOM_RPCS,
  parseRpcSettings,
  withCustomRpc,
  withEdit,
  withoutCustomRpc,
  withoutProvider,
  withProvider,
  type RpcSettings,
} from '../src/rpc/settings.ts'

const full: RpcSettings = {
  providers: [
    { id: 'drpc', secret: 'abcdefgh1234' },
    { id: 'quicknode', secret: 'my-name:0123456789ab' },
  ],
  customRpcs: [
    { id: 'custom-1', chainId: 8453, url: 'https://base.my.node', headers: [{ name: 'x-api-key', value: 'secret' }] },
    { id: 'custom-4', chainId: 777, url: 'http://localhost:8545', headers: [] },
  ],
  edits: { 1: { rpc: 'drpc', consensusRpc: 'https://beacon.my.node', blockscout: '' }, 8453: { rpc: 'custom-1' } },
  added: [{ id: 777, name: 'Mine' }],
}

test('the settings survive a reload', () => {
  assert.deepEqual(parseRpcSettings(JSON.parse(JSON.stringify(full))), full)
  assert.deepEqual(loadRpcSettings(JSON.stringify(full), null), full)
})

test('a fresh install has no settings', () => {
  assert.deepEqual(loadRpcSettings(null, null), NO_SETTINGS)
  for (const bad of ['not json', '5', '[]', 'null']) assert.deepEqual(loadRpcSettings(bad, null), NO_SETTINGS)
})

test('a part with a bad value is dropped, not the rest', () => {
  const settings = parseRpcSettings({
    providers: [
      { id: 'drpc', secret: 'abcdefgh1234' },
      { id: 'drpc', secret: 'second-key-of-drpc' },
      { id: 'alchemy', secret: 'has/a/slash' },
      { id: 'nobody', secret: 'abcdefgh1234' },
      { id: 'quicknode', secret: 'https://my-name.quiknode.pro/0123456789ab/' },
    ],
    customRpcs: [
      { id: 'custom-1', chainId: 1, url: 'https://ok.example', headers: [{ name: 'bad name', value: 'x' }] },
      { id: 'custom-1', chainId: 1, url: 'https://twice.example', headers: [] },
      { id: 'other-2', chainId: 1, url: 'https://ok.example', headers: [] },
      { id: 'custom-3', chainId: 0, url: 'https://ok.example', headers: [] },
      { id: 'custom-5', chainId: 1, url: 'ftp://ok.example', headers: [] },
    ],
    edits: {
      1: { consensusRpc: 'not a url', etherscan: 'http://plain.example', blockscoutApi: '' },
      x: { rpc: 'free' },
    },
    added: [
      { id: 1, name: 'A chain of the list' },
      { id: 777, name: '  Mine  ' },
      { id: 777, name: 'Twice' },
      { id: 5 },
    ],
  })
  assert.deepEqual(settings.providers, [{ id: 'drpc', secret: 'abcdefgh1234' }])
  assert.deepEqual(settings.customRpcs, [{ id: 'custom-1', chainId: 1, url: 'https://ok.example', headers: [] }])
  assert.deepEqual(settings.edits, { 1: { blockscoutApi: '' } })
  assert.deepEqual(settings.added, [{ id: 777, name: 'Mine' }])
})

test('an endpoint is an http or https URL', () => {
  for (const url of ['https://node.example/path?key=1', 'http://localhost:8545', 'http://127.0.0.1:8545']) {
    assert.ok(isRpcUrl(url), url)
  }
  for (const url of ['', 'node.example', 'ftp://node.example', 'https://a b', 'javascript:alert(1)', 5, null]) {
    assert.ok(!isRpcUrl(url), String(url))
  }
})

test('an http URL of another machine is remote', () => {
  for (const url of ['http://node.example:8545', 'http://192.168.1.5:8545', 'http://[::1]:8545']) {
    assert.ok(isRemoteHttp(url), url)
  }
  for (const url of ['http://localhost:8545', 'http://127.0.0.1:8545/x', 'https://node.example', 'not a url']) {
    assert.ok(!isRemoteHttp(url), url)
  }
})

test('a header has a name of token characters and a value of one line', () => {
  assert.ok(isHeader({ name: 'x-api-key', value: 'abc def' }))
  assert.ok(isHeader({ name: 'Authorization', value: 'Bearer abc.def' }))
  for (const bad of [
    { name: '', value: 'x' },
    { name: 'two words', value: 'x' },
    { name: 'x-key:', value: 'x' },
    { name: 'x-key', value: 'line\r\nInjected: 1' },
    { name: 'x-key', value: 'x'.repeat(2049) },
    { name: 'x-key', value: 'price €5' },
    { name: 'x-key' },
    null,
  ]) {
    assert.ok(!isHeader(bad), JSON.stringify(bad))
  }
})

test('the id of a new custom RPC is not one of the list', () => {
  assert.equal(nextRpcId(NO_SETTINGS), 'custom-1')
  assert.equal(nextRpcId(full), 'custom-5')
})

// The chain list that an older version saved.
const old = (changes: object[]) => [
  {
    id: 1,
    name: 'Ethereum Mainnet',
    mode: 'helios',
    executionRpc: 'https://eth.blockrazor.xyz',
    consensusRpc: 'https://ethereum-beacon-api.publicnode.com',
    etherscan: 'https://etherscan.io',
    blockscout: 'https://eth.blockscout.com',
  },
  ...changes,
]

test('the chain list of an older version with no change gives no settings', () => {
  assert.deepEqual(migrateChains(old([])), NO_SETTINGS)
  assert.deepEqual(loadRpcSettings(null, JSON.stringify(old([]))), NO_SETTINGS)
  assert.deepEqual(loadRpcSettings(null, 'not json'), NO_SETTINGS)
})

test('an endpoint that the user chose in an older version becomes a custom RPC', () => {
  const settings = migrateChains([
    { ...old([])[0], executionRpc: 'https://my.node', consensusRpc: 'https://my.beacon' },
  ])
  assert.deepEqual(settings.customRpcs, [{ id: 'custom-1', chainId: 1, url: 'https://my.node', headers: [] }])
  assert.deepEqual(settings.edits, { 1: { consensusRpc: 'https://my.beacon' } })
})

test('a retired default endpoint of an older version is not a choice of the user', () => {
  const sepolia = {
    id: 11155111,
    name: 'Sepolia',
    mode: 'helios',
    executionRpc: 'https://sepolia.gateway.tenderly.co',
    consensusRpc: 'https://ethereum-sepolia-beacon-api.publicnode.com',
  }
  assert.deepEqual(migrateChains([{ ...old([])[0], executionRpc: 'https://eth.drpc.org' }, sepolia]), NO_SETTINGS)
})

test('a chain that the user added in an older version stays, with its RPC', () => {
  const settings = migrateChains(
    old([
      {
        id: 777,
        name: 'Mine',
        mode: 'rpc',
        executionRpc: 'https://rpc.mine',
        custom: true,
        blockscout: 'https://scout.mine',
      },
      { id: 8453, name: 'My Base', mode: 'rpc', executionRpc: 'https://base.mine', custom: true },
      { id: 778, name: 'No endpoint', mode: 'rpc', executionRpc: 'nothing', custom: true },
    ]),
  )
  assert.deepEqual(settings.added, [{ id: 777, name: 'Mine' }])
  assert.deepEqual(settings.customRpcs, [
    { id: 'custom-1', chainId: 777, url: 'https://rpc.mine', headers: [] },
    { id: 'custom-2', chainId: 8453, url: 'https://base.mine', headers: [] },
  ])
  assert.deepEqual(settings.edits, { 777: { blockscout: 'https://scout.mine' } })
})

test('an explorer that the user changed or turned off in an older version stays so', () => {
  const settings = migrateChains([{ ...old([])[0], etherscan: '', blockscout: 'https://scout.example' }])
  assert.deepEqual(settings.edits, { 1: { etherscan: '', blockscout: 'https://scout.example' } })
  assert.deepEqual(settings.customRpcs, [])
})

test('the saved settings win over the chain list of an older version', () => {
  const stored = JSON.stringify({ ...NO_SETTINGS, providers: [{ id: 'drpc', secret: 'abcdefgh1234' }] })
  const oldChains = JSON.stringify([{ ...old([])[0], executionRpc: 'https://my.node' }])
  assert.deepEqual(loadRpcSettings(stored, oldChains).customRpcs, [])
})

test('withProvider and withoutProvider: a new key keeps the place, and a removed provider is no choice', () => {
  const again = withProvider(full, 'drpc', 'zyxwvuts9876')
  assert.deepEqual(again.providers, [
    { id: 'drpc', secret: 'zyxwvuts9876' },
    { id: 'quicknode', secret: 'my-name:0123456789ab' },
  ])
  assert.deepEqual(withProvider(full, 'alchemy', 'alchemykey12').providers.at(-1), {
    id: 'alchemy',
    secret: 'alchemykey12',
  })
  const without = withoutProvider(full, 'drpc')
  assert.deepEqual(
    without.providers.map((provider) => provider.id),
    ['quicknode'],
  )
  // The other edits of the chain stay.
  assert.deepEqual(without.edits[1], { consensusRpc: 'https://beacon.my.node', blockscout: '' })
  assert.deepEqual(without.edits[8453], { rpc: 'custom-1' })
  assert.deepEqual(parseRpcSettings(without), without)
})

test('withCustomRpc: a new id, and a chain that is not in the list gets a name', () => {
  const known = withCustomRpc(full, { chainId: 1, url: 'https://my.node', headers: [] }, null)
  assert.equal(known?.id, 'custom-5')
  assert.deepEqual(known?.settings.customRpcs.at(-1), {
    id: 'custom-5',
    chainId: 1,
    url: 'https://my.node',
    headers: [],
  })
  assert.equal(known?.settings.added, full.added)
  const fresh = withCustomRpc(full, { chainId: 999_001, url: 'https://new.node', headers: [] }, '  New chain ')
  assert.deepEqual(fresh?.settings.added.at(-1), { id: 999_001, name: 'New chain' })
  const unnamed = withCustomRpc(full, { chainId: 999_002, url: 'https://new.node', headers: [] }, null)
  assert.deepEqual(unnamed?.settings.added.at(-1), { id: 999_002, name: 'Chain 999002' })
  if (fresh) assert.deepEqual(parseRpcSettings(fresh.settings), fresh.settings)
  const crowded = {
    ...NO_SETTINGS,
    customRpcs: Array.from({ length: MAX_CUSTOM_RPCS }, (_, index) => ({
      id: `custom-${index + 1}`,
      chainId: 1,
      url: 'https://my.node',
      headers: [],
    })),
  }
  assert.equal(withCustomRpc(crowded, { chainId: 1, url: 'https://my.node', headers: [] }, null), null)
})

test('withoutCustomRpc: the choice of it goes, and an added chain goes with its last RPC', () => {
  const base = withoutCustomRpc(full, 'custom-1')
  assert.deepEqual(
    base.customRpcs.map((rpc) => rpc.id),
    ['custom-4'],
  )
  assert.equal(base.edits[8453], undefined)
  assert.deepEqual(base.added, full.added)
  const edited = withEdit(full, 777, { blockscout: 'https://scout.mine.example' })
  const gone = withoutCustomRpc(edited, 'custom-4')
  assert.deepEqual(gone.added, [])
  assert.equal(gone.edits[777], undefined)
  assert.deepEqual(parseRpcSettings(gone), gone)
})

test('withEdit: a field changes, and undefined gives the built-in setting back', () => {
  const chosen = withEdit(NO_SETTINGS, 1, { rpc: 'free' })
  assert.deepEqual(chosen.edits, { 1: { rpc: 'free' } })
  const more = withEdit(chosen, 1, { consensusRpc: 'https://beacon.my.node' })
  assert.deepEqual(more.edits[1], { rpc: 'free', consensusRpc: 'https://beacon.my.node' })
  assert.deepEqual(withEdit(more, 1, { rpc: undefined }).edits[1], { consensusRpc: 'https://beacon.my.node' })
  assert.deepEqual(withEdit(chosen, 1, { rpc: undefined }).edits, {})
  // An empty explorer field is a setting: the explorer is off.
  assert.deepEqual(withEdit(NO_SETTINGS, 1, { blockscout: '' }).edits, { 1: { blockscout: '' } })
  assert.deepEqual(NO_SETTINGS.edits, {})
})
