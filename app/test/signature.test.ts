import assert, { fail } from 'node:assert/strict'
import { test } from 'node:test'

import type { TypedData } from '@ethereum-sourcify/clear-signing'
import { structOf } from '../src/compare/message.ts'
import { NATIVE } from '../src/context/prices.ts'
import type { Hex, SigningRequest } from '../src/messages.ts'
import {
  empoweredOf,
  moment,
  MAX_TOKENS,
  MAX_TYPED_ROWS,
  orderView,
  permitViews,
  PERMIT2,
  pricedOf,
  recognise,
  recognisedOf,
  refundView,
  signInOf,
  tokensOf,
  typedRows,
  unsignedOf,
  type Recognised,
} from '../src/review/signature.ts'

const YOU: Hex = '0x1111111111111111111111111111111111111111'
const SPENDER: Hex = '0x2222222222222222222222222222222222222222'
const TOKEN: Hex = '0x3333333333333333333333333333333333333333'
const NFT: Hex = '0x4444444444444444444444444444444444444444'
const OTHER: Hex = '0x5555555555555555555555555555555555555555'
const SOURCES = { chainId: 1, listed: new Map<Hex, string[]>([[TOKEN, ['A list']]]) }
const USDC = { name: 'USD Coin', symbol: 'USDC', decimals: 6 }
const ETHER = { name: 'Ether', symbol: 'ETH', decimals: 18 }
const TRX = { name: 'Tron', symbol: 'TRX', decimals: 6 }

const field = (name: string, type: string) => ({ name, type })
const DOMAIN = [field('name', 'string'), field('chainId', 'uint256'), field('verifyingContract', 'address')]

const typedOf = (
  primaryType: string,
  types: TypedData['types'],
  message: Record<string, unknown>,
  verifyingContract: string = TOKEN,
): TypedData => ({
  account: YOU,
  types: { EIP712Domain: DOMAIN, ...types },
  primaryType,
  domain: { name: 'A name', chainId: 1, verifyingContract },
  message,
})

const PERMIT = {
  Permit: [
    field('owner', 'address'),
    field('spender', 'address'),
    field('value', 'uint256'),
    field('nonce', 'uint256'),
    field('deadline', 'uint256'),
  ],
}
const DETAILS = [
  field('token', 'address'),
  field('amount', 'uint160'),
  field('expiration', 'uint48'),
  field('nonce', 'uint48'),
]
const PERMIT_SINGLE = {
  PermitSingle: [field('details', 'PermitDetails'), field('spender', 'address'), field('sigDeadline', 'uint256')],
  PermitDetails: DETAILS,
}
const PERMIT_BATCH = {
  PermitBatch: [field('details', 'PermitDetails[]'), field('spender', 'address'), field('sigDeadline', 'uint256')],
  PermitDetails: DETAILS,
}
const SAFE_TX = {
  SafeTx: [
    field('to', 'address'),
    field('value', 'uint256'),
    field('data', 'bytes'),
    field('operation', 'uint8'),
    field('safeTxGas', 'uint256'),
    field('baseGas', 'uint256'),
    field('gasPrice', 'uint256'),
    field('gasToken', 'address'),
    field('refundReceiver', 'address'),
    field('nonce', 'uint256'),
  ],
}
const ITEM = [
  field('itemType', 'uint8'),
  field('token', 'address'),
  field('identifierOrCriteria', 'uint256'),
  field('startAmount', 'uint256'),
  field('endAmount', 'uint256'),
]
const SEAPORT = {
  OrderComponents: [
    field('offerer', 'address'),
    field('zone', 'address'),
    field('offer', 'OfferItem[]'),
    field('consideration', 'ConsiderationItem[]'),
    field('orderType', 'uint8'),
    field('startTime', 'uint256'),
    field('endTime', 'uint256'),
    field('zoneHash', 'bytes32'),
    field('salt', 'uint256'),
    field('conduitKey', 'bytes32'),
    field('counter', 'uint256'),
  ],
  OfferItem: ITEM,
  ConsiderationItem: [...ITEM, field('recipient', 'address')],
}

