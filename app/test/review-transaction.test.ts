import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { DisplayField, DisplayFieldGroup, DisplayModel, Warning } from '@ethereum-sourcify/clear-signing'
import { getAddress, Interface } from 'ethers'
import type { Call, DescriptorSource } from '../src/clear-signing/render.ts'
import type { CallFields, Fields } from '../src/compare/fields.ts'
import type { Contract } from '../src/gates/contracts.ts'
import type { Verification } from '../src/gates/run.ts'
import type { Found } from '../src/gates/sourcify.ts'
import type { Verified } from '../src/gates/verify.ts'
import type { Hex } from '../src/messages.ts'
import {
  abiOfCall,
  abiState,
  actionOf,
  argsOf,
  clearViewOf,
  clearViewOfCall,
  flatFields,
  rawText,
  runsOf,
  type ArgNode,
  type FieldView,
} from '../src/review/transaction.ts'

const YOU = getAddress('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
const ROUTER: Hex = '0x1000000000000000000000000000000000000001'
const IMPL: Hex = '0x2000000000000000000000000000000000000002'
const FRIEND = '0x4000000000000000000000000000000000000004'

const field = (label: string, value: string, change: Partial<DisplayField> = {}): DisplayField => ({
  label,
  value,
  fieldType: 'string',
  format: 'raw',
  ...change,
})
const group = (label: string | undefined, fields: DisplayField[]): DisplayFieldGroup => ({ label, fields })
const warning = (code: Warning['code'], message: string): Warning => ({ code, message })
const view = (group: string | null, label: string, value: string, warning: string | null = null): FieldView => ({
  group,
  label,
  value,
  warning,
})

test('flatFields: a field of a group carries the name of its group', () => {
  const display: DisplayModel = {
    intent: 'Swap',
    fields: [
      field('Send', '1 ETH'),
      group('Order', [field('Maker', 'alice.eth'), field('Price', '5')]),
      group(undefined, [field('Salt', '7')]),
    ],
  }
  assert.deepEqual(flatFields(display), [
    view(null, 'Send', '1 ETH'),
    view('Order', 'Maker', 'alice.eth'),
    view('Order', 'Price', '5'),
    view(null, 'Salt', '7'),
  ])
  assert.deepEqual(flatFields({}), [])
})

test('flatFields: the fields of an inner call follow its field, as a group with the action of that call', () => {
  const inner = (intent: DisplayModel['intent']): DisplayField =>
    field('Transaction', '0xa9059cbb', {
      embeddedCalldata: { display: { intent, fields: [field('To', 'bob.eth'), group('Fees', [field('Fee', '1')])] } },
    })
  assert.deepEqual(flatFields({ fields: [inner('Send'), field('Nonce', '4')] }), [
    view(null, 'Transaction', '0xa9059cbb'),
    view('Send', 'To', 'bob.eth'),
    view(null, 'Nonce', '4'),
  ])
  // With no action as a text, the group has the label of the field.
  const groups = (intent: DisplayModel['intent']) => flatFields({ fields: [inner(intent)] }).map((row) => row.group)
  assert.deepEqual(groups(undefined), [null, 'Transaction'])
  assert.deepEqual(groups({ Action: 'Send' }), [null, 'Transaction'])
})

test('flatFields: the warning of a field shows, but not the one for an address with no name', () => {
  const display: DisplayModel = {
    fields: [
      field('Amount', '5', { warning: warning('UNKNOWN_TOKEN', 'The token is not known') }),
      field('To', FRIEND, { warning: warning('UNKNOWN_ADDRESS', 'The address has no name') }),
    ],
  }
  assert.deepEqual(flatFields(display), [view(null, 'Amount', '5', 'The token is not known'), view(null, 'To', FRIEND)])
})

test('runsOf: the fields that follow each other in the same group make one run', () => {
  const [send, maker, price, salt, taker] = [
    view(null, 'Send', '1 ETH'),
    view('Order', 'Maker', 'alice.eth'),
    view('Order', 'Price', '5'),
    view(null, 'Salt', '7'),
    view('Order', 'Taker', 'bob.eth'),
  ]
  assert.deepEqual(runsOf([send, maker, price, salt, taker]), [
    { group: null, fields: [send] },
    { group: 'Order', fields: [maker, price] },
    { group: null, fields: [salt] },
    { group: 'Order', fields: [taker] },
  ])
  assert.deepEqual(runsOf([]), [])
})

test('actionOf: the text, or the first of the labelled values', () => {
  assert.equal(actionOf({ intent: 'Swap' }), 'Swap')
  assert.equal(actionOf({ intent: { Action: 'Stake', Protocol: 'Lido' } }), 'Stake')
  assert.equal(actionOf({ intent: {} }), '')
  assert.equal(actionOf({}), '')
})

test('clearViewOf: null if no descriptor rendered the data', () => {
  assert.equal(clearViewOf(null, null, false, null), null)
  const fallback: DisplayModel = { warnings: [warning('NO_DESCRIPTOR', 'No descriptor for this contract')] }
  assert.equal(clearViewOf(fallback, null, false, null), null)
})

test('clearViewOf: the action, the fields, the owner, the attestation and the warnings of the rendering', () => {
  const display: DisplayModel = {
    intent: 'Swap',
    fields: [field('Send', '1 ETH')],
    metadata: { owner: 'Uniswap Labs' },
    warnings: [
      warning('INTERPOLATION_ERROR', 'The sentence has a gap'),
      warning('UNKNOWN_ADDRESS', 'The address has no name'),
    ],
  }
  const source: DescriptorSource = { kind: 'registry', path: 'registry/uniswap/calldata-router.json' }
  assert.deepEqual(clearViewOf(display, source, false, 'the attester list did not load'), {
    action: 'Swap',
    fields: [view(null, 'Send', '1 ETH')],
    owner: 'Uniswap Labs',
    template: null,
    attested: false,
    attestationError: 'the attester list did not load',
    warnings: ['The sentence has a gap'],
  })
})

test('clearViewOf: a bundled template gives its token lists, and a descriptor with no owner gives null', () => {
  const source: DescriptorSource = { kind: 'template', lists: ['Uniswap Labs Default'], name: 'USD Coin' }
  const clear = clearViewOf({ intent: 'Send' }, source, true, null)
  assert.deepEqual(clear, {
    action: 'Send',
    fields: [],
    owner: null,
    template: ['Uniswap Labs Default'],
    attested: true,
    attestationError: null,
    warnings: [],
  })
})

const callOf = (change: Partial<Call> = {}): Call => ({
  to: ROUTER,
  data: '0x',
  value: 0n,
  display: null,
  verified: true,
  decoded: null,
  decodedBy: null,
  source: null,
  inner: null,
  attested: false,
  attestationError: null,
  ...change,
})

test('clearViewOfCall: the view of the rendering of a call', () => {
  const display: DisplayModel = { intent: 'Send' }
  const source: DescriptorSource = { kind: 'registry', path: 'registry/a.json' }
  assert.deepEqual(
    clearViewOfCall(callOf({ display, source, attested: true })),
    clearViewOf(display, source, true, null),
  )
  assert.equal(clearViewOfCall(callOf()), null)
})

const abiOf = (...fragments: string[]) => JSON.parse(new Interface(fragments).formatJson()) as unknown[]
const ERC20 = abiOf('function transfer(address to, uint256 value) returns (bool)')

test('argsOf: one value for each argument, by its name or by its place', () => {
  const abi = abiOf('function set(address owner, uint256, bool on, bytes data, string note)')
  const data = new Interface(abi as string[]).encodeFunctionData('set', [FRIEND, 5n, true, '0x1234', 'hi']) as Hex
  assert.deepEqual(argsOf(abi, data), {
    args: [
      { name: 'owner', type: 'address', value: FRIEND },
      { name: 'arg1', type: 'uint256', value: '5' },
      { name: 'on', type: 'bool', value: 'true' },
      { name: 'data', type: 'bytes', value: '0x1234' },
      { name: 'note', type: 'string', value: 'hi' },
    ],
    more: 0,
  })
})

test('argsOf: a struct and a list hold their parts, and an empty list holds none', () => {
  const abi = abiOf(
    'function fill((address maker, (uint256 amount, uint8) terms) order, address[] path, uint256[] none)',
  )
  const order = [YOU, [7n, 2]]
  const data = new Interface(abi as string[]).encodeFunctionData('fill', [order, [FRIEND, YOU], []]) as Hex
  assert.deepEqual(argsOf(abi, data)?.args, [
    {
      name: 'order',
      type: 'tuple',
      kind: 'struct',
      count: 2,
      parts: [
        { name: 'maker', type: 'address', value: YOU },
        {
          name: 'terms',
          type: 'tuple',
          kind: 'struct',
          count: 2,
          parts: [
            { name: 'amount', type: 'uint256', value: '7' },
            { name: '1', type: 'uint8', value: '2' },
          ],
        },
      ],
    },
    {
      name: 'path',
      type: 'address[]',
      kind: 'list',
      count: 2,
      parts: [
        { name: '[0]', type: 'address', value: FRIEND },
        { name: '[1]', type: 'address', value: YOU },
      ],
    },
    { name: 'none', type: 'uint256[]', kind: 'list', count: 0, parts: [] },
  ])
})

test('argsOf: the type of a list names its items without the parts of a struct', () => {
  const abi = abiOf('function run((address to, bytes data)[] calls, uint256[2] pair, bytes32[][] proofs)')
  const data = new Interface(abi as string[]).encodeFunctionData('run', [
    [[FRIEND, '0x12']],
    [1n, 2n],
    [[`0x${'11'.repeat(32)}`]],
  ]) as Hex
  const args = argsOf(abi, data)?.args ?? []
  assert.deepEqual(
    args.map((arg) => [arg.name, arg.type]),
    [
      ['calls', 'tuple[]'],
      ['pair', 'uint256[2]'],
      ['proofs', 'bytes32[][]'],
    ],
  )
  const [calls, , proofs] = args
  assert.ok('parts' in calls && 'parts' in proofs)
  assert.deepEqual(calls.parts, [
    {
      name: '[0]',
      type: 'tuple',
      kind: 'struct',
      count: 2,
      parts: [
        { name: 'to', type: 'address', value: FRIEND },
        { name: 'data', type: 'bytes', value: '0x12' },
      ],
    },
  ])
  assert.deepEqual(
    proofs.parts.map((part) => [part.name, part.type]),
    [['[0]', 'bytes32[]']],
  )
})

// The values, the structs and the lists of a tree, each one counted.
const nodes = (args: ArgNode[]): number =>
  args.reduce((sum, arg) => sum + 1 + ('parts' in arg ? nodes(arg.parts) : 0), 0)

test('argsOf: sixty nodes at most, and the count of the values after them', () => {
  const abi = abiOf('function drop(uint256[] ids, address to)')
  const ids = Array.from({ length: 100 }, (_, index) => BigInt(index))
  const args = argsOf(abi, new Interface(abi as string[]).encodeFunctionData('drop', [ids, FRIEND]) as Hex)
  assert.equal(nodes(args?.args ?? []), 60)
  const [list] = args?.args ?? []
  // The list is one node. It keeps its true count.
  assert.ok('parts' in list)
  assert.equal(list.count, 100)
  assert.equal(list.parts.length, 59)
  assert.equal(list.parts[58].name, '[58]')
  // 41 more ids, and the address after the list.
  assert.equal(args?.more, 42)
  const exact = argsOf(
    abi,
    new Interface(abi as string[]).encodeFunctionData('drop', [ids.slice(0, 58), FRIEND]) as Hex,
  )
  assert.equal(nodes(exact?.args ?? []), 60)
  assert.equal(exact?.args[1].name, 'to')
  assert.equal(exact?.more, 0)
})

test('argsOf: after the cap, a struct gives no node, and each of its values counts', () => {
  const abi = abiOf('function drop(uint256[] ids, (address to, uint256 tip) last, uint256[] none)')
  const ids = Array.from({ length: 59 }, (_, index) => BigInt(index))
  const data = new Interface(abi as string[]).encodeFunctionData('drop', [ids, [FRIEND, 1n], []]) as Hex
  const args = argsOf(abi, data)
  assert.deepEqual(
    args?.args.map((arg) => arg.name),
    ['ids'],
  )
  // The two values of the struct, and the empty list.
  assert.equal(args?.more, 3)
})

test('argsOf: a function with no argument gives no value', () => {
  const abi = abiOf('function pause()')
  assert.deepEqual(argsOf(abi, new Interface(abi as string[]).encodeFunctionData('pause') as Hex), {
    args: [],
    more: 0,
  })
})

test('argsOf: null for an ABI without the function, and for calldata that does not decode', () => {
  const transfer = new Interface(ERC20 as string[]).encodeFunctionData('transfer', [FRIEND, 5n]) as Hex
  assert.equal(argsOf(abiOf('function pause()'), transfer), null)
  assert.equal(argsOf([], transfer), null)
  assert.equal(argsOf(ERC20, transfer.slice(0, 40) as Hex), null)
  assert.equal(argsOf(ERC20, '0x'), null)
})

function contract(address: Hex, abi: unknown[] | null): Contract {
  return {
    address,
    foundBy: 'request',
    helios: { status: 'passed', value: { address, block: 1, code: '0x60' } },
    sourcify:
      abi === null
        ? { status: 'failed', reason: 'not verified' }
        : { status: 'passed', value: { abi, claim: { name: 'Token' } } as unknown as Verified },
  }
}

test('abiOfCall: while the check of the contract runs, the ABI that Sourcify gives', () => {
  const claim = { name: 'Token', abi: ERC20 } as unknown as Found
  const running: Contract = { ...contract(IMPL, null), sourcify: { status: 'running' }, claim }
  const by = callOf({ decodedBy: { address: IMPL, name: null, proxyType: null, claimed: true } })
  assert.equal(abiOfCall(by, [running]), ERC20)
  assert.equal(abiOfCall(by, [{ ...running, sourcify: { status: 'failed', reason: 'HTTP 500' } }]), null)
})

test('abiState: pending while an ABI can still come, claimed when the ABI of Sourcify does not decode the call', () => {
  const waiting: Contract = { ...contract(ROUTER, null), sourcify: { status: 'waiting' } }
  const claim = { name: 'Token', abi: ERC20 } as unknown as Found
  const claimed: Contract = { ...waiting, sourcify: { status: 'running' }, claim }
  const impl: Contract = { ...waiting, address: IMPL, implementationOf: ROUTER }
  const call = callOf({ data: '0x1234' })
  const run = (contracts: Contract[], simulation: Verification['simulation'], status = 'running') =>
    ({ status, contracts, simulation }) as Verification
  const passed = { status: 'passed', value: {} } as Verification['simulation']
  // The simulation can still find the code that runs as the callee.
  assert.equal(abiState(call, run([claimed], { status: 'running' })), 'pending')
  // Sourcify did not answer yet, or it gave no ABI with its answer.
  assert.equal(abiState(call, run([waiting], passed)), 'pending')
  assert.equal(abiState(call, run([{ ...claimed, claim: { ...claim, abi: null } }], passed)), 'pending')
  assert.equal(abiState(call, run([contract(ROUTER, null), impl], passed)), 'pending')
  // Sourcify answered: the compile gives no other ABI.
  assert.equal(abiState(call, run([claimed], passed)), 'claimed')
  assert.equal(abiState(call, run([contract(ROUTER, null), { ...impl, claim }], passed)), 'claimed')
  // Sourcify has nothing, so no ABI comes.
  assert.equal(abiState(call, run([{ ...waiting, claim: null }], passed)), 'final')
  assert.equal(abiState(call, run([contract(ROUTER, null), contract(IMPL, null)], passed)), 'final')
  // Another contract that waits gives no ABI for this call.
  assert.equal(abiState(call, run([contract(ROUTER, null), { ...waiting, address: IMPL }], passed)), 'final')
  // Nothing to wait for: a decoded call, no data, no callee, or a run that ended.
  const decoded = { name: 'transfer' } as unknown as Call['decoded']
  assert.equal(abiState(callOf({ data: '0x1234', decoded }), run([waiting], passed)), 'final')
  assert.equal(abiState(callOf(), run([waiting], passed)), 'final')
  assert.equal(abiState(callOf({ data: '0x1234', to: null }), run([waiting], passed)), 'final')
  assert.equal(abiState(call, run([waiting], passed, 'failed')), 'final')
})

test('abiOfCall: the verified ABI of the contract that decoded the call, such as an implementation', () => {
  const contracts = [contract(ROUTER, []), contract(IMPL, ERC20)]
  const by = (address: Hex) => callOf({ decodedBy: { address, name: null, proxyType: null } })
  assert.equal(abiOfCall(by(IMPL), contracts), ERC20)
  assert.deepEqual(abiOfCall(by(ROUTER), contracts), [])
  assert.equal(abiOfCall(by(IMPL), [contract(IMPL, null)]), null)
  assert.equal(abiOfCall(by(IMPL), []), null)
  assert.equal(abiOfCall(callOf(), contracts), null)
})

const callFields = (change: Partial<CallFields> = {}): CallFields => ({
  to: FRIEND,
  value: 255n,
  data: '0x1234',
  length: 2,
  selector: null,
  digest: null,
  ...change,
})

test('rawText: a transaction as the wallet gets it, with the value in hex', () => {
  const fields: Fields = { kind: 'transaction', from: YOU, call: callFields(), delegations: [] }
  assert.deepEqual(JSON.parse(rawText(1, fields) ?? ''), {
    chainId: 1,
    from: YOU,
    to: FRIEND,
    value: '0xff',
    data: '0x1234',
  })
  // Two spaces for each level.
  assert.match(rawText(1, fields) ?? '', /^\{\n {2}"chainId": 1,\n/)
})

test('rawText: a batch with its calls, and null for the value and the recipient that the request does not give', () => {
  const create = callFields({ to: null, value: null })
  const fields: Fields = { kind: 'batch', from: null, calls: [callFields({ value: 0n }), create] }
  assert.deepEqual(JSON.parse(rawText(null, fields) ?? ''), {
    chainId: null,
    from: null,
    calls: [
      { to: FRIEND, value: '0x0', data: '0x1234' },
      { to: null, value: null, data: '0x1234' },
    ],
  })
})

test('rawText: null for a request that is no transaction', () => {
  assert.equal(rawText(1, { kind: 'none', reason: 'eth_sign carries no structured data' }), null)
})
