import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createAddressFromString, hexToBytes, bytesToHex, setLengthLeft, Account } from '@ethereumjs/util'
import type { ChainRead } from '../src/gates/helios.ts'
import { ChainStateManager } from '../src/gates/state.ts'

const A = createAddressFromString('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
const B = createAddressFromString('0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb')
const EMPTY_CODE_HASH = '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'
const HASH_1 = `0x${'12'.repeat(32)}`
const HASH_2 = `0x${'34'.repeat(32)}`
const SLOT = setLengthLeft(hexToBytes('0x01'), 32)

// A chain with one contract at A and nothing at B. It records what it
// was asked.
function chain(): ChainRead & { calls: string[] } {
  const calls: string[] = []
  const read: ChainRead = async (method, params) => {
    calls.push(`${method} ${params.join(' ')}`)
    const address = String(params[0])
    switch (method) {
      case 'eth_getProof':
        if (address === A.toString())
          return { nonce: '0x1', balance: '0xde0b6b3a7640000', codeHash: HASH_1, storageHash: HASH_2 }
        return { nonce: '0x0', balance: '0x0', codeHash: EMPTY_CODE_HASH, storageHash: HASH_2 }
      case 'eth_getCode':
        return address === A.toString() ? '0x6001' : '0x'
      case 'eth_getStorageAt':
        return `0x${'00'.repeat(31)}2a`
      default:
        throw new Error(`${method} not expected`)
    }
  }
  return Object.assign(read, { calls })
}

test('an account is read once with eth_getProof at the block, and kept', async () => {
  const read = chain()
  const state = new ChainStateManager(read, 255)
  const account = await state.getAccount(A)
  assert.equal(account?.nonce, 1n)
  assert.equal(account?.balance, 10n ** 18n)
  await state.getAccount(A)
  assert.deepEqual(read.calls, [`eth_getProof ${A} ${[]} 0xff`])
  assert.deepEqual(state.reads, { accounts: 1, slots: 0 })
})

test('an address the chain does not know has no account', async () => {
  const state = new ChainStateManager(chain(), 1)
  assert.equal(await state.getAccount(B), undefined)
  assert.equal(await state.getAccount(B), undefined)
  assert.equal(state.reads.accounts, 1)
})

test('an unknown address has no account also when the node gives hashes of zeros', async () => {
  const zeros = `0x${'00'.repeat(32)}`
  const read: ChainRead = async () => ({ nonce: '0x0', balance: '0x0', codeHash: zeros, storageHash: zeros })
  assert.equal(await new ChainStateManager(read, 1).getAccount(B), undefined)
})

test('a slot of an unknown address is empty, and the chain is not asked for it', async () => {
  const read = chain()
  const state = new ChainStateManager(read, 1)
  assert.equal((await state.getStorage(B, SLOT)).length, 0)
  assert.ok(!read.calls.some((call) => call.startsWith('eth_getStorageAt')))
  assert.equal(state.reads.slots, 0)
})

test('the code is read once, and remembered as the chain gave it', async () => {
  const read = chain()
  const state = new ChainStateManager(read, 1)
  assert.equal(bytesToHex(await state.getCode(A)), '0x6001')
  assert.equal(await state.getCodeSize(A), 2)
  assert.equal(bytesToHex(await state.getCode(B)), '0x')
  await state.putCode(A, hexToBytes('0x6002'))
  assert.equal(bytesToHex(await state.getCode(A)), '0x6002')
  assert.deepEqual(
    [...state.codes],
    [
      [A.toString(), '0x6001'],
      [B.toString(), '0x'],
    ],
  )
  assert.equal(read.calls.filter((call) => call.startsWith('eth_getCode')).length, 2)
})

test('a storage slot comes without leading zeros, and is read once', async () => {
  const read = chain()
  const state = new ChainStateManager(read, 1)
  assert.equal(bytesToHex(await state.getStorage(A, SLOT)), '0x2a')
  assert.equal(bytesToHex(await state.getStorage(A, SLOT)), '0x2a')
  assert.deepEqual(read.calls, [`eth_getProof ${A}  0x1`, `eth_getStorageAt ${A} ${bytesToHex(SLOT)} 0x1`])
  assert.equal(state.reads.slots, 1)
  await assert.rejects(state.getStorage(A, hexToBytes('0x01')), /32 bytes/)
})

test('a reverted checkpoint gives the value of the chain back, a committed one keeps the write', async () => {
  const state = new ChainStateManager(chain(), 1)
  await state.checkpoint()
  await state.putStorage(A, SLOT, hexToBytes('0x07'))
  assert.equal(bytesToHex(await state.getStorage(A, SLOT)), '0x07')
  await state.revert()
  assert.equal(bytesToHex(await state.getStorage(A, SLOT)), '0x2a')
  await state.checkpoint()
  await state.putStorage(A, SLOT, hexToBytes('0x07'))
  await state.commit()
  assert.equal(bytesToHex(await state.getStorage(A, SLOT)), '0x07')
  assert.equal(state.reads.slots, 1)
})

test('account writes: put, modify, delete', async () => {
  const state = new ChainStateManager(chain(), 1)
  await state.modifyAccountFields(A, { balance: 5n })
  assert.equal((await state.getAccount(A))?.balance, 5n)
  assert.equal((await state.getAccount(A))?.nonce, 1n)
  await state.modifyAccountFields(B, { nonce: 3n })
  assert.equal((await state.getAccount(B))?.nonce, 3n)
  await state.putAccount(A, new Account(9n, 0n))
  assert.equal((await state.getAccount(A))?.nonce, 9n)
  await state.deleteAccount(A)
  assert.equal(await state.getAccount(A), undefined)
})

test('an answer of another shape is refused', async () => {
  const bad: ChainRead = async (method) => (method === 'eth_getProof' ? { nonce: 1 } : 42)
  const state = new ChainStateManager(bad, 1)
  await assert.rejects(state.getAccount(A), /eth_getProof gave an unexpected answer/)
  await assert.rejects(state.getCode(A), /eth_getCode gave an unexpected answer/)
  const badSlot: ChainRead = async (method, params) => (method === 'eth_getProof' ? chain()(method, params) : 42)
  await assert.rejects(
    new ChainStateManager(badSlot, 1).getStorage(A, SLOT),
    /eth_getStorageAt gave an unexpected answer/,
  )
})

test('the diff: each changed balance, nonce and slot, with the value of the chain', async () => {
  const state = new ChainStateManager(chain(), 1)
  await state.modifyAccountFields(A, { balance: 5n, nonce: 2n })
  await state.getStorage(A, SLOT)
  await state.putStorage(A, SLOT, hexToBytes('0x07'))
  // B gets an account of its own, as a value transfer gives it.
  await state.getAccount(B)
  await state.putAccount(B, new Account(0n, 9n))
  assert.deepEqual(await state.diff(), {
    accounts: [
      { address: A.toString(), balance: { before: 10n ** 18n, after: 5n }, nonce: { before: 1n, after: 2n } },
      { address: B.toString(), balance: { before: 0n, after: 9n }, nonce: { before: 0n, after: 0n } },
    ],
    slots: [
      {
        address: A.toString(),
        slot: bytesToHex(SLOT),
        before: `0x${'00'.repeat(31)}2a`,
        after: `0x${'00'.repeat(31)}07`,
      },
    ],
  })
})

test('the diff leaves out a write that a revert undid, and a write of the same value', async () => {
  const state = new ChainStateManager(chain(), 1)
  await state.getStorage(A, SLOT)
  await state.checkpoint()
  await state.putStorage(A, SLOT, hexToBytes('0x07'))
  await state.revert()
  const other = setLengthLeft(hexToBytes('0x02'), 32)
  await state.getStorage(A, other)
  await state.putStorage(A, other, hexToBytes('0x2a'))
  await state.modifyAccountFields(A, { balance: 10n ** 18n })
  assert.deepEqual(await state.diff(), { accounts: [], slots: [] })
})

test('the state before: the values of the chain without the writes, and no second read', async () => {
  const read = chain()
  const state = new ChainStateManager(read, 1)
  await state.getStorage(A, SLOT)
  await state.putStorage(A, SLOT, hexToBytes('0x07'))
  await state.modifyAccountFields(A, { balance: 5n })
  const before = state.before()
  assert.equal(bytesToHex(await before.getStorage(A, SLOT)), '0x2a')
  assert.equal((await before.getAccount(A))?.balance, 10n ** 18n)
  assert.equal(bytesToHex(await before.getCode(A)), '0x6001')
  assert.equal(bytesToHex(await state.getStorage(A, SLOT)), '0x07')
  // Each value came from the chain once, for both states.
  assert.equal(read.calls.filter((call) => call.startsWith('eth_getStorageAt')).length, 1)
  assert.equal(read.calls.filter((call) => call.startsWith('eth_getProof')).length, 1)
  assert.equal(before.reads, state.reads)
})