const permitMessage = { owner: YOU, spender: SPENDER, value: '1500000', nonce: 0, deadline: '1790000000' }

test('an ERC-2612 permit: the token is the verifying contract', () => {
  assert.deepEqual(recognise(typedOf('Permit', PERMIT, permitMessage), YOU), {
    kind: 'permit',
    label: 'ERC-2612 permit',
    permits: [{ token: TOKEN, spender: SPENDER, value: 1500000n, expires: null, deadline: 1790000000n }],
  })
})

test('a permit for another owner, or with another type, is not known', () => {
  assert.equal(recognise(typedOf('Permit', PERMIT, { ...permitMessage, owner: OTHER }), YOU), null)
  const renamed = { Permit: PERMIT.Permit.map((part) => (part.name === 'value' ? field('amount', 'uint256') : part)) }
  assert.equal(recognise(typedOf('Permit', renamed, permitMessage), YOU), null)
  assert.equal(recognise(typedOf('Permit', PERMIT, { ...permitMessage, value: 'much' }), YOU), null)
  assert.equal(recognise(typedOf('Missing', PERMIT, permitMessage), YOU), null)
})

test('a Permit2 permit: one allowance for each token, only for the Permit2 contract', () => {
  const details = { token: TOKEN, amount: '5', expiration: '1790000000', nonce: 1 }
  const single = { details, spender: SPENDER, sigDeadline: '1780000000' }
  const expected = { token: TOKEN, spender: SPENDER, value: 5n, expires: 1790000000n, deadline: 1780000000n }
  assert.deepEqual(recognise(typedOf('PermitSingle', PERMIT_SINGLE, single, PERMIT2), YOU), {
    kind: 'permit',
    label: 'Permit2 permit',
    permits: [expected],
  })
  const batch = { details: [details, { ...details, token: NFT }], spender: SPENDER, sigDeadline: '1780000000' }
  const known = recognise(typedOf('PermitBatch', PERMIT_BATCH, batch, PERMIT2), YOU)
  assert.deepEqual(known?.kind === 'permit' && known.permits, [expected, { ...expected, token: NFT }])
  assert.equal(recognise(typedOf('PermitSingle', PERMIT_SINGLE, single, OTHER), YOU), null)
})

const safeMessage = {
  to: TOKEN,
  value: '0',
  data: '0xa9059cbb',
  operation: 0,
  safeTxGas: '0',
  baseGas: '0',
  gasPrice: '0',
  gasToken: NATIVE,
  refundReceiver: NATIVE,
  nonce: '36',
}

test('a Safe transaction: the Safe is the verifying contract, operation 1 is a delegate call', () => {
  assert.deepEqual(recognise(typedOf('SafeTx', SAFE_TX, safeMessage, OTHER), YOU), {
    kind: 'safeTx',
    label: 'Safe transaction',
    safe: OTHER,
    to: TOKEN,
    value: 0n,
    data: '0xa9059cbb',
    delegate: false,
    refund: null,
  })
  const delegate = recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, operation: 1 }, OTHER), YOU)
  assert.equal(delegate?.kind === 'safeTx' && delegate.delegate, true)
  assert.equal(recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, operation: 2 }, OTHER), YOU), null)
  assert.equal(recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, data: '0xa9' + 'z' }, OTHER), YOU), null)
})

