import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getAddress } from 'ethers'
import type { ExplorerStatus } from '../src/context/explorers.ts'
import { ERC7730_NAME, type Hit } from '../src/context/lists.ts'
import type { AccountProfile, Fact, Profile } from '../src/context/profile.ts'
import type { Context, ExplorerRow } from '../src/context/run.ts'
import type { Contract } from '../src/gates/contracts.ts'
import type { Frame, Simulation } from '../src/gates/simulation.ts'
import type { Found } from '../src/gates/sourcify.ts'
import type { TimedLine, Verification } from '../src/gates/verification.ts'
import type { Verified } from '../src/gates/verify.ts'
import type { Hex } from '../src/messages.ts'
import {
  blockListsOf,
  checkLines,
  deploymentOf,
  providersOf,
  remoteNameOf,
  sourceNote,
  targetOf,
  trustedListsOf,
} from '../src/review/contract.ts'

const YOU: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const PROXY: Hex = '0x1000000000000000000000000000000000000001'
const IMPL: Hex = '0x2000000000000000000000000000000000000002'
const POOL: Hex = '0x3000000000000000000000000000000000000003'
const FRIEND: Hex = '0x4000000000000000000000000000000000000004'
const OLD: Hex = '0x5000000000000000000000000000000000000005'
const LABELLED: Hex = '0x6000000000000000000000000000000000000006'
const ETH = 10n ** 18n
const ETHER = { name: 'Ether', symbol: 'ETH', decimals: 18 }
const SOURCIFY = (address: Hex) => `https://repo.sourcify.dev/1/${getAddress(address)}`

const claim = (name: string, change: Partial<Found> = {}): Found => ({
  runtimeMatch: 'exact_match',
  creationMatch: 'match',
  language: 'Solidity',
  compilerVersion: '0.8.20+commit.a1b79de6',
  name,
  path: `src/${name}.sol`,
  abi: null,
  stdJsonInput: { language: 'Solidity', sources: {}, settings: { optimizer: { enabled: true, runs: 200 } } },
  deployment: null,
  proxyType: null,
  implementations: [],
  verifiedAt: Date.parse('2020-06-05T12:00:00Z'),
  ...change,
})

const passed = (found: Found): Contract['sourcify'] => ({
  status: 'passed',
  value: { claim: found, abi: [] } as unknown as Verified,
})
const NOT_VERIFIED: Contract['sourcify'] = {
  status: 'failed',
  reason: 'not verified on Sourcify',
  cause: { kind: 'not verified' },
}

const contract = (address: Hex, sourcify: Contract['sourcify'], code: Hex = '0x60'): Contract => ({
  address,
  foundBy: 'request',
  helios: { status: 'passed', value: { address, block: 100, code } },
  sourcify,
})

const verification = (contracts: Contract[], simulation: Verification['simulation'] = { status: 'waiting' }) =>
  ({ chainId: 1, contracts, simulation }) as Verification

const explorerRow = (explorer: ExplorerRow['explorer'], result: ExplorerStatus | null): ExplorerRow => ({
  explorer,
  host: `${explorer}.example`,
  builtIn: true,
  link: `https://${explorer}.example/address`,
  state: result === null ? { status: 'running' } : { status: 'done', result },
})

const context = (change: Partial<Context> = {}): Context => ({
  status: 'done',
  explorers: {},
  profiles: {},
  accounts: {},
  lines: [],
  ...change,
})

const known = <T>(value: T) => ({ state: 'known' as const, value, proof: false, source: 'Blockscout' })
const PENDING = { state: 'pending' as const, source: 'Blockscout' }
const UNKNOWN_FACT = { state: 'unknown' as const, reason: 'HTTP 503' }

const profile = (change: Partial<Profile> = {}): Profile =>
  ({
    name: known(null),
    implementations: known([]),
    deployment: UNKNOWN_FACT,
    deployedAt: UNKNOWN_FACT,
    eth: UNKNOWN_FACT,
    deployer: {
      address: UNKNOWN_FACT,
      kind: UNKNOWN_FACT,
      nonce: UNKNOWN_FACT,
      firstTransaction: UNKNOWN_FACT,
      eth: UNKNOWN_FACT,
    },
    security: { blockscout: known('ok'), goPlus: { state: 'off' } },
    ...change,
  }) as Profile

const frame = (depth: number, kind: Frame['kind'], address: Hex, context: Hex = address): Frame => ({
  depth,
  kind,
  address,
  context,
  selector: null,
  value: 0n,
  error: null,
  revert: null,
})

