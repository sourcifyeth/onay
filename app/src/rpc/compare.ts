// The comparison of the answers of two or three RPCs of one chain. An RPC
// gives no proof, so one RPC can give a wrong answer and the app cannot
// see it. If two RPCs give the same answer, that is still no proof, but a
// wrong answer of one of them shows. This module has no browser or Tauri
// calls, so the tests run it.

import type { ChainConfig } from '../chainList.ts'
import { hideUrls, hostOf } from '../url.ts'

export type Endpoint = {
  // The host, as the page names the RPC.
  name: string
  url: string
  headers?: { name: string; value: string }[]
}

// The RPCs of a chain in RPC mode, the one that the app uses first.
export function endpointsOf(chain: Pick<ChainConfig, 'executionRpc' | 'headers' | 'more'>): Endpoint[] {
  const first = { url: chain.executionRpc, headers: chain.headers }
  return [first, ...(chain.more ?? [])].map((endpoint) => ({ ...endpoint, name: hostOf(endpoint.url) }))
}

// The RPCs of a chain in a few words: the host of the one RPC, or how
// many they are.
export function rpcsText(chain: Pick<ChainConfig, 'executionRpc' | 'more'>): string {
  const more = chain.more?.length ?? 0
  return more === 0 ? hostOf(chain.executionRpc) : `${more + 1} RPCs`
}

// One JSON-RPC call to one endpoint. It rejects when the endpoint gives
// no result.
export type Ask = (endpoint: Endpoint, method: string, params: unknown[]) => Promise<unknown>

// How many RPCs the app compares at most.
export const MAX_COMPARED = 3

// What one read gave:
// - 'agree': each RPC answered, and the answers are the same.
// - 'fewer': an RPC gave no answer. The ones that answered agree.
// - 'majority': one RPC gave another answer than two others.
// - 'split': no two RPCs gave the same answer.
export type Outcome = 'agree' | 'fewer' | 'majority' | 'split'

export type Note = {
  method: string
  outcome: Outcome
  // The RPCs that the read asked, by name.
  asked: string[]
  // The ones that gave no answer.
  silent: string[]
  // The error of each one that the read asked and that gave no answer.
  // No text has a URL in full: a URL can hold a key.
  errors: Record<string, string>
  // The ones whose answer the page does not use.
  differs: string[]
  // How many RPCs gave the answer that the page uses.
  same: number
}

type Settled =
  | { ok: true; value: unknown; note: Note }
  // No RPC gave a result. `error` is what the first one said.
  | { ok: false; error: unknown; note: Note }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// A quantity with no leading zeros, in lower case: "0x0a" and "0xA" are
// the same number.
const quantity = (value: unknown): unknown =>
  typeof value === 'string' && /^0x[0-9a-fA-F]*$/.test(value)
    ? `0x${value.slice(2).replace(/^0+/, '').toLowerCase() || '0'}`
    : value

const lower = (value: unknown): unknown => (typeof value === 'string' ? value.toLowerCase() : value)

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

// The fields of a block header that each client gives in the same way.
const HEADER_HASHES = ['hash', 'parentHash', 'stateRoot', 'receiptsRoot', 'transactionsRoot', 'miner', 'mixHash']
const HEADER_NUMBERS = ['number', 'timestamp', 'gasLimit', 'gasUsed', 'baseFeePerGas', 'difficulty']

function fields(record: Record<string, unknown>, hashes: string[], numbers: string[]): unknown[] {
  return [
    ...hashes.map((name) => lower(record[name]) ?? null),
    ...numbers.map((name) => quantity(record[name]) ?? null),
  ]
}

// The part of an answer that must be the same at each RPC, as text.
// Clients add fields of their own to a block, a receipt or a proof, so
// the comparison takes the fields that the app reads, and not the whole
// answer. The nodes of a proof are left out: the app in RPC mode does not
// check them.
export function comparable(method: string, result: unknown): string {
  const body = ((): unknown => {
    switch (method) {
      case 'eth_chainId':
      case 'eth_getStorageAt':
      case 'eth_getBalance':
      case 'eth_getTransactionCount':
        return quantity(result)
      case 'eth_getCode':
      case 'eth_call':
        return lower(result)
      case 'eth_getProof':
        if (!isRecord(result)) return result
        return [
          quantity(result.balance),
          quantity(result.nonce),
          lower(result.codeHash) ?? null,
          lower(result.storageHash),
          list(result.storageProof).map((slot) => (isRecord(slot) ? [quantity(slot.key), quantity(slot.value)] : slot)),
        ]
      case 'eth_getBlockByNumber':
      case 'eth_getBlockByHash':
        if (!isRecord(result)) return result
        return [
          fields(result, HEADER_HASHES, HEADER_NUMBERS),
          list(result.transactions).map((item) => lower(isRecord(item) ? item.hash : item)),
        ]
      case 'eth_getTransactionByHash':
        if (!isRecord(result)) return result
        return fields(result, ['hash', 'blockHash', 'from', 'to', 'input'], ['blockNumber', 'value', 'nonce'])
      case 'eth_getTransactionReceipt':
        if (!isRecord(result)) return result
        return [
          fields(result, ['transactionHash', 'blockHash', 'from', 'to', 'contractAddress'], ['blockNumber', 'status']),
          list(result.logs).map((log) =>
            isRecord(log) ? [lower(log.address), list(log.topics).map(lower), lower(log.data)] : log,
          ),
        ]
      default:
        return result
    }
  })()
  return JSON.stringify(body) ?? 'undefined'
}

