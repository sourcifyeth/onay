// What the "Contract" section and its panels show about the contract of
// a request: the state of its source code, its proxy, the lists that
// know it, and the answers of the security providers. Built from the
// stores of the review. This module has no browser or Tauri calls, so
// the tests run it as it is.

import { BOOK_NAME } from '../context/book.ts'
import { sourcifyLink } from '../context/explorers.ts'
import { ERC7730_NAME, type Hit } from '../context/lists.ts'
import { flagMeaning } from '../context/goplus.ts'
import type { AccountProfile, Fact, GoPlusFact, Profile } from '../context/profile.ts'
import type { Context, ExplorerRow } from '../context/run.ts'
import { EXPLORER_NAMES } from '../context/explorers.ts'
import { claimedBy, type Contract } from '../gates/contracts.ts'
import type { Simulation } from '../gates/simulation.ts'
import { claimText, failureOf, type Found } from '../gates/sourcify.ts'
import type { TimedLine, Verification } from '../gates/verification.ts'
import type { Hex } from '../messages.ts'
import { implementationsOf } from '../simulationCard.ts'
import { checksum, coinText, dayText } from './words.ts'
import type { Coin } from '../rpc/catalog.ts'

// 'local': this machine compiled the source code, and the result is the
// code on the chain. 'compiling': that check runs. 'remote': a remote
// source says verified, and this machine did not check it. 'differs':
// Sourcify has source code, and this machine did not get the code on the
// chain from it. 'none': no source says verified.
export type SourceState = 'local' | 'compiling' | 'remote' | 'differs' | 'none'

export type RemoteView = {
  name: string
  state: 'verified' | 'not verified' | 'unknown' | 'running'
  // More about the answer: the kind of match, or why it is unknown.
  what: string | null
  // Null for a site that the app does not open.
  url: string | null
}

export type ImplementationView = { address: string; name: string | null; used: boolean }

// Why a provider warns: the flag in words, what the provider means with
// it, and the field of its answer.
export type ProviderReason = { text: string; meaning: string; field: string }

export type ProviderView = {
  name: string
  answer: string
  state: 'unknown' | 'good' | 'bad' | 'running'
  // Empty unless the state is 'bad'.
  reasons: ProviderReason[]
  // Who the provider names as the source of a warning.
  sources: string[]
  // True: the plan of the Blockscout key does not have the chain, so the
  // public Blockscout answered.
  open?: boolean
}

// 'remote': this machine has no source code for the contract, and the
// remote sources in `by` say that they have one.
export type OtherView = {
  name: string
  address: string
  state: 'verified' | 'remote' | 'unverified' | 'pending'
  by: string[]
}

export type TargetView = {
  address: string
  name: string | null
  source: SourceState
  // Why the check on this machine failed, for 'differs'.
  sourceReason: string | null
  remote: RemoteView[]
  proxy: { type: string | null; implementations: ImplementationView[] } | null
  // The rows of the compilation: contract, language, compiler, settings.
  facts: [string, string][]
  others: OtherView[]
}

function remoteOf(row: ExplorerRow): RemoteView {
  const name = EXPLORER_NAMES[row.explorer]
  if (row.state.status === 'running') return { name, state: 'running', what: null, url: row.link }
  const { result } = row.state
  switch (result.kind) {
    case 'verified':
      return { name, state: 'verified', what: result.partial ? 'partial match' : null, url: row.link }
    case 'not verified':
      return { name, state: 'not verified', what: null, url: row.link }
    case 'no key':
      return { name, state: 'unknown', what: 'not asked, no API key in the settings', url: row.link }
    case 'unknown':
      return { name, state: 'unknown', what: result.reason, url: row.link }
  }
}

function sourcifyRemote(contract: Contract, chainId: number): RemoteView {
  const url = sourcifyLink(chainId, checksum(contract.address) as Hex)
  const claim = claimedBy(contract)
  if (claim) {
    const match = claimText(claim.runtimeMatch ?? claim.creationMatch)
    const since = claim.verifiedAt === null ? '' : `, since ${dayText(claim.verifiedAt)}`
    return { name: 'Sourcify', state: 'verified', what: `${match}${since}`, url }
  }
  const { status } = contract.sourcify
  if (status === 'waiting' || status === 'running') {
    // Sourcify answered already that it has nothing.
    if (contract.claim === null) return { name: 'Sourcify', state: 'not verified', what: null, url }
    return { name: 'Sourcify', state: 'running', what: null, url }
  }
  if (failureOf(contract.sourcify)?.kind === 'not verified') {
    return { name: 'Sourcify', state: 'not verified', what: null, url }
  }
  const reason = status === 'failed' ? contract.sourcify.reason : status === 'skipped' ? contract.sourcify.reason : null
  return { name: 'Sourcify', state: 'unknown', what: reason, url }
}

