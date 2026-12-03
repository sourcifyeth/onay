import assert from 'node:assert/strict'
import { test } from 'node:test'

import { AbiCoder, Interface } from 'ethers'
import type { Hex } from '../src/messages.ts'
import { readInnerCall, readSafe, readToken, type EthCall } from '../src/review/signatureReads.ts'

const TOKEN: Hex = '0x3333333333333333333333333333333333333333'
const PROXY: Hex = '0x4444444444444444444444444444444444444444'
const CODE: Hex = '0x5555555555555555555555555555555555555555'
const coder = AbiCoder.defaultAbiCoder()
const encode = (types: string[], values: unknown[]) => coder.encode(types, values) as Hex

// A chain that answers each selector with fixed data, and fails for the
// others.
const chain =
  (answers: Record<string, Hex>): EthCall =>
  async (_to, data) => {
    const answer = answers[data]
    if (answer === undefined) throw new Error('execution reverted')
    return answer
  }

test('a token: its name, its symbol and its decimals, null for a call that fails', async () => {
  const call = chain({
    '0x06fdde03': encode(['string'], ['USD Coin']),
    '0x95d89b41': encode(['string'], ['USDC']),
    '0x313ce567': encode(['uint8'], [6]),
  })
  assert.deepEqual(await readToken(call, TOKEN), { name: 'USD Coin', symbol: 'USDC', decimals: 6 })
  assert.deepEqual(await readToken(chain({ '0x95d89b41': encode(['string'], ['X']) }), TOKEN), {
    name: null,
    symbol: 'X',
    decimals: null,
  })
})

test('a Safe: the number of its owners and its threshold', async () => {
  const call = chain({
    '0xa0e67e2b': encode(['address[]'], [[TOKEN, PROXY, CODE]]),
    '0xe75235b8': encode(['uint256'], [2]),
  })
  assert.deepEqual(await readSafe(call, TOKEN), { owners: 3, threshold: 2 })
  await assert.rejects(readSafe(chain({}), TOKEN), /execution reverted/)
})

const ERC20 = JSON.parse(new Interface(['function transfer(address to, uint256 value) returns (bool)']).formatJson())
const transfer = new Interface(ERC20).encodeFunctionData('transfer', [CODE, 5n]) as Hex

test('the call of a Safe transaction: decoded with the verified ABI of its target', async () => {
  const call = await readInnerCall(async () => ({ abi: ERC20, implementations: [] }), TOKEN, transfer)
  assert.deepEqual(call, {
    signature: 'transfer(address to, uint256 value)',
    args: [
      { name: 'to', type: 'address', value: '0x5555555555555555555555555555555555555555' },
      { name: 'value', type: 'uint256', value: '5' },
    ],
  })
})

test('the call to a proxy: decoded with the ABI of an implementation that Sourcify claims', async () => {
  const asked: Hex[] = []
  const call = await readInnerCall(
    async (address) => {
      asked.push(address)
      return address === PROXY ? { abi: [], implementations: [CODE] } : { abi: ERC20, implementations: [] }
    },
    PROXY,
    transfer,
  )
  assert.equal(call?.signature, 'transfer(address to, uint256 value)')
  assert.deepEqual(asked, [PROXY, CODE])
})

test('no call: an unverified target, an ABI without the function, or data shorter than a selector', async () => {
  assert.equal(await readInnerCall(async () => null, TOKEN, transfer), null)
  assert.equal(await readInnerCall(async () => ({ abi: [], implementations: [] }), TOKEN, transfer), null)
  assert.equal(await readInnerCall(async () => ({ abi: ERC20, implementations: [] }), TOKEN, '0xa9'), null)
})
