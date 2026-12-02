// Runs the built page script (dist/walletconnect.js) inside a fake page.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

import type { PageMessage } from '../src/messages.ts'

const source = readFileSync(new URL('../dist/walletconnect.js', import.meta.url), 'utf8')

// A page with a WebSocket that records what it sends. `databases` are the
// names of the IndexedDB databases of the site.
function page(databases: string[] = []) {
  const posted: PageMessage[] = []
  const sent: { self: unknown; data: unknown }[] = []
  class WebSocket {
    send(data: unknown) {
      sent.push({ self: this, data })
    }
  }
  const window = {
    location: { origin: 'https://dapp.example' },
    postMessage: (message: PageMessage) => posted.push(structuredClone(message)),
    WebSocket,
    indexedDB: { databases: async () => databases.map((name) => ({ name })) },
  }
  const context = vm.createContext({ window, WebSocket })
  vm.runInContext(source, context)
  // The JSON of the page, which the script replaces.
  const json = vm.runInContext('JSON', context) as JSON
  const socket = new WebSocket()
  return { posted, sent, json, socket, context }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

const subscribe = JSON.stringify({ id: 1, jsonrpc: '2.0', method: 'irn_subscribe', params: { topic: 'aa' } })
const publish = (tag: number) =>
  JSON.stringify({ id: 2, jsonrpc: '2.0', method: 'irn_publish', params: { topic: 'aa', message: 'AAAA', tag } })

const TRANSACTION = { from: '0xabc', to: '0xdef', data: '0x', value: '0x1' }
const sessionRequest = (id: number, method: string, params: unknown) => ({
  id,
  jsonrpc: '2.0',
  method: 'wc_sessionRequest',
  params: { request: { method, params }, chainId: 'eip155:11155111' },
})

test('a signing request that the page sends is reported, with its chain', () => {
  const { posted, sent, json, socket } = page()
  socket.send(subscribe)
  const payload = sessionRequest(7, 'eth_sendTransaction', [TRANSACTION])
  assert.equal(json.stringify(payload), JSON.stringify(payload), 'the page gets the same text')
  assert.deepEqual(posted, [], 'nothing before the frame goes out')

  socket.send(publish(1108))
  assert.deepEqual(posted, [
    { onay: 'request', id: 'wc1', method: 'eth_sendTransaction', params: [TRANSACTION], chainId: '0xaa36a7' },
  ])
  assert.deepEqual(
    sent.map(({ self, data }) => [self === socket, data]),
    [
      [true, subscribe],
      [true, publish(1108)],
    ],
    'the socket gets each frame unchanged',
  )
})

test('the answer of the wallet settles the request', () => {
  const { posted, json, socket } = page()
  socket.send(subscribe)
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  socket.send(publish(1108))
  json.stringify(sessionRequest(8, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  socket.send(publish(1108))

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

test('a request frame without a request in the clear is reported as unreadable', () => {
  const { posted, socket } = page()
  socket.send(subscribe)
  socket.send(publish(1108))
  assert.deepEqual(posted, [{ onay: 'unreadable', id: 'wc1' }])
})

test('a request that is not for a signature is not reported, and is not unreadable', () => {
  const { posted, json, socket } = page()
  socket.send(subscribe)
  json.stringify(sessionRequest(7, 'wallet_switchEthereumChain', [{ chainId: '0x1' }]))
  socket.send(publish(1108))
  assert.deepEqual(posted, [])
})

test('a request that the page does not send is not reported', () => {
  // The page of a wallet reads the requests of a site. It sends answers.
  const { posted, json, socket } = page()
  socket.send(subscribe)
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  socket.send(publish(1109))
  socket.send(publish(1100))
  assert.deepEqual(posted, [])
})

test('the client makes one payload into text more than once: one report', () => {
  const { posted, json, socket } = page()
  socket.send(subscribe)
  const payload = sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc'])
  json.stringify(payload)
  json.stringify(payload)
  socket.send(publish(1108))
  json.stringify(payload)
  assert.equal(posted.length, 1)
  // The next request frame has no request of its own.
  socket.send(publish(1108))
  assert.deepEqual(posted[1], { onay: 'unreadable', id: 'wc2' })
})

test('a chain that is not an EVM chain gives null', () => {
  const { posted, json, socket } = page()
  socket.send(subscribe)
  const payload = sessionRequest(7, 'eth_sendTransaction', [TRANSACTION])
  payload.params.chainId = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'
  json.stringify(payload)
  socket.send(publish(1108))
  assert.equal((posted[0] as { chainId: unknown }).chainId, null)
})

test('JSON stays as it is on a page without WalletConnect', async () => {
  const { json, socket, context } = page(['other-database'])
  const [stringify, parse] = [json.stringify, json.parse]
  await tick()
  socket.send('{"type":"ping"}')
  socket.send(new Uint8Array(4))
  assert.equal(json.stringify, stringify)
  assert.equal(json.parse, parse)
  socket.send(subscribe)
  assert.notEqual(vm.runInContext('JSON.stringify', context), stringify)
})

test('a page with WalletConnect sessions is watched before its first frame', async () => {
  const { posted, json, socket } = page(['WALLET_CONNECT_V2_INDEXED_DB'])
  await tick()
  json.stringify(sessionRequest(7, 'personal_sign', ['0x68656c6c6f', '0xabc']))
  socket.send(publish(1108))
  assert.deepEqual(posted, [
    { onay: 'request', id: 'wc1', method: 'personal_sign', params: ['0x68656c6c6f', '0xabc'], chainId: '0xaa36a7' },
  ])
})

test('a page without WebSocket and IndexedDB runs the script', () => {
  const window = { location: { origin: 'null' }, postMessage: () => {} }
  vm.runInNewContext(source, { window })
})
