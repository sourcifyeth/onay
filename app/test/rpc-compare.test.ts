import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  comparable,
  compareRead,
  createCompareStore,
  endpointsOf,
  headOf,
  MAX_LAG,
  MAX_REVIEWS,
  NO_READS,
  reviewKey,
  rpcsText,
  settle,
  tallyWith,
  type Ask,
  type Endpoint,
  type Note,
} from '../src/rpc/compare.ts'

const A: Endpoint = { name: 'a.example', url: 'https://a.example' }
const B: Endpoint = { name: 'b.example', url: 'https://b.example' }
const C: Endpoint = { name: 'c.example', url: 'https://c.example' }
const NAMES = [A.name, B.name, C.name]

const ok = (value: unknown): PromiseSettledResult<unknown> => ({ status: 'fulfilled', value })
const failed = (message: string): PromiseSettledResult<unknown> => ({ status: 'rejected', reason: new Error(message) })

// An endpoint answers with the value of its name, or rejects when the value is an Error.
function network(answers: Record<string, (method: string, params: unknown[]) => unknown>) {
  const calls: string[] = []
  const ask: Ask = async (endpoint, method, params) => {
    calls.push(`${endpoint.name} ${method}`)
    const answer = answers[endpoint.name](method, params)
    if (answer instanceof Error) throw answer
    return answer
  }
  return { ask, calls }
}

test('comparable: a quantity counts as its number, and a hash without its case', () => {
  assert.equal(comparable('eth_getStorageAt', '0x000a'), comparable('eth_getStorageAt', '0xA'))
  assert.equal(comparable('eth_getCode', '0xABCD'), comparable('eth_getCode', '0xabcd'))
  assert.notEqual(comparable('eth_call', '0x01'), comparable('eth_call', '0x1'))
})

test('comparable: a proof counts by its account and its slots, not by its nodes or by extra fields', () => {
  const proof = {
    balance: '0x0de0',
    nonce: '0x1',
    codeHash: '0xAA',
    storageHash: '0xbb',
    accountProof: ['0x01'],
    storageProof: [{ key: '0x00', value: '0x05', proof: ['0x02'] }],
  }
  const other = {
    ...proof,
    balance: '0xde0',
    codeHash: '0xaa',
    accountProof: ['0x99'],
    keccakCodeHash: '0xcc',
    storageProof: [{ key: '0x0', value: '0x5', proof: [] }],
  }
  assert.equal(comparable('eth_getProof', proof), comparable('eth_getProof', other))
  const moved = { ...proof, storageProof: [{ key: '0x0', value: '0x6', proof: [] }] }
  assert.notEqual(comparable('eth_getProof', proof), comparable('eth_getProof', moved))
  assert.notEqual(comparable('eth_getProof', proof), comparable('eth_getProof', { ...proof, balance: '0x1' }))
})

test('comparable: a block counts by its header and its transactions, a receipt by its status and its logs', () => {
  const block = {
    hash: '0xAB',
    number: '0x10',
    stateRoot: '0x01',
    timestamp: '0x5',
    transactions: ['0xAA'],
    size: '0x1',
  }
  const same = { ...block, hash: '0xab', size: '0x2', totalDifficulty: '0x0', transactions: [{ hash: '0xaa' }] }
  assert.equal(comparable('eth_getBlockByNumber', block), comparable('eth_getBlockByNumber', same))
  assert.notEqual(
    comparable('eth_getBlockByNumber', block),
    comparable('eth_getBlockByNumber', { ...block, stateRoot: '0x02' }),
  )
  assert.equal(comparable('eth_getBlockByNumber', null), 'null')
  const receipt = { status: '0x1', transactionHash: '0xaa', logs: [{ address: '0xCC', topics: ['0xDD'], data: '0x' }] }
  const l2 = {
    ...receipt,
    l1Fee: '0x5',
    logs: [{ address: '0xcc', topics: ['0xdd'], data: '0x', blockTimestamp: '0x1' }],
  }
  assert.equal(comparable('eth_getTransactionReceipt', receipt), comparable('eth_getTransactionReceipt', l2))
  assert.notEqual(
    comparable('eth_getTransactionReceipt', receipt),
    comparable('eth_getTransactionReceipt', { ...receipt, status: '0x0' }),
  )
})

