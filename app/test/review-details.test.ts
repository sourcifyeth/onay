import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getAddress, Interface } from 'ethers'
import type { Contract } from '../src/gates/contracts.ts'
import { UNKNOWN, type Frame, type Simulation } from '../src/gates/simulation.ts'
import type { Verified } from '../src/gates/verify.ts'
import type { Hex } from '../src/messages.ts'
import {
  accountRows,
  callRows,
  changedContracts,
  detailName,
  eventViews,
  type RemoteName,
} from '../src/review/details.ts'

const YOU: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const PROXY: Hex = '0x1000000000000000000000000000000000000001'
const IMPL: Hex = '0x2000000000000000000000000000000000000002'
const POOL: Hex = '0x3000000000000000000000000000000000000003'
const FRIEND: Hex = '0x4000000000000000000000000000000000000004'
const ETH = 10n ** 18n
const ETHER = { name: 'Ether', symbol: 'ETH', decimals: 18 }
const word = (value: bigint) => `0x${value.toString(16).padStart(64, '0')}` as Hex

const tokenAbi = ['event Transfer(address indexed from, address indexed to, uint256 value)']
const layout = {
  storage: [{ label: 'paused', slot: '3', offset: 0, type: 't_bool' }],
  types: { t_bool: { encoding: 'inplace', label: 'bool', numberOfBytes: '1' } },
}

// A contract with verified source code, or with none for a null name.
function contract(address: Hex, name: string | null, extra: Partial<Verified> = {}): Contract {
  const value = { claim: { name }, abi: [], ...extra } as Verified
  return {
    address,
    foundBy: 'simulation',
    helios: { status: 'passed', value: { address, block: 1, code: '0x60' } },
    sourcify: name === null ? { status: 'failed', reason: 'not verified' } : { status: 'passed', value },
  }
}

const frame = (depth: number, kind: Frame['kind'], address: Hex, change: Partial<Frame> = {}): Frame => ({
  depth,
  kind,
  address,
  context: address,
  selector: null,
  value: 0n,
  error: null,
  revert: null,
  ...change,
})

const transfer = new Interface(tokenAbi).encodeEventLog('Transfer', [POOL, YOU, 5n])
const UNKNOWN_TOPIC: Hex = `0x${'99'.repeat(32)}`

// A swap through a proxy token: the pool calls PROXY, and the code of
// IMPL runs on the storage of PROXY. The pool has no verified source
// code. FRIEND has no code.
const simulation: Simulation = {
  header: {
    number: 100,
    timestamp: 0,
    gasLimit: 0n,
    baseFee: 10n,
    coinbase: POOL,
    prevRandao: '0x',
    excessBlobGas: null,
  },
  calls: [
    {
      call: { from: YOU, to: POOL, data: '0x12345678', value: 0n, gas: null },
      frames: [
        frame(0, 'call', POOL, { selector: '0x12345678', value: 15n * 10n ** 17n }),
        frame(1, 'call', PROXY, { selector: '0xa9059cbb' }),
        frame(2, 'delegatecall', IMPL, { context: PROXY, selector: '0xa9059cbb' }),
        frame(1, 'call', FRIEND, { value: ETH }),
      ],
      error: null,
      logs: [
        { address: PROXY, topics: transfer.topics as Hex[], data: transfer.data as Hex },
        { address: POOL, topics: [UNKNOWN_TOPIC], data: `0x${'ab'.repeat(100)}` },
      ],
      gas: 50_000n,
    },
  ],
  touched: [
    { address: POOL, block: 100, code: '0x60', contexts: [POOL] },
    { address: PROXY, block: 100, code: '0x60', contexts: [PROXY] },
    { address: IMPL, block: 100, code: '0x60', contexts: [PROXY] },
  ],
  reads: { accounts: 3, slots: 4 },
  diff: {
    accounts: [
      { address: YOU, balance: { before: 10n * ETH, after: 85n * 10n ** 17n }, nonce: { before: 1n, after: 2n } },
      { address: FRIEND, balance: { before: 0n, after: ETH }, nonce: { before: 0n, after: 0n } },
    ],
    slots: [
      { address: PROXY, slot: word(7n), before: word(0n), after: word(5n) },
      { address: PROXY, slot: word(3n), before: word(0n), after: word(1n) },
      { address: POOL, slot: word(8n), before: word(1n), after: word(2n) },
    ],
  },
  fee: { gas: 50_000n, price: 10n, fromRequest: false },
  readsGasPrice: false,
  account: null,
  effects: { status: 'skipped', reason: 'not in this test' },
}