function sourceStateOf(contract: Contract, remote: RemoteView[]): SourceState {
  const { status } = contract.sourcify
  if (status === 'passed') return 'local'
  // Sourcify has nothing, so this machine has nothing to compile.
  const nothing = contract.claim === null
  if ((status === 'waiting' || status === 'running') && !nothing) return 'compiling'
  if (failureOf(contract.sourcify)?.kind === 'not reproduced') return 'differs'
  return remote.some((place) => place.state === 'verified') ? 'remote' : 'none'
}

function factsOf(claim: Found): [string, string][] {
  const settings = claim.stdJsonInput.settings as
    | { optimizer?: { enabled?: unknown; runs?: unknown }; evmVersion?: unknown }
    | undefined
  const optimizer = settings?.optimizer
  const compiler = claim.language === 'Vyper' ? 'vyper' : 'solc'
  return [
    ['Contract', `${claim.path}:${claim.name}`],
    ['Language', claim.language],
    ['Compiler', `${compiler} ${claim.compilerVersion}`],
    [
      'Optimizer',
      optimizer?.enabled === true ? `on${typeof optimizer.runs === 'number' ? `, ${optimizer.runs} runs` : ''}` : 'off',
    ],
    ['EVM version', typeof settings?.evmVersion === 'string' ? settings.evmVersion : 'default'],
  ]
}

// The name in the source code of a contract: the one that this machine
// verified, or the one that Sourcify claims while the check runs.
const verifiedName = (address: Hex, contracts: Contract[]) => {
  const contract = contracts.find((item) => item.address === address)
  if (!contract || contract.sourcify.status === 'failed' || contract.sourcify.status === 'skipped') return null
  return claimedBy(contract)?.name ?? null
}

// The contracts whose code a proxy can run: the ones that Sourcify
// names, and the ones that ran on its storage in the simulation. `used`
// marks the second kind, which this machine saw. If Sourcify does not
// know the contract, the ones that Blockscout names.
function proxyOf(
  contract: Contract,
  claim: Found | null,
  simulation: Simulation | null,
  contracts: Contract[],
  you: Hex,
  profile: Profile | undefined,
): TargetView['proxy'] {
  const ran = simulation ? implementationsOf(contract.address, simulation, contracts, you) : []
  const remote = profile?.implementations.state === 'known' ? profile.implementations.value : []
  const claimed = claim ? claim.implementations : remote
  const implementations: ImplementationView[] = claimed.map((item) => ({
    address: checksum(item.address),
    name: item.name ?? verifiedName(item.address, contracts),
    used: ran.some((code) => code.address === item.address),
  }))
  for (const code of ran) {
    if (claimed.some((item) => item.address === code.address)) continue
    implementations.push({ address: checksum(code.address), name: code.name, used: true })
  }
  if (implementations.length === 0) return null
  return { type: claim?.proxyType ?? null, implementations }
}

// The compilation as a remote source claims it, for a contract that
// Sourcify does not know.
function remoteFacts(rows: ExplorerRow[]): [string, string][] {
  for (const row of rows) {
    if (row.state.status !== 'done' || row.state.result.kind !== 'verified') continue
    const { name, compiler } = row.state.result
    const facts: [string, string][] = []
    if (name) facts.push(['Contract', name])
    if (compiler) facts.push(['Compiler', compiler])
    if (facts.length > 0) return facts
  }
  return []
}

// The explorers that say that they have the source code of a contract.
const verifiedBy = (rows: ExplorerRow[]): string[] =>
  [...rows]
    .sort((a, b) => a.explorer.localeCompare(b.explorer))
    .filter((row) => row.state.status === 'done' && row.state.result.kind === 'verified')
    .map((row) => EXPLORER_NAMES[row.explorer])