test('settle: all the same, one silent, one that differs, and no two the same', () => {
  const agree = settle('eth_getCode', NAMES, [ok('0xaa'), ok('0xAA'), ok('0xaa')])
  assert.deepEqual(
    [agree.ok && agree.value, agree.note.outcome, agree.note.differs, agree.note.same],
    ['0xaa', 'agree', [], 3],
  )

  const fewer = settle('eth_getCode', NAMES, [ok('0xaa'), failed('HTTP 429'), ok('0xaa')])
  assert.deepEqual(
    [fewer.note.outcome, fewer.note.silent, fewer.note.differs, fewer.note.same],
    ['fewer', [B.name], [], 2],
  )
  const one = settle('eth_getCode', NAMES, [ok('0xaa'), failed('HTTP 429'), failed('timeout')])
  assert.deepEqual([one.note.outcome, one.note.silent, one.note.same], ['fewer', [B.name, C.name], 1])
  assert.deepEqual(one.note.errors, { [B.name]: 'HTTP 429', [C.name]: 'timeout' })
  // An error can name the URL of the endpoint, and the URL can hold a key.
  const keyed = settle('eth_getCode', NAMES.slice(0, 2), [
    ok('0xaa'),
    failed('no route to https://b.example/v2/key-123'),
  ])
  assert.deepEqual(keyed.note.errors, { [B.name]: 'no route to https://b.example/…' })

  // The first RPC differs: the page uses the answer of the two others.
  const majority = settle('eth_getCode', NAMES, [ok('0xbad'), ok('0xaa'), ok('0xaa')])
  assert.deepEqual(
    [majority.ok && majority.value, majority.note.outcome, majority.note.differs],
    ['0xaa', 'majority', [A.name]],
  )

  // No two agree: the page uses the answer of the first RPC.
  const split = settle('eth_getCode', NAMES, [ok('0x01'), ok('0x02'), ok('0x03')])
  assert.deepEqual(
    [split.ok && split.value, split.note.outcome, split.note.differs, split.note.same],
    ['0x01', 'split', [B.name, C.name], 1],
  )
  const two = settle('eth_getCode', [A.name, B.name], [ok('0x01'), ok('0x02')])
  assert.deepEqual([two.ok && two.value, two.note.outcome], ['0x01', 'split'])
})

test('settle: no answer at all gives the error of the first RPC', () => {
  const none = settle('eth_getCode', NAMES, [failed('HTTP 429'), failed('timeout'), failed('HTTP 500')])
  assert.equal(none.ok, false)
  assert.equal(!none.ok && (none.error as Error).message, 'HTTP 429')
  assert.deepEqual(none.note.silent, NAMES)
})

test('settle: a call that the chain refused is an answer, and two refusals win over one result', () => {
  const reverts = settle('eth_call', NAMES, [
    failed('execution reverted'),
    failed('execution reverted: no'),
    ok('0x01'),
  ])
  assert.equal(reverts.ok, false)
  assert.deepEqual([reverts.note.outcome, reverts.note.silent, reverts.note.differs], ['majority', [], [C.name]])
  const all = settle('eth_call', NAMES, [
    failed('execution reverted'),
    failed('execution reverted'),
    failed('reverted'),
  ])
  assert.deepEqual([all.ok, all.note.outcome], [false, 'agree'])
})

test('compareRead: each RPC gets the read, and the note says how they agree', async () => {
  const notes: Note[] = []
  const net = network({
    [A.name]: () => '0xaa',
    [B.name]: () => '0xaa',
    [C.name]: () => '0xbb',
  })
  const read = compareRead([A, B, C], net.ask, (note) => notes.push(note))
  assert.equal(await read('eth_getCode', ['0x01', '0x10']), '0xaa')
  assert.deepEqual(net.calls, ['a.example eth_getCode', 'b.example eth_getCode', 'c.example eth_getCode'])
  assert.deepEqual(notes, [
    { method: 'eth_getCode', outcome: 'majority', asked: NAMES, silent: [], errors: {}, differs: [C.name], same: 2 },
  ])
})

test('compareRead: a read that moves goes to the first RPC only, with no note', async () => {
  const notes: Note[] = []
  const net = network({ [A.name]: () => '0x10', [B.name]: () => '0x11' })
  const read = compareRead([A, B], net.ask, (note) => notes.push(note))
  assert.equal(await read('eth_blockNumber', []), '0x10')
  assert.equal(await read('eth_getBalance', ['0x01', 'latest']), '0x10')
  assert.deepEqual(net.calls, ['a.example eth_blockNumber', 'a.example eth_getBalance'])
  assert.deepEqual(notes, [])
})

