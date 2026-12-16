import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  fetchListed,
  fetchProfile,
  isAddress,
  MAX_LISTED,
  parseAttesters,
  parseListing,
  profileUrl,
  withAttester,
} from '../src/clear-signing/attesters.ts'
import type { Hex } from '../src/messages.ts'

const A = '0x3846c3A30E62075Fa916216b35EF04B8F53931f6'
const a = A.toLowerCase() as Hex
const B: Hex = '0x1111111111111111111111111111111111111111'

test('isAddress accepts 20 hex bytes with a prefix and nothing else', () => {
  assert.equal(isAddress(A), true)
  assert.equal(isAddress(a), true)
  for (const value of ['', '0x', A.slice(0, 41), `${A}0`, A.slice(2), 42, null, undefined, {}]) {
    assert.equal(isAddress(value), false, String(value))
  }
})

test('parseAttesters keeps the addresses, in lowercase, each once', () => {
  assert.deepEqual(parseAttesters([A, 'junk', a, B, 7]), [a, B])
  assert.deepEqual(parseAttesters(null), [])
  assert.deepEqual(parseAttesters('0x'), [])
})

test('withAttester adds an address in lowercase, and refuses a repeat or a non-address', () => {
  assert.deepEqual(withAttester([], ` ${A} `), [a])
  assert.deepEqual(withAttester([a], B), [a, B])
  assert.equal(withAttester([a], A), null)
  assert.equal(withAttester([], 'vitalik.eth'), null)
})

test('profileUrl names the folder of the auditor with the checksummed address', () => {
  assert.equal(
    profileUrl(a),
    `https://raw.githubusercontent.com/ethereum/clear-signing-erc7730-registry/master/auditors/eip155-1-${A}/profile.json`,
  )
})

test('fetchProfile reads the name, and gives null when the registry has no profile', async () => {
  const profile = { id: `eip155:1:${A}`, name: 'Patrick Collins', organization: 'Cyfrin' }
  const found = async () => Response.json(profile)
  assert.deepEqual(await fetchProfile(a, found), { name: 'Patrick Collins', organization: 'Cyfrin' })
  const missing = async () => new Response('404: Not Found', { status: 404 })
  assert.equal(await fetchProfile(a, missing), null)
  const broken = async () => Response.json({ id: 'x' })
  await assert.rejects(fetchProfile(a, broken), /no name/)
  const down = async () => new Response('', { status: 503 })
  await assert.rejects(fetchProfile(a, down), /HTTP 503/)
})

test('fetchProfile cuts a long name and a long organization', async () => {
  const long = async () => Response.json({ name: 'n'.repeat(200), organization: 'o'.repeat(200) })
  assert.deepEqual(await fetchProfile(a, long), { name: 'n'.repeat(80), organization: 'o'.repeat(80) })
})

const folder = (name: string, type = 'dir') => ({ name, type, path: `auditors/${name}` })

test('parseListing keeps the folders of auditors, in lowercase, each once', () => {
  const body = [
    folder('README.md', 'file'),
    folder(`eip155-1-${A}`),
    folder(`eip155-1-${a}`),
    // A file with the name of a folder, another chain, and text after the address.
    folder(`eip155-1-${B}`, 'file'),
    folder(`eip155-10-${B}`),
    folder(`eip155-1-${B}00`),
    null,
    'eip155-1-0x1111111111111111111111111111111111111111',
  ]
  assert.deepEqual(parseListing(body), [a])
  assert.deepEqual(parseListing([]), [])
  assert.throws(() => parseListing({ message: 'Not Found' }), /form/)
})

test('fetchListed gives each auditor of the registry with its profile, or with null', async () => {
  const asked: string[] = []
  const net = async (url: string) => {
    asked.push(url)
    if (url.startsWith('https://api.github.com/'))
      return Response.json([folder(`eip155-1-${A}`), folder(`eip155-1-${B}`)])
    if (url === profileUrl(a)) return Response.json({ name: 'Patrick Collins', organization: 'Cyfrin' })
    return new Response('', { status: 503 })
  }
  assert.deepEqual(await fetchListed(net), [
    { address: a, profile: { name: 'Patrick Collins', organization: 'Cyfrin' } },
    { address: B, profile: null },
  ])
  assert.deepEqual(asked, [
    'https://api.github.com/repos/ethereum/clear-signing-erc7730-registry/contents/auditors',
    profileUrl(a),
    profileUrl(B),
  ])
})

test('fetchListed asks for at most fifty profiles, and names a refusal of GitHub', async () => {
  let profiles = 0
  const many = Array.from({ length: 70 }, (_, index) => folder(`eip155-1-0x${String(index).padStart(40, '0')}`))
  const net = async (url: string) => {
    if (url.startsWith('https://api.github.com/')) return Response.json(many)
    profiles++
    return new Response('', { status: 404 })
  }
  assert.equal((await fetchListed(net)).length, MAX_LISTED)
  assert.equal(profiles, MAX_LISTED)
  await assert.rejects(
    fetchListed(async () => new Response('', { status: 403 })),
    /no more requests/,
  )
  await assert.rejects(
    fetchListed(async () => new Response('', { status: 500 })),
    /HTTP 500/,
  )
})