// You call PROXY, and the code of IMPL runs on its storage.
const run = {
  calls: [
    {
      call: { from: YOU, to: PROXY, data: '0x', value: 0n, gas: null },
      frames: [frame(0, 'call', PROXY), frame(1, 'delegatecall', IMPL, PROXY)],
      error: null,
      logs: [],
      gas: 0n,
    },
  ],
  touched: [],
} as unknown as Simulation

test('targetOf: a contract that this machine verified, with the rows of its compilation', () => {
  const pool = contract(POOL, passed(claim('Pool')))
  assert.deepEqual(targetOf(pool, verification([pool]), null, YOU), {
    address: getAddress(POOL),
    name: 'Pool',
    source: 'local',
    sourceReason: null,
    remote: [{ name: 'Sourcify', state: 'verified', what: 'exact match, since 5 June 2020', url: SOURCIFY(POOL) }],
    proxy: null,
    facts: [
      ['Contract', 'src/Pool.sol:Pool'],
      ['Language', 'Solidity'],
      ['Compiler', 'solc 0.8.20+commit.a1b79de6'],
      ['Optimizer', 'on, 200 runs'],
      ['EVM version', 'default'],
    ],
    others: [],
  })
})

test('targetOf: the compilation of Vyper code, with the optimizer off and a named EVM version', () => {
  const settings = { optimizer: { enabled: false, runs: 200 }, evmVersion: 'paris' }
  const found = claim('Vault', {
    language: 'Vyper',
    compilerVersion: '0.3.10',
    stdJsonInput: { language: 'Vyper', sources: {}, settings },
    runtimeMatch: null,
    verifiedAt: null,
  })
  const vault = contract(POOL, passed(found))
  const target = targetOf(vault, verification([vault]), null, YOU)
  assert.deepEqual(target.facts.slice(2), [
    ['Compiler', 'vyper 0.3.10'],
    ['Optimizer', 'off'],
    ['EVM version', 'paris'],
  ])
  // With no runtime match, the creation match shows. No date: no "since".
  assert.equal(target.remote[0].what, 'match')
})

test('targetOf: the state of the source code, from the gate and from the remote sources', () => {
  const target = (sourcify: Contract['sourcify'], rows: ExplorerRow[] = []) => {
    const pool = contract(POOL, sourcify)
    return targetOf(pool, verification([pool]), context({ explorers: { [POOL]: rows } }), YOU)
  }
  const source = (sourcify: Contract['sourcify'], rows?: ExplorerRow[]) => target(sourcify, rows).source
  const verified = explorerRow('etherscan', { kind: 'verified', name: 'Pool', partial: false })
  const differs = {
    status: 'failed',
    reason: 'the code differs',
    cause: { kind: 'not reproduced', claim: claim('Pool') },
  }
  assert.equal(source(passed(claim('Pool'))), 'local')
  assert.equal(source({ status: 'waiting' }), 'compiling')
  assert.equal(source({ status: 'running' }, [verified]), 'compiling')
  assert.equal(source(differs as Contract['sourcify'], [verified]), 'differs')
  assert.equal(target(differs as Contract['sourcify']).sourceReason, 'the code differs')
  assert.equal(source(NOT_VERIFIED, [verified]), 'remote')
  assert.equal(source(NOT_VERIFIED, [explorerRow('etherscan', { kind: 'not verified' })]), 'none')
  assert.equal(source(NOT_VERIFIED), 'none')
  // Whose claim the name in the source code is.
  const note = (sourcify: Contract['sourcify'], rows?: ExplorerRow[]) => sourceNote(target(sourcify, rows))
  assert.equal(note(passed(claim('Pool'))), 'Verified on this machine.')
  assert.equal(
    note({ status: 'running' }, [verified]),
    'A claim of Sourcify. This machine is compiling the source code.',
  )
  assert.equal(note(differs as Contract['sourcify']), 'A claim of Sourcify. The check on this machine failed.')
  assert.equal(note(NOT_VERIFIED, [verified]), 'A claim of Etherscan. Not checked on this machine.')
  assert.equal(note(NOT_VERIFIED), null)
})