test('compareRead: an RPC with no answer two times is not asked again, and counts as silent', async () => {
  const notes: Note[] = []
  const net = network({
    [A.name]: () => '0xaa',
    [B.name]: () => new Error('HTTP 429'),
    [C.name]: () => '0xaa',
  })
  const read = compareRead([A, B, C], net.ask, (note) => notes.push(note))
  for (let i = 0; i < 3; i++) await read('eth_getCode', ['0x01', '0x10'])
  assert.equal(net.calls.filter((call) => call.startsWith(B.name)).length, 2)
  assert.deepEqual(
    notes.map((note) => [note.outcome, note.silent]),
    [
      ['fewer', [B.name]],
      ['fewer', [B.name]],
      ['fewer', [B.name]],
    ],
  )
})

test('compareRead: a refused call is no miss, an RPC that the head check left out is not asked, and one RPC gives no note', async () => {
  const notes: Note[] = []
  const reverting = network({
    [A.name]: () => new Error('execution reverted'),
    [B.name]: () => new Error('execution reverted'),
  })
  const read = compareRead([A, B], reverting.ask, (note) => notes.push(note))
  for (let i = 0; i < 3; i++) await assert.rejects(read('eth_call', [{}, '0x10']), /reverted/)
  assert.equal(reverting.calls.length, 6)
  assert.deepEqual(new Set(notes.map((note) => note.outcome)), new Set(['agree']))

  const net = network({ [A.name]: () => '0xaa', [B.name]: () => '0xbb', [C.name]: () => '0xaa' })
  const left = compareRead(
    [A, B, C],
    net.ask,
    (note) => notes.push(note),
    () => new Set([B.name]),
  )
  notes.length = 0
  await left('eth_getCode', ['0x01', '0x10'])
  assert.deepEqual(net.calls, ['a.example eth_getCode', 'c.example eth_getCode'])
  assert.deepEqual([notes[0].outcome, notes[0].silent], ['fewer', [B.name]])

  notes.length = 0
  const single = compareRead([A], net.ask, (note) => notes.push(note))
  assert.equal(await single('eth_getCode', ['0x01', '0x10']), '0xaa')
  assert.deepEqual(notes, [])
})

test('headOf: the newest block that each kept RPC has', async () => {
  const heads: Record<string, unknown> = { [A.name]: '0x64', [B.name]: '0x62', [C.name]: '0x63' }
  const net = network(
    Object.fromEntries(
      NAMES.map((name) => [name, (method: string) => (method === 'eth_chainId' ? '0x1' : heads[name])]),
    ),
  )
  assert.deepEqual(await headOf([A, B, C], net.ask, 1), { block: 0x62, kept: NAMES, left: [] })
})

test('headOf: an RPC of another chain, one with no answer and one far behind are left out', async () => {
  const net = network({
    [A.name]: (method) => (method === 'eth_chainId' ? '0x1' : '0x1000'),
    [B.name]: (method) => (method === 'eth_chainId' ? '0x89' : '0x1000'),
    [C.name]: (method) => (method === 'eth_chainId' ? '0x1' : `0x${(0x1000 - MAX_LAG - 1).toString(16)}`),
  })
  assert.deepEqual(await headOf([A, B, C], net.ask, 1), {
    block: 0x1000,
    kept: [A.name],
    left: [
      { name: B.name, reason: 'the endpoint serves chain 137, not chain 1' },
      { name: C.name, reason: `the endpoint is ${MAX_LAG + 1} blocks behind` },
    ],
  })
  const dead = network({ [A.name]: () => new Error('HTTP 503'), [B.name]: () => new Error('timeout') })
  await assert.rejects(headOf([A, B], dead.ask, 1), /HTTP 503/)
})