// A call that the chain refused is an answer too: each honest RPC gives
// the same refusal.
const isRevert = (error: unknown) => /revert/i.test(error instanceof Error ? error.message : String(error))

// The answer that the page uses, and how the RPCs agree on it. The first
// RPC is the first choice of the user, so it wins when no two agree.
export function settle(method: string, asked: string[], answers: PromiseSettledResult<unknown>[]): Settled {
  const groups = new Map<string, number[]>()
  const silent: string[] = []
  const errors: Record<string, string> = {}
  answers.forEach((answer, index) => {
    if (answer.status === 'rejected' && !isRevert(answer.reason)) {
      silent.push(asked[index])
      errors[asked[index]] = hideUrls(answer.reason instanceof Error ? answer.reason.message : String(answer.reason))
      return
    }
    const key = answer.status === 'fulfilled' ? `result:${comparable(method, answer.value)}` : 'revert'
    groups.set(key, [...(groups.get(key) ?? []), index])
  })
  const note = (outcome: Outcome, differs: string[] = [], same = 0): Note => ({
    method,
    outcome,
    asked,
    silent,
    errors,
    differs,
    same,
  })
  const firstError = answers.find((answer) => answer.status === 'rejected')?.reason
  if (groups.size === 0) return { ok: false, error: firstError, note: note('fewer') }
  // The largest group. Of two groups of one size, the one with the first RPC of the list.
  const [used] = [...groups.values()].sort((a, b) => b.length - a.length || a[0] - b[0])
  const differs = [...groups.values()].filter((group) => group !== used).flatMap((group) => group.map((i) => asked[i]))
  const outcome: Outcome =
    groups.size === 1 ? (silent.length > 0 ? 'fewer' : 'agree') : used.length >= 2 ? 'majority' : 'split'
  const answer = answers[used[0]]
  return answer.status === 'fulfilled'
    ? { ok: true, value: answer.value, note: note(outcome, differs, used.length) }
    : { ok: false, error: answer.reason, note: note(outcome, differs, used.length) }
}

// A read whose answer changes from one moment to the next. Two honest
// RPCs can differ on it, so only the first RPC is asked.
const MOVING = new Set([
  'eth_blockNumber',
  'eth_gasPrice',
  'eth_maxPriorityFeePerGas',
  'eth_feeHistory',
  'eth_estimateGas',
])

const moves = (method: string, params: unknown[]) =>
  MOVING.has(method) || params.some((param) => param === 'latest' || param === 'pending')

// An RPC that gave no answer this many times in a row is not asked again
// by this reader, so a dead RPC does not slow each read.
export const MAX_MISSES = 2

// One read that goes to each endpoint. `left` names the endpoints that
// the head check left out. `note` gets the outcome of each compared read.
export function compareRead(
  endpoints: Endpoint[],
  ask: Ask,
  note: (note: Note) => void,
  left: () => ReadonlySet<string> = () => new Set(),
): (method: string, params: unknown[]) => Promise<unknown> {
  const misses = new Map<string, number>()
  return async (method, params) => {
    const out = left()
    const live = endpoints.filter(
      (endpoint) => !out.has(endpoint.name) && (misses.get(endpoint.name) ?? 0) < MAX_MISSES,
    )
    const asked = live.length > 0 ? live : endpoints.slice(0, 1)
    if (moves(method, params)) return ask(asked[0], method, params)
    const answers = await Promise.allSettled(asked.map((endpoint) => ask(endpoint, method, params)))
    answers.forEach((answer, index) => {
      const missed = answer.status === 'rejected' && !isRevert(answer.reason)
      misses.set(asked[index].name, missed ? (misses.get(asked[index].name) ?? 0) + 1 : 0)
    })
    const settled = settle(
      method,
      asked.map((endpoint) => endpoint.name),
      answers,
    )
    // An endpoint that is not asked any more gave no answer to this read.
    const gone = endpoints.filter((endpoint) => !asked.includes(endpoint)).map((endpoint) => endpoint.name)
    const outcome = settled.note.outcome === 'agree' && gone.length > 0 ? 'fewer' : settled.note.outcome
    if (endpoints.length > 1) note({ ...settled.note, outcome, silent: [...settled.note.silent, ...gone] })
    if (!settled.ok) throw settled.error
    return settled.value
  }
}

// An RPC that is this many blocks behind the newest head is left out:
// the review would read an old block for it.
export const MAX_LAG = 64

export type HeadCheck = {
  // The block that each RPC of `kept` has.
  block: number
  kept: string[]
  left: { name: string; reason: string }[]
}

