import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { ChainConfig } from '../src/chains.ts'
import type { Verification } from '../src/gates/verification.ts'
import type { Hex, SigningRequest } from '../src/messages.ts'
import { checksOf } from '../src/review/checks.ts'
import type { SiteCheck } from '../src/review/site.ts'

const YOU: Hex = '0x1111111111111111111111111111111111111111'
const SPENDER: Hex = '0x2222222222222222222222222222222222222222'
const TOKEN: Hex = '0x3333333333333333333333333333333333333333'
const SOURCES = { chainId: 1, listed: new Map<Hex, string[]>() }
const CHAIN: ChainConfig = { id: 1, name: 'Ethereum', mode: 'helios', executionRpc: 'https://rpc.example' }

const requestOf = (method: string, params: unknown[], chainId: number | null): SigningRequest => ({
  connection: 1,
  id: 'a',
  source: 'browser',
  origin: 'https://app.example.org',
  method,
  params,
  chainId,
  receivedAt: 0,
  outcome: null,
  signed: false,
})

const verification = (change: Partial<Verification> = {}): Verification => ({
  chainId: 1,
  chain: CHAIN,
  head: { block: 100, checkpoint: null },
  runs: true,
  contracts: [],
  simulation: { status: 'skipped', reason: 'a signature' },
  lines: [],
  status: 'passed',
  stopped: null,
  ...change,
})

const field = (name: string, type: string) => ({ name, type })
const PERMIT = {
  types: {
    EIP712Domain: [field('name', 'string'), field('chainId', 'uint256'), field('verifyingContract', 'address')],
    Permit: [
      field('owner', 'address'),
      field('spender', 'address'),
      field('value', 'uint256'),
      field('nonce', 'uint256'),
      field('deadline', 'uint256'),
    ],
  },
  primaryType: 'Permit',
  domain: { name: 'A token', chainId: 1, verifyingContract: TOKEN },
  message: { owner: YOU, spender: SPENDER, value: '1500000', nonce: 0, deadline: '1790000000' },
}

const read = (request: SigningRequest, site: SiteCheck | null, change: Partial<Verification> = {}) =>
  JSON.parse(
    checksOf(
      { request, verification: verification(change), clearSigning: null, context: null, tally: null },
      site,
      SOURCES,
    ),
  )

test('a permit: the known form with what it gives, and no simulation', () => {
  const checks = read(requestOf('eth_signTypedData_v4', [YOU, JSON.stringify(PERMIT)], null), null)
  assert.equal(checks.simulation, 'none: a signature runs nothing on the chain')
  assert.equal(checks.signature.knownForm, 'ERC-2612 permit')
  assert.match(checks.signature.units, /smallest unit/)
  // A big number is text, so that the JSON keeps each digit.
  assert.deepEqual(checks.signature.gives.permits, [
    { token: TOKEN, spender: SPENDER, value: '1500000', expires: null, deadline: '1790000000' },
  ])
  assert.deepEqual(checks.site, { host: 'app.example.org', state: 'not checked' })
  assert.deepEqual(checks.chainData, { state: 'Proven by the Helios light client', block: 100 })
})

test('a sign-in message: the site and the account that it names', () => {
  const text = `other.example wants you to sign in with your Ethereum account:\n${YOU}\n\nSign in`
  const hex = `0x${Buffer.from(text).toString('hex')}`
  const checks = read(requestOf('personal_sign', [hex, YOU], null), null, { chainId: null, chain: null, head: null })
  assert.equal(checks.signature.knownForm, 'none')
  assert.deepEqual(checks.signature.signIn, { domain: 'other.example', sameSite: false, sameAccount: true })
})

test('a transaction that was not simulated: the status of the simulation, and no signature part', () => {
  const request = requestOf('eth_sendTransaction', [{ from: YOU, to: TOKEN, value: '0x0', data: '0x' }], 1)
  const site: SiteCheck = {
    host: 'app.example.org',
    state: 'scam',
    icon: null,
    lists: [],
    blockLists: [{ name: 'ScamSniffer', what: 'block list of sites' }],
    addedAt: null,
    missing: [],
  }
  const checks = read(request, site, { simulation: { status: 'failed', reason: 'no state' } })
  assert.equal(checks.simulation, 'not simulated: failed')
  assert.equal(checks.signature, undefined)
  assert.deepEqual(checks.site, {
    host: 'app.example.org',
    state: 'scam',
    lists: [],
    blockLists: [{ name: 'ScamSniffer', what: 'block list of sites' }],
  })
  assert.deepEqual(checks.contracts, [])
})