test('tallyWith: the worst outcome, and the counts for each RPC', () => {
  const note = (
    outcome: Note['outcome'],
    silent: string[] = [],
    differs: string[] = [],
    method = 'eth_getProof',
  ): Note => ({
    method,
    outcome,
    asked: NAMES,
    silent,
    errors: Object.fromEntries(silent.map((name) => [name, `${method}: HTTP 429`])),
    differs,
    same: NAMES.length - silent.length - differs.length,
  })
  const tallyOf = (notes: Note[]) => notes.reduce(tallyWith, NO_READS)
  assert.equal(tallyOf([note('agree'), note('agree')]).outcome, 'agree')
  const mixed = tallyOf([
    note('agree'),
    note('fewer', [B.name]),
    note('majority', [], [C.name]),
    note('majority', [], [C.name], 'eth_getCode'),
    note('majority', [], [C.name], 'eth_getCode'),
    note('fewer', [B.name, C.name]),
    note('agree'),
  ])
  assert.deepEqual(mixed, {
    outcome: 'majority',
    reads: 7,
    silent: { [B.name]: 2, [C.name]: 1 },
    differs: { [C.name]: 3 },
    errors: { [B.name]: 'eth_getProof: HTTP 429', [C.name]: 'eth_getProof: HTTP 429' },
    alone: 1,
    methods: ['eth_getProof', 'eth_getCode'],
  })
  assert.equal(tallyOf([note('majority', [], [C.name]), note('split', [], [B.name, C.name])]).outcome, 'split')
  assert.deepEqual(NO_READS, {
    outcome: null,
    reads: 0,
    silent: {},
    differs: {},
    errors: {},
    alone: 0,
    methods: [],
  })
})

test('createCompareStore: one tally for each review, and one call of the listeners for many notes', () => {
  const runs: (() => void)[] = []
  const store = createCompareStore((run) => runs.push(run))
  let heard = 0
  store.subscribe(() => {
    heard += 1
  })
  const note: Note = {
    method: 'eth_getCode',
    outcome: 'agree',
    asked: NAMES,
    silent: [],
    errors: {},
    differs: [],
    same: 3,
  }
  const base = reviewKey(8453, 100)
  store.add(base, note)
  store.add(base, { ...note, outcome: 'majority', differs: [C.name], same: 2 })
  store.add(reviewKey(8453, 101), note)
  assert.equal(runs.length, 1)
  assert.equal(heard, 0)
  runs[0]()
  assert.equal(heard, 1)
  assert.deepEqual(store.getSnapshot()[base], {
    outcome: 'majority',
    reads: 2,
    silent: {},
    differs: { [C.name]: 1 },
    errors: {},
    alone: 0,
    methods: ['eth_getCode'],
  })
  assert.equal(store.getSnapshot()[reviewKey(8453, 101)].outcome, 'agree')
  // The next note starts a new call.
  store.add(base, note)
  assert.equal(runs.length, 2)
  assert.deepEqual([...store.leftOf(base)], [])
  store.setLeft(base, [B.name])
  assert.deepEqual([...store.leftOf(base)], [B.name])
  assert.deepEqual([...store.leftOf(reviewKey(8453, 101))], [])
})

test('createCompareStore: the oldest review goes when there are too many', () => {
  const store = createCompareStore(() => {})
  const note: Note = {
    method: 'eth_getCode',
    outcome: 'agree',
    asked: NAMES,
    silent: [],
    errors: {},
    differs: [],
    same: 3,
  }
  store.setLeft(reviewKey(1, 0), [B.name])
  for (let block = 0; block <= MAX_REVIEWS; block++) store.add(reviewKey(1, block), note)
  const keys = Object.keys(store.getSnapshot())
  assert.equal(keys.length, MAX_REVIEWS)
  assert.equal(keys[0], reviewKey(1, 1))
  assert.deepEqual([...store.leftOf(reviewKey(1, 0))], [])
})

test('endpointsOf, rpcsText: the RPCs of a chain by host, the one of the settings first', () => {
  const one = { executionRpc: 'https://a.example/key-1' }
  assert.deepEqual(endpointsOf(one), [{ name: 'a.example', url: 'https://a.example/key-1', headers: undefined }])
  assert.equal(rpcsText(one), 'a.example')
  const three = {
    executionRpc: 'https://a.example/key-1',
    headers: [{ name: 'x-key', value: 'k' }],
    more: [{ url: 'https://b.example' }, { url: 'https://c.example/rpc', headers: [{ name: 'y', value: 'z' }] }],
  }
  assert.deepEqual(
    endpointsOf(three).map((endpoint) => [endpoint.name, endpoint.headers?.[0]?.name]),
    [
      ['a.example', 'x-key'],
      ['b.example', undefined],
      ['c.example', 'y'],
    ],
  )
  assert.equal(rpcsText(three), '3 RPCs')
})
