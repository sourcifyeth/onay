// The chain reads for a signature request: the facts of a token, the
// owners of a Safe, and the call that a Safe transaction makes. The
// chain and the gates come in as parameters, so a test gives fakes.

import { AbiCoder } from 'ethers'
import { decodeCalldata } from '../clear-signing/decode.ts'
import { textOf, uintOf, type TokenFacts } from '../gates/effects.ts'
import type { Hex } from '../messages.ts'
import { argsOf, type ArgNode } from './transaction.ts'

// An eth_call at the block of the review. Rejects if the call fails.
export type EthCall = (to: Hex, data: Hex) => Promise<Hex>

const SELECTORS = {
  name: '0x06fdde03',
  symbol: '0x95d89b41',
  decimals: '0x313ce567',
  getOwners: '0xa0e67e2b',
  getThreshold: '0xe75235b8',
} as const

// The name, the symbol and the decimals that a token contract gives. A
// call that fails gives null for its fact.
export async function readToken(call: EthCall, token: Hex): Promise<TokenFacts> {
  const ask = (data: Hex) => call(token, data).catch(() => null)
  const [name, symbol, decimals] = await Promise.all([
    ask(SELECTORS.name),
    ask(SELECTORS.symbol),
    ask(SELECTORS.decimals),
  ])
  const size = uintOf(decimals)
  return { name: textOf(name), symbol: textOf(symbol), decimals: size !== null && size <= 77n ? Number(size) : null }
}

export type SafeFacts = { owners: number; threshold: number }

// How many owners the Safe has, and how many of them must sign. The
// answers of the contract itself.
export async function readSafe(call: EthCall, safe: Hex): Promise<SafeFacts> {
  const [owners, threshold] = await Promise.all([call(safe, SELECTORS.getOwners), call(safe, SELECTORS.getThreshold)])
  const [list] = AbiCoder.defaultAbiCoder().decode(['address[]'], owners)
  const size = uintOf(threshold)
  if (size === null) throw new Error('the Safe gave no threshold')
  return { owners: (list as unknown[]).length, threshold: Number(size) }
}

export type InnerCall = {
  // The function with the names of its parameters.
  signature: string
  args: ArgNode[]
}

// The verified ABI of a contract, and the implementations that Sourcify
// claims for it. Null if the address has no code, or if its source code
// is not verified on this machine.
export type AbiReader = (address: Hex) => Promise<{ abi: unknown[]; implementations: Hex[] } | null>

// The call of a Safe transaction, decoded with the verified ABI of its
// target, or with the one of an implementation if the target is a
// proxy. Null if no verified ABI decodes the data.
export async function readInnerCall(abiOf: AbiReader, to: Hex, data: Hex): Promise<InnerCall | null> {
  if (data.length < 10) return null
  const target = await abiOf(to)
  if (!target) return null
  const decode = (abi: unknown[]): InnerCall | null => {
    const decoded = decodeCalldata(abi, data)
    const args = decoded && argsOf(abi, data)
    return decoded && args ? { signature: decoded.signature, args: args.args } : null
  }
  const direct = decode(target.abi)
  if (direct) return direct
  for (const implementation of target.implementations) {
    const found = await abiOf(implementation).catch(() => null)
    const call = found && decode(found.abi)
    if (call) return call
  }
  return null
}