test('a Safe transaction with a gas price: the Safe pays a refund, and the page says to whom', () => {
  const paid = { ...safeMessage, baseGas: '1000000000000', gasPrice: '1', gasToken: TOKEN, refundReceiver: SPENDER }
  const known = recognise(typedOf('SafeTx', SAFE_TX, paid, OTHER), YOU) as Extract<Recognised, { kind: 'safeTx' }>
  assert.deepEqual(known.refund, { token: TOKEN, gasPrice: 1n, baseGas: 1000000000000n, receiver: SPENDER })
  assert.deepEqual(refundView(known.refund!, { [TOKEN]: USDC }, ETHER), {
    symbol: 'USDC',
    token: TOKEN,
    forEachGas: '0.000001',
    onTop: '1,000,000',
    atMost: false,
    receiver: SPENDER,
  })
  // The page reads the token of the refund, and checks who gets it.
  assert.deepEqual(tokensOf(known), [TOKEN])
  assert.deepEqual(empoweredOf(known), [TOKEN, SPENDER])
  // The native coin, to the account that sends the transaction.
  const native = recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, gasPrice: '2000000000' }, OTHER), YOU)
  const refund = native?.kind === 'safeTx' ? native.refund : null
  assert.deepEqual(refund, { token: null, gasPrice: 2000000000n, baseGas: 0n, receiver: null })
  assert.deepEqual(refundView(refund!, {}, ETHER), {
    symbol: 'ETH',
    token: null,
    forEachGas: '0.000000002',
    onTop: '0',
    atMost: true,
    receiver: null,
  })
  // A coin with 6 decimals: the price of one gas is 420 units of it.
  const sun = refundView({ token: null, gasPrice: 420n, baseGas: 100_000n, receiver: null }, {}, TRX)
  assert.deepEqual([sun.symbol, sun.forEachGas, sun.onTop], ['TRX', '0.00042', '42'])
  // A token that did not read: the amounts are in its smallest unit.
  assert.equal(refundView(known.refund!, {}, ETHER).onTop, '1,000,000,000,000')
  // A base gas with no gas price pays nothing.
  const free = recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, baseGas: '5' }, OTHER), YOU)
  assert.equal(free?.kind === 'safeTx' && free.refund, null)
})

test('a number that does not fit 256 bits: the form is not known, and the page does not stop', () => {
  const huge = `1${'0'.repeat(200)}`
  assert.equal(recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, value: huge }, OTHER), YOU), null)
  assert.equal(
    recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, value: (2n ** 256n).toString() }, OTHER), YOU),
    null,
  )
  assert.equal(
    recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, value: `0x1${'0'.repeat(64)}` }, OTHER), YOU),
    null,
  )
  assert.equal(recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, value: -1 }, OTHER), YOU), null)
  const most = recognise(
    typedOf('SafeTx', SAFE_TX, { ...safeMessage, value: (2n ** 256n - 1n).toString() }, OTHER),
    YOU,
  )
  assert.equal(most?.kind === 'safeTx' && most.value, 2n ** 256n - 1n)
  // The largest refund still shows as an amount.
  const max = (2n ** 256n - 1n).toString()
  const paid = recognise(typedOf('SafeTx', SAFE_TX, { ...safeMessage, baseGas: max, gasPrice: max }, OTHER), YOU)
  assert.match(refundView((paid?.kind === 'safeTx' && paid.refund) || fail(), {}, ETHER).onTop, /^[0-9,]+(\.[0-9]+)?$/)
})

const item = (itemType: number, token: string, id: string, amount: string, end = amount) => ({
  itemType,
  token,
  identifierOrCriteria: id,
  startAmount: amount,
  endAmount: end,
})
const orderMessage = {
  offerer: YOU,
  zone: NATIVE,
  offer: [item(2, NFT, '7', '1')],
  consideration: [
    { ...item(0, NATIVE, '0', '975000000000000000'), recipient: YOU },
    { ...item(0, NATIVE, '0', '25000000000000000'), recipient: OTHER },
  ],
  orderType: 0,
  startTime: '1',
  endTime: '1790000000',
  zoneHash: `0x${'00'.repeat(32)}`,
  salt: '1',
  conduitKey: `0x${'00'.repeat(32)}`,
  counter: '0',
}
const order = recognise(typedOf('OrderComponents', SEAPORT, orderMessage, OTHER), YOU) as Extract<
  Recognised,
  { kind: 'order' }
