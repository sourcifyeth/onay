// What a signature over data gives to the one who holds it, for the
// forms that Onay knows: a permit, an order, a transaction of a Safe, a
// sign-in message. Onay knows a form by the EIP-712 encoding of its
// types, not by a name that the site gives. This module has no browser
// or Tauri calls, so the tests run it as it is.

import type { TypedData } from '@ethereum-sourcify/clear-signing'
import { encodeType, inputOf } from '../clear-signing/render.ts'
import type { MessageStruct } from '../compare/message.ts'
import { dollars, NATIVE, type Prices } from '../context/prices.ts'
import type { TokenFacts } from '../gates/effects.ts'
import type { Hex, SigningRequest } from '../messages.ts'
import { accountOf } from './request.ts'
import { cents, nativeToken, tokenView, type AllowanceView, type ChangeView, type TokenSources } from './simulation.ts'
import { amountText, checksum, exactText } from './words.ts'
import { coinOf, type Coin } from '../rpc/catalog.ts'

// One value of the typed data. A part of a struct or of a list has a
// larger depth.
export type TypedRow = { depth: number; name: string; type: string; value: string }

// The page shows this many rows of typed data at most.
export const MAX_TYPED_ROWS = 300

// The fields of a struct as rows. A list gives a row with the number of
// its items, a struct gives a row with no value, and the parts of each
// follow one level deeper. `more` is the number of rows after the limit.
export function typedRows(struct: MessageStruct): { rows: TypedRow[]; more: number } {
  const rows: TypedRow[] = []
  let more = 0
  const add = (row: TypedRow) => {
    if (rows.length < MAX_TYPED_ROWS) rows.push(row)
    else more += 1
  }
  const walk = (part: MessageStruct, depth: number, list: string | null) => {
    for (const field of part.fields) {
      const name = list === null ? field.name : `${list}[${field.name}]`
      const { node } = field
      if (node.kind === 'missing') add({ depth, name, type: field.type, value: 'no value' })
      else if (node.kind === 'value') add({ depth, name, type: field.type, value: node.text })
      else {
        const isList = field.type.endsWith(']')
        const size = node.fields.length
        add({ depth, name, type: field.type, value: isList ? `${size} ${size === 1 ? 'item' : 'items'}` : '' })
        walk(node, depth + 1, isList ? name : null)
      }
    }
  }
  walk(struct, 0, null)
  return { rows, more }
}

// The names in the data that no type lists, at each level. The
// signature does not cover them.
export function unsignedOf(struct: MessageStruct): string[] {
  return [
    ...struct.unsigned,
    ...struct.fields.flatMap((field) => (field.node.kind === 'group' ? unsignedOf(field.node) : [])),
  ]
}

// The last second of the year 9999. A later moment means no end.
const NO_END = 253402300799n

