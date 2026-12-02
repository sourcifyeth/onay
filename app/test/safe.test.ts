import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Interface } from 'ethers'
import { decodeCalldata } from '../src/clear-signing/decode.ts'
import type { Hex } from '../src/messages.ts'
import { accountOf, innerCallOf } from '../src/gates/safe.ts'

const YOU: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const SAFE: Hex = '0x065b704fa3b2b3c4bbe1a6ac58006ac403292574'
const ROUTER: Hex = '0x7e4f6c5e954da5c61b3423d81e2277431ac043f3'
const ZERO = '0x0000000000000000000000000000000000000000'
const ABI = [
  'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures)',
  'function execTransaction(address to, uint256 value)',
  'function transfer(address to, uint256 value)',
]
const safe = new Interface([ABI[0]])
const exec = (operation: number, data = '0x3593564c') =>
  safe.encodeFunctionData('execTransaction', [ROUTER, 10n ** 16n, data, operation, 0, 0, 0, ZERO, ZERO, '0x01']) as Hex

test('accountOf: the target of the first execTransaction, and no account for any other call', () => {
  const transfer = new Interface([ABI[2]]).encodeFunctionData('transfer', [ROUTER, 1n]) as Hex
  assert.equal(accountOf([{ from: YOU, to: SAFE, data: exec(0) }]), SAFE)
  assert.equal(accountOf([{ from: YOU, to: SAFE, data: exec(0).toUpperCase().replace('0X', '0x') as Hex }]), SAFE)
  assert.equal(
    accountOf([
      { from: YOU, to: ROUTER, data: transfer },
      { from: YOU, to: SAFE, data: exec(0) },
    ]),
    SAFE,
  )
  assert.equal(accountOf([{ from: YOU, to: SAFE, data: transfer }]), null)
  assert.equal(accountOf([{ from: YOU, to: SAFE, data: '0x' }]), null)
  // A call of the signer to its own address is no other account.
  assert.equal(accountOf([{ from: YOU, to: YOU, data: exec(0) }]), null)
  assert.equal(accountOf([]), null)
})

test('innerCallOf: the transaction inside a decoded execTransaction', () => {
  const decoded = decodeCalldata([ABI[0]], exec(0))
  assert.ok(decoded)
  assert.deepEqual(innerCallOf(decoded), { to: ROUTER, value: 10n ** 16n, data: '0x3593564c', delegatecall: false })
  const delegate = decodeCalldata([ABI[0]], exec(1, '0x'))
  assert.ok(delegate)
  assert.deepEqual(innerCallOf(delegate), { to: ROUTER, value: 10n ** 16n, data: '0x', delegatecall: true })
})

test('innerCallOf: no inner transaction for another function, shape, or operation', () => {
  const transfer = decodeCalldata([ABI[2]], new Interface([ABI[2]]).encodeFunctionData('transfer', [ROUTER, 1n]) as Hex)
  assert.ok(transfer)
  assert.equal(innerCallOf(transfer), null)
  // The selector of the Safe with other parameters.
  const decoded = decodeCalldata([ABI[0]], exec(0))
  assert.ok(decoded)
  assert.equal(innerCallOf({ ...decoded, params: decoded.params.slice(0, 2) }), null)
  const odd = decoded.params.map((param, index) => (index === 3 ? { ...param, value: '2' } : param))
  assert.equal(innerCallOf({ ...decoded, params: odd }), null)
  const renamed = decoded.params.map((param, index) => (index === 2 ? { ...param, type: 'string' } : param))
  assert.equal(innerCallOf({ ...decoded, params: renamed }), null)
})
