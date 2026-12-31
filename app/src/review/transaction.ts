// What the "Your Transaction" section shows: the fields of a Clear
// Signing rendering as one flat list, the arguments of the call as the
// verified ABI (Application Binary Interface) decodes them, one row for
// each value, and the raw request. This module has no browser or Tauri
// calls, so the tests run it as it is.

import { isFieldGroup, type DisplayModel, type Warning } from '@ethereum-sourcify/clear-signing'
import { Interface, type InterfaceAbi, type ParamType } from 'ethers'
import { rendered, type Call, type DescriptorSource } from '../clear-signing/render.ts'
import type { CallFields, Fields } from '../compare/fields.ts'
import { abiOf, type Contract } from '../gates/contracts.ts'
import type { Verification } from '../gates/run.ts'
import type { Hex } from '../messages.ts'

export type FieldView = {
  // The name of the group of the field, if the descriptor gives one.
  group: string | null
  label: string
  value: string
  // A warning of the library for this field. Null if none.
  warning: string | null
}

const warningOf = (warning: Warning | undefined) =>
  // An address without a name is no warning: the address shows as it is.
  warning && warning.code !== 'UNKNOWN_ADDRESS' ? warning.message : null

// The fields as a flat list. A field of a group carries the name of its
// group. The fields of a call inside the call follow that field, as one
// group with the action of the inner call as its name.
export function flatFields(display: DisplayModel): FieldView[] {
  const flat: FieldView[] = []
  for (const field of display.fields ?? []) {
    if (isFieldGroup(field)) {
      for (const inner of field.fields) {
        if (isFieldGroup(inner)) continue
        flat.push({
          group: field.label ?? null,
          label: inner.label,
          value: inner.value,
          warning: warningOf(inner.warning),
        })
      }
      continue
    }
    flat.push({ group: null, label: field.label, value: field.value, warning: warningOf(field.warning) })
    const nested = field.embeddedCalldata?.display
    for (const inner of nested?.fields ?? []) {
      if (isFieldGroup(inner)) continue
      flat.push({
        group: typeof nested?.intent === 'string' ? nested.intent : field.label,
        label: inner.label,
        value: inner.value,
        warning: warningOf(inner.warning),
      })
    }
  }
  return flat
}

// The fields in runs: each run is the fields that follow each other in
// the same group.
export function runsOf(fields: FieldView[]): { group: string | null; fields: FieldView[] }[] {
  const runs: { group: string | null; fields: FieldView[] }[] = []
  for (const field of fields) {
    const last = runs.at(-1)
    if (last && last.group === field.group) last.fields.push(field)
    else runs.push({ group: field.group, fields: [field] })
  }
  return runs
}

// The action of a descriptor: a text, or the first of its labelled
// values.
export function actionOf(display: DisplayModel): string {
  const { intent } = display
  if (typeof intent === 'string') return intent
  return Object.values(intent ?? {})[0] ?? ''
}

export type ClearView = {
  action: string
  fields: FieldView[]
  // The owner that the descriptor names. Null if it names none.
  owner: string | null
  // The token lists that hold the contract, if the bundled template of a
  // token standard rendered the call. Null for a descriptor of the
  // registry.
  template: string[] | null
  attested: boolean
  // Why the attestation was not checked. Null if it was.
  attestationError: string | null
  // The warnings of the library for the whole rendering.
  warnings: string[]
}

// The view of one rendering. Null if no descriptor rendered the data.
export function clearViewOf(
  display: DisplayModel | null,
  source: DescriptorSource | null,
  attested: boolean,
  attestationError: string | null,
): ClearView | null {
  if (!display || !rendered(display)) return null
  return {
    action: actionOf(display),
    fields: flatFields(display),
    owner: display.metadata?.owner ?? null,
    template: source?.kind === 'template' ? source.lists : null,
    attested,
    attestationError,
    warnings: (display.warnings ?? []).flatMap((warning) => warningOf(warning) ?? []),
  }
}

export const clearViewOfCall = (call: Call) =>
  clearViewOf(call.display, call.source, call.attested, call.attestationError)

// One value of a call. A struct and a list hold their parts. `count` is
// the count of the parts of the value: `parts` holds fewer after the cap.
export type ArgNode =
  | { name: string; type: string; value: string }
  | { name: string; type: string; kind: 'struct' | 'list'; count: number; parts: ArgNode[] }

// The cap of the values, the structs and the lists that the page shows.
export const MAX_ARG_ROWS = 60

type Args = { args: ArgNode[]; more: number }