// The day and the time of a moment in seconds: "2026-08-24 10:15 UTC".
// Null for a moment with no practical end.
export function moment(seconds: bigint): string | null {
  if (seconds >= NO_END) return null
  return `${new Date(Number(seconds) * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

export const PERMIT2: Hex = '0x000000000022d473030f116ddee9f6b43ac78ba3'
const MAX_UINT160 = 2n ** 160n - 1n

// No token has a supply this large.
export const isUnlimitedPermit = (value: bigint) => value >= MAX_UINT160

const DETAILS = 'PermitDetails(address token,uint160 amount,uint48 expiration,uint48 nonce)'
const FORMS = {
  erc2612: 'Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)',
  permitSingle: `PermitSingle(PermitDetails details,address spender,uint256 sigDeadline)${DETAILS}`,
  permitBatch: `PermitBatch(PermitDetails[] details,address spender,uint256 sigDeadline)${DETAILS}`,
  safeTx:
    'SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)',
  seaport:
    'OrderComponents(address offerer,address zone,OfferItem[] offer,ConsiderationItem[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 counter)' +
    'ConsiderationItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)' +
    'OfferItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)',
}

export type Permit = {
  token: Hex
  spender: Hex
  value: bigint
  // When the allowance ends by itself, in seconds. Null if it has no end.
  // Zero for Permit2: the allowance ends with the block that uses the
  // signature.
  expires: bigint | null
  // Until when someone can use the signature, in seconds.
  deadline: bigint
}

export type OrderItem = {
  kind: 'native' | 'erc20' | 'nft'
  // True for an ERC-721 item. Seaport moves it with `transferFrom`, the
  // call that also moves an amount of an ERC-20 token.
  erc721: boolean
  // Null for the native coin.
  token: Hex | null
  // The id of an NFT. Null for a coin or a token, and for an order that
  // takes each NFT of a set.
  id: bigint | null
  // The amount when the order starts and when it ends. Between the two
  // moments the amount moves from the one to the other.
  amount: bigint
  endAmount: bigint
  // Who gets the item. Null for an item that the account offers.
  recipient: Hex | null
}

// What the Safe pays for the gas of its transaction, when the gas price
// of the transaction is not zero.
export type Refund = {
  // Null: the Safe pays in the native coin.
  token: Hex | null
  // The price of one unit of gas, in the smallest unit of the token.
  gasPrice: bigint
  // The units of gas that the Safe pays on top of the gas of the call.
  baseGas: bigint
  // Null: the account that sends the transaction gets the refund.
  receiver: Hex | null
}

export type Recognised =
  | { kind: 'permit'; label: 'ERC-2612 permit' | 'Permit2 permit'; permits: Permit[] }
  | { kind: 'order'; label: 'Seaport order'; offer: OrderItem[]; consideration: OrderItem[]; ends: bigint }
  | {
      kind: 'safeTx'
      label: 'Safe transaction'
      safe: Hex
      to: Hex
      value: bigint
      data: Hex
      // True for a delegate call: the code of the other contract runs
      // with the funds and the data of the Safe.
      delegate: boolean
      // Null if the Safe pays no refund.
      refund: Refund | null
    }

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Thrown for a value that does not fit its type: the form is then not
// known.
class Unread extends Error {}

function address(value: unknown): Hex {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(value)) throw new Unread()
  return value.toLowerCase() as Hex
}

const MAX_UINT256 = 2n ** 256n - 1n
const ZERO_ADDRESS = `0x${'0'.repeat(40)}`

// A number that fits 256 bits. No type of the known forms is larger.
function uint(value: unknown): bigint {
  let read: bigint | null = null
  if (typeof value === 'bigint') read = value
  else if (typeof value === 'number' && Number.isSafeInteger(value)) read = BigInt(value)
  else if (typeof value === 'string' && /^(0x[0-9a-fA-F]{1,64}|[0-9]{1,78})$/.test(value)) read = BigInt(value)
  if (read === null || read < 0n || read > MAX_UINT256) throw new Unread()
  return read
}

function bytes(value: unknown): Hex {
  if (typeof value !== 'string' || !/^0x([0-9a-fA-F]{2})*$/.test(value)) throw new Unread()
  return value as Hex
}

function fields(value: unknown): Fields {
  if (!isFields(value)) throw new Unread()
  return value
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Unread()
  return value
}

function permitDetails(value: unknown, spender: Hex, deadline: bigint): Permit {
  const details = fields(value)
  return {
    token: address(details.token),
    spender,
    value: uint(details.amount),
    expires: uint(details.expiration),
    deadline,
  }
}

// Seaport item types: 0 the native coin, 1 an ERC-20 token, 2 an
// ERC-721 NFT, 3 an ERC-1155 NFT, 4 and 5 each NFT of a set.
function orderItem(value: unknown, offered: boolean): OrderItem {
  const item = fields(value)
  const type = uint(item.itemType)
  if (type > 5n) throw new Unread()
  return {
    kind: type === 0n ? 'native' : type === 1n ? 'erc20' : 'nft',
    erc721: type === 2n || type === 4n,
    token: type === 0n ? null : address(item.token),
    id: type === 2n || type === 3n ? uint(item.identifierOrCriteria) : null,
    amount: uint(item.startAmount),
    endAmount: uint(item.endAmount),
    recipient: offered ? null : address(item.recipient),
  }
}

// The refund of a Safe transaction. The Safe pays nothing if the gas
// price is zero.
function refundOf(message: Fields): Refund | null {
  const gasPrice = uint(message.gasPrice)
  const baseGas = uint(message.baseGas)
  const token = address(message.gasToken)
  const receiver = address(message.refundReceiver)
  if (gasPrice === 0n) return null
  return {
    token: token === ZERO_ADDRESS ? null : token,
    gasPrice,
    baseGas,
    receiver: receiver === ZERO_ADDRESS ? null : receiver,
  }
}

// The form of the typed data, if Onay knows it. `account` is the
// account that signs, in lower case.
export function recognise(typed: TypedData, account: Hex): Recognised | null {
  const encoded = encodeType(typed.types, typed.primaryType)
  if (encoded === null) return null
  const { message, domain } = typed
  try {
    const contract = address(domain.verifyingContract)
    switch (encoded) {
      case FORMS.erc2612:
        // A permit for another owner gives nothing from this account.
        if (address(message.owner) !== account) return null
        return {
          kind: 'permit',
          label: 'ERC-2612 permit',
          permits: [
            {
              token: contract,
              spender: address(message.spender),
              value: uint(message.value),
              expires: null,
              deadline: uint(message.deadline),
            },
          ],
        }
      case FORMS.permitSingle:
      case FORMS.permitBatch: {
        if (contract !== PERMIT2) return null
        const spender = address(message.spender)
        const deadline = uint(message.sigDeadline)
        const details = encoded === FORMS.permitBatch ? list(message.details) : [message.details]
        return {
          kind: 'permit',
          label: 'Permit2 permit',
          permits: details.map((item) => permitDetails(item, spender, deadline)),
        }
      }
      case FORMS.seaport:
        if (address(message.offerer) !== account) return null
        return {
          kind: 'order',
          label: 'Seaport order',
          offer: list(message.offer).map((item) => orderItem(item, true)),
          consideration: list(message.consideration).map((item) => orderItem(item, false)),
          ends: uint(message.endTime),
        }
      case FORMS.safeTx: {
        const operation = uint(message.operation)
        if (operation > 1n) return null
        return {
          kind: 'safeTx',
          label: 'Safe transaction',
          safe: contract,
          to: address(message.to),
          value: uint(message.value),
          data: bytes(message.data),
          delegate: operation === 1n,
          refund: refundOf(message),
        }
      }
      default:
        return null
    }
  } catch (error) {
    if (error instanceof Unread) return null
    throw error
  }
}

export type SignIn = {
  // The site that the message names.
  domain: string
  // True if that site is the site that asks.
  sameSite: boolean
  // True if the message names the account that signs.
  sameAccount: boolean
}

// A Sign-In with Ethereum message (ERC-4361) names a site and an
// account in its first two lines. Null for another text.
export function signInOf(text: string, host: string | null, account: string | null): SignIn | null {
  const found = /^(\S+) wants you to sign in with your Ethereum account:\n(0x[0-9a-fA-F]{40})\n/.exec(text)
  if (!found) return null
  const [, domain, named] = found
  // The message can give the scheme in front of the host.
  const site = domain.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
  return {
    domain,
    sameSite: host !== null && site.toLowerCase() === host.toLowerCase(),
    sameAccount: account !== null && named.toLowerCase() === account.toLowerCase(),
  }
}

// The facts of each token, by its address in lower case.
export type Tokens = Record<Hex, TokenFacts | undefined>

// An allowance that a permit gives when someone uses the signature.
export type SignedAllowance = AllowanceView & {
  // When the allowance ends by itself. Null if it has no end, 'never'
  // if the end is too far to matter, 'block' if it ends with the block
  // that uses the signature.
  expires: string | null
  // Until when someone can use the signature, or 'never'.
  deadline: string
}

export function permitViews(permits: Permit[], tokens: Tokens, sources: TokenSources): SignedAllowance[] {
  return permits.map((permit) => {
    const facts = tokens[permit.token]
    return {
      token: tokenView(permit.token, facts, false, sources),
      spender: checksum(permit.spender),
      amount:
        permit.value === 0n
          ? 'none'
          : isUnlimitedPermit(permit.value)
            ? 'unlimited'
            : amountText(permit.value, facts?.decimals ?? 0),
      revoked: permit.value === 0n,
      // Permit2 reads an end of zero as the time of the block that uses
      // the signature. The spender can take the amount in that block.
      expires: permit.expires === null ? null : permit.expires === 0n ? 'block' : (moment(permit.expires) ?? 'never'),
      deadline: moment(permit.deadline) ?? 'never',
    }
  })
}

export type OrderView = {
  // What leaves the account and what enters it, if someone fills the
  // order.
  changes: ChangeView[]
  // What the one who fills the order pays to others.
  fees: { amount: string; symbol: string; recipient: string }[]
  // Until when someone can fill the order, or 'never'.
  ends: string
  // True if an amount changes while the order is open. The site sets
  // the two moments, so each row shows the worst amount for the account:
  // the most that leaves it, and the least that enters it.
  moving: boolean
  // The symbol of each token that the order names as an NFT, while its
  // contract answers as a token with amounts.
  disguised: string[]
}

// An ERC-721 item whose contract has decimals is not an NFT. Seaport
// moves it with `transferFrom`, and the id is then an amount.
const isDisguised = (item: OrderItem, facts: TokenFacts | undefined) =>
  item.erc721 && typeof facts?.decimals === 'number'

function orderChange(
  sign: ChangeView['sign'],
  item: OrderItem,
  tokens: Tokens,
  sources: TokenSources,
  prices: Prices | null,
): ChangeView {
  // The worst amount for the account between the start and the end.
  const more = item.amount > item.endAmount ? item.amount : item.endAmount
  const less = item.amount > item.endAmount ? item.endAmount : item.amount
  const size = sign === '−' ? more : less
  if (item.token === null) {
    const price = prices?.get(NATIVE)
    const { decimals } = coinOf(sources.chainId)
    return {
      sign,
      amount: amountText(size, decimals),
      token: nativeToken(sources.chainId),
      usd: price === undefined ? null : cents(dollars(size, decimals, price)),
    }
  }
  const facts = tokens[item.token]
  if (isDisguised(item, facts)) {
    return {
      sign,
      // An order for each NFT of a set lets the other side choose the id.
      amount: item.id === null ? 'any amount of' : amountText(item.id, facts?.decimals ?? 0),
      token: tokenView(item.token, facts, false, sources),
      usd: null,
    }
  }
  if (item.kind === 'nft') {
    const id = item.id === null ? 'one of a set' : `#${item.id}`
    return {
      sign,
      amount: size === 1n ? id : `${size} × ${id}`,
      token: tokenView(item.token, facts, true, sources),
      usd: null,
    }
  }
  const decimals = facts?.decimals ?? null
  const price = prices?.get(item.token)
  return {
    sign,
    amount: amountText(size, decimals ?? 0),
    token: tokenView(item.token, facts, false, sources),
    usd: price === undefined || decimals === null ? null : cents(dollars(size, decimals, price)),
  }
}

