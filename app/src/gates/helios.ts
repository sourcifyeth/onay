// The first gate: the code of the contract, read from the chain. In Helios
// mode the light client checks it with a proof. In RPC mode it comes from
// the endpoint without a check.
//
// The chain must be ready first. That check is for the chain, so it runs
// once for each request, not once for each contract.
//
// Every read of the chain goes through one `ChainRead`: the gates, the
// creation transaction, and the state of the simulation. The gates take
// it as a parameter, so a test gives a fake.
//
// In RPC mode a chain can have up to three RPCs. Each read of a review
// then goes to each of them, and rpc/compare.ts compares the answers.

import { invoke } from '@tauri-apps/api/core'
import { heliosStarted, noteChainRead, type ChainConfig } from '../chains.ts'
import type { ChainReady, ChainReadyArgs, ChainRequestArgs, Hex } from '../messages.ts'
import {
  oldBlock,
  parseCreation,
  transactionBlock,
  UNKNOWN_TRANSACTION,
  unknownTransaction,
  type CreationRead,
  type CreationReader,
} from './creation.ts'
import { compareRead, createCompareStore, endpointsOf, headOf, reviewKey, rpcsText, type Ask } from '../rpc/compare.ts'
import { explainProofError, explainSyncError } from './explain.ts'
import { errorText, type Gate, type Log } from './gate.ts'

// One JSON-RPC call to the chain, as an EIP-1193 provider answers it. In
// Helios mode the light client checks the answer with a proof.
export type ChainRead = (method: string, params: unknown[]) => Promise<unknown>

// How the RPCs of each review agree, for the page.
export const compareStore = createCompareStore((run) => setTimeout(run, 100))

// A second or third RPC has less time than the first, so a slow one
// does not hold the review.
const MORE_TIMEOUT = 6_000

const askFor =
  (chain: ChainConfig): Ask =>
  (endpoint, method, params) =>
    rpcRequest(
      { executionRpc: endpoint.url, headers: endpoint.headers },
      method,
      params,
      endpoint.url === chain.executionRpc ? RPC_TIMEOUT : MORE_TIMEOUT,
    )

// `block` is the block of the review that reads. With it, each read of
// a chain in RPC mode goes to each RPC of the chain, and the store keeps
// how the answers agree. Without it, only the first RPC answers.
export function chainReaderFor(chain: ChainConfig, block: number | null = null): ChainRead {
  const key = block === null ? null : reviewKey(chain.id, block)
  const read: ChainRead =
    chain.mode === 'rpc'
      ? key === null
        ? (method, params) => rpcRequest(chain, method, params)
        : compareRead(
            endpointsOf(chain),
            askFor(chain),
            (note) => compareStore.add(key, note),
            () => compareStore.leftOf(key),
          )
      : (method, params) =>
          invoke<unknown>('chain_request', { chainId: chain.id, method, params } satisfies ChainRequestArgs).catch(
            (error) => {
              throw new Error(explainProofError(errorText(error), chain))
            },
          )
  // The home page shows it when the endpoint refuses the reads.
  return (method, params) =>
    read(method, params).then(
      (answer) => {
        noteChainRead(chain.id, null)
        return answer
      },
      (error: unknown) => {
        noteChainRead(chain.id, errorText(error))
        throw error
      },
    )
}

export type Target = { address: Hex; block: number }

export type ChainCode = Target & {
  // '0x' if the address has no code.
  code: Hex
}

// The first sync after the app starts can be slow.
const SYNC_TIMEOUT = 120_000
const RPC_TIMEOUT = 15_000

export type Head = {
  // The block that each gate of the request reads from, so that all see
  // the same state.
  block: number
  // The finalized checkpoint that Helios synced from. Null in RPC mode.
  checkpoint: Hex | null
  // RPC mode: the RPCs that the review reads from, by host, and the ones
  // that it does not ask, each with the reason.
  rpcs?: string[]
  left?: { name: string; reason: string }[]
}

export function chainReady(chain: ChainConfig, log: Log): Promise<Head> {
  return chain.mode === 'helios' ? heliosReady(chain, log) : rpcReady(chain, log)
}

async function heliosReady(chain: ChainConfig, log: Log): Promise<Head> {
  log({ source: 'helios', text: `waiting for the light client · ${chain.name}` })
  const ready = heliosStarted(chain.id)
    .then(() => invoke<ChainReady>('chain_ready', { chainId: chain.id } satisfies ChainReadyArgs))
    .catch((error) => {
      throw new Error(explainSyncError(errorText(error), chain))
    })
  const { block, checkpoint } = await withTimeout(ready, SYNC_TIMEOUT, 'Helios did not sync in time')
  log({
    source: 'helios',
    text: `in sync · finalized checkpoint ${checkpoint ? short(checkpoint) : 'unknown'}`,
    ok: true,
    proof: true,
  })
  log({
    source: 'helios',
    text: `head is recent · block ${block.toLocaleString('en-US')} · under 60 s old`,
    ok: true,
    proof: true,
  })
  return { block, checkpoint: checkpoint ?? null }
}

