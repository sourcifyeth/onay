// The fields of EIP-712 typed data that a signature covers, as a tree
// to show. A struct shows the fields that its type lists, with the type
// of each. A field outside the type is not signed, so it does not show
// as a field. This module has no browser or Tauri calls, so the tests
// run it as it is.

import type { TypedData } from '@ethereum-sourcify/clear-signing'
import { getAddress } from 'ethers'

type Types = TypedData['types']

export type MessageNode =
  // `bytes` is the length of a value of a bytes type.
  | { kind: 'value'; text: string; bytes: number | null }
  // A struct, or an array with the index as the name of each item.
  | { kind: 'group'; fields: MessageField[]; unsigned: string[] }
  // The type lists the field, and the data has no value for it.
  | { kind: 'missing' }

export type MessageField = { name: string; type: string; node: MessageNode }

// `unsigned` holds the names in the data that the type does not list.
export type MessageStruct = { fields: MessageField[]; unsigned: string[] }

// The fields keep the order of the data, as a wallet that lists the
// fields shows them. Fields without a value come last.
export function structOf(types: Types, type: string, value: unknown): MessageStruct {
  const members = Object.hasOwn(types, type) ? types[type] : []
  const record = isRecord(value) ? value : {}
  const typeOf = new Map(members.map((member) => [member.name, member.type]))
  const fields: MessageField[] = []
  const unsigned: string[] = []
  for (const name of Object.keys(record)) {
    const member = typeOf.get(name)
    if (member === undefined) unsigned.push(name)
    else fields.push({ name, type: member, node: nodeOf(types, member, record[name]) })
  }
  for (const member of members) {
    if (!Object.hasOwn(record, member.name)) {
      fields.push({ name: member.name, type: member.type, node: { kind: 'missing' } })
    }
  }
  return { fields, unsigned }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nodeOf(types: Types, type: string, value: unknown): MessageNode {
  if (value === undefined || value === null) return { kind: 'missing' }
  const array = /^(.+)\[[0-9]*\]$/.exec(type)
  if (array && Array.isArray(value)) {
    const fields = value.map((item, index) => ({
      name: String(index),
      type: array[1],
      node: nodeOf(types, array[1], item),
    }))
    return { kind: 'group', fields, unsigned: [] }
  }
  if (!array && Object.hasOwn(types, type) && isRecord(value)) return { kind: 'group', ...structOf(types, type, value) }
  return leaf(type, value)
}

// A value that does not fit its type shows as it came. The digest then
// has a reason that names the field.
function leaf(type: string, value: unknown): MessageNode {
  if (typeof value === 'object') return { kind: 'value', text: JSON.stringify(value), bytes: null }
  const text = String(value)
  if (type === 'address' && /^0x[0-9a-fA-F]{40}$/.test(text)) {
    return { kind: 'value', text: getAddress(text.toLowerCase()), bytes: null }
  }
  if (/^bytes[0-9]*$/.test(type) && /^0x([0-9a-fA-F]{2})*$/.test(text)) {
    return { kind: 'value', text, bytes: (text.length - 2) / 2 }
  }
  // Wallets show an integer in decimal.
  if (/^u?int[0-9]*$/.test(type) && /^0x[0-9a-fA-F]+$/.test(text)) {
    return { kind: 'value', text: BigInt(text).toString(), bytes: null }
  }
  return { kind: 'value', text, bytes: null }
}

// The parameters of a decoded call in the same form, each with its
// number in front of its name.
export function paramsStruct(params: { name: string; type: string; value: string }[]): MessageStruct {
  const fields = params.map(({ name, type, value }, index) => {
    const bytes = /^bytes[0-9]*$/.test(type) && /^0x([0-9a-fA-F]{2})*$/.test(value) ? (value.length - 2) / 2 : null
    const label = name === `#${index}` ? `#${index + 1}` : `#${index + 1} ${name}`
    return { name: label, type, node: { kind: 'value' as const, text: value, bytes } }
  })
  return { fields, unsigned: [] }
}
