import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getAddress } from 'ethers'
import type { ChainConfig } from '../src/chains.ts'
import type { Contract } from '../src/gates/contracts.ts'
import type { Frame, Simulation } from '../src/gates/simulation.ts'
import type { Verification } from '../src/gates/verification.ts'
import type { Verified } from '../src/gates/verify.ts'
import type { Hex } from '../src/messages.ts'
import { basisOf, chainStateOf, codeRows, hostOf } from '../src/review/chainState.ts'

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
