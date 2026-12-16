// The second gate: what Sourcify says about a contract, reproduced. The
// server gives the sources, the compiler settings and the creation
// transaction, all of it a claim. The gate recompiles the sources and
// compares the result with the code that the first gate read. This
// module takes `fetch` and the compiler as parameters, so the tests run
// it as it is.

import type { Hex } from '../messages.ts'
import type { CreationRead, CreationReader } from './creation.ts'
import { errorText, type Fetch, type Gate, type GateState, type Log } from './gate.ts'
import type { Solc } from './solc.ts'
import { verify, type Verified } from './verify.ts'

export const SOURCIFY_SERVER = 'https://sourcify.dev/server'

const TIMEOUT = 15_000

// Sourcify's own verdict. 'exact_match' includes the metadata hash.
export type MatchStatus = 'exact_match' | 'match' | null

// The standard JSON input of the compiler. Gate 2 gives it to solc as it
// is, so only the parts that this module reads are typed.
export type StdJsonInput = {
  language: string
  sources: Record<string, unknown>
  settings?: Record<string, unknown>
}

export type Deployment = {
  transactionHash: Hex
  blockNumber: number
  transactionIndex: number
  deployer: Hex
}

// What Sourcify says a proxy delegates to. A claim: the gate verifies
// the code at the address, not that the proxy uses it.
export type Implementation = { address: Hex; name: string | null }

export type Found = {
  runtimeMatch: MatchStatus
  creationMatch: MatchStatus
  language: string
  compilerVersion: string
  // The contract in the sources: its name, and the path of its file.
  name: string
  path: string
  stdJsonInput: StdJsonInput
  // Null if Sourcify does not know the creation transaction.
  deployment: Deployment | null
  // The kind of proxy, if Sourcify detected one.
  proxyType: string | null
  implementations: Implementation[]
  // When Sourcify verified the contract, in milliseconds since 1970.
  // Null if the answer has no date that reads.
  verifiedAt: number | null
  // The ABI that Sourcify gives. The page decodes with it only while the
  // check on this machine runs, and says so. Null if it does not read.
  abi: unknown[] | null
}

const FIELDS = [
  'stdJsonInput',
  'compilation.language',
  'compilation.compilerVersion',
  'compilation.fullyQualifiedName',
  'deployment',
  'proxyResolution',
  'abi',
].join(',')

export function lookupUrl(chainId: number, address: Hex): string {
  return `${SOURCIFY_SERVER}/v2/contract/${chainId}/${address}?fields=${FIELDS}`
}

// Why the gate failed, when the review has something to say about it.
// The cause of the error of the gate.
export type SourcifyFailure =
  // Sourcify has nothing for the address.
  | { kind: 'not verified' }
  // Sourcify claims a match, the recompile did not reproduce it.
  | { kind: 'not reproduced'; claim: Found }

export function failureOf(state: GateState<Verified>): SourcifyFailure | null {
  if (state.status !== 'failed') return null
  const cause = state.cause as { kind?: unknown; claim?: unknown } | undefined
  if (cause?.kind === 'not verified') return { kind: 'not verified' }
  if (cause?.kind === 'not reproduced' && cause.claim) return { kind: 'not reproduced', claim: cause.claim as Found }
  return null
}

// What Sourcify claims, from a passed gate or from a failure that kept it.
export function claimOf(state: GateState<Verified>): Found | null {
  if (state.status === 'passed') return state.value.claim
  const failure = failureOf(state)
  return failure?.kind === 'not reproduced' ? failure.claim : null
}

// Verifications by chain, address and code, so that a contract that is in
// many requests compiles once.
const verified = new Map<string, Promise<Verified>>()

// What Sourcify claims for an address. Null if it has nothing.
export type Claims = (address: Hex, log: Log) => Promise<Found | null>

// The answers of Sourcify to one run, one request for each address. The
// page shows an answer at once, and the gate compiles the same answer.
// The next run asks again, because an answer can change.
export function claimsFor(chainId: number, fetch: Fetch): Claims {
  const answers = new Map<Hex, Promise<Found | null>>()
  return (address, log) => {
    let answer = answers.get(address)
    if (!answer) {
      answer = lookup(chainId, address, fetch, log)
      answers.set(address, answer)
    }
    return answer
  }
}