test('targetOf: the answer of Sourcify for each state of its gate', () => {
  const answer = (sourcify: Contract['sourcify']) => {
    const pool = contract(POOL, sourcify)
    const [{ state, what }] = targetOf(pool, verification([pool]), null, YOU).remote
    return [state, what]
  }
  const differs = {
    status: 'failed',
    reason: 'the code differs',
    cause: { kind: 'not reproduced', claim: claim('Pool') },
  }
  assert.deepEqual(answer({ status: 'waiting' }), ['running', null])
  assert.deepEqual(answer({ status: 'running' }), ['running', null])
  assert.deepEqual(answer(NOT_VERIFIED), ['not verified', null])
  // Sourcify still claims the match that this machine did not reproduce.
  assert.deepEqual(answer(differs as Contract['sourcify']), ['verified', 'exact match, since 5 June 2020'])
  assert.deepEqual(answer({ status: 'failed', reason: 'HTTP 503' }), ['unknown', 'HTTP 503'])
  assert.deepEqual(answer({ status: 'skipped', reason: 'the code was not read' }), ['unknown', 'the code was not read'])
})

test('targetOf: the explorers in the order of the page, then Sourcify, each with its answer', () => {
  const pool = contract(POOL, NOT_VERIFIED)
  const remote = (rows: ExplorerRow[]) =>
    targetOf(pool, verification([pool]), context({ explorers: { [POOL]: rows } }), YOU).remote
  assert.deepEqual(
    remote([
      explorerRow('etherscan', { kind: 'verified', name: 'Pool', partial: true }),
      explorerRow('blockscout', { kind: 'verified', name: 'Pool', partial: false }),
    ]),
    [
      { name: 'Blockscout', state: 'verified', what: null, url: 'https://blockscout.example/address' },
      { name: 'Etherscan', state: 'verified', what: 'partial match', url: 'https://etherscan.example/address' },
      { name: 'Sourcify', state: 'not verified', what: null, url: SOURCIFY(POOL) },
    ],
  )
  assert.deepEqual(
    remote([
      explorerRow('etherscan', { kind: 'no key' }),
      explorerRow('etherscan', { kind: 'unknown', reason: 'rate limited', limited: true }),
      explorerRow('etherscan', { kind: 'not verified' }),
      { ...explorerRow('etherscan', null), link: null },
    ])
      .slice(0, 4)
      .map(({ state, what, url }) => [state, what, url]),
    [
      ['unknown', 'not asked, no API key in the settings', 'https://etherscan.example/address'],
      ['unknown', 'rate limited', 'https://etherscan.example/address'],
      ['not verified', null, 'https://etherscan.example/address'],
      ['running', null, null],
    ],
  )
})

test('targetOf: with no source code on this machine, the name and the compilation that an explorer claims', () => {
  const pool = contract(POOL, NOT_VERIFIED)
  const rows = [
    explorerRow('etherscan', { kind: 'verified', name: 'Pool', partial: false, compiler: 'v0.8.20+commit.a1b79de6' }),
    explorerRow('blockscout', { kind: 'verified', name: null, partial: false }),
  ]
  const target = targetOf(pool, verification([pool]), context({ explorers: { [POOL]: rows } }), YOU)
  assert.equal(target.name, 'Pool')
  // Blockscout comes first and names nothing, so the rows are those of Etherscan.
  assert.deepEqual(target.facts, [
    ['Contract', 'Pool'],
    ['Compiler', 'v0.8.20+commit.a1b79de6'],
  ])
  assert.deepEqual(targetOf(pool, verification([pool]), context(), YOU).facts, [])
  assert.equal(targetOf(pool, verification([pool]), null, YOU).name, null)
})

test('targetOf: the implementations that Sourcify names, marked if they ran, then the others that ran', () => {
  const found = claim('TokenProxy', {
    proxyType: 'EIP1967Proxy',
    implementations: [
      { address: OLD, name: 'TokenV1' },
      { address: IMPL, name: null },
    ],
  })
  const proxy = contract(PROXY, passed(found))
  const contracts = [proxy, contract(IMPL, passed(claim('Token')))]
  assert.deepEqual(targetOf(proxy, verification(contracts, { status: 'passed', value: run }), null, YOU).proxy, {
    type: 'EIP1967Proxy',
    implementations: [
      { address: getAddress(OLD), name: 'TokenV1', used: false },
      { address: getAddress(IMPL), name: 'Token', used: true },
    ],
  })
  // Before the simulation, no implementation ran.
  assert.deepEqual(
    targetOf(proxy, verification(contracts), null, YOU).proxy?.implementations.map((item) => item.used),
    [false, false],
  )
  const plain = contract(PROXY, passed(claim('TokenProxy')))
  assert.deepEqual(
    targetOf(plain, verification([plain, contracts[1]], { status: 'passed', value: run }), null, YOU).proxy,
    {
      type: null,
      implementations: [{ address: getAddress(IMPL), name: 'Token', used: true }],
    },
  )
})