const contracts = [
  contract(POOL, null),
  contract(PROXY, 'TokenProxy'),
  contract(IMPL, 'Token', { abi: tokenAbi, storageLayout: layout }),
]

const explorer: RemoteName = (address) => (address === POOL ? 'UniswapV2Pair' : null)

test('detailName: you, a proxy by the name of the code that ran on it, and the name of verified code', () => {
  assert.equal(detailName(YOU, simulation, contracts, YOU), 'you')
  assert.equal(detailName(PROXY, simulation, contracts, YOU), 'Token (proxy)')
  assert.equal(detailName(IMPL, simulation, contracts, YOU), 'Token')
  assert.equal(detailName(POOL, simulation, contracts, YOU), null)
})

test('detailName: a proxy keeps its own name if its implementation has no verified name', () => {
  const unverified = [contract(PROXY, 'TokenProxy'), contract(IMPL, null)]
  assert.equal(detailName(PROXY, simulation, unverified, YOU), 'TokenProxy')
})

test('accountRows: each changed account by address, with its values and its slots by slot', () => {
  assert.deepEqual(accountRows(simulation, contracts, YOU, ETHER), [
    {
      name: 'Token (proxy)',
      address: getAddress(PROXY),
      implementation: { name: 'Token', address: getAddress(IMPL) },
      values: [],
      slots: [
        {
          slot: word(3n),
          from: word(0n),
          to: word(1n),
          variables: [{ name: 'paused', type: 'bool', before: 'false', after: 'true' }],
        },
        { slot: word(7n), from: word(0n), to: word(5n), variables: [] },
      ],
      moreSlots: 0,
    },
    {
      name: 'Unknown contract',
      address: getAddress(POOL),
      implementation: null,
      values: [],
      slots: [{ slot: word(8n), from: word(1n), to: word(2n), variables: [] }],
      moreSlots: 0,
    },
    {
      name: 'account',
      address: getAddress(FRIEND),
      implementation: null,
      values: [{ label: 'ETH balance', from: '0', to: '1', delta: '+ 1 ETH' }],
      slots: [],
      moreSlots: 0,
    },
    {
      name: 'you',
      address: getAddress(YOU),
      implementation: null,
      values: [
        { label: 'ETH balance', from: '10', to: '8.5', delta: '− 1.5 ETH' },
        { label: 'nonce', from: '1', to: '2' },
      ],
      slots: [],
      moreSlots: 0,
    },
  ])
})

test('accountRows: a contract with no verified name takes the name of a remote source, an account does not', () => {
  const remote: RemoteName = (address) => (address === POOL ? 'UniswapV2Pair' : 'a label')
  const names = accountRows(simulation, contracts, YOU, ETHER, remote).map((row) => row.name)
  assert.deepEqual(names, ['Token (proxy)', 'UniswapV2Pair', 'account', 'you'])
})

test('accountRows: an implementation with no verified name shows as "implementation"', () => {
  const [proxy] = accountRows(simulation, [contract(PROXY, 'TokenProxy')], YOU, ETHER)
  assert.equal(proxy.name, 'TokenProxy')
  assert.deepEqual(proxy.implementation, { name: 'implementation', address: getAddress(IMPL) })
})

test('accountRows: ten slots for each account, and the count of the rest', () => {
  const slots = Array.from({ length: 13 }, (_, index) => ({
    address: POOL,
    slot: word(BigInt(13 - index)),
    before: word(0n),
    after: word(1n),
  }))
  const [pool] = accountRows({ ...simulation, diff: { accounts: [], slots } }, contracts, YOU, ETHER)
  assert.deepEqual(
    pool.slots.map((row) => row.slot),
    Array.from({ length: 10 }, (_, index) => word(BigInt(index + 1))),
  )
  assert.equal(pool.moreSlots, 3)
})

