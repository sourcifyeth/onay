import assert from 'node:assert/strict'
import { test } from 'node:test'

import { paramsStruct, structOf } from '../src/compare/message.ts'

const TYPES = {
  Person: [
    { name: 'name', type: 'string' },
    { name: 'wallet', type: 'address' },
  ],
  Order: [
    { name: 'maker', type: 'Person' },
    { name: 'amounts', type: 'uint256[]' },
    { name: 'data', type: 'bytes' },
    { name: 'salt', type: 'bytes32' },
    { name: 'open', type: 'bool' },
    { name: 'nonce', type: 'uint256' },
  ],
}

const value = (text: string, bytes: number | null = null) => ({ kind: 'value', text, bytes })

test('a struct: the fields in the order of the data, each with its type and its value', () => {
  const struct = structOf(TYPES, 'Order', {
    nonce: '0x10',
    maker: { name: 'Cow', wallet: '0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826' },
    amounts: ['1', 2],
    data: '0x3593564c',
    salt: `0x${'00'.repeat(32)}`,
    open: true,
  })
  assert.deepEqual(struct, {
    fields: [
      { name: 'nonce', type: 'uint256', node: value('16') },
      {
        name: 'maker',
        type: 'Person',
        node: {
          kind: 'group',
          fields: [
            { name: 'name', type: 'string', node: value('Cow') },
            { name: 'wallet', type: 'address', node: value('0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826') },
          ],
          unsigned: [],
        },
      },
      {
        name: 'amounts',
        type: 'uint256[]',
        node: {
          kind: 'group',
          fields: [
            { name: '0', type: 'uint256', node: value('1') },
            { name: '1', type: 'uint256', node: value('2') },
          ],
          unsigned: [],
        },
      },
      { name: 'data', type: 'bytes', node: value('0x3593564c', 4) },
      { name: 'salt', type: 'bytes32', node: value(`0x${'00'.repeat(32)}`, 32) },
      { name: 'open', type: 'bool', node: value('true') },
    ],
    unsigned: [],
  })
})

test('a field outside the type is not signed, and a field without a value is missing', () => {
  const struct = structOf(TYPES, 'Person', { note: 'free tokens', name: 'Cow', __proto__: null })
  assert.deepEqual(struct, {
    fields: [
      { name: 'name', type: 'string', node: value('Cow') },
      { name: 'wallet', type: 'address', node: { kind: 'missing' } },
    ],
    unsigned: ['note'],
  })
  const nested = structOf(TYPES, 'Order', { maker: { name: 'Cow', wallet: null, extra: 1 } })
  const maker = nested.fields[0].node
  assert.deepEqual(maker.kind === 'group' && maker.unsigned, ['extra'])
  assert.deepEqual(maker.kind === 'group' && maker.fields[1].node, { kind: 'missing' })
})

test('a value that does not fit its type shows as it came', () => {
  const struct = structOf(TYPES, 'Order', { maker: 'Cow', amounts: '5', data: 'hello', nonce: { a: 1 } })
  assert.deepEqual(
    struct.fields.slice(0, 4).map(({ node }) => node),
    [value('Cow'), value('5'), value('hello'), value('{"a":1}')],
  )
  const person = structOf(TYPES, 'Person', { wallet: '0x12' })
  assert.deepEqual(person.fields[0].node, value('0x12'))
})

test('a type that the typed data does not define has no fields', () => {
  assert.deepEqual(structOf(TYPES, 'toString', { a: 1 }), { fields: [], unsigned: ['a'] })
  assert.deepEqual(structOf(TYPES, 'Person', 'text'), {
    fields: [
      { name: 'name', type: 'string', node: { kind: 'missing' } },
      { name: 'wallet', type: 'address', node: { kind: 'missing' } },
    ],
    unsigned: [],
  })
})

test('the parameters of a call: the number first, then the name, and the length of bytes', () => {
  const struct = paramsStruct([
    { name: 'to', type: 'address', value: '0x7E4f6c5e954Da5c61B3423D81E2277431Ac043f3' },
    { name: '#1', type: 'uint256', value: '10000000000000000' },
    { name: 'data', type: 'bytes', value: '0x3593564c' },
    { name: 'note', type: 'string', value: '"0x12"' },
  ])
  assert.deepEqual(struct, {
    fields: [
      { name: '#1 to', type: 'address', node: value('0x7E4f6c5e954Da5c61B3423D81E2277431Ac043f3') },
      { name: '#2', type: 'uint256', node: value('10000000000000000') },
      { name: '#3 data', type: 'bytes', node: value('0x3593564c', 4) },
      { name: '#4 note', type: 'string', node: value('"0x12"') },
    ],
    unsigned: [],
  })
})
