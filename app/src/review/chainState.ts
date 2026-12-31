// The state of the chain data of one review, in words: proven by Helios,
// read from RPCs with no proof, still loading, or not read. With more
// than one RPC, it says how their answers agree. This module has no
// browser or Tauri calls, so the tests run it as it is.

import type { Verification } from '../gates/verification.ts'
import type { Tally } from '../rpc/compare.ts'
import { UNKNOWN } from '../gates/simulation.ts'
import type { Hex } from '../messages.ts'
import { detailName } from './details.ts'
import { checksum, count } from './words.ts'

// 'same': the RPCs agree. That is no proof, so it is not green.
export type ChainTone = 'wait' | 'proven' | 'same' | 'warn' | 'bad'

// The text color of each tone.
export const TONE_CLASS: Record<ChainTone, string> = {
  wait: 'text-gray-600',
  proven: 'text-green-700',
  same: 'text-gray-900',
  warn: 'text-amber-700',
  bad: 'text-light-coral-800',
}

export type ChainState = {
  tone: ChainTone
  title: string
  // The same in a few words, for the line under the network.
  short: string
  explanation: string
}

// How the RPCs of a review in RPC mode agree:
// - 'one': one RPC answered, so there is nothing to compare.
// - 'agree': each RPC gave the same answer to each read.
// - 'silent': an RPC gave no answer to some reads. Two or more RPCs
//   answered each read, and they agree.
// - 'alone': only one RPC answered some reads.
// - 'majority': in some reads, one RPC gave another answer than two others.
// - 'split': in some reads, no two RPCs gave the same answer.
export type RpcAgreement = 'one' | 'agree' | 'silent' | 'alone' | 'majority' | 'split'

export function rpcAgreement(rpcs: string[], tally: Tally | null): RpcAgreement {
  if (rpcs.length < 2 || !tally || tally.outcome === null) return 'one'
  if (tally.outcome === 'split' || tally.outcome === 'majority') return tally.outcome
  if (tally.alone > 0) return 'alone'
  // An RPC that the review does not ask is silent in each read.
  return rpcs.some((name) => (tally.silent[name] ?? 0) > 0) ? 'silent' : 'agree'
}

const NO_PROOF = 'There is no proof on this machine'

// The state of a review in RPC mode whose reads ended.
function rpcState(verification: Verification, tally: Tally | null): ChainState {
  const rpcs = verification.head?.rpcs ?? []
  const left = verification.head?.left ?? []
  const asked = rpcs.length
  switch (rpcAgreement(rpcs, tally)) {
    case 'agree':
      return {
        tone: 'same',
        title: `${asked} RPCs agree`,
        short: `${asked} RPCs agree`,
        explanation: `Onay asked ${asked} RPCs and compared each answer. The answers are the same. ${NO_PROOF}: if each RPC gives the same wrong answer, Onay cannot see it.`,
      }
    case 'silent':
      return {
        tone: 'same',
        title: 'The RPCs that answered agree',
        short: 'RPCs agree',
        explanation: `Onay asked ${asked} RPCs and compared each answer. Not each RPC answered each read. Two or more RPCs answered each read, and their answers are the same. ${NO_PROOF}: if those RPCs give the same wrong answer, Onay cannot see it.`,
      }
    case 'alone':
      return {
        tone: 'warn',
        title: 'Some answers come from one RPC only',
        short: 'Partly one RPC, no proof',
        explanation: `Onay asked ${asked} RPCs. Only one RPC answered ${tally?.alone} of the ${count(tally?.reads ?? 0, 'read')}, so Onay could not compare those answers. ${NO_PROOF}: if that RPC gives a wrong answer, Onay cannot see it.`,
      }
    case 'majority':
      return {
        tone: 'warn',
        title: '2 of 3 RPCs agree',
        short: '2 of 3 RPCs agree',
        explanation: `Onay asked 3 RPCs and compared each answer. In some reads, one RPC gave another answer than the two others. The page shows the answer that two RPCs give. ${NO_PROOF}.`,
      }
    case 'split':
      return {
        tone: 'bad',
        title: 'The RPCs give different answers',
        short: asked === 2 ? 'The 2 RPCs do not agree' : 'No 2 RPCs agree',
        explanation: `Onay asked ${asked} RPCs. In some reads, no 2 RPCs gave the same answer. Onay cannot tell which one is right. The page shows the answer of the first RPC that answered, and it can be wrong.`,
      }
    case 'one':
      return {
        tone: 'warn',
        title: 'Read from one RPC, with no proof',
        short: 'One RPC, no proof',
        explanation:
          asked + left.length > 1
            ? `Onay has ${asked + left.length} RPCs for this network, but only one answered for this review. Onay took its answers as they are. ${NO_PROOF}: if the RPC gives a wrong answer, Onay cannot see it.`
            : `Onay asked one RPC and took its answers as they are. ${NO_PROOF}: if the RPC gives a wrong answer, Onay cannot see it. If you add a second RPC for this network in the settings, Onay compares the answers.`,
      }
  }
}