// An order as changes of the account: what it offers leaves, and what
// the order sends to the account enters.
export function orderView(
  order: Extract<Recognised, { kind: 'order' }>,
  account: Hex,
  tokens: Tokens,
  sources: TokenSources,
  prices: Prices | null,
): OrderView {
  const mine = order.consideration.filter((item) => item.recipient === account)
  const others = order.consideration.filter((item) => item.recipient !== account)
  const items = [...order.offer, ...order.consideration]
  return {
    changes: [
      ...order.offer.map((item) => orderChange('−', item, tokens, sources, prices)),
      ...mine.map((item) => orderChange('+', item, tokens, sources, prices)),
    ],
    fees: others.map((item) => {
      // The minus sign gives the largest amount of the fee.
      const change = orderChange('−', item, tokens, sources, prices)
      return {
        amount: change.token.nft ? `${change.token.symbol} ${change.amount}` : change.amount,
        symbol: change.token.nft ? '' : change.token.symbol,
        recipient: checksum(item.recipient ?? ''),
      }
    }),
    ends: moment(order.ends) ?? 'never',
    moving: items.some((item) => item.amount !== item.endAmount),
    disguised: [
      ...new Set(
        items.flatMap((item) => {
          const facts = item.token === null ? undefined : tokens[item.token]
          return isDisguised(item, facts) ? [facts?.symbol ?? facts?.name ?? 'a token'] : []
        }),
      ),
    ],
  }
}

