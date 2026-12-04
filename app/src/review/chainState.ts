// The state of the chain data of one review, in words: proven by Helios,
// read from an RPC with no proof, still loading, or not read. This
// module has no browser or Tauri calls, so the tests run it as it is.

import type { Verification } from '../gates/verification.ts'
import { UNKNOWN } from '../gates/simulation.ts'
import type { Hex } from '../messages.ts'
import { detailName } from './details.ts'
import { checksum, count } from './words.ts'

export type ChainTone = 'wait' | 'proven' | 'warn' | 'bad'

// The text color of each tone.
export const TONE_CLASS: Record<ChainTone, string> = {
  wait: 'text-gray-600',
  proven: 'text-green-700',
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

export function chainStateOf(verification: Verification): ChainState {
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
  if (head === null) {
    if (status === 'running') {
      return helios
        ? {
            tone: 'wait',
            title: 'Helios is proving the chain data',
            short: 'Helios is proving',
            explanation: 'The page shows a fact about the chain when Helios has checked it with a proof.',
          }
        : {
            tone: 'wait',
            title: 'Reading the chain',
            short: 'Reading the chain',
            explanation: 'The page shows a fact about the chain when the RPC has answered.',
          }
    }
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
          explanation: `Onay asked one RPC and took its answers as they are, with no proof. It did not get ${what}, so the page has no facts from there.`,
        }
  }
  if (status === 'running' && reads(verification)) {
    return helios
      ? {
          tone: 'wait',
          title: 'Helios is proving the chain data',
          short: 'Helios is proving',
          explanation: 'The page shows a fact about the chain when Helios has checked it with a proof.',
        }
      : {
          tone: 'wait',
          title: 'Reading the chain',
          short: 'Reading the chain',
          explanation: 'The page shows a fact about the chain when the RPC has answered.',
        }
  }
  if (helios) {
    return {
      tone: 'proven',
      title: 'Proven by the Helios light client',
      short: 'Proven by Helios',
      explanation:
        'Helios runs on this machine. It checks each answer about the chain with a proof, so a wrong answer of an RPC does not pass.',
    }
  }
  return {
    tone: 'warn',
    title: 'Read from one RPC, with no proof',
    short: 'One RPC, no proof',
    explanation:
      'Onay asked one RPC and took its answers as they are. There is no proof on this machine: if the RPC gives a wrong answer, Onay cannot see it. You can turn on Helios for this network in the settings.',
  }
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
export function basisOf(verification: Verification): string {
  return verification.chain?.mode === 'helios'
    ? 'Simulated on proven state'
    : 'Simulated on the answers of one RPC, with no proof'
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