>

test('a Seaport order: the offer and the consideration, each item with its kind', () => {
  assert.equal(order.label, 'Seaport order')
  assert.deepEqual(order.offer, [
    { kind: 'nft', erc721: true, token: NFT, id: 7n, amount: 1n, endAmount: 1n, recipient: null },
  ])
  assert.deepEqual(order.consideration[1], {
    kind: 'native',
    erc721: false,
    token: null,
    id: null,
    amount: 25000000000000000n,
    endAmount: 25000000000000000n,
    recipient: OTHER,
  })
  assert.equal(order.ends, 1790000000n)
  assert.equal(recognise(typedOf('OrderComponents', SEAPORT, { ...orderMessage, offerer: OTHER }, OTHER), YOU), null)
})

test('an order as changes: the offer leaves, the part for the account enters, the rest is a fee', () => {
  const view = orderView(order, YOU, { [NFT]: { name: 'Apes', symbol: 'APE', decimals: null } }, SOURCES, null)
  assert.deepEqual(
    view.changes.map(({ sign, amount, token, usd }) => [sign, amount, token.symbol, token.nft, usd]),
    [
      ['−', '#7', 'APE', true, null],
      ['+', '0.975', 'ETH', false, null],
    ],
  )
  assert.deepEqual(view.fees, [
    { amount: '0.025', symbol: 'ETH', recipient: '0x5555555555555555555555555555555555555555' },
  ])
  assert.equal(view.ends, '2026-09-21 14:13 UTC')
  assert.equal(view.moving, false)
  assert.deepEqual(view.disguised, [])
})

test('an order with amounts that move: the most that leaves, and the least that enters', () => {
  // The site sets the start to the past, so the amounts at the start say nothing.
  const message = {
    ...orderMessage,
    startTime: '0',
    offer: [item(1, TOKEN, '0', '1', '1000000000000')],
    consideration: [
      { ...item(0, NATIVE, '0', '100000000000000000000', '1'), recipient: YOU },
      { ...item(0, NATIVE, '0', '1', '25000000000000000'), recipient: OTHER },
    ],
  }
  const moving = recognise(typedOf('OrderComponents', SEAPORT, message, OTHER), YOU) as typeof order
  const view = orderView(
    moving,
    YOU,
    { [TOKEN]: USDC },
    SOURCES,
    new Map([
      [TOKEN, 1],
      [NATIVE, 3000],
    ]),
  )
  assert.deepEqual(
    view.changes.map(({ sign, amount, token, usd }) => [sign, amount, token.symbol, usd]),
    [
      ['−', '1,000,000', 'USDC', 1000000],
      ['+', 'under 0.00000001', 'ETH', 0],
    ],
  )
  assert.equal(view.fees[0].amount, '0.025')
  assert.equal(view.moving, true)
})

test('an order that names a token with amounts as an NFT: the row is an amount, with a warning', () => {
  const WETH = { name: 'Wrapped Ether', symbol: 'WETH', decimals: 18 }
  const message = {
    ...orderMessage,
    offer: [item(2, TOKEN, '5000000000000000000', '1'), item(4, TOKEN, '0', '1'), item(3, TOKEN, '7', '1')],
  }
  const known = recognise(typedOf('OrderComponents', SEAPORT, message, OTHER), YOU) as typeof order
  const view = orderView(known, YOU, { [TOKEN]: WETH }, SOURCES, null)
  assert.deepEqual(
    view.changes.slice(0, 3).map(({ sign, amount, token }) => [sign, amount, token.symbol, token.nft]),
    [
      ['−', '5', 'WETH', false],
      // The other side chooses the id of an order for a set.
      ['−', 'any amount of', 'WETH', false],
      // Seaport moves an ERC-1155 item with a call that an ERC-20 token does not have.
      ['−', '#7', 'WETH', true],
    ],
  )
  assert.deepEqual(view.disguised, ['WETH'])
  // A contract with no decimals is an NFT.
  const apes = orderView(known, YOU, { [TOKEN]: { name: 'Apes', symbol: 'APE', decimals: null } }, SOURCES, null)
  assert.deepEqual(apes.disguised, [])
  assert.equal(apes.changes[0].amount, '#5000000000000000000')
})

