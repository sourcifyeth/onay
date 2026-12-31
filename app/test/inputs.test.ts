import assert from 'node:assert/strict'
import { test } from 'node:test'

import { inputsKey } from '../src/clear-signing/inputs.ts'
import type { Contract } from '../src/gates/contracts.ts'
import type { Verification } from '../src/gates/run.ts'
import type { Found } from '../src/gates/sourcify.ts'
import type { Verified } from '../src/gates/verify.ts'
import type { Hex } from '../src/messages.ts'

const A: Hex = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const B: Hex = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
const FOUND = { name: 'Token', abi: [] } as unknown as Found
const PASSED: Contract['sourcify'] = { status: 'passed', value: { claim: FOUND, abi: [] } as unknown as Verified }

const contract = (address: Hex, sourcify: Contract['sourcify'], claim?: Found | null): Contract => ({
  address,
  foundBy: 'request',
  helios: { status: 'waiting' },
  sourcify,
  claim,
})

const run = (change: Partial<Verification> = {}) =>
  ({
    head: { block: 100, checkpoint: null },
    status: 'running',
    contracts: [],
    simulation: { status: 'running' },
    ...change,
  }) as Verification

const ASKED = new Set([A])

test('inputsKey: empty until the head of the chain is known, or the run ended without it', () => {
  assert.equal(inputsKey(run({ head: null }), ASKED), '')
  assert.notEqual(inputsKey(run({ head: null, status: 'failed' }), ASKED), '')
  assert.notEqual(inputsKey(run(), ASKED), '')
})

test('inputsKey: a new text for each step of a contract that the rendering asked for', () => {
  const steps = [
    contract(A, { status: 'waiting' }),
    contract(A, { status: 'running' }, FOUND),
    contract(A, PASSED, FOUND),
  ].map((item) => inputsKey(run({ contracts: [item] }), ASKED))
  assert.deepEqual(steps, [`ready|pending|${A}:pending`, `ready|pending|${A}:claimed`, `ready|pending|${A}:verified`])
  // The steps of the check between the answer and the result change nothing.
  assert.equal(inputsKey(run({ contracts: [contract(A, { status: 'waiting' }, FOUND)] }), ASKED), steps[1])
  const failed = contract(A, { status: 'failed', reason: 'HTTP 500' }, FOUND)
  assert.equal(inputsKey(run({ contracts: [failed] }), ASKED), `ready|pending|${A}:none`)
})

test('inputsKey: a contract that the rendering did not ask for changes nothing', () => {
  const before = inputsKey(run({ contracts: [contract(A, PASSED)] }), ASKED)
  const after = inputsKey(run({ contracts: [contract(A, PASSED), contract(B, PASSED)] }), ASKED)
  assert.equal(after, before)
  assert.notEqual(inputsKey(run({ contracts: [contract(A, PASSED), contract(B, PASSED)] }), new Set([A, B])), before)
})

test('inputsKey: the end of the simulation gives a new text, its start does not', () => {
  const waiting = inputsKey(run({ simulation: { status: 'waiting' } }), ASKED)
  assert.equal(inputsKey(run(), ASKED), waiting)
  const passed = { status: 'passed', value: {} } as Verification['simulation']
  assert.notEqual(inputsKey(run({ simulation: passed }), ASKED), waiting)
  assert.notEqual(inputsKey(run({ simulation: { status: 'failed', reason: 'reverted' } }), ASKED), waiting)
})