// `tally` is how the RPCs of the review agree. Null: no read was compared.
export function chainStateOf(verification: Verification, tally: Tally | null = null): ChainState {
  const { chain, head, status, stopped } = verification
  if (!chain) {
    return {
      tone: 'bad',
      title: 'This network is not in your settings',
      short: 'Not read',
      explanation: 'Onay reads the chain only for a network of your settings. It read nothing for this request.',
    }
  }
  const helios = chain.mode === 'helios'
  // Before the head check, each RPC of the chain counts.
  const asked = head ? (head.rpcs?.length ?? 1) : 1 + (chain.more?.length ?? 0)
  const waiting: ChainState = helios
    ? {
        tone: 'wait',
        title: 'Helios is proving the chain data',
        short: 'Helios is proving',
        explanation: 'The page shows a fact about the chain when Helios has checked it with a proof.',
      }
    : asked > 1
      ? {
          tone: 'wait',
          title: `Comparing the answers of ${asked} RPCs`,
          short: `Comparing ${asked} RPCs`,
          explanation: 'The page shows a fact about the chain when the RPCs have answered.',
        }
      : {
          tone: 'wait',
          title: 'Reading the chain',
          short: 'Reading the chain',
          explanation: 'The page shows a fact about the chain when the RPC has answered.',
        }
  if (head === null) {
    if (status === 'running') return waiting
    return {
      tone: 'bad',
      title: 'The chain data was not read',
      short: 'Not read',
      explanation: stopped
        ? `Onay could not check this request, so it read nothing from the chain: ${stopped}.`
        : helios
          ? 'Helios did not sync, so the page has no facts about the chain.'
          : 'The RPC did not answer, so the page has no facts about the chain.',
    }
  }
  // Answers that differ show at once. They do not wait for the other reads.
  const agreement = helios ? null : rpcAgreement(head.rpcs ?? [], tally)
  if (agreement === 'split' || agreement === 'majority') return rpcState(verification, tally)
  // The page says "proven" only when each read of the review ended well.
  const missing = missingOf(verification)
  if (missing.length > 0) {
    const what = missing.join(' and ')
    return helios
      ? {
          tone: 'bad',
          title: 'Helios did not get all the chain data',
          short: 'Not complete',
          explanation: `Helios runs on this machine. It checks each answer about the chain with a proof. It did not get ${what}, so the page has no facts from there. The facts about the chain that the page does show passed the proof.`,
        }
      : {
          tone: 'bad',
          title: 'The RPC did not give all the chain data',
          short: 'Not complete',
          explanation: `Onay asked ${asked > 1 ? `${asked} RPCs` : 'one RPC'} and took the answers as they are, with no proof. It did not get ${what}, so the page has no facts from there.`,
        }
  }
  if (status === 'running' && reads(verification)) return waiting
  if (helios) {
    return {
      tone: 'proven',
      title: 'Proven by the Helios light client',
      short: 'Proven by Helios',
      explanation:
        'Helios runs on this machine. It checks each answer about the chain with a proof, so a wrong answer of an RPC does not pass.',
    }
  }
  return rpcState(verification, tally)
}

const waits = (status: string) => status === 'waiting' || status === 'running'

// The reads of the review that failed, in words.
function missingOf({ contracts, simulation, runs }: Verification): string[] {
  const codes = contracts.filter((contract) => contract.helios.status === 'failed').length
  return [
    ...(codes > 0 ? [`the code of ${count(codes, 'contract')}`] : []),
    ...(runs && simulation.status === 'failed' ? ['the state for the simulation'] : []),
  ]
}

