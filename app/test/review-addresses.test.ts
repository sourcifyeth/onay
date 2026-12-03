import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { CodeKind } from '../src/context/chain.ts'
import type { Hit } from '../src/context/lists.ts'
import type { Hex } from '../src/messages.ts'
import { addressReads, blockListsOf, claimedName, trustedListsOf, type AddressDeps } from '../src/review/addresses.ts'

const SPENDER: Hex = '0x4000000000000000000000000000000000000004'

const hit = (list: string, kind: Hit['kind']): Hit => ({ list, kind, label: 'a label', link: null })
const HITS = [
  hit('OFAC sanctions', 'block'),
  hit('Safe deployments', 'allow'),
  hit('OFAC sanctions', 'block'),
  hit('ScamSniffer', 'block'),
  hit('Safe deployments', 'allow'),
]

test('blockListsOf and trustedListsOf: the lists of each kind, once each', () => {
  assert.deepEqual(blockListsOf(HITS), ['OFAC sanctions', 'ScamSniffer'])
  assert.deepEqual(trustedListsOf(HITS), ['Safe deployments'])
  assert.deepEqual(blockListsOf([]), [])
  assert.deepEqual(trustedListsOf([]), [])
})

test('claimedName: a proxy has the name of its first implementation with a name', () => {
  const implementations = [{ name: null }, { name: 'FiatTokenV2_2' }, { name: 'FiatTokenV1' }]
  assert.equal(claimedName({ name: 'FiatTokenProxy', implementations }), 'FiatTokenV2_2 (proxy)')
})

test('claimedName: the own name with no implementation, or with none that has a name', () => {
  assert.equal(claimedName({ name: 'Permit2', implementations: [] }), 'Permit2')
  assert.equal(claimedName({ name: 'FiatTokenProxy', implementations: [{ name: null }] }), 'FiatTokenProxy')
})

// A chain and a Sourcify that record the addresses of their calls.
function fakes(kind: CodeKind | Error, name: string | null | Error) {
  const asked: string[] = []
  const deps: AddressDeps = {
    async kind(address) {
      asked.push(`kind ${address}`)
      if (kind instanceof Error) throw kind
      return kind
    },
    async name(address) {
      asked.push(`name ${address}`)
      if (name instanceof Error) throw name
      return name
    },
  }
  return { asked, deps }
}

test('addressReads: a contract, with the name that Sourcify claims', async () => {
  const { asked, deps } = fakes('contract', 'Permit2')
  assert.deepEqual(await addressReads(SPENDER, deps), { kind: 'contract', name: 'Permit2' })
  assert.deepEqual(asked, [`kind ${SPENDER}`, `name ${SPENDER}`])
  assert.deepEqual(await addressReads(SPENDER, fakes('contract', null).deps), { kind: 'contract', name: null })
})

test('addressReads: an address with no code of its own has no name, and Sourcify gets no request', async () => {
  for (const kind of ['account', 'delegated'] as const) {
    const { asked, deps } = fakes(kind, 'Permit2')
    assert.deepEqual(await addressReads(SPENDER, deps), { kind, name: null })
    assert.deepEqual(asked, [`kind ${SPENDER}`])
  }
})

test('addressReads: no kind and no name if the chain does not answer', async () => {
  const { asked, deps } = fakes(new Error('timeout'), 'Permit2')
  assert.deepEqual(await addressReads(SPENDER, deps), { kind: null, name: null })
  assert.deepEqual(asked, [`kind ${SPENDER}`])
})

test('addressReads: a contract with no name if Sourcify does not answer', async () => {
  const { deps } = fakes('contract', new Error('HTTP 503'))
  assert.deepEqual(await addressReads(SPENDER, deps), { kind: 'contract', name: null })
})