test('targetOf: for a contract that Sourcify does not know, the implementations that Blockscout names', () => {
  const proxy = contract(PROXY, NOT_VERIFIED)
  const named = profile({ implementations: known([{ address: IMPL, name: 'Token' }]) })
  const proxyOf = (profiles: Context['profiles']) =>
    targetOf(proxy, verification([proxy]), context({ profiles }), YOU).proxy
  assert.deepEqual(proxyOf({ [PROXY]: named }), {
    type: null,
    implementations: [{ address: getAddress(IMPL), name: 'Token', used: false }],
  })
  assert.equal(proxyOf({ [PROXY]: profile({ implementations: PENDING }) }), null)
  assert.equal(proxyOf({}), null)
})

test('targetOf: the other contracts with code, each with the state of its source code', () => {
  const target = contract(POOL, passed(claim('Pool')))
  const contracts = [
    target,
    contract(PROXY, passed(claim('TokenProxy'))),
    contract(IMPL, { status: 'running' }),
    contract(OLD, NOT_VERIFIED),
    contract(LABELLED, NOT_VERIFIED),
    contract(FRIEND, { status: 'skipped', reason: 'no code' }, '0x'),
  ]
  const explorers = {
    [OLD]: [
      explorerRow('etherscan', { kind: 'verified', name: 'TokenV1', partial: false }),
      explorerRow('blockscout', { kind: 'verified', name: null, partial: false }),
    ],
    [LABELLED]: [explorerRow('etherscan', { kind: 'not verified' })],
  }
  const profiles = { [LABELLED]: profile({ name: known('A label') }) }
  assert.deepEqual(targetOf(target, verification(contracts), context({ explorers, profiles }), YOU).others, [
    { name: 'TokenProxy', address: getAddress(PROXY), state: 'verified', by: [] },
    { name: 'Unknown contract', address: getAddress(IMPL), state: 'pending', by: [] },
    { name: 'TokenV1', address: getAddress(OLD), state: 'remote', by: ['Blockscout', 'Etherscan'] },
    { name: 'A label', address: getAddress(LABELLED), state: 'unverified', by: [] },
  ])
})

test('targetOf: another contract that is a proxy has the name of the code that ran on it', () => {
  const target = contract(POOL, passed(claim('Pool')))
  const contracts = [target, contract(PROXY, passed(claim('TokenProxy'))), contract(IMPL, passed(claim('Token')))]
  const { others } = targetOf(target, verification(contracts, { status: 'passed', value: run }), null, YOU)
  assert.deepEqual(
    others.map((other) => other.name),
    ['Token (proxy)', 'Token'],
  )
})

test('remoteNameOf: the name of an explorer with the source code, else the label of Blockscout', () => {
  const explorers = {
    [POOL]: [
      explorerRow('blockscout', null),
      explorerRow('blockscout', { kind: 'verified', name: null, partial: false }),
      explorerRow('etherscan', { kind: 'verified', name: 'Pool', partial: false }),
    ],
    [OLD]: [explorerRow('etherscan', { kind: 'not verified' })],
  }
  const profiles = { [POOL]: profile({ name: known('A label') }), [OLD]: profile({ name: known('Old token') }) }
  const all = context({ explorers, profiles })
  assert.equal(remoteNameOf(all, POOL), 'Pool')
  assert.equal(remoteNameOf(all, OLD), 'Old token')
  assert.equal(remoteNameOf(context({ profiles: { [OLD]: profile({ name: PENDING }) } }), OLD), null)
  assert.equal(remoteNameOf(context({ profiles: { [OLD]: profile() } }), OLD), null)
  assert.equal(remoteNameOf(all, FRIEND), null)
  assert.equal(remoteNameOf(null, POOL), null)
})

const hit = (list: string, kind: Hit['kind'], label = 'a label'): Hit => ({ list, kind, label, link: null })