test('an order with a price: the value in whole cents, and a note for an amount that moves', () => {
  const message = {
    ...orderMessage,
    offer: [item(1, TOKEN, '0', '1500000', '1000000')],
    consideration: [{ ...item(4, NFT, '99', '1'), recipient: YOU }],
    endTime: '999999999999999',
  }
  const moving = recognise(typedOf('OrderComponents', SEAPORT, message, OTHER), YOU) as typeof order
  const view = orderView(moving, YOU, { [TOKEN]: USDC }, SOURCES, new Map([[TOKEN, 1.00049]]))
  assert.deepEqual(
    view.changes.map(({ sign, amount, token, usd }) => [sign, amount, token.symbol, token.lists, usd]),
    [
      ['−', '1.5', 'USDC', ['A list'], 1.5],
      ['+', 'one of a set', 'NFT', [], null],
    ],
  )
  assert.equal(view.ends, 'never')
  assert.equal(view.moving, true)
  assert.deepEqual(tokensOf(moving), [TOKEN, NFT])
  assert.deepEqual(pricedOf(moving), [NATIVE, TOKEN])
})

test('permit views: unlimited from the largest uint160, the end dates as text', () => {
  const [limited, unlimited, none, now] = permitViews(
    [
      { token: TOKEN, spender: SPENDER, value: 1500000n, expires: null, deadline: 1790000000n },
      { token: TOKEN, spender: SPENDER, value: 2n ** 160n - 1n, expires: 2n ** 48n - 1n, deadline: 2n ** 256n - 1n },
      { token: NFT, spender: SPENDER, value: 0n, expires: 1790000000n, deadline: 1790000000n },
      { token: TOKEN, spender: SPENDER, value: 2n ** 160n - 1n, expires: 0n, deadline: 1790000000n },
    ],
    { [TOKEN]: USDC },
    SOURCES,
  )
  assert.deepEqual(
    [limited.amount, limited.token.symbol, limited.spender, limited.expires, limited.deadline],
    ['1.5', 'USDC', '0x2222222222222222222222222222222222222222', null, '2026-09-21 14:13 UTC'],
  )
  assert.deepEqual([unlimited.amount, unlimited.expires, unlimited.deadline], ['unlimited', 'never', 'never'])
  assert.deepEqual([none.amount, none.revoked, none.token.symbol], ['none', true, 'unknown token'])
  // Permit2 reads an end of zero as the block that uses the signature, not as the year 1970.
  assert.deepEqual([now.amount, now.expires], ['unlimited', 'block'])
})

test('a moment: the day and the time in UTC, null past the year 9999', () => {
  assert.equal(moment(0n), '1970-01-01 00:00 UTC')
  assert.equal(moment(253402300798n), '9999-12-31 23:59 UTC')
  assert.equal(moment(253402300799n), null)
})

test('typed rows: a struct and a list give a row of their own, their parts stand deeper', () => {
  const struct = structOf({ ...PERMIT_BATCH, EIP712Domain: DOMAIN }, 'PermitBatch', {
    details: [{ token: TOKEN, amount: '5', expiration: '6', nonce: 7, extra: 1 }],
    spender: SPENDER,
    loose: true,
  })
  assert.equal(typedRows(struct).more, 0)
  assert.deepEqual(
    typedRows(struct).rows.map(({ depth, name, type, value }) => `${depth} ${name} ${type} ${value}`),
    [
      '0 details PermitDetails[] 1 item',
      '1 details[0] PermitDetails ',
      '2 token address 0x3333333333333333333333333333333333333333',
      '2 amount uint160 5',
      '2 expiration uint48 6',
      '2 nonce uint48 7',
      '0 spender address 0x2222222222222222222222222222222222222222',
      '0 sigDeadline uint256 no value',
    ],
  )
  assert.deepEqual(unsignedOf(struct), ['loose', 'extra'])
})

