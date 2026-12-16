import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getAddress } from 'ethers'
import type { ChainConfig } from '../src/chains.ts'
import type { Contract } from '../src/gates/contracts.ts'
import type { Frame, Simulation } from '../src/gates/simulation.ts'
import type { Verification } from '../src/gates/verification.ts'
import type { Verified } from '../src/gates/verify.ts'
import type { Hex } from '../src/messages.ts'
import { NO_READS, type Tally } from '../src/rpc/compare.ts'
import { basisOf, chainStateOf, codeRows, hostOf, readTone, rpcAgreement, rpcRows } from '../src/review/chainState.ts'

const YOU: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const PROXY: Hex = '0x1000000000000000000000000000000000000001'
const IMPL: Hex = '0x2000000000000000000000000000000000000002'
const POOL: Hex = '0x3000000000000000000000000000000000000003'
const FRIEND: Hex = '0x4000000000000000000000000000000000000004'

const chain = (mode: ChainConfig['mode']): ChainConfig => ({
  id: 1,
  name: 'Ethereum',
  mode,
  executionRpc: 'https://rpc.example',
})

const verification = (change: Partial<Verification> = {}): Verification => ({
  chainId: 1,
  chain: chain('helios'),
  head: { block: 100, checkpoint: null },
  runs: true,
  contracts: [],
  simulation: { status: 'waiting' },
  lines: [],
  status: 'passed',
  stopped: null,
  ...change,
})

const state = (change: Partial<Verification>) => {
  const { tone, short } = chainStateOf(verification(change))
  return [tone, short]
}

test('chainStateOf: a network that is not in the settings is not read', () => {
  assert.deepEqual(chainStateOf(verification({ chain: null, head: null })), {
    tone: 'bad',
    title: 'This network is not in your settings',
    short: 'Not read',
    explanation: 'Onay reads the chain only for a network of your settings. It read nothing for this request.',
  })
})

test('chainStateOf: with a head, proven for Helios and a warning for one RPC', () => {
  assert.deepEqual(state({ chain: chain('helios') }), ['proven', 'Proven by Helios'])
  assert.deepEqual(state({ chain: chain('rpc') }), ['warn', 'One RPC, no proof'])
})

const READ = { status: 'passed', value: { address: POOL, block: 100, code: '0x60' } } as const
const contractWith = (helios: Contract['helios']): Contract => ({
  address: POOL,
  foundBy: 'request',
  helios,
  sourcify: { status: 'waiting' },
})

test('chainStateOf: not proven while a read of the review is on the way', () => {
  const running = { status: 'running' } as const
  assert.deepEqual(state({ ...running, simulation: { status: 'running' } }), ['wait', 'Helios is proving'])
  assert.deepEqual(state({ ...running, chain: chain('rpc') }), ['wait', 'Reading the chain'])
  const done = { status: 'skipped', reason: 'a signature' } as const
  const reading = [contractWith({ status: 'running' })]
  assert.deepEqual(state({ ...running, simulation: done, contracts: reading }), ['wait', 'Helios is proving'])
  // Each read ended. The compile of the source code is not a read of the chain.
  const read = [contractWith(READ)]
  assert.deepEqual(state({ ...running, simulation: done, contracts: read }), ['proven', 'Proven by Helios'])
  // A message has no simulation.
  assert.deepEqual(state({ ...running, runs: false, contracts: read }), ['proven', 'Proven by Helios'])
})

test('chainStateOf: a read that failed is named, and the page does not say proven', () => {
  const failed = [contractWith({ status: 'failed', reason: 'HTTP 429' }), contractWith(READ)]
  const noCode = chainStateOf(verification({ contracts: failed, simulation: { status: 'skipped', reason: 'x' } }))
  assert.equal(noCode.tone, 'bad')
  assert.equal(noCode.short, 'Not complete')
  assert.equal(noCode.title, 'Helios did not get all the chain data')
  assert.match(noCode.explanation, /It did not get the code of 1 contract, so/)
  // The failure shows at once, also while other reads run.
  const both = chainStateOf(
    verification({ status: 'running', contracts: failed, simulation: { status: 'failed', reason: 'HTTP 429' } }),
  )
  assert.equal(both.tone, 'bad')
  assert.match(both.explanation, /the code of 1 contract and the state for the simulation, so/)
  const rpc = chainStateOf(verification({ chain: chain('rpc'), simulation: { status: 'failed', reason: 'HTTP 429' } }))
  assert.equal(rpc.title, 'The RPC did not give all the chain data')
  assert.match(rpc.explanation, /with no proof\. It did not get the state for the simulation, so/)
  // A message has no simulation to miss.
  const message = { runs: false, simulation: { status: 'failed', reason: 'x' } } as const
  assert.deepEqual(state(message), ['proven', 'Proven by Helios'])
})