const numberOf = (value: unknown): number | null =>
  typeof value === 'string' && /^0x[0-9a-fA-F]+$/.test(value) ? Number(BigInt(value)) : null

// The block of the review: the newest block that each kept RPC has. An
// RPC of another chain, one with no answer, and one far behind are left
// out. It rejects when no RPC is left.
export async function headOf(endpoints: Endpoint[], ask: Ask, chainId: number): Promise<HeadCheck> {
  const reads = await Promise.all(
    endpoints.map(async (endpoint) => {
      try {
        const served = numberOf(await ask(endpoint, 'eth_chainId', []))
        if (served !== chainId)
          return { name: endpoint.name, reason: `the endpoint serves chain ${served}, not chain ${chainId}` }
        const head = numberOf(await ask(endpoint, 'eth_blockNumber', []))
        if (head === null) return { name: endpoint.name, reason: 'eth_blockNumber gave no block number' }
        return { name: endpoint.name, head }
      } catch (error) {
        return { name: endpoint.name, reason: error instanceof Error ? error.message : String(error) }
      }
    }),
  )
  const heads = reads.filter((read): read is { name: string; head: number } => 'head' in read)
  const left = reads.filter((read): read is { name: string; reason: string } => 'reason' in read)
  if (heads.length === 0) throw new Error(left[0]?.reason ?? 'the chain has no RPC')
  const newest = Math.max(...heads.map((read) => read.head))
  const near = heads.filter((read) => newest - read.head <= MAX_LAG)
  for (const read of heads) {
    if (!near.includes(read))
      left.push({ name: read.name, reason: `the endpoint is ${newest - read.head} blocks behind` })
  }
  return { block: Math.min(...near.map((read) => read.head)), kept: near.map((read) => read.name), left }
}

// The outcomes of the compared reads of one review, as one state.
export type Tally = {
  // The worst outcome. Null: no compared read yet.
  outcome: Outcome | null
  reads: number
  // For each RPC: the reads with no answer, and the reads with another
  // answer than the page uses.
  silent: Record<string, number>
  differs: Record<string, number>
  // For each RPC: its last error.
  errors: Record<string, string>
  // The reads whose answer only one RPC gave.
  alone: number
  // The methods of the reads that did not agree, each one time.
  methods: string[]
}

export const NO_READS: Tally = { outcome: null, reads: 0, silent: {}, differs: {}, errors: {}, alone: 0, methods: [] }

const RANK: Record<Outcome, number> = { agree: 0, fewer: 1, majority: 2, split: 3 }

const plusOne = (counts: Record<string, number>, names: string[]): Record<string, number> =>
  names.reduce((sum, name) => ({ ...sum, [name]: (sum[name] ?? 0) + 1 }), counts)

// The tally with one more read.
export function tallyWith(tally: Tally, note: Note): Tally {
  const apart = note.outcome === 'majority' || note.outcome === 'split'
  return {
    outcome: tally.outcome === null || RANK[note.outcome] > RANK[tally.outcome] ? note.outcome : tally.outcome,
    reads: tally.reads + 1,
    silent: plusOne(tally.silent, note.silent),
    differs: plusOne(tally.differs, note.differs),
    errors: { ...tally.errors, ...note.errors },
    alone: tally.alone + (note.same === 1 ? 1 : 0),
    methods: apart && !tally.methods.includes(note.method) ? [...tally.methods, note.method] : tally.methods,
  }
}

// The name of one review in the store. Each read of a review is for one
// chain, and the review reads at one block.
export const reviewKey = (chainId: number, block: number) => `${chainId}:${block}`

// The reviews that the store keeps.
export const MAX_REVIEWS = 100

export type CompareStore = {
  subscribe(listener: () => void): () => void
  // The tally of each review, by `reviewKey`.
  getSnapshot(): Readonly<Record<string, Tally>>
  add(key: string, note: Note): void
  // The RPCs that the head check of a review left out.
  setLeft(key: string, names: string[]): void
  leftOf(key: string): ReadonlySet<string>
}

// The tallies of the compared reads, for the page. A simulation makes
// many reads in a short time, so the listeners hear of them one time for
// each `later` call, not one time for each read.
export function createCompareStore(later: (run: () => void) => void): CompareStore {
  const listeners = new Set<() => void>()
  const left = new Map<string, ReadonlySet<string>>()
  let tallies: Record<string, Tally> = {}
  let waiting = false
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => tallies,
    add(key, note) {
      tallies = { ...tallies, [key]: tallyWith(tallies[key] ?? NO_READS, note) }
      const keys = Object.keys(tallies)
      if (keys.length > MAX_REVIEWS) {
        const { [keys[0]]: _oldest, ...kept } = tallies
        tallies = kept
        left.delete(keys[0])
      }
      if (waiting) return
      waiting = true
      later(() => {
        waiting = false
        for (const listener of listeners) listener()
      })
    },
    setLeft(key, names) {
      left.set(key, new Set(names))
    },
    leftOf: (key) => left.get(key) ?? new Set(),
  }
}
