import assert from 'node:assert/strict'
import { test } from 'node:test'

import { nativeFetch, NATIVE_SITES } from '../src/context/native.ts'
import type { WebAnswer, WebGetArgs } from '../src/messages.ts'

const URL_ = 'https://api.blockscout.com/1/api/v2/addresses/0x00?apikey=key'

function rust(answer: WebAnswer | Error | string) {
  const asked: WebGetArgs[] = []
  const webGet = async (args: WebGetArgs) => {
    asked.push(args)
    if (typeof answer === 'string' || answer instanceof Error) throw answer
    return answer
  }
  return { asked, webGet }
}

test('nativeFetch gives the status and the body that the Rust side read', async () => {
  const side = rust({ status: 200, body: '{"hash":"0x00"}' })
  const response = await nativeFetch(side.webGet)(URL_)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { hash: '0x00' })
  assert.deepEqual(side.asked, [{ url: URL_ }])
  const refused = await nativeFetch(rust({ status: 402, body: '{"message":"no key"}' }).webGet)(URL_)
  assert.equal(refused.status, 402)
  assert.equal(refused.ok, false)
})

test('nativeFetch asks only the sites of its list', async () => {
  assert.deepEqual(NATIVE_SITES, ['https://api.blockscout.com/'])
  const side = rust({ status: 200, body: '' })
  for (const url of ['https://eth.blockscout.com/api/v2/addresses/0x00', 'https://api.blockscout.com.evil.com/1']) {
    await assert.rejects(nativeFetch(side.webGet)(url), /does not ask this site/)
  }
  assert.deepEqual(side.asked, [])
})

test('nativeFetch rejects with an Error for the text of a failed command', async () => {
  await assert.rejects(nativeFetch(rust('no answer in time').webGet)(URL_), (error: unknown) => {
    assert.ok(error instanceof Error)
    assert.equal(error.message, 'no answer in time')
    return true
  })
})

test('nativeFetch gives a response with no body for a status that has none, and refuses a status out of range', async () => {
  const empty = await nativeFetch(rust({ status: 304, body: '' }).webGet)(URL_)
  assert.equal(empty.status, 304)
  assert.equal(await empty.text(), '')
  await assert.rejects(nativeFetch(rust({ status: 101, body: '' }).webGet)(URL_), /HTTP 101/)
  await assert.rejects(nativeFetch(rust({ status: 0, body: '' }).webGet)(URL_), /HTTP 0/)
})

test('nativeFetch stops the wait when the signal of the caller ends', async () => {
  const never = () => new Promise<WebAnswer>(() => {})
  // The timer of AbortSignal.timeout does not keep Node 22 alive, so the
  // test has its own timer. The reason of the signal is what rejects.
  const controller = new AbortController()
  setTimeout(() => controller.abort(new DOMException('The wait ended', 'TimeoutError')), 10)
  await assert.rejects(nativeFetch(never)(URL_, { signal: controller.signal }), { name: 'TimeoutError' })
  const side = rust({ status: 200, body: '' })
  await assert.rejects(nativeFetch(side.webGet)(URL_, { signal: AbortSignal.abort() }), { name: 'AbortError' })
  assert.deepEqual(side.asked, [])
})