// The name that a remote source claims for a contract: an explorer that
// has its source code, else the label of Blockscout.
export function remoteNameOf(context: Context | null, address: Hex): string | null {
  for (const row of context?.explorers[address] ?? []) {
    if (row.state.status === 'done' && row.state.result.kind === 'verified' && row.state.result.name) {
      return row.state.result.name
    }
  }
  const profile = context?.profiles[address]
  return profile?.name.state === 'known' ? profile.name.value : null
}

// The log of the check of one contract, as text: the read of its code,
// the answer of Sourcify, the compiler, and the comparison. The read of
// the code and the question to Sourcify run at the same time, so the
// read of the code stands first for an order that does not change.
export function checkLines(lines: TimedLine[], address: Hex): string[] {
  const own = lines.filter((line) => line.address === address)
  const isRead = (line: TimedLine) => line.text.startsWith('eth_getCode ')
  return [...own.filter(isRead), ...own.filter((line) => !isRead(line))].map((line) => `${line.source} · ${line.text}`)
}

// Whose claim the name in the source code is, for the card of the
// address. Null: no source has the source code, so the name is not from
// source code.
export function sourceNote(target: Pick<TargetView, 'source' | 'remote'>): string | null {
  const places = target.remote.filter((place) => place.state === 'verified').map((place) => place.name)
  switch (target.source) {
    case 'local':
      return 'Verified on this machine.'
    case 'compiling':
      return 'A claim of Sourcify. This machine is compiling the source code.'
    case 'differs':
      return 'A claim of Sourcify. The check on this machine failed.'
    case 'remote':
      return `A claim of ${places.join(' and ')}. Not checked on this machine.`
    case 'none':
      return null
  }
}

// The name of a contract for the page: the name of the source code that
// this machine verified, else the name that a remote source claims.
const nameOf = (contract: Contract, context: Context | null) =>
  claimedBy(contract)?.name ?? remoteNameOf(context, contract.address)

export function targetOf(
  contract: Contract,
  verification: Verification,
  context: Context | null,
  you: Hex,
): TargetView {
  const { contracts, chainId } = verification
  const simulation = verification.simulation.status === 'passed' ? verification.simulation.value : null
  const rows = context?.explorers[contract.address] ?? []
  // The order of the page: Blockscout, Etherscan, Sourcify.
  const explorers = [...rows].sort((a, b) => a.explorer.localeCompare(b.explorer)).map(remoteOf)
  const remote = [...explorers, sourcifyRemote(contract, chainId ?? 0)]
  const claim = claimedBy(contract)
  const profile = context?.profiles[contract.address]
  const sorted = [...rows].sort((a, b) => a.explorer.localeCompare(b.explorer))
  const proxy = proxyOf(contract, claim, simulation, contracts, you, profile)
  const others = contracts
    .filter((other) => other.address !== contract.address)
    .filter((other) => other.helios.status !== 'passed' || other.helios.value.code !== '0x')
    .map((other): OtherView => {
      const { status } = other.sourcify
      const [code] = simulation ? implementationsOf(other.address, simulation, contracts, you) : []
      const own = verifiedName(other.address, contracts)
      const by = verifiedBy(context?.explorers[other.address] ?? [])
      const state =
        status === 'passed'
          ? 'verified'
          : status === 'waiting' || status === 'running'
            ? 'pending'
            : by.length > 0
              ? 'remote'
              : 'unverified'
      return {
        name: code?.name ? `${code.name} (proxy)` : (own ?? remoteNameOf(context, other.address) ?? 'Unknown contract'),
        address: checksum(other.address),
        state,
        by: state === 'remote' ? by : [],
      }
    })
  return {
    address: checksum(contract.address),
    name: nameOf(contract, context),
    source: sourceStateOf(contract, remote),
    sourceReason: contract.sourcify.status === 'failed' ? contract.sourcify.reason : null,
    remote,
    proxy,
    facts: claim ? factsOf(claim) : remoteFacts(sorted),
    others,
  }
}