test('typed rows: a long list gives the first rows and the number of the others', () => {
  const types = { EIP712Domain: DOMAIN, Long: [field('values', 'uint8[]')] }
  const struct = structOf(types, 'Long', { values: Array.from({ length: 130000 }, () => 1) })
  const { rows, more } = typedRows(struct)
  assert.equal(rows.length, MAX_TYPED_ROWS)
  assert.equal(rows.length + more, 130001)
  assert.equal(rows[0].value, '130000 items')
})

test('the tokens that the page reads have a limit', () => {
  const details = Array.from({ length: MAX_TOKENS + 5 }, (_, index) => ({
    token: `0x${(index + 1).toString(16).padStart(40, '0')}`,
    amount: '5',
    expiration: '1790000000',
    nonce: 1,
  }))
  const batch = { details, spender: SPENDER, sigDeadline: '1780000000' }
  assert.equal(tokensOf(recognise(typedOf('PermitBatch', PERMIT_BATCH, batch, PERMIT2), YOU)).length, MAX_TOKENS)
})

test('a sign-in message: the site and the account of its first lines', () => {
  const text = `app.example.org wants you to sign in with your Ethereum account:\n${YOU}\n\nURI: https://app.example.org`
  assert.deepEqual(signInOf(text, 'app.example.org', YOU), {
    domain: 'app.example.org',
    sameSite: true,
    sameAccount: true,
  })
  assert.deepEqual(signInOf(text, 'evil.example', OTHER), {
    domain: 'app.example.org',
    sameSite: false,
    sameAccount: false,
  })
  assert.equal(signInOf(`https://${text}`, 'app.example.org', YOU)?.sameSite, true)
  assert.equal(signInOf(text, null, null)?.sameSite, false)
  assert.equal(signInOf('Hello', 'app.example.org', YOU), null)
})

const requestOf = (method: string, params: unknown[]): SigningRequest => ({
  connection: 1,
  id: 'a',
  source: 'browser',
  origin: 'https://app.example.org',
  method,
  params,
  chainId: null,
  receivedAt: 0,
  outcome: null,
  signed: false,
})

test('the known form of a request: only for typed data that the account of the request signs', () => {
  const { account: _account, ...typed } = typedOf('Permit', PERMIT, permitMessage)
  const known = recognisedOf(requestOf('eth_signTypedData_v4', [YOU, JSON.stringify(typed)]))
  assert.equal(known?.label, 'ERC-2612 permit')
  // Another account signs: the owner of the permit is not the signer.
  assert.equal(recognisedOf(requestOf('eth_signTypedData_v4', [OTHER, JSON.stringify(typed)])), null)
  assert.equal(recognisedOf(requestOf('personal_sign', ['0x68656c6c6f', YOU])), null)
  assert.equal(recognisedOf(requestOf('eth_sendTransaction', [{ from: YOU, to: TOKEN, data: '0x' }])), null)
})

test('the addresses that a signature gives power to: each spender once, and the target of a Safe', () => {
  const details = { token: TOKEN, amount: '5', expiration: '1790000000', nonce: 1 }
  const batch = { details: [details, { ...details, token: NFT }], spender: SPENDER, sigDeadline: '1780000000' }
  assert.deepEqual(empoweredOf(recognise(typedOf('PermitBatch', PERMIT_BATCH, batch, PERMIT2), YOU)), [SPENDER])
  assert.deepEqual(empoweredOf(recognise(typedOf('SafeTx', SAFE_TX, safeMessage, OTHER), YOU)), [TOKEN])
  assert.deepEqual(empoweredOf(order), [])
  assert.deepEqual(empoweredOf(null), [])
})
