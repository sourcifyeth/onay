// What the review knows about an address that the request does not call,
// such as the spender of an allowance: if it has code, the name that
// Sourcify claims for it, and the block lists that report it. The chain
// and Sourcify come in as parameters, so a test gives fakes.

import type { CodeKind } from '../context/chain.ts'
import type { Hit } from '../context/lists.ts'
import type { Hex } from '../messages.ts'

// What the chain and Sourcify say about an address.
export type AddressReads = {
  // Null: the chain did not answer.
  kind: CodeKind | null
  // The name of the contract in its verified source code. A claim of
  // Sourcify: this machine did not compile the code.
  name: string | null
}

export type AddressFacts = AddressReads & {
  // The block lists that report the address.
  blockLists: string[]
  // The name of the address in the address book of the user. Null: the
  // book does not have it.
  book: string | null
}

export type AddressDeps = {
  kind(address: Hex): Promise<CodeKind>
  // The name that Sourcify claims, or null if it has no verified code.
  name(address: Hex): Promise<string | null>
}

export const blockListsOf = (hits: Hit[]): string[] => [
  ...new Set(hits.filter((hit) => hit.kind === 'block').map((hit) => hit.list)),
]

export const trustedListsOf = (hits: Hit[]): string[] => [
  ...new Set(hits.filter((hit) => hit.kind === 'allow').map((hit) => hit.list)),
]

// The name that Sourcify claims for a contract. A proxy has the name of
// its implementation, as in the call tree of a simulation.
export function claimedName(found: { name: string; implementations: { name: string | null }[] }): string {
  const implementation = found.implementations.find((item) => item.name)?.name
  return implementation ? `${implementation} (proxy)` : found.name
}

// The reads for one address. The block lists are not part of it: they
// can load later, so the page asks them at each render.
export async function addressReads(address: Hex, deps: AddressDeps): Promise<AddressReads> {
  let kind: CodeKind | null = null
  try {
    kind = await deps.kind(address)
  } catch {
    return { kind: null, name: null }
  }
  // An account has no source code to look up.
  if (kind !== 'contract') return { kind, name: null }
  const name = await deps.name(address).catch(() => null)
  return { kind, name }
}