// The review reads at a block that each of its RPCs has. An RPC of
// another chain, one with no answer and one far behind are left out.
async function rpcReady(chain: ChainConfig, log: Log): Promise<Head> {
  const endpoints = endpointsOf(chain)
  const names = endpoints.map((endpoint) => endpoint.name)
  log({
    source: 'rpc',
    text:
      names.length === 1
        ? `you are trusting ${names[0]} · its answers cannot be verified`
        : `comparing the answers of ${names.length} RPCs · ${names.join(' · ')} · no proof`,
    proof: false,
  })
  const { block, kept, left } = await headOf(endpoints, askFor(chain), chain.id)
  for (const out of left) log({ source: 'rpc', text: `${out.name} is left out · ${out.reason}`, proof: false })
  log({ source: 'rpc', text: `chain id ${chain.id} matches`, ok: true, proof: false })
  log({ source: 'rpc', text: `head · block ${block.toLocaleString('en-US')}`, proof: false })
  compareStore.setLeft(
    reviewKey(chain.id, block),
    left.map((out) => out.name),
  )
  return { block, checkpoint: null, rpcs: kept, left }
}

export function heliosGateFor(chain: ChainConfig, read: ChainRead): Gate<Target, ChainCode> {
  const helios = chain.mode === 'helios'
  return {
    source: chain.mode,
    async run(target, log) {
      const code = await read('eth_getCode', [target.address, `0x${target.block.toString(16)}`])
      if (typeof code !== 'string' || !/^0x[0-9a-fA-F]*$/.test(code)) throw new Error('eth_getCode gave no code')
      // Helios rejects code that does not match the account proof.
      const size = code === '0x' ? 'empty · not a contract' : `${(code.length - 2) / 2} bytes`
      const check = helios ? 'merkle proof verified' : 'no proof'
      log({
        source: chain.mode,
        text: `eth_getCode ${target.address} · ${size} · ${check}`,
        ok: helios ? true : undefined,
        proof: helios,
      })
      return { ...target, code: code as Hex }
    },
  }
}

// Reads the transaction that deployed a contract, and its receipt. In
// Helios mode both come from a block whose hash is checked through
// EIP-2935, so the block must be one of the newest 8191. An older block
// comes from the execution endpoint without proof: the creation compare
// says how the contract was deployed, not what runs at the address, and
// the runtime compare covers that with a proof.
export function creationReaderFor(chain: ChainConfig, read: ChainRead, log: Log): CreationReader {
  const helios = chain.mode === 'helios'
  const host = rpcsText(chain)
  const readBoth = async (transactionHash: Hex, verified: boolean) => {
    // Helios cannot check an old block, so its execution endpoint answers.
    const request = (method: string) =>
      verified || !helios ? read(method, [transactionHash]) : rpcRequest(chain, method, [transactionHash])
    const [tx, receipt] = await Promise.all([request('eth_getTransactionByHash'), request('eth_getTransactionReceipt')])
    return { tx, receipt }
  }
  return async (address, transactionHash): Promise<CreationRead> => {
    const name = `creation transaction ${short(transactionHash)}`
    const notRead = (error: unknown, retry: boolean, block: number | null = null): CreationRead => {
      const reason = errorText(error)
      log({ source: chain.mode, text: `${name} · not read · ${reason}` })
      return block === null ? { creation: null, reason, retry } : { creation: null, reason, retry, block }
    }
    let answers: { tx: unknown; receipt: unknown }
    let verified = helios
    let check = helios ? 'block hash and receipts root verified' : `from ${host} · no proof`
    try {
      try {
        answers = await readBoth(transactionHash, verified)
      } catch (error) {
        const old = helios ? oldBlock(errorText(error)) : null
        if (!old) throw error
        verified = false
        answers = await readBoth(transactionHash, verified)
        check = `${old} · from ${host} without proof`
      }
    } catch (error) {
      if (unknownTransaction(errorText(error))) return notRead(new Error(UNKNOWN_TRANSACTION), false)
      // The endpoint, or Helios, did not answer. The next request asks again.
      return notRead(error, true)
    }
    let creation
    try {
      creation = parseCreation(address, transactionHash, answers.tx, answers.receipt, verified)
    } catch (error) {
      return notRead(error, false, transactionBlock(answers.tx))
    }
    log({
      source: chain.mode,
      text: `${name} · block ${creation.blockNumber.toLocaleString('en-US')} · ${check}`,
      ok: verified ? true : undefined,
      proof: verified,
    })
    return { creation }
  }
}

let nextRpcId = 1

// One JSON-RPC call to the endpoint of a chain, with no proof. The answer
// must carry the id of the request.
export async function rpcRequest(
  chain: Pick<ChainConfig, 'executionRpc' | 'headers'>,
  method: string,
  params: unknown[],
  timeout = RPC_TIMEOUT,
): Promise<unknown> {
  const id = nextRpcId++
  const headers = Object.fromEntries((chain.headers ?? []).map((header) => [header.name, header.value]))
  const response = await fetch(chain.executionRpc, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    signal: AbortSignal.timeout(timeout),
  })
  if (!response.ok) throw new Error(`${method}: the endpoint answered HTTP ${response.status}`)
  const answer = (await response.json()) as { id?: unknown; result?: unknown; error?: { message?: unknown } } | null
  if (typeof answer !== 'object' || answer === null) throw new Error(`${method}: the endpoint gave no JSON object`)
  if (answer.id !== id) throw new Error(`${method}: the answer has another id than the request`)
  if (answer.error) throw new Error(`${method}: ${String(answer.error.message ?? 'error')}`)
  return answer.result
}

function short(hash: Hex): string {
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error(message)), ms))
  return Promise.race([promise, timeout])
}
