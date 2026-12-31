// What the page says about the request itself: who signs it, and if it
// is a transaction or a message. This module has no browser or Tauri
// calls, so the tests run it as it is.

import { inputOf } from '../clear-signing/render.ts'
import { messageOf } from '../gates/request.ts'
import type { Hex, SigningRequest } from '../messages.ts'

// The account that signs, in lower case. Null if the request names none.
export function accountOf(request: SigningRequest): Hex | null {
  const message = messageOf(request)
  if (message) return message.problem === undefined ? message.signer : null
  const input = inputOf(request)
  if (input.kind === 'transaction' || input.kind === 'batch') return input.from
  if (input.kind === 'typedData') return input.account.toLowerCase() as Hex
  return null
}

// 'message': the request asks for a signature over data, and runs
// nothing on the chain by itself.
export function kindOf(request: SigningRequest): 'transaction' | 'message' {
  const { method } = request
  return method === 'personal_sign' || method === 'eth_sign' || method.startsWith('eth_signTypedData')
    ? 'message'
    : 'transaction'
}

// The host of the site that asks. Null for a pasted request, or for an
// origin that does not parse.
export function siteOf(request: SigningRequest): string | null {
  if (request.source !== 'browser') return null
  try {
    return new URL(request.origin).host || null
  } catch {
    return null
  }
}

// What a method asks for.
const WHAT: Record<string, string> = {
  eth_sendTransaction: 'a transaction',
  eth_signTransaction: 'a transaction',
  wallet_sendCalls: 'a batch of transactions',
}

// What the request asks the user to sign, in words.
export const whatOf = (request: Pick<SigningRequest, 'method' | 'signed'>): string =>
  request.signed ? 'a signed transaction' : (WHAT[request.method] ?? 'a message')