test('changedContracts: the rows apart from you and the accounts with no code', () => {
  const rows = changedContracts(accountRows(simulation, contracts, YOU, ETHER))
  assert.deepEqual(
    rows.map((row) => row.name),
    ['Token (proxy)', 'Unknown contract'],
  )
})

test('eventViews: the arguments of a verified ABI with your address as "you", else the first topic and the data', () => {
  assert.deepEqual(eventViews(simulation, contracts, YOU, explorer), {
    events: [
      {
        contract: 'Token (proxy)',
        address: getAddress(PROXY),
        name: 'Transfer',
        args: [
          ['from', getAddress(POOL)],
          ['to', 'you'],
          ['value', '5'],
        ],
      },
      {
        contract: 'UniswapV2Pair',
        address: getAddress(POOL),
        name: 'no ABI',
        // The data stops after 68 bytes.
        args: [
          ['topic0', UNKNOWN_TOPIC],
          ['data', `0x${'ab'.repeat(68)}`],
        ],
      },
    ],
    more: 0,
  })
  assert.equal(eventViews(simulation, contracts, YOU).events[1].contract, 'Unknown contract')
})

test('eventViews: an event with no topic has an empty first topic', () => {
  const run = {
    ...simulation,
    calls: [{ ...simulation.calls[0], logs: [{ address: POOL, topics: [], data: '0x' as Hex }] }],
  }
  assert.deepEqual(eventViews(run, contracts, YOU).events[0].args, [
    ['topic0', ''],
    ['data', '0x'],
  ])
})

test('eventViews: forty events, and the count of the rest', () => {
  const logs = Array.from({ length: 45 }, () => simulation.calls[0].logs[1])
  const { events, more } = eventViews({ ...simulation, calls: [{ ...simulation.calls[0], logs }] }, contracts, YOU)
  assert.equal(events.length, 40)
  assert.equal(more, 5)
})

test('callRows: each frame in order, with its name, its selector and its value', () => {
  assert.deepEqual(callRows(simulation, contracts, YOU, ETHER, explorer), {
    calls: [
      {
        depth: 0,
        type: 'call',
        address: getAddress(POOL),
        name: 'UniswapV2Pair',
        selector: '0x12345678',
        value: '1.5 ETH',
        error: null,
      },
      {
        depth: 1,
        type: 'call',
        address: getAddress(PROXY),
        name: 'Token (proxy)',
        selector: '0xa9059cbb',
        value: null,
        error: null,
      },
      {
        depth: 2,
        type: 'delegatecall',
        address: getAddress(IMPL),
        name: 'Token',
        selector: '0xa9059cbb',
        value: null,
        error: null,
      },
      {
        depth: 1,
        type: 'call',
        address: getAddress(FRIEND),
        name: 'account',
        selector: '',
        value: '1 ETH',
        error: null,
      },
    ],
    more: 0,
  })
})

test('callRows: a create is a new contract, and a create that failed has an error and no address', () => {
  const NEW: Hex = '0x5000000000000000000000000000000000000005'
  const frames = [frame(0, 'create', NEW), frame(0, 'create', UNKNOWN, { error: 'create collision' })]
  const { calls } = callRows({ ...simulation, calls: [{ ...simulation.calls[0], frames }] }, contracts, YOU, ETHER)
  assert.deepEqual(
    calls.map(({ name, address, error }) => [name, address, error]),
    [
      ['new contract', getAddress(NEW), null],
      ['new contract', null, 'create collision'],
    ],
  )
})

test('callRows: a call to the zero address shows the address', () => {
  const frames = [frame(0, 'call', UNKNOWN)]
  const { calls } = callRows({ ...simulation, calls: [{ ...simulation.calls[0], frames }] }, contracts, YOU, ETHER)
  assert.equal(calls[0].address, UNKNOWN)
})

test('callRows: the frames of each call of a batch, sixty at most, and the count of the rest', () => {
  const frames = Array.from({ length: 35 }, () => frame(0, 'call', POOL))
  const call = { ...simulation.calls[0], frames }
  const { calls, more } = callRows({ ...simulation, calls: [call, call] }, contracts, YOU, ETHER)
  assert.equal(calls.length, 60)
  assert.equal(more, 10)
})