test('chainStateOf: with no head, a run that still runs waits for Helios or for the RPC', () => {
  const waiting = { head: null, status: 'running' } as const
  assert.deepEqual(state({ ...waiting, chain: chain('helios') }), ['wait', 'Helios is proving'])
  assert.deepEqual(state({ ...waiting, chain: chain('rpc') }), ['wait', 'Reading the chain'])
})

test('chainStateOf: with no head after the run, the reason why the chain was not read', () => {
  const failed = { head: null, status: 'failed' } as const
  const explanation = (change: Partial<Verification>) =>
    chainStateOf(verification({ ...failed, ...change })).explanation
  assert.deepEqual(state(failed), ['bad', 'Not read'])
  assert.equal(explanation({}), 'Helios did not sync, so the page has no facts about the chain.')
  assert.equal(
    explanation({ chain: chain('rpc') }),
    'The RPC did not answer, so the page has no facts about the chain.',
  )
  // The reason of a run that stopped comes first.
  assert.equal(
    explanation({ stopped: 'the value is not a hex quantity' }),
    'Onay could not check this request, so it read nothing from the chain: the value is not a hex quantity.',
  )
})

const RPCS = ['a.example', 'b.example', 'c.example']
const tallyOf = (change: Partial<Tally>): Tally => ({ ...NO_READS, reads: 10, ...change })
// A review in RPC mode that asks some RPCs.
const compared = (rpcs: string[], change: Partial<Verification> = {}) =>
  verification({
    chain: { ...chain('rpc'), more: [{ url: 'https://b.example' }, { url: 'https://c.example' }] },
    head: { block: 100, checkpoint: null, rpcs, left: [] },
    ...change,
  })

test('rpcAgreement: one RPC, the same answers, an RPC with no answer, and answers that differ', () => {
  assert.equal(rpcAgreement(RPCS.slice(0, 1), tallyOf({ outcome: 'agree' })), 'one')
  assert.equal(rpcAgreement(RPCS, null), 'one')
  assert.equal(rpcAgreement(RPCS, NO_READS), 'one')
  assert.equal(rpcAgreement(RPCS, tallyOf({ outcome: 'agree' })), 'agree')
  assert.equal(rpcAgreement(RPCS, tallyOf({ outcome: 'fewer', silent: { 'c.example': 2 } })), 'silent')
  // An RPC that the review does not ask is silent in each read.
  assert.equal(rpcAgreement(RPCS.slice(0, 2), tallyOf({ outcome: 'fewer', silent: { 'c.example': 10 } })), 'agree')
  assert.equal(rpcAgreement(RPCS, tallyOf({ outcome: 'fewer', silent: { 'c.example': 2 }, alone: 1 })), 'alone')
  assert.equal(rpcAgreement(RPCS, tallyOf({ outcome: 'majority', alone: 1 })), 'majority')
  assert.equal(rpcAgreement(RPCS, tallyOf({ outcome: 'split', alone: 1 })), 'split')
})

