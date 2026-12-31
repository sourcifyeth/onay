import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkEndpoint, type EndpointCall } from '../src/rpc/check.ts'

const endpoint = { url: 'https://node.example', headers: [] }

// A fake endpoint: an answer or an error for each method.
const fake =
  (answers: Record<string, unknown>, seen: unknown[][] = []): EndpointCall =>
  async (_endpoint, method, params) => {
    seen.push([method, ...params])
    const answer = answers[method]
    if (answer instanceof Error) throw answer
    return answer
  }

const good = { eth_chainId: '0x1', eth_blockNumber: '0x64', eth_getProof: { accountProof: ['0xf8'] } }

test('an endpoint that answers, serves the chain and gives proofs passes', async () => {
  const seen: unknown[][] = []
  assert.deepEqual(await checkEndpoint(endpoint, 1, fake(good, seen)), { ok: true, chainId: 1 })
  // The proof is for a block 10 behind the head.
  assert.deepEqual(seen[2], ['eth_getProof', '0x0000000000000000000000000000000000000000', [], '0x5a'])
})

test('with no chain to expect, the answer names the chain of the endpoint', async () => {
  assert.deepEqual(await checkEndpoint(endpoint, null, fake({ ...good, eth_chainId: '0x2105' })), {
    ok: true,
    chainId: 8453,
  })
})

test('an endpoint of another chain fails', async () => {
  const check = await checkEndpoint(endpoint, 1, fake({ ...good, eth_chainId: '0x2105' }))
  assert.deepEqual(check, { ok: false, problem: 'The endpoint serves chain 8453, not chain 1.' })
})

test('a refused key fails, and the problem names the HTTP status', async () => {
  for (const status of [401, 403]) {
    const error = new Error(`eth_chainId: the endpoint answered HTTP ${status}`)
    const check = await checkEndpoint(endpoint, 1, fake({ eth_chainId: error }))
    assert.deepEqual(check, { ok: false, problem: `The endpoint refused the request (HTTP ${status}). Check the key.` })
  }
})

test('an endpoint that does not answer fails', async () => {
  const check = await checkEndpoint(endpoint, null, fake({ eth_chainId: new TypeError('Failed to fetch') }))
  assert.ok(!check.ok && check.problem.startsWith('No answer that the app can read. The key or the URL can be wrong'))
  const down = await checkEndpoint(endpoint, null, fake({ eth_chainId: new Error('the endpoint answered HTTP 502') }))
  assert.ok(!down.ok && down.problem.includes('HTTP 502'))
})

test('an answer with no chain id or no block number fails', async () => {
  assert.equal((await checkEndpoint(endpoint, null, fake({ ...good, eth_chainId: 'one' }))).ok, false)
  assert.equal((await checkEndpoint(endpoint, null, fake({ ...good, eth_blockNumber: null }))).ok, false)
})

test('an endpoint that gives no proof fails', async () => {
  const refused = await checkEndpoint(endpoint, 1, fake({ ...good, eth_getProof: new Error('method not available') }))
  assert.ok(!refused.ok && refused.problem.includes('eth_getProof') && refused.problem.includes('method not available'))
  const empty = await checkEndpoint(endpoint, 1, fake({ ...good, eth_getProof: {} }))
  assert.ok(!empty.ok && empty.problem.includes('the answer has no proof'))
})

test('a young chain asks for the proof at block 0', async () => {
  const seen: unknown[][] = []
  await checkEndpoint(endpoint, null, fake({ ...good, eth_blockNumber: '0x3' }, seen))
  assert.equal(seen[2][3], '0x0')
})