// True while a read of the review is on the way.
function reads({ contracts, simulation, runs }: Verification): boolean {
  return contracts.some((contract) => waits(contract.helios.status)) || (runs && waits(simulation.status))
}

// What the simulation ran on, as one statement.
export function basisOf(verification: Verification, tally: Tally | null = null): string {
  if (verification.chain?.mode === 'helios') return 'Simulated on proven state'
  const rpcs = verification.head?.rpcs ?? []
  switch (rpcAgreement(rpcs, tally)) {
    case 'agree':
    case 'silent':
      return `Simulated on the answers of ${rpcs.length} RPCs, with no proof`
    case 'alone':
      return `Simulated on the answers of ${rpcs.length} RPCs, some from one RPC only, with no proof`
    case 'majority':
      return 'Simulated on the answers that 2 of 3 RPCs give, with no proof'
    case 'split':
      return 'Simulated on the answers of one RPC, and the RPCs do not agree'
    case 'one':
      return 'Simulated on the answers of one RPC, with no proof'
  }
}

// The tone of a fact that the page read from the chain.
export function readTone(verification: Verification, tally: Tally | null): ChainTone {
  if (verification.chain?.mode === 'helios') return 'proven'
  const agreement = rpcAgreement(verification.head?.rpcs ?? [], tally)
  return agreement === 'agree' || agreement === 'silent' ? 'same' : agreement === 'split' ? 'bad' : 'warn'
}

export type RpcRow = {
  name: string
  tone: ChainTone
  text: string
  // The last error of the RPC, or why the review does not ask it.
  reason: string | null
}

// One row for each RPC of the review: how its answers compare. An RPC
// that the review does not ask has the reason.
export function rpcRows(verification: Verification, tally: Tally | null): RpcRow[] {
  const { head, status } = verification
  const rpcs = head?.rpcs ?? []
  const rows: RpcRow[] = rpcs.map((name) => {
    const differs = tally?.differs[name] ?? 0
    const silent = tally?.silent[name] ?? 0
    const reason = tally?.errors[name] ?? null
    if (differs > 0) {
      const tone = tally?.outcome === 'split' ? 'bad' : 'warn'
      return { name, tone, text: `another answer in ${count(differs, 'read')}`, reason }
    }
    if (silent > 0) return { name, tone: 'warn', text: `no answer to ${count(silent, 'read')}`, reason }
    if (rpcs.length < 2) return { name, tone: 'warn', text: 'no proof', reason }
    if (!tally || tally.reads === 0) {
      return { name, tone: 'wait', text: status === 'running' ? 'comparing' : 'not compared', reason }
    }
    return { name, tone: 'same', text: 'same answers', reason }
  })
  for (const out of head?.left ?? []) rows.push({ name: out.name, tone: 'warn', text: 'not asked', reason: out.reason })
  return rows
}

export type CodeRow = {
  name: string
  address: string
  state: 'read' | 'waiting' | 'failed'
  reason: string | null
}

// Each contract whose code the page read from the chain. An address
// with no code is not in it.
// `remoteName` gives the name that a remote source claims for a
// contract with no verified name.
export function codeRows(
  { contracts, simulation }: Verification,
  remoteName: (address: Hex) => string | null = () => null,
): CodeRow[] {
  const run = simulation.status === 'passed' ? simulation.value : null
  const you = run?.calls[0]?.call.from ?? UNKNOWN
  const rows: CodeRow[] = []
  for (const contract of contracts) {
    const { helios, address } = contract
    if (helios.status === 'skipped') continue
    if (helios.status === 'passed' && helios.value.code === '0x') continue
    const verified = contract.sourcify.status === 'passed' ? contract.sourcify.value.claim.name : null
    rows.push({
      name: (run ? detailName(address, run, contracts, you) : verified) ?? remoteName(address) ?? 'Unknown contract',
      address: checksum(address),
      state: helios.status === 'passed' ? 'read' : helios.status === 'failed' ? 'failed' : 'waiting',
      reason: helios.status === 'failed' ? helios.reason : null,
    })
  }
  return rows
}

// The host of an endpoint, without its path: the path can hold a key.
export function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return 'an endpoint that does not parse'
  }
}