// The names of the trusted lists that know an address, as the page
// writes them.
export function trustedListsOf(hits: Hit[]): string[] {
  const names = hits
    .filter((hit) => hit.kind === 'allow')
    .map((hit) =>
      hit.list === BOOK_NAME
        ? hit.label === ''
          ? BOOK_NAME
          : `${BOOK_NAME} · ${hit.label}`
        : hit.list === ERC7730_NAME
          ? 'Clear Signing registry'
          : hit.label === 'token' && !/token list$/i.test(hit.list)
            ? `${hit.list} token list`
            : hit.list,
    )
  return [...new Set(names)]
}

export const blockListsOf = (hits: Hit[]): string[] => [
  ...new Set(hits.filter((hit) => hit.kind === 'block').map((hit) => hit.list)),
]

function goPlusView(fact: GoPlusFact): ProviderView {
  const name = 'GoPlus'
  const none = { reasons: [], sources: [] }
  if (fact.state === 'off') return { name, answer: 'not asked · off in the settings', state: 'unknown', ...none }
  if (fact.state === 'pending') return { name, answer: 'asking', state: 'running', ...none }
  if (fact.state === 'unknown') return { name, answer: `unknown · ${fact.reason}`, state: 'unknown', ...none }
  const { flags, sources } = fact.value
  if (flags.length === 0) return { name, answer: 'no flags', state: 'good', ...none }
  const reasons = flags.map((flag) => ({ text: flag.text, meaning: flagMeaning(flag), field: flag.id }))
  return { name, answer: flags.map((flag) => flag.text).join(' · '), state: 'bad', reasons, sources }
}

const SCAM_MARK: ProviderReason = {
  text: 'marked as a scam',
  meaning: 'The address page of Blockscout has the mark "scam" for this address.',
  field: 'is_scam, reputation',
}

function blockscoutView(fact: Fact<'ok' | 'scam'>, open: boolean): ProviderView {
  const name = 'Blockscout'
  const rest = { reasons: [], sources: [], ...(open ? { open } : {}) }
  if (fact.state === 'pending') return { name, answer: 'asking', state: 'running', ...rest }
  if (fact.state === 'unknown') return { name, answer: `unknown · ${fact.reason}`, state: 'unknown', ...rest }
  return fact.value === 'scam'
    ? { name, answer: 'marked as a scam', state: 'bad', ...rest, reasons: [SCAM_MARK], sources: [name] }
    : { name, answer: 'no flags', state: 'good', ...rest }
}

// `open`: the public Blockscout answered in place of the PRO API.
export function providersOf(profile: Profile | AccountProfile, open = false): ProviderView[] {
  const { blockscout, goPlus } = 'security' in profile ? profile.security : profile
  return [blockscoutView(blockscout, open), goPlusView(goPlus)]
}

export type DeployerView = {
  address: string
  kind: string | null
  sent: string | null
  first: string | null
  balance: string | null
}

export type DeploymentView = {
  deployed: string | null
  block: number | null
  creationTx: string | null
  balance: string | null
  deployer: DeployerView | null
  // True while a lookup still runs.
  running: boolean
}

const known = <T>(fact: Fact<T>): T | null => (fact.state === 'known' ? fact.value : null)

// The facts of the "Contract details" panel.
export function deploymentOf(profile: Profile, coin: Coin): DeploymentView {
  const { deployer } = profile
  const deployment = known(profile.deployment)
  const deployedAt = known(profile.deployedAt)
  const eth = known(profile.eth)
  const address = known(deployer.address)
  const kind = known(deployer.kind)
  const nonce = deployer.nonce.state === 'known' ? deployer.nonce.value : null
  const first = known(deployer.firstTransaction)
  const deployerEth = known(deployer.eth)
  const facts: { state: string }[] = [profile.deployment, profile.deployedAt, profile.eth, deployer.address]
  return {
    deployed: deployedAt === null ? null : dayText(deployedAt),
    block: deployment?.block ?? null,
    creationTx: deployment?.transactionHash ?? null,
    balance: eth === null ? null : coinText(eth, coin),
    deployer:
      address === null
        ? null
        : {
            address: checksum(address),
            kind: kind === null ? null : kind === 'account' ? 'an account' : 'a contract',
            sent: nonce === null ? null : nonce.toLocaleString('en-US'),
            first: first ? dayText(first.time) : null,
            balance: deployerEth === null ? null : coinText(deployerEth, coin),
          },
    running: facts.some((fact) => fact.state === 'pending'),
  }
}