export type RefundView = {
  // The symbol of the token that the Safe pays with.
  symbol: string
  // The address of that token. Null for the native coin.
  token: string | null
  // What the Safe pays for each unit of gas that its transaction uses.
  forEachGas: string
  // What the Safe pays on top, for the base gas.
  onTop: string
  // True for the native coin: the Safe pays the gas price of the
  // transaction if that price is lower.
  atMost: boolean
  // Who gets the refund. Null: the account that sends the transaction.
  receiver: string | null
}

export function refundView(refund: Refund, tokens: Tokens, coin: Coin): RefundView {
  const facts = refund.token === null ? undefined : tokens[refund.token]
  const decimals = refund.token === null ? coin.decimals : (facts?.decimals ?? 0)
  return {
    symbol: refund.token === null ? coin.symbol : (facts?.symbol ?? 'units of the token'),
    token: refund.token && checksum(refund.token),
    forEachGas: exactText(refund.gasPrice, decimals),
    onTop: amountText(refund.baseGas * refund.gasPrice, decimals),
    atMost: refund.token === null,
    receiver: refund.receiver && checksum(refund.receiver),
  }
}

// The page reads this many tokens of one message at most.
export const MAX_TOKENS = 40

// The tokens of a known form that the page reads from the chain.
export function tokensOf(recognised: Recognised | null): Hex[] {
  let tokens: (Hex | null)[] = []
  if (recognised?.kind === 'permit') tokens = recognised.permits.map((permit) => permit.token)
  if (recognised?.kind === 'order')
    tokens = [...recognised.offer, ...recognised.consideration].map((item) => item.token)
  if (recognised?.kind === 'safeTx') tokens = [recognised.refund?.token ?? null]
  return [...new Set(tokens.filter((token) => token !== null))].slice(0, MAX_TOKENS)
}

// The known form of a request to sign typed data. Null for another
// request, and for typed data in a form that Onay does not know.
export function recognisedOf(request: SigningRequest): Recognised | null {
  const input = inputOf(request)
  const account = accountOf(request)
  return input.kind === 'typedData' && account ? recognise(input.typed, account) : null
}

// The addresses that the signature gives power or funds to: the spender
// of each permit, and for a Safe transaction the address that it calls
// and the one that gets the refund. A block list that reports one of
// them is an alarm.
export function empoweredOf(recognised: Recognised | null): Hex[] {
  if (recognised?.kind === 'permit') return [...new Set(recognised.permits.map((permit) => permit.spender))]
  if (recognised?.kind === 'safeTx') {
    const receiver = recognised.refund?.receiver
    return receiver && receiver !== recognised.to ? [recognised.to, receiver] : [recognised.to]
  }
  return []
}

// The tokens of an order that need a price.
export function pricedOf(recognised: Recognised | null): Hex[] {
  if (recognised?.kind !== 'order') return []
  const items = [...recognised.offer, ...recognised.consideration]
  return [...new Set([NATIVE, ...items.flatMap((item) => (item.kind === 'erc20' && item.token ? [item.token] : []))])]
}
