// The addresses that a request gives assets or power to.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { receiversOf, ROLE_TEXT } from '../src/address/receivers.ts'
import { TOPICS, type Effects, type EventLog } from '../src/gates/effects.ts'
import type { Simulation } from '../src/gates/simulation.ts'
import type { Hex } from '../src/messages.ts'

const YOU: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const TOKEN: Hex = '0x1000000000000000000000000000000000000001'
const FRIEND: Hex = '0x2000000000000000000000000000000000000002'
const POOL: Hex = '0x3000000000000000000000000000000000000003'
const SPENDER: Hex = '0x4000000000000000000000000000000000000004'
const SAFE: Hex = '0x5000000000000000000000000000000000000005'
const OTHER: Hex = '0x6000000000000000000000000000000000000006'

const topic = (address: Hex) => `0x${address.slice(2).padStart(64, '0')}` as Hex
const log = (kind: Hex, ...addresses: Hex[]): EventLog => ({
  address: TOKEN,
  topics: [kind, ...addresses.map(topic)],
  data: '0x',
})
const effects = (spenders: [Hex, bigint][]): Effects => ({
  you: YOU,
  assets: [],
  permissions: spenders.map(([spender, after]) => ({
    token: TOKEN,
    spender,
    kind: 'amount',
    before: 0n,
    after,
    balance: null,
    supply: null,
  })),
  tokens: {},
  warnings: [],
  unchecked: 0,
  probes: 0,
})
const simulation = (logs: EventLog[], change: Partial<Simulation> = {}): Simulation =>
  ({
    calls: [
      { call: { from: YOU, to: TOKEN, data: '0x', value: 0n, gas: null }, frames: [], error: null, logs, gas: 0n },
    ],
    effects: { status: 'skipped', reason: 'not in this test' },
    account: null,
    ...change,
  }) as Simulation

test('receiversOf: the call, the receivers of what the sender sends, the spenders, the signed addresses', () => {
  const run = simulation(
    [
      log(TOPICS.transfer, YOU, FRIEND),
      // A transfer between others, and one to the sender, name no receiver.
      log(TOPICS.transfer, POOL, OTHER),
      log(TOPICS.transfer, POOL, YOU),
      // The operator comes first in an event of ERC-1155.
      log(TOPICS.transferSingle, OTHER, YOU, POOL),
      log(TOPICS.approval, YOU, OTHER),
    ],
    {
      effects: {
        status: 'passed',
        value: effects([
          [SPENDER, 5n],
          [OTHER, 0n],
          [FRIEND, 1n],
        ]),
      },
    },
  )
  assert.deepEqual(receiversOf(run, [SPENDER, OTHER]), [
    { address: TOKEN, role: 'target' },
    { address: FRIEND, role: 'receiver' },
    { address: POOL, role: 'receiver' },
    { address: SPENDER, role: 'spender' },
    { address: OTHER, role: 'signed' },
  ])
})

test('receiversOf: an account that runs a transaction of its own is a sender too', () => {
  const run = simulation([log(TOPICS.transfer, SAFE, FRIEND), log(TOPICS.transferBatch, OTHER, SAFE, POOL)], {
    account: { address: SAFE, effects: { status: 'passed', value: effects([[SPENDER, 1n]]) } },
  })
  assert.deepEqual(
    receiversOf(run, []).map((receiver) => receiver.address),
    [TOKEN, FRIEND, POOL, SPENDER],
  )
  const plain = simulation([log(TOPICS.transfer, SAFE, FRIEND)])
  assert.deepEqual(receiversOf(plain, []), [{ address: TOKEN, role: 'target' }])
})

test('receiversOf: a signature has no run, and an event with too few topics names nobody', () => {
  assert.deepEqual(receiversOf(null, [SPENDER, SPENDER]), [{ address: SPENDER, role: 'signed' }])
  const short: EventLog = { address: TOKEN, topics: [TOPICS.transfer, topic(YOU)], data: '0x' }
  assert.deepEqual(receiversOf(simulation([short]), []), [{ address: TOKEN, role: 'target' }])
  assert.equal(ROLE_TEXT.receiver, 'The receiver')
})