test('trustedListsOf: the allow lists once each, with the registry and the token lists in words', () => {
  const hits = [
    hit('Safe deployments', 'allow', 'Safe v1.4.1'),
    hit('Safe deployments', 'allow', 'Safe v1.3.0'),
    hit(ERC7730_NAME, 'allow'),
    hit('PQ1', 'allow', 'token'),
    hit('Uniswap Labs Default Token List', 'allow', 'token'),
    hit('OFAC sanctions', 'block'),
  ]
  assert.deepEqual(trustedListsOf(hits), [
    'Safe deployments',
    'Clear Signing registry',
    'PQ1 token list',
    'Uniswap Labs Default Token List',
  ])
  assert.deepEqual(trustedListsOf([]), [])
  // The address book shows the name that the user gave.
  assert.deepEqual(
    trustedListsOf([
      { list: 'Your Address Book', kind: 'allow', label: 'My Ledger', link: null },
      { list: 'Your Address Book', kind: 'allow', label: '', link: null },
    ]),
    ['Your Address Book · My Ledger', 'Your Address Book'],
  )
})

test('blockListsOf: the block lists once each', () => {
  const hits = [
    hit('OFAC sanctions', 'block'),
    hit('PQ1', 'allow'),
    hit('OFAC sanctions', 'block'),
    hit('ScamSniffer', 'block'),
  ]
  assert.deepEqual(blockListsOf(hits), ['OFAC sanctions', 'ScamSniffer'])
})

test('providersOf: the answer of Blockscout and of GoPlus, for each state', () => {
  const flags = [
    { id: 'phishing_activities', text: 'phishing' },
    { id: 'mixer', text: 'mixer' },
  ]
  const answers = (blockscout: Fact<'ok' | 'scam'>, goPlus: Profile['security']['goPlus']) =>
    providersOf(profile({ security: { blockscout, goPlus } })).map(({ name, answer, state }) => [name, answer, state])
  assert.deepEqual(answers(known('ok'), known({ flags: [], sources: ['GoPlus'] })), [
    ['Blockscout', 'no flags', 'good'],
    ['GoPlus', 'no flags', 'good'],
  ])
  assert.deepEqual(answers(known('scam'), known({ flags, sources: ['SlowMist'] })), [
    ['Blockscout', 'marked as a scam', 'bad'],
    ['GoPlus', 'phishing · mixer', 'bad'],
  ])
  assert.deepEqual(answers(PENDING, { state: 'pending', source: 'GoPlus' }), [
    ['Blockscout', 'asking', 'running'],
    ['GoPlus', 'asking', 'running'],
  ])
  assert.deepEqual(answers(UNKNOWN_FACT, { state: 'unknown', reason: 'timeout' }), [
    ['Blockscout', 'unknown · HTTP 503', 'unknown'],
    ['GoPlus', 'unknown · timeout', 'unknown'],
  ])
  assert.deepEqual(answers(known('ok'), { state: 'off' })[1], ['GoPlus', 'not asked · off in the settings', 'unknown'])
})

test('providersOf: a warning has its reasons and its sources', () => {
  const flags = [
    { id: 'honeypot_related_address', text: 'related to a honeypot' },
    { id: 'a_new_flag', text: 'new' },
  ]
  const [blockscout, goPlus] = providersOf(
    profile({ security: { blockscout: known('scam'), goPlus: known({ flags, sources: ['GoPlus', 'SlowMist'] }) } }),
  )
  assert.deepEqual(goPlus.reasons, [
    {
      text: 'related to a honeypot',
      meaning:
        'The address created or owns a honeypot token, a token that a buyer cannot sell, or it created scam tokens.',
      field: 'honeypot_related_address',
    },
    { text: 'new', meaning: '', field: 'a_new_flag' },
  ])
  assert.deepEqual(goPlus.sources, ['GoPlus', 'SlowMist'])
  assert.equal(blockscout.reasons[0].text, 'marked as a scam')
  assert.deepEqual(blockscout.sources, ['Blockscout'])
  // No warning: no reason.
  const calm = providersOf(
    profile({ security: { blockscout: known('ok'), goPlus: known({ flags: [], sources: ['GoPlus'] }) } }),
  )
  assert.deepEqual(
    calm.map((provider) => [provider.reasons, provider.sources, provider.open]),
    [
      [[], [], undefined],
      [[], [], undefined],
    ],
  )
})

test('providersOf: the public Blockscout answered in place of the PRO API', () => {
  const security = { blockscout: known('ok' as const), goPlus: known({ flags: [], sources: ['GoPlus'] }) }
  assert.deepEqual(
    providersOf(profile({ security }), true).map((provider) => provider.open),
    [true, undefined],
  )
})

test('providersOf: an account has the same two answers', () => {
  const account = { blockscout: known('scam'), goPlus: { state: 'off' } } as AccountProfile
  assert.deepEqual(
    providersOf(account).map((provider) => provider.answer),
    ['marked as a scam', 'not asked · off in the settings'],
  )
})