test('chainStateOf: how the RPCs of a review agree', () => {
  const short = (rpcs: string[], tally: Tally | null, change: Partial<Verification> = {}) => {
    const { tone, short } = chainStateOf(compared(rpcs, change), tally)
    return [tone, short]
  }
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'agree' })), ['same', '3 RPCs agree'])
  assert.deepEqual(short(RPCS.slice(0, 2), tallyOf({ outcome: 'agree' })), ['same', '2 RPCs agree'])
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'fewer', silent: { 'b.example': 1 } })), ['same', 'RPCs agree'])
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'fewer', alone: 3 })), ['warn', 'Partly one RPC, no proof'])
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'majority' })), ['warn', '2 of 3 RPCs agree'])
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'split' })), ['bad', 'No 2 RPCs agree'])
  assert.deepEqual(short(RPCS.slice(0, 2), tallyOf({ outcome: 'split' })), ['bad', 'The 2 RPCs do not agree'])
  assert.match(
    chainStateOf(compared(RPCS), tallyOf({ outcome: 'fewer', alone: 3 })).explanation,
    /Only one RPC answered 3 of the 10 reads, so/,
  )

  // While reads are on the way, the page waits. Answers that differ show at once.
  const running = { status: 'running', simulation: { status: 'running' } } as const
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'agree' }), running), ['wait', 'Comparing 3 RPCs'])
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'majority' }), running), ['warn', '2 of 3 RPCs agree'])
  assert.deepEqual(short(RPCS, tallyOf({ outcome: 'split' }), running), ['bad', 'No 2 RPCs agree'])
  // Before the head check, each RPC of the chain counts.
  assert.deepEqual(short(RPCS, null, { head: null, status: 'running' }), ['wait', 'Comparing 3 RPCs'])

  // Only one RPC passed the head check.
  const one = compared(RPCS.slice(0, 1), {
    head: { block: 100, checkpoint: null, rpcs: ['a.example'], left: [{ name: 'b.example', reason: 'HTTP 503' }] },
  })
  const state = chainStateOf(one, tallyOf({ outcome: 'fewer', alone: 10 }))
  assert.deepEqual([state.tone, state.short], ['warn', 'One RPC, no proof'])
  assert.match(state.explanation, /^Onay has 2 RPCs for this network, but only one answered for this review\./)
  // One RPC in the settings: the page says how to get a comparison.
  assert.match(chainStateOf(verification({ chain: chain('rpc') })).explanation, /If you add a second RPC/)

  const failed = chainStateOf(compared(RPCS, { simulation: { status: 'failed', reason: 'HTTP 429' } }), null)
  assert.match(failed.explanation, /^Onay asked 3 RPCs and took the answers as they are, with no proof\./)
})

test('readTone, basisOf: the tone and the basis of the facts follow the agreement', () => {
  const both = (rpcs: string[], tally: Tally | null) => [
    readTone(compared(rpcs), tally),
    basisOf(compared(rpcs), tally),
  ]
  assert.equal(readTone(verification(), null), 'proven')
  assert.deepEqual(both(RPCS, tallyOf({ outcome: 'agree' })), [
    'same',
    'Simulated on the answers of 3 RPCs, with no proof',
  ])
  assert.deepEqual(both(RPCS, tallyOf({ outcome: 'fewer', alone: 1 })), [
    'warn',
    'Simulated on the answers of 3 RPCs, some from one RPC only, with no proof',
  ])
  assert.deepEqual(both(RPCS, tallyOf({ outcome: 'majority' })), [
    'warn',
    'Simulated on the answers that 2 of 3 RPCs give, with no proof',
  ])
  assert.deepEqual(both(RPCS, tallyOf({ outcome: 'split' })), [
    'bad',
    'Simulated on the answers of one RPC, and the RPCs do not agree',
  ])
  assert.deepEqual(both(RPCS.slice(0, 1), null), ['warn', 'Simulated on the answers of one RPC, with no proof'])
})

test('rpcRows: one row for each RPC, with what its answers were', () => {
  const head = {
    block: 100,
    checkpoint: null,
    rpcs: RPCS,
    left: [{ name: 'd.example', reason: 'the endpoint is 90 blocks behind' }],
  }
  const tally = tallyOf({
    outcome: 'majority',
    silent: { 'b.example': 1 },
    differs: { 'c.example': 2 },
    errors: { 'b.example': 'eth_getProof: HTTP 429' },
  })
  assert.deepEqual(rpcRows(compared(RPCS, { head }), tally), [
    { name: 'a.example', tone: 'same', text: 'same answers', reason: null },
    { name: 'b.example', tone: 'warn', text: 'no answer to 1 read', reason: 'eth_getProof: HTTP 429' },
    { name: 'c.example', tone: 'warn', text: 'another answer in 2 reads', reason: null },
    { name: 'd.example', tone: 'warn', text: 'not asked', reason: 'the endpoint is 90 blocks behind' },
  ])
  const split = tallyOf({ outcome: 'split', differs: { 'b.example': 1, 'c.example': 1 } })
  assert.deepEqual(
    rpcRows(compared(RPCS), split).map((row) => row.tone),
    ['same', 'bad', 'bad'],
  )
  // No read was compared yet.
  assert.deepEqual(rpcRows(compared(RPCS, { status: 'running' }), null)[0], {
    name: 'a.example',
    tone: 'wait',
    text: 'comparing',
    reason: null,
  })
  assert.deepEqual(rpcRows(compared(RPCS.slice(0, 1)), null), [
    { name: 'a.example', tone: 'warn', text: 'no proof', reason: null },
  ])
  assert.deepEqual(rpcRows(verification(), null), [])
})