// `left`: the nodes that still fit. `more`: the values that did not.
type Budget = { left: number; more: number }

// The type without the parts of a struct: "tuple", "tuple[]", "uint256[2]".
function typeName(type: ParamType): string {
  if (type.baseType === 'array' && type.arrayChildren) {
    return `${typeName(type.arrayChildren)}[${type.arrayLength === null || type.arrayLength < 0 ? '' : type.arrayLength}]`
  }
  return type.baseType === 'tuple' ? 'tuple' : type.type
}

// A value of the ABI as a node. A part of a list has its place as its
// name: "[0]". Null after the cap: a value is only counted then.
function nodeOf(name: string, type: ParamType, value: unknown, budget: Budget): ArgNode | null {
  const items = type.baseType === 'array' ? type.arrayChildren : null
  const fields = type.baseType === 'tuple' ? type.components : null
  if (!items && !fields) {
    if (budget.left === 0) {
      budget.more++
      return null
    }
    budget.left--
    return { name, type: type.type, value: typeof value === 'string' ? value : String(value) }
  }
  const values = value as unknown[]
  const shown = budget.left > 0
  if (shown) budget.left--
  // An empty list after the cap counts as one value.
  else if (values.length === 0) budget.more++
  const parts: ArgNode[] = []
  for (let index = 0; index < values.length; index++) {
    const field = fields?.[index]
    const part = items
      ? nodeOf(`[${index}]`, items, values[index], budget)
      : field && nodeOf(field.name || String(index), field, values[index], budget)
    if (part) parts.push(part)
  }
  return shown ? { name, type: typeName(type), kind: items ? 'list' : 'struct', count: values.length, parts } : null
}

// The arguments of a call as a tree, and how many values the cap left
// out. Null if the ABI has no function with the selector, or if the
// calldata does not decode.
export function argsOf(abi: unknown[], data: Hex): Args | null {
  let parsed
  try {
    parsed = new Interface(abi as InterfaceAbi).parseTransaction({ data })
  } catch {
    return null
  }
  if (!parsed) return null
  const budget: Budget = { left: MAX_ARG_ROWS, more: 0 }
  const args: ArgNode[] = []
  parsed.fragment.inputs.forEach((input, index) => {
    const node = nodeOf(input.name || `arg${index}`, input, parsed.args[index], budget)
    if (node) args.push(node)
  })
  return { args, more: budget.more }
}

// The ABI that decoded a call: the one of the contract that `decodedBy`
// names, from the verification on this machine. While that check runs,
// it is the ABI that Sourcify gives.
export function abiOfCall(call: Call, contracts: Contract[]): unknown[] | null {
  const address = call.decodedBy?.address
  const contract = contracts.find((item) => item.address === address)
  return contract ? (abiOf(contract)?.abi ?? null) : null
}

// Where the ABI of a call that is not decoded stands while the run goes
// on. 'pending': an ABI can still come, from the simulation, which finds
// the code that runs as the contract, or from Sourcify, which did not
// answer yet. 'claimed': Sourcify gave an ABI, it does not decode the
// call, and the check of the source code still runs. 'final': nothing
// more comes before the end of the run.
export function abiState(call: Call, verification: Verification): 'pending' | 'claimed' | 'final' {
  if (call.decoded || call.to === null || call.data === '0x' || verification.status !== 'running') return 'final'
  const waits = (status: string) => status === 'waiting' || status === 'running'
  if (waits(verification.simulation.status)) return 'pending'
  const sources = verification.contracts.filter(
    (contract) =>
      (contract.address === call.to || contract.implementationOf === call.to) && waits(contract.sourcify.status),
  )
  // Null is the answer that Sourcify has nothing: no ABI comes.
  if (sources.some((contract) => contract.claim === undefined || contract.claim?.abi === null)) return 'pending'
  return sources.some((contract) => contract.claim) ? 'claimed' : 'final'
}

const hexOf = (value: bigint | null) => (value === null ? null : `0x${value.toString(16)}`)

// The request as the wallet gets it, for the raw tab.
export function rawText(chainId: number | null, fields: Fields): string | null {
  const one = (call: CallFields) => ({ to: call.to, value: hexOf(call.value), data: call.data })
  if (fields.kind === 'transaction') {
    return JSON.stringify({ chainId, from: fields.from, ...one(fields.call) }, null, 2)
  }
  if (fields.kind === 'batch') {
    return JSON.stringify({ chainId, from: fields.from, calls: fields.calls.map(one) }, null, 2)
  }
  return null
}
