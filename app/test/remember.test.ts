import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { ChainRead } from '../src/gates/helios.ts'
import { remember } from '../src/gates/remember.ts'

// A chain that counts its reads. A read of 'fails' rejects.
function chain() {
  const calls: string[] = []
  const read: ChainRead = async (method, params) => {
    calls.push(`${method} ${JSON.stringify(params)}`)
    if (method === 'fails') throw new Error('HTTP 429')
    return `answer ${calls.length}`
  }
  return { calls, read }
}

test('remember: an equal read gets the first answer, with no second request', async () => {
  const { calls, read } = chain()
  const kept = remember(read)
  assert.equal(await kept('eth_call', [{ to: '0x1', data: '0x313ce567' }, '0x64']), 'answer 1')
  assert.equal(await kept('eth_call', [{ to: '0x1', data: '0x313ce567' }, '0x64']), 'answer 1')
  assert.equal(calls.length, 1)
})

test('remember: two equal reads at the same time share one request', async () => {
  const { calls, read } = chain()
  const kept = remember(read)
  const both = await Promise.all([kept('eth_getCode', ['0x1', '0x64']), kept('eth_getCode', ['0x1', '0x64'])])
  assert.deepEqual(both, ['answer 1', 'answer 1'])
  assert.equal(calls.length, 1)
})

test('remember: another method, another parameter or another block is another read', async () => {
  const { calls, read } = chain()
  const kept = remember(read)
  await kept('eth_getCode', ['0x1', '0x64'])
  await kept('eth_getCode', ['0x2', '0x64'])
  await kept('eth_getCode', ['0x1', '0x65'])
  await kept('eth_getProof', ['0x1', '0x64'])
  assert.equal(calls.length, 4)
})

test('remember: a read that failed is asked again', async () => {
  const { calls, read } = chain()
  const kept = remember(read)
  await assert.rejects(kept('fails', []), /HTTP 429/)
  await assert.rejects(kept('fails', []), /HTTP 429/)
  assert.equal(calls.length, 2)
})

test('remember: each review has its own answers', async () => {
  const { calls, read } = chain()
  await remember(read)('eth_getCode', ['0x1', '0x64'])
  await remember(read)('eth_getCode', ['0x1', '0x64'])
  assert.equal(calls.length, 2)
})
