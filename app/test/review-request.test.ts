import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getAddress } from 'ethers'
import type { SigningRequest } from '../src/messages.ts'
import { accountOf, kindOf, siteOf } from '../src/review/request.ts'

const YOU = '0xff75a951eeb963dd34a1712edc3c358f08e6b0aa'
const TOKEN = '0x1111111111111111111111111111111111111111'

function request(method: string, params: unknown, change: Partial<SigningRequest> = {}): SigningRequest {
  return {
    connection: 1,
    id: '1',
    source: 'browser',
    origin: 'https://dapp.example',
    method,
    params,
    chainId: null,
    receivedAt: 0,
    outcome: null,
    signed: false,
    ...change,
  }
}

const TYPED = {
  types: { EIP712Domain: [{ name: 'name', type: 'string' }], Mail: [{ name: 'contents', type: 'string' }] },
  primaryType: 'Mail',
  domain: { name: 'Mail' },
  message: { contents: 'hi' },
}

test('accountOf: the sender of a transaction and of a batch, in lower case', () => {
  const from = getAddress(YOU)
  assert.equal(accountOf(request('eth_sendTransaction', [{ from, to: TOKEN, data: '0x' }])), YOU)
  assert.equal(accountOf(request('wallet_sendCalls', [{ from, calls: [{ to: TOKEN }] }])), YOU)
})

test('accountOf: the signer of a message, at the place that each method gives it', () => {
  const signer = getAddress(YOU)
  assert.equal(accountOf(request('personal_sign', ['0x6869', signer])), YOU)
  assert.equal(accountOf(request('eth_sign', [signer, '0x6869'])), YOU)
  assert.equal(accountOf(request('eth_signTypedData_v4', [signer, TYPED])), YOU)
  assert.equal(accountOf(request('eth_signTypedData_v4', [signer, JSON.stringify(TYPED)])), YOU)
})

test('accountOf: null for a request that names no account', () => {
  assert.equal(accountOf(request('eth_sendTransaction', [{ to: TOKEN, data: '0x' }])), null)
  assert.equal(accountOf(request('wallet_sendCalls', [{ calls: [{ to: TOKEN }] }])), null)
  assert.equal(accountOf(request('personal_sign', ['0x6869'])), null)
  assert.equal(accountOf(request('wallet_switchEthereumChain', [{ chainId: '0x1' }])), null)
})

test('accountOf: null for a request that does not read', () => {
  // The two parameters of personal_sign are in the order of eth_sign.
  assert.equal(accountOf(request('personal_sign', [YOU, '0x6869'])), null)
  assert.equal(accountOf(request('eth_sendTransaction', [{ from: YOU, to: TOKEN, value: '5' }])), null)
  assert.equal(accountOf(request('eth_signTypedData_v4', [YOU, 'no typed data'])), null)
  assert.equal(accountOf(request('eth_sendTransaction', [])), null)
})

test('kindOf: a message for each method that signs data, a transaction for the rest', () => {
  for (const method of [
    'personal_sign',
    'eth_sign',
    'eth_signTypedData',
    'eth_signTypedData_v3',
    'eth_signTypedData_v4',
  ]) {
    assert.equal(kindOf(request(method, [])), 'message', method)
  }
  for (const method of ['eth_sendTransaction', 'eth_signTransaction', 'wallet_sendCalls']) {
    assert.equal(kindOf(request(method, [])), 'transaction', method)
  }
})

test('siteOf: the host of the site that asks, with its port', () => {
  assert.equal(siteOf(request('eth_sign', [], { origin: 'https://App.Uniswap.org' })), 'app.uniswap.org')
  assert.equal(siteOf(request('eth_sign', [], { origin: 'http://localhost:3000' })), 'localhost:3000')
})

test('siteOf: null for a pasted request, and for an origin with no host', () => {
  assert.equal(siteOf(request('eth_sign', [], { source: 'paste', origin: '' })), null)
  assert.equal(siteOf(request('eth_sign', [], { source: 'paste', origin: 'https://dapp.example' })), null)
  assert.equal(siteOf(request('eth_sign', [], { origin: 'not an origin' })), null)
  assert.equal(siteOf(request('eth_sign', [], { origin: 'null' })), null)
  assert.equal(siteOf(request('eth_sign', [], { origin: 'file:///home/index.html' })), null)
})
