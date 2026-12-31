// What Etherscan claims about a contract for the profile, with the key of
// the user only: the creation transaction, and the first transactions.
// Both are fallbacks for an answer that Blockscout did not give. Each
// answer is a claim of the explorer, not checked here. This module takes
// `fetch` as a parameter, so the tests run it as it is.

import { readCapped, type Fetch } from '../gates/gate.ts'
import type { Hex } from '../messages.ts'
import { FEW_TRANSACTIONS, type TransactionPage } from './blockscout.ts'
import { ETHERSCAN_API, etherscanError, fetchJson, record, type Lookup } from './explorers.ts'

export type EtherscanCreation = {
  deployer: Hex
  transactionHash: Hex
  block: number | null
  // Milliseconds since 1970.
  time: number | null
}

const asAddress = (value: unknown): Hex | null =>
  typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value) ? (value.toLowerCase() as Hex) : null

const asHash = (value: unknown): Hex | null =>
  typeof value === 'string' && /^0x[0-9a-fA-F]{64}$/.test(value) ? (value.toLowerCase() as Hex) : null

function asCount(value: unknown): number | null {
  if (typeof value !== 'string' || !/^[0-9]{1,15}$/.test(value)) return null
  return Number(value)
}

export function etherscanQuery(chainId: number, params: Record<string, string>, key: string): string {
  return `${ETHERSCAN_API}?${new URLSearchParams({ chainid: String(chainId), ...params, apikey: key })}`
}

export const creationUrl = (chainId: number, address: Hex, key: string) =>
  etherscanQuery(chainId, { module: 'contract', action: 'getcontractcreation', contractaddresses: address }, key)

export const txlistUrl = (chainId: number, address: Hex, key: string) =>
  etherscanQuery(
    chainId,
    {
      module: 'account',
      action: 'txlist',
      address,
      startblock: '0',
      page: '1',
      offset: String(FEW_TRANSACTIONS),
      sort: 'asc',
    },
    key,
  )

// The rows of an answer. Null when Etherscan says that it has no data.
// Throws the reason for an error.
function rowsOf(body: unknown): unknown[] | null {
  const answer = record(body)
  if (!answer) throw new Error('an answer that does not read')
  const { result, message } = answer
  if (answer.status === '0' && typeof message === 'string' && /no (data|transactions|records) found/i.test(message)) {
    return null
  }
  if (typeof result === 'string') {
    const status = etherscanError(result)
    throw Object.assign(new Error(status.kind === 'unknown' ? status.reason : result), {
      limited: status.kind === 'unknown' && status.limited === true,
    })
  }
  if (answer.status !== '1' || !Array.isArray(result)) throw new Error('an answer that does not read')
  return result
}

export function parseCreation(body: unknown): EtherscanCreation | null {
  const rows = rowsOf(body)
  if (rows === null || rows.length === 0) return null
  const row = record(rows[0])
  const deployer = asAddress(row?.contractCreator)
  const transactionHash = asHash(row?.txHash)
  if (!deployer || !transactionHash) throw new Error('a creation that does not read')
  const time = asCount(row?.timestamp)
  return { deployer, transactionHash, block: asCount(row?.blockNumber), time: time === null ? null : time * 1000 }
}

// The oldest transactions, up to FEW_TRANSACTIONS. A full page means
// that there may be more.
export function parseTransactions(body: unknown): TransactionPage {
  const rows = rowsOf(body)
  if (rows === null || rows.length === 0) return { first: null, seen: 0, more: false }
  const row = record(rows[0])
  const hash = asHash(row?.hash)
  const time = asCount(row?.timeStamp)
  if (!hash || time === null) throw new Error('a transaction that does not read')
  const first = { hash, block: asCount(row?.blockNumber), time: time * 1000 }
  return { first, seen: rows.length, more: rows.length >= FEW_TRANSACTIONS }
}

async function ask<T>(url: string, fetch: Fetch, parse: (body: unknown) => T): Promise<Lookup<T>> {
  const answer = await fetchJson(url, fetch)
  if (!answer.ok) return answer
  if (answer.status !== 200) return { ok: false, reason: `HTTP ${answer.status}` }
  if (answer.body === undefined) return { ok: false, reason: 'an answer that is not JSON' }
  try {
    return { ok: true, value: parse(answer.body) }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return (error as { limited?: unknown }).limited === true
      ? { ok: false, reason, limited: true }
      : { ok: false, reason }
  }
}