export function sourcifyGateFor(
  chainId: number,
  claims: Claims,
  solc: Solc,
  readCreation: CreationReader,
): Gate<{ address: Hex; code: Hex }, Verified> {
  return {
    source: 'sourcify',
    async run({ address, code }, log) {
      const key = `${chainId}:${address}:${code}`
      let result = verified.get(key)
      if (result) {
        log({
          source: 'sourcify',
          text: `${address} · same code verified before in this session`,
          ok: true,
          proof: true,
        })
        return result
      }
      result = (async () => {
        const found = await claims(address, log)
        if (!found) {
          const cause: SourcifyFailure = { kind: 'not verified' }
          throw new Error('not verified on Sourcify · nothing to compile', { cause })
        }
        if (found.language !== 'Solidity')
          throw new Error(`${found.language} sources · only Solidity can be compiled here`)
        const read = await readCreationOf(address, found, readCreation)
        const value = await verify(chainId, address, code, found, read, solc, log)
        // A creation read that failed on the way is tried again next time.
        if (read.retry) verified.delete(key)
        return value
      })()
      verified.set(key, result)
      return result.catch((error: unknown) => {
        // The next request tries again.
        verified.delete(key)
        throw error
      })
    },
  }
}

// The creation transaction that Sourcify names, read from the chain. A
// read that fails does not fail the gate: the runtime code is what runs.
function readCreationOf(address: Hex, found: Found, readCreation: CreationReader): Promise<CreationRead> {
  if (!found.deployment) {
    return Promise.resolve({ creation: null, reason: 'Sourcify does not know the creation transaction', retry: false })
  }
  return readCreation(address, found.deployment.transactionHash)
}

// What Sourcify claims. Null if it has nothing for the address.
export async function lookup(chainId: number, address: Hex, fetch: Fetch, log: Log): Promise<Found | null> {
  log({ source: 'sourcify', text: `looking up ${address}` })
  let response: Response
  try {
    response = await fetch(lookupUrl(chainId, address), {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT),
    })
  } catch (error) {
    throw new Error(`Sourcify did not answer: ${errorText(error)}`)
  }
  if (response.status === 404) return null
  if (response.status === 429) throw new Error('Sourcify answered 429: too many requests, try again later')
  if (!response.ok) throw new Error(`Sourcify answered HTTP ${response.status}${await errorMessage(response)}`)
  const found = parseLookup(await response.json())
  logFound(found, log)
  return found
}

// Sourcify's error answers carry a message, for example "Chain 999999 not
// found". Empty if there is none.
async function errorMessage(response: Response): Promise<string> {
  try {
    const { message } = (await response.json()) as { message?: unknown }
    return typeof message === 'string' && message !== '' ? `: ${message}` : ''
  } catch {
    return ''
  }
}

function logFound(lookup: Found, log: Log) {
  const files = Object.keys(lookup.stdJsonInput.sources).length
  log({
    source: 'sourcify',
    text: `${lookup.name} · ${lookup.language} ${lookup.compilerVersion} · ${files} ${files === 1 ? 'file' : 'files'}`,
    proof: false,
  })
  log({
    source: 'sourcify',
    text: `claims runtime ${claimText(lookup.runtimeMatch)} · creation ${claimText(lookup.creationMatch)} · not trusted, reproduced next`,
    proof: false,
  })
  if (lookup.proxyType) {
    const targets = lookup.implementations.map((impl) => `${impl.address}${impl.name ? ` (${impl.name})` : ''}`)
    log({
      source: 'sourcify',
      text: `claims a ${lookup.proxyType} proxy · implementation ${targets.join(', ') || 'unknown'}`,
      proof: false,
    })
  }
}

// Sourcify's verdict, in words. The log and the review use the same.
export function claimText(status: MatchStatus): string {
  return status === null ? 'no match' : status.replace('_', ' ')
}