test('deploymentOf: the day, the block, the transaction, the balance and the deployer', () => {
  const HASH: Hex = `0x${'ab'.repeat(32)}`
  const view = deploymentOf(
    profile({
      deployment: known({ transactionHash: HASH, block: 10_207_858 }),
      deployedAt: known(Date.parse('2020-06-05T12:00:00Z')),
      eth: known(25n * 10n ** 17n),
      deployer: {
        address: known(FRIEND),
        kind: known('account'),
        nonce: known(1234n),
        firstTransaction: known({ hash: HASH, block: 1, time: Date.parse('2018-01-02T00:00:00Z') }),
        eth: known(ETH),
      } as Profile['deployer'],
    }),
    { name: 'POL', symbol: 'POL', decimals: 18 },
  )
  assert.deepEqual(view, {
    deployed: '5 June 2020',
    block: 10_207_858,
    creationTx: HASH,
    balance: '2.5 POL',
    deployer: {
      address: getAddress(FRIEND),
      kind: 'an account',
      sent: '1,234',
      first: '2 January 2018',
      balance: '1 POL',
    },
    running: false,
  })
})

test('deploymentOf: null for each fact that is not known, and no deployer with no address', () => {
  assert.deepEqual(deploymentOf(profile(), ETHER), {
    deployed: null,
    block: null,
    creationTx: null,
    balance: null,
    deployer: null,
    running: false,
  })
})

test('deploymentOf: a deployer that is a contract has no count of transactions', () => {
  const deployer = {
    address: known(FRIEND),
    kind: known('contract'),
    nonce: { state: 'contract' },
    firstTransaction: known(null),
    eth: PENDING,
  } as Profile['deployer']
  assert.deepEqual(deploymentOf(profile({ deployer }), ETHER).deployer, {
    address: getAddress(FRIEND),
    kind: 'a contract',
    sent: null,
    first: null,
    balance: null,
  })
})

test('deploymentOf: running while the deployment, its day, the balance or the deployer is pending', () => {
  const running = (change: Partial<Profile>) => deploymentOf(profile(change), ETHER).running
  assert.equal(running({ deployment: PENDING }), true)
  assert.equal(running({ deployedAt: PENDING }), true)
  assert.equal(running({ eth: PENDING }), true)
  assert.equal(running({ deployer: { ...profile().deployer, address: PENDING } }), true)
  // The facts about the deployer do not count.
  assert.equal(running({ deployer: { ...profile().deployer, eth: PENDING, kind: PENDING } }), false)
})

test('targetOf: while the check runs, the page shows the answer of Sourcify as a claim', () => {
  const found = claim('Lido')
  const running: Contract = { ...contract(PROXY, { status: 'running' }), claim: found }
  const view = targetOf(running, verification([running]), null, YOU)
  assert.equal(view.name, 'Lido')
  assert.equal(view.source, 'compiling')
  assert.equal(view.remote.at(-1)?.state, 'verified')
  // Sourcify did not answer yet.
  const asked = targetOf(contract(PROXY, { status: 'waiting' }), verification([]), null, YOU)
  assert.equal(asked.name, null)
  assert.equal(asked.source, 'compiling')
  assert.equal(asked.remote.at(-1)?.state, 'running')
  // Sourcify has nothing: there is nothing to compile.
  const nothing: Contract = { ...contract(PROXY, { status: 'waiting' }), claim: null }
  const none = targetOf(nothing, verification([nothing]), null, YOU)
  assert.equal(none.source, 'none')
  assert.equal(none.remote.at(-1)?.state, 'not verified')
})

test('checkLines: the lines of one contract, with the read of its code first', () => {
  const line = (text: string, source: TimedLine['source'], address?: Hex): TimedLine => ({
    text,
    source,
    at: 0,
    address,
  })
  const lines = [
    line(`looking up ${PROXY}`, 'sourcify', PROXY),
    line('chain ready', 'helios'),
    line(`eth_getCode ${POOL} · 10 bytes`, 'helios', POOL),
    line(`eth_getCode ${PROXY} · 20 bytes`, 'helios', PROXY),
    line('compiling', 'solc', PROXY),
  ]
  assert.deepEqual(checkLines(lines, PROXY), [
    `helios · eth_getCode ${PROXY} · 20 bytes`,
    `sourcify · looking up ${PROXY}`,
    'solc · compiling',
  ])
  assert.deepEqual(checkLines(lines, YOU), [])
})