test('basisOf: proven state only for Helios', () => {
  assert.equal(basisOf(verification()), 'Simulated on proven state')
  const rpc = 'Simulated on the answers of one RPC, with no proof'
  assert.equal(basisOf(verification({ chain: chain('rpc') })), rpc)
  assert.equal(basisOf(verification({ chain: null })), rpc)
})

// A contract with verified source code, or with none for a null name.
function contract(address: Hex, name: string | null, change: Partial<Contract> = {}): Contract {
  return {
    address,
    foundBy: 'simulation',
    helios: { status: 'passed', value: { address, block: 100, code: '0x60' } },
    sourcify:
      name === null
        ? { status: 'failed', reason: 'not verified' }
        : { status: 'passed', value: { claim: { name }, abi: [] } as unknown as Verified },
    ...change,
  }
}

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

test('codeRows: one row for each contract with code, and none for an account or a skipped read', () => {
  const contracts = [
    contract(POOL, 'Pool'),
    contract(FRIEND, null, { helios: { status: 'passed', value: { address: FRIEND, block: 100, code: '0x' } } }),
    contract(IMPL, 'Token', { helios: { status: 'skipped', reason: 'no code to read' } }),
  ]
  assert.deepEqual(codeRows(verification({ contracts })), [
    { name: 'Pool', address: getAddress(POOL), state: 'read', reason: null },
  ])
})

test('codeRows: a read that waits or runs, and a read that failed with its reason', () => {
  const contracts = [
    contract(POOL, 'Pool', { helios: { status: 'waiting' } }),
    contract(PROXY, 'TokenProxy', { helios: { status: 'running' } }),
    contract(IMPL, null, { helios: { status: 'failed', reason: 'the proof does not hold' } }),
  ]
  assert.deepEqual(
    codeRows(verification({ contracts })).map((row) => [row.name, row.state, row.reason]),
    [
      ['Pool', 'waiting', null],
      ['TokenProxy', 'waiting', null],
      ['Unknown contract', 'failed', 'the proof does not hold'],
    ],
  )
})

test('codeRows: the verified name, else the name of a remote source, else an unknown contract', () => {
  const contracts = [contract(POOL, null), contract(PROXY, null), contract(IMPL, 'Token')]
  const remote = (address: Hex) => (address === POOL ? 'UniswapV2Pair' : null)
  assert.deepEqual(
    codeRows(verification({ contracts }), remote).map((row) => row.name),
    ['UniswapV2Pair', 'Unknown contract', 'Token'],
  )
})

test('codeRows: after the simulation, a proxy has the name of the code that ran on it, and the sender is you', () => {
  const account = contract(YOU, null, {
    helios: { status: 'passed', value: { address: YOU, block: 100, code: '0xef' } },
  })
  const contracts = [account, contract(PROXY, 'TokenProxy'), contract(IMPL, 'Token')]
  const names = (simulation: Verification['simulation']) =>
    codeRows(verification({ contracts, simulation })).map((row) => row.name)
  assert.deepEqual(names({ status: 'passed', value: run }), ['you', 'Token (proxy)', 'Token'])
  assert.deepEqual(names({ status: 'running' }), ['Unknown contract', 'TokenProxy', 'Token'])
})

test('hostOf: the host with its port, without the path that can hold a key', () => {
  assert.equal(hostOf('https://eth-mainnet.g.alchemy.com/v2/a-secret-key'), 'eth-mainnet.g.alchemy.com')
  assert.equal(hostOf('http://localhost:8545'), 'localhost:8545')
  assert.equal(hostOf('not a url'), 'an endpoint that does not parse')
})