// The body of a 200 answer. The server is not trusted, so each field that
// the app reads is checked.
export function parseLookup(body: unknown): Found {
  const record = asRecord(body, 'the answer')
  const compilation = asRecord(record.compilation, 'compilation')
  const stdJsonInput = asRecord(record.stdJsonInput, 'stdJsonInput')
  const sources = asRecord(stdJsonInput.sources, 'stdJsonInput.sources')
  const settings = asRecord(stdJsonInput.settings ?? {}, 'stdJsonInput.settings')
  // "path/File.sol:Name"
  const qualified = asString(compilation.fullyQualifiedName, 'compilation.fullyQualifiedName')
  const colon = qualified.lastIndexOf(':')
  if (colon < 1 || colon === qualified.length - 1) throw unexpected('compilation.fullyQualifiedName')
  return {
    runtimeMatch: asMatch(record.runtimeMatch, 'runtimeMatch'),
    creationMatch: asMatch(record.creationMatch, 'creationMatch'),
    language: asString(compilation.language, 'compilation.language'),
    compilerVersion: asString(compilation.compilerVersion, 'compilation.compilerVersion'),
    name: qualified.slice(colon + 1),
    path: qualified.slice(0, colon),
    stdJsonInput: { language: asString(stdJsonInput.language, 'stdJsonInput.language'), sources, settings },
    deployment: record.deployment == null ? null : parseDeployment(record.deployment),
    ...parseProxy(record.proxyResolution),
    verifiedAt: parseDate(record.verifiedAt),
    // A hint for the time before the compiler gives the ABI.
    abi: Array.isArray(record.abi) ? record.abi : null,
  }
}

// The date is a hint, so a malformed one does not fail the lookup.
function parseDate(value: unknown): number | null {
  if (typeof value !== 'string' || value.length > 40) return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : time
}

// Absent or null when Sourcify did not look, or found no proxy. The
// field is a hint, so a malformed one does not fail the lookup: a bad
// entry is left out.
function parseProxy(value: unknown): Pick<Found, 'proxyType' | 'implementations'> {
  const none = { proxyType: null, implementations: [] }
  const record = value as Record<string, unknown> | null
  if (typeof record !== 'object' || record === null || record.isProxy !== true) return none
  const list = Array.isArray(record.implementations) ? record.implementations : []
  const implementations: Implementation[] = []
  for (const item of list) {
    const impl = item as Record<string, unknown> | null
    if (typeof impl !== 'object' || impl === null) continue
    if (typeof impl.address !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(impl.address)) continue
    implementations.push({
      address: impl.address.toLowerCase() as Hex,
      name: typeof impl.name === 'string' && impl.name !== '' ? impl.name : null,
    })
  }
  const proxyType = typeof record.proxyType === 'string' && record.proxyType !== '' ? record.proxyType : 'unknown'
  return { proxyType, implementations }
}

// Null: Sourcify knows no creation transaction. A contract that is in
// the first block of its chain has none, and each field is then null.
function parseDeployment(value: unknown): Deployment | null {
  const record = asRecord(value, 'deployment')
  if (record.transactionHash == null) return null
  return {
    transactionHash: asHex(record.transactionHash, 64, 'deployment.transactionHash'),
    blockNumber: asCount(record.blockNumber, 'deployment.blockNumber'),
    transactionIndex: asCount(record.transactionIndex, 'deployment.transactionIndex'),
    deployer: asHex(record.deployer, 40, 'deployment.deployer'),
  }
}

function unexpected(field: string): Error {
  return new Error(`Sourcify answered with an unexpected ${field}`)
}

function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw unexpected(field)
  return value as Record<string, unknown>
}

function asString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value === '') throw unexpected(field)
  return value
}

function asMatch(value: unknown, field: string): MatchStatus {
  if (value !== 'exact_match' && value !== 'match' && value !== null) throw unexpected(field)
  return value
}

function asHex(value: unknown, digits: number, field: string): Hex {
  if (typeof value !== 'string' || !new RegExp(`^0x[0-9a-fA-F]{${digits}}$`).test(value)) throw unexpected(field)
  return value as Hex
}

// The API gives block numbers and indexes as decimal strings.
function asCount(value: unknown, field: string): number {
  if (typeof value !== 'string' || !/^[0-9]+$/.test(value)) throw unexpected(field)
  const count = Number(value)
  if (!Number.isSafeInteger(count)) throw unexpected(field)
  return count
}

export function describeCompiler(claim: Found): string {
  const settings = claim.stdJsonInput.settings as {
    optimizer?: { enabled?: unknown; runs?: unknown }
    evmVersion?: unknown
  }
  const parts = [`solc ${claim.compilerVersion}`]
  const optimizer = settings?.optimizer
  if (optimizer?.enabled === true)
    parts.push(`optimizer ${typeof optimizer.runs === 'number' ? `${optimizer.runs} runs` : 'on'}`)
  else parts.push('optimizer off')
  if (typeof settings?.evmVersion === 'string') parts.push(settings.evmVersion)
  return parts.join(' · ')
}