// Without a key, no request goes out.
export function creation(
  chainId: number,
  address: Hex,
  key: string,
  fetch: Fetch,
): Promise<Lookup<EtherscanCreation | null>> {
  if (key.trim() === '') return Promise.resolve({ ok: false, reason: 'no API key · not asked' })
  return ask(creationUrl(chainId, address, key.trim()), fetch, parseCreation)
}

export function transactions(
  chainId: number,
  address: Hex,
  key: string,
  fetch: Fetch,
): Promise<Lookup<TransactionPage>> {
  if (key.trim() === '') return Promise.resolve({ ok: false, reason: 'no API key · not asked' })
  return ask(txlistUrl(chainId, address, key.trim()), fetch, parseTransactions)
}

// How many rows one request of the count asks for. Etherscan gives at
// most 10,000 rows for one query, and one answer must stay under the cap.
export const WINDOW_ROWS = 1000
// The count stops after this many requests: the account then has too
// many transactions to read.
export const MAX_WINDOWS = 400
const WINDOW_BYTES = 16 * 1024 * 1024

export const windowUrl = (chainId: number, address: Hex, start: number, end: number, key: string) =>
  etherscanQuery(
    chainId,
    {
      module: 'account',
      action: 'txlist',
      address,
      startblock: String(start),
      endblock: String(end),
      page: '1',
      offset: String(WINDOW_ROWS),
      sort: 'asc',
    },
    key,
  )

export type SentRow = { block: number; from: Hex; to: Hex | null }

// The rows of one window. Throws the reason for an error.
export function parseWindow(body: unknown): SentRow[] {
  const rows = rowsOf(body) ?? []
  return rows.map((item) => {
    const row = record(item)
    const block = asCount(row?.blockNumber)
    const from = asAddress(row?.from)
    if (block === null || !from) throw new Error('a transaction that does not read')
    // A transaction that creates a contract has an empty `to`.
    return { block, from, to: asAddress(row?.to) }
  })
}

// One window of the history of an account, oldest first.
export type WindowReader = (start: number, end: number) => Promise<SentRow[]>

// How many transactions `from` sent to `to` up to the block `end`.
// The list of Etherscan is cut at WINDOW_ROWS, so the count reads the
// history in windows of blocks. Null if the account has too many
// transactions to read. Rejects with the reason if a window fails.
export async function countSent(from: Hex, to: Hex, end: number, read: WindowReader): Promise<number | null> {
  const [sender, target] = [from.toLowerCase(), to.toLowerCase()]
  let start = 0
  let hits = 0
  for (let page = 0; page < MAX_WINDOWS; page++) {
    const rows = await read(start, end)
    const full = rows.length >= WINDOW_ROWS
    const last = rows.length > 0 ? rows[rows.length - 1].block : 0
    // The last block of a full window can be cut. The next window reads
    // it again.
    const counted = full ? rows.filter((row) => row.block < last) : rows
    hits += counted.filter((row) => row.from.toLowerCase() === sender && row.to?.toLowerCase() === target).length
    if (!full) return hits
    // One block with more rows than a window: the count cannot go on.
    if (last === start) return null
    start = last
  }
  return null
}

const RETRIES = 4

// Reads the windows from Etherscan. A refusal for the rate limit is
// tried again after a short wait.
export function windowReader(
  chainId: number,
  address: Hex,
  key: string,
  fetch: Fetch,
  wait: (ms: number) => Promise<void>,
): WindowReader {
  return async (start, end) => {
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(windowUrl(chainId, address, start, end, key), {
        signal: AbortSignal.timeout(30_000),
      })
      if (response.status !== 200 && response.status !== 429) throw new Error(`HTTP ${response.status}`)
      try {
        if (response.status === 429) throw Object.assign(new Error('rate limited'), { limited: true })
        return parseWindow(JSON.parse(await readCapped(response, WINDOW_BYTES, 'the answer')))
      } catch (error) {
        if ((error as { limited?: unknown }).limited !== true || attempt >= RETRIES) throw error
        await wait(1000 * (attempt + 1))
      }
    }
  }
}
