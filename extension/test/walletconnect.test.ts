// Runs the built page script (dist/walletconnect.js) inside a fake page.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

import type { PageMessage } from '../src/messages.ts'

const source = readFileSync(new URL('../dist/walletconnect.js', import.meta.url), 'utf8')

const CLIENT_DATABASE = 'WALLET_CONNECT_V2_INDEXED_DB'

// A page of a site. `databases` are the names of its IndexedDB databases,
// `keys` are the keys of its localStorage. The test runs the timers and
// the actions of the user.
async function page(databases: string[] = [CLIENT_DATABASE], keys: string[] = []) {
  const posted: PageMessage[] = []
  const timers: { run: () => void; delay: number }[] = []
  const listeners = new Map<string, () => void>()
  const window = {
    location: { origin: 'https://dapp.example' },
    postMessage: (message: PageMessage) => posted.push(structuredClone(message)),
    indexedDB: { databases: async () => databases.map((name) => ({ name })) },
    localStorage: { length: keys.length, key: (at: number) => keys[at] ?? null },
    addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
  }
  const setTimeout = (run: () => void, delay: number) => timers.push({ run, delay })
  const context = vm.createContext({ window, setTimeout })
  // The clock of the page. A test moves it.
  const clock = { now: 1_000_000 }
  ;(vm.runInContext('Date', context) as DateConstructor).now = () => clock.now
  // What the page has before the script runs.
  const natives = vm.runInContext('[JSON.stringify, JSON.parse]', context) as [unknown, unknown]
  vm.runInContext(source, context)
  await tick()
  // The JSON of the page, which the script replaces.
  const json = vm.runInContext('JSON', context) as JSON
  const watched = () => json.stringify !== natives[0] && json.parse !== natives[1]
  return { posted, json, context, clock, timers, listeners, databases, watched }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

// A frame for the relay, as the client makes it into text before it sends
// it. Each one has its own ID. `correlationId` is the ID of the request
// in the frame, which a client from version 2.19 adds.
let frames = 1
const publish = (tag: number, correlationId?: number, id = `${++frames}`) => ({
  id,
  jsonrpc: '2.0',
  method: 'irn_publish',
  params: { topic: 'aa', message: 'AAAA', tag, ...(correlationId !== undefined && { correlationId }) },
})

const TRANSACTION = { from: '0xabc', to: '0xdef', data: '0x', value: '0x1' }
const sessionRequest = (id: number, method: string, params: unknown) => ({
  id,
  jsonrpc: '2.0',
  method: 'wc_sessionRequest',
  params: { request: { method, params }, chainId: 'eip155:11155111' },
})

test('a signing request that the page sends is reported, with its chain', async () => {
  const { posted, json } = await page()
  const payload = sessionRequest(7, 'eth_sendTransaction', [TRANSACTION])
  assert.equal(json.stringify(payload), JSON.stringify(payload), 'the page gets the same text')
  assert.deepEqual(posted, [], 'nothing before the frame goes out')

  const frame = publish(1108)
  assert.equal(json.stringify(frame), JSON.stringify(frame), 'the page gets the text of the frame')
  assert.deepEqual(posted, [
    { onay: 'request', id: 'wc1', method: 'eth_sendTransaction', params: [TRANSACTION], chainId: '0xaa36a7' },
  ])
})

test('the answer of the wallet settles the request', async () => {
  const { posted, json } = await page()
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify(publish(1108))
  json.stringify(sessionRequest(8, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify(publish(1108))

  // The page gets the same value. The clone takes it out of the realm of the page.
  assert.deepEqual(structuredClone(json.parse('{"id":7,"jsonrpc":"2.0","result":"0xsigned"}')), {
    id: 7,
    jsonrpc: '2.0',
    result: '0xsigned',
  })
  json.parse('{"id":8,"jsonrpc":"2.0","error":{"code":5000,"message":"User rejected"}}')
  // A second read of the same answer, and other values, report nothing.
  json.parse('{"id":7,"jsonrpc":"2.0","result":"0xsigned"}')
  json.parse('{"id":9,"jsonrpc":"2.0","result":"0x"}')
  json.parse('{"id":7,"topic":"aa","request":{"method":"personal_sign"}}')
  assert.deepEqual(posted.slice(2), [
    { onay: 'settled', id: 'wc1', outcome: 'fulfilled' },
    { onay: 'settled', id: 'wc2', outcome: 'rejected' },
  ])
})

test('a request frame without a request in the clear is reported as unreadable', async () => {
  const { posted, json } = await page()
  json.stringify(publish(1108))
  assert.deepEqual(posted, [{ onay: 'unreadable', id: 'wc1' }])
})

test('a request that is not for a signature is not reported, and is not unreadable', async () => {
  const { posted, json } = await page()
  json.stringify(sessionRequest(7, 'wallet_switchEthereumChain', [{ chainId: '0x1' }]))
  json.stringify(publish(1108))
  assert.deepEqual(posted, [])
})

test('a request that the page does not send is not reported', async () => {
  // The page of a wallet reads the requests of a site. It sends answers.
  const { posted, json } = await page()
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify(publish(1109))
  json.stringify(publish(1100))
  assert.deepEqual(posted, [])
})

test('the client makes one payload into text more than once: one report', async () => {
  const { posted, json } = await page()
  const payload = sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc'])
  json.stringify(payload)
  json.stringify(payload)
  json.stringify(publish(1108))
  json.stringify(payload)
  assert.equal(posted.length, 1)
  // The next request frame has no request of its own.
  json.stringify(publish(1108))
  assert.deepEqual(posted[1], { onay: 'unreadable', id: 'wc2' })
})

test('a frame that the client sends again gives no second report and no notice', async () => {
  const { posted, json } = await page()
  json.stringify(sessionRequest(7, 'eth_sendTransaction', [TRANSACTION]))
  const frame = publish(1108, 7)
  json.stringify(frame)
  json.stringify(frame)
  // The same without the ID of the request in the frame.
  json.stringify(sessionRequest(8, 'eth_sendTransaction', [TRANSACTION]))
  const old = publish(1108)
  json.stringify(old)
  json.stringify(old)
  assert.deepEqual(
    posted.map((message) => [message.onay, message.id]),
    [
      ['request', 'wc1'],
      ['request', 'wc2'],
    ],
  )
})

test('the ID of the request in the frame chooses the request, not the order', async () => {
  // The page of a Safe is a wallet and a site at once. It makes a request
  // that it received into text, and then it sends one of its own.
  const { posted, json } = await page()
  json.stringify(sessionRequest(7, 'eth_sendTransaction', [TRANSACTION]))
  json.stringify(sessionRequest(8, 'wallet_getCapabilities', ['0xabc']))
  json.stringify(sessionRequest(9, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify(publish(1108, 9))
  assert.deepEqual(posted, [
    { onay: 'request', id: 'wc1', method: 'personal_sign', params: ['0x68656c6c6f', '0xabc'], chainId: '0xaa36a7' },
  ])
  json.parse('{"id":9,"jsonrpc":"2.0","result":"0xsigned"}')
  assert.deepEqual(posted[1], { onay: 'settled', id: 'wc1', outcome: 'fulfilled' })
  // A frame with an ID that the script did not read is unreadable, though
  // other requests are held.
  json.stringify(publish(1108, 10))
  assert.deepEqual(posted[2], { onay: 'unreadable', id: 'wc2' })
})

test('a frame that leaves late: found by its ID, too old by its order', async () => {
  const { posted, json, clock } = await page()
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  clock.now += 60_000
  json.stringify(publish(1108, 7))
  assert.equal(posted[0].onay, 'request')

  json.stringify(sessionRequest(8, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  clock.now += 9_000
  json.stringify(publish(1108))
  assert.equal(posted[1].onay, 'request')

  json.stringify(sessionRequest(9, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  clock.now += 11_000
  json.stringify(publish(1108))
  assert.deepEqual(posted[2], { onay: 'unreadable', id: 'wc3' })

  // A request with an ID is not kept for longer than it can live.
  json.stringify(sessionRequest(10, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  clock.now += 6 * 60_000
  json.stringify(publish(1108, 10))
  assert.deepEqual(posted[3], { onay: 'unreadable', id: 'wc4' })
})

test('the report is the text that the client encrypts, not the object of the page', async () => {
  const { posted, json } = await page()
  const payload = sessionRequest(7, 'eth_sendTransaction', [{ ...TRANSACTION }])
  json.stringify(payload)
  ;(payload.params.request.params as { to: string }[])[0].to = '0xchanged'
  json.stringify(publish(1108, 7))
  assert.deepEqual((posted[0] as { params: unknown }).params, [TRANSACTION])
})

test('the script keeps the last 20 requests only', async () => {
  const { posted, json } = await page()
  for (let id = 1; id <= 21; id++) json.stringify(sessionRequest(id, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify(publish(1108, 1))
  json.stringify(publish(1108, 2))
  assert.deepEqual(
    posted.map((message) => message.onay),
    ['unreadable', 'request'],
  )
})

test('a chain that is not an EVM chain gives null', async () => {
  const { posted, json } = await page()
  const payload = sessionRequest(7, 'eth_sendTransaction', [TRANSACTION])
  payload.params.chainId = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'
  json.stringify(payload)
  json.stringify(publish(1108))
  assert.equal((posted[0] as { chainId: unknown }).chainId, null)
})

test('a site without the storage of a WalletConnect client keeps its JSON', async () => {
  const { posted, json, watched, listeners } = await page(['other-database'], ['theme'])
  assert.equal(watched(), false)
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify(publish(1108))
  assert.deepEqual(posted, [])
  assert.deepEqual([...listeners.keys()], ['pointerdown', 'keydown'])
})

test('the storage that the client makes later is found after an action of the user', async () => {
  const { posted, json, watched, listeners, timers, databases } = await page([])
  // An action, and no storage yet: two looks, and no more for more actions.
  listeners.get('pointerdown')!()
  listeners.get('keydown')!()
  assert.deepEqual(
    timers.map((timer) => timer.delay),
    [1_000, 5_000],
  )
  timers.shift()!.run()
  await tick()
  assert.equal(watched(), false)
  // The click started the client, and the client made its database.
  databases.push(CLIENT_DATABASE)
  timers.shift()!.run()
  await tick()
  assert.equal(watched(), true)
  // No more looks.
  listeners.get('pointerdown')!()
  assert.equal(timers.length, 0)

  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify(publish(1108, 7))
  assert.equal(posted[0].onay, 'request')
})

test('a client that keeps its sessions in localStorage is found too', async () => {
  const { watched } = await page([], ['theme', 'wc@2:client:0.3:session'])
  assert.equal(watched(), true)
})

test('other frames for the relay give no report', async () => {
  const { posted, json } = await page()
  json.stringify({ id: 1, jsonrpc: '2.0', method: 'irn_subscribe', params: { topic: 'aa' } })
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  json.stringify({ id: 2, jsonrpc: '2.0', method: 'irn_publish', params: null })
  assert.deepEqual(posted, [])
})

test('a page without storage, timers and events runs the script', async () => {
  const window = { location: { origin: 'null' }, postMessage: () => {} }
  vm.runInNewContext(source, { window })
})
