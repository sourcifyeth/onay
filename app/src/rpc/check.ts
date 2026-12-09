// The test of an endpoint before the app saves it: does it answer with
// the key, which chain does it serve, and does it give proofs. A key or an
// endpoint that fails the test is not saved. The call to the endpoint is a
// parameter, so the tests run this module with a fake.

import { errorText } from '../gates/gate.ts'
import { parseQuantity } from '../gates/request.ts'
import type { Header } from './settings.ts'

export type Endpoint = { url: string; headers: Header[] }

// One JSON-RPC call. It throws with the HTTP status or the error of the
// endpoint in the message.
export type EndpointCall = (endpoint: Endpoint, method: string, params: unknown[]) => Promise<unknown>

export type EndpointCheck = { ok: true; chainId: number } | { ok: false; problem: string }

// What the test checks, as the row of a saved provider says it.
export const CHECKS = ['key accepted', 'right chain', 'gives proofs']

// Helios asks for proofs at its own head, which is some blocks behind the
// head of the endpoint. The test asks this far behind.
const BLOCKS_BEHIND = 10

const ANY_ADDRESS = '0x0000000000000000000000000000000000000000'

function callProblem(error: unknown): string {
  const text = errorText(error)
  const refused = /HTTP (401|403)\b/.exec(text)
  if (refused) return `The endpoint refused the request (HTTP ${refused[1]}). Check the key.`
  if (/HTTP \d{3}\b/.test(text)) return `The endpoint did not answer the request: ${text}`
  // Some providers refuse a wrong key with an answer that the webview may
  // not read (no CORS header). So the key is a possible cause here too.
  if (/failed to fetch|load failed|networkerror/i.test(text)) {
    return 'No answer that the app can read. The key or the URL can be wrong, or the endpoint does not allow requests from an app (CORS).'
  }
  return `The endpoint did not answer the request: ${text}`
}

// `expect` is the chain that the endpoint must serve. Null: any chain,
// and the answer names it.
export async function checkEndpoint(
  endpoint: Endpoint,
  expect: number | null,
  call: EndpointCall,
): Promise<EndpointCheck> {
  let chainId: number | null
  let block: number | null
  try {
    chainId = parseQuantity(await call(endpoint, 'eth_chainId', []))
    if (chainId === null || chainId <= 0) return { ok: false, problem: 'The endpoint gave no chain id.' }
    if (expect !== null && chainId !== expect) {
      return { ok: false, problem: `The endpoint serves chain ${chainId}, not chain ${expect}.` }
    }
    block = parseQuantity(await call(endpoint, 'eth_blockNumber', []))
    if (block === null) return { ok: false, problem: 'The endpoint gave no block number.' }
  } catch (error) {
    return { ok: false, problem: callProblem(error) }
  }
  const at = `0x${Math.max(0, block - BLOCKS_BEHIND).toString(16)}`
  try {
    const proof = (await call(endpoint, 'eth_getProof', [ANY_ADDRESS, [], at])) as { accountProof?: unknown } | null
    if (!Array.isArray(proof?.accountProof)) throw new Error('the answer has no proof')
  } catch (error) {
    return {
      ok: false,
      problem: `The endpoint gives no proof (eth_getProof) for a block ${BLOCKS_BEHIND} behind its head: ${errorText(error)}. Onay needs proofs for a review.`,
    }
  }
  return { ok: true, chainId }
}
