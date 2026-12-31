import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hideUrls, hostOf } from '../src/url.ts'

test('a URL gives its host, with the port', () => {
  assert.equal(hostOf('https://sepolia.gateway.tenderly.co/path?q=1'), 'sepolia.gateway.tenderly.co')
  assert.equal(hostOf('http://localhost:8545'), 'localhost:8545')
})

test('a value that is not a URL comes back cut to 60 characters, without a throw', () => {
  assert.equal(hostOf('not a url'), 'not a url')
  assert.equal(hostOf('x'.repeat(100)), 'x'.repeat(60))
})

test('hideUrls: each URL keeps its scheme and its host only', () => {
  assert.equal(
    hideUrls('error sending request for url (https://lb.drpc.live/ethereum/SECRETKEY123): timed out'),
    'error sending request for url (https://lb.drpc.live/…): timed out',
  )
  assert.equal(hideUrls('GET https://node.example/?apikey=SECRET failed'), 'GET https://node.example/… failed')
  assert.equal(hideUrls('at http://user:SECRET@localhost:8545, twice'), 'at http://localhost:8545, twice')
  assert.equal(hideUrls('no answer from https://node.example'), 'no answer from https://node.example')
  assert.equal(hideUrls('see https://node.example/v1/SECRET.'), 'see https://node.example/….')
  assert.equal(hideUrls('at http://[bad/SECRET now'), 'at a URL now')
  assert.equal(hideUrls('execution reverted'), 'execution reverted')
})
