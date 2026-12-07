// Chain Data: where the facts about the chain come from, as one line under the network. A click
// opens the details in the panel on the right. The best case: the Helios light client on this machine
// proves each answer. Without Helios, Onay asks three RPCs and compares the answers: all three agree,
// two of the three agree (a warning), or no two agree (a problem for the whole page).
import type { ReactNode } from 'react'
import type { ChainSource } from '../../data/cases/types'
import { WarningIcon } from '../Icons'
import { AlertMark, CheckMark, Spinner } from '../cases/marks'
import { PANE_CURSOR, usePanel } from '../cases/SidePanel'
import { useCase, useChecks } from './context'
import { ChainDataPanel } from './panels'

export const RPCS = ['ethereum-rpc.publicnode.com', 'eth.llamarpc.com', 'eth.blockrazor.xyz']

export interface ChainState {
  mark: ReactNode
  /** the color of the statement */
  tone: string
  title: string
  short: string
  explanation: string
}

export function stateOf(source: ChainSource, done: boolean): ChainState {
  if (source === 'helios') {
    if (!done) {
      return {
        mark: <Spinner />,
        tone: 'text-gray-600',
        title: 'Helios is proving the chain data',
        short: 'Helios is proving',
        explanation: 'Until Helios ends, the page shows the answers of one RPC with no proof.',
      }
    }
    return {
      mark: <CheckMark className="h-3.5 w-3.5 text-green-700" />,
      tone: 'text-green-700',
      title: 'Proven by the Helios light client',
      short: 'Proven by Helios',
      explanation:
        'Helios runs on this machine. It checks each answer about the chain with a proof, so a wrong answer of an RPC does not pass.',
    }
  }
  if (!done) {
    return {
      mark: <Spinner />,
      tone: 'text-gray-600',
      title: 'Comparing the answers of 3 RPCs',
      short: 'Comparing 3 RPCs',
      explanation: 'Until the other RPCs answer, the page shows the answers of the first one.',
    }
  }
  if (source === 'rpc-agree') {
    return {
      mark: <CheckMark className="h-3.5 w-3.5 text-gray-400" />,
      tone: 'text-gray-900',
      title: '3 RPCs agree',
      short: '3 RPCs agree',
      explanation:
        'Onay asked three RPCs and compared the answers. They are the same. There is no proof on this machine: if all three give the same wrong answer, Onay cannot see it.',
    }
  }
  if (source === 'rpc-two') {
    return {
      mark: <WarningIcon className="h-3.5 w-3.5 shrink-0" />,
      tone: 'text-amber-700',
      title: '2 of 3 RPCs agree',
      short: '2 of 3 RPCs agree',
      explanation:
        'Onay asked three RPCs and compared the answers. Two of them give the same answers, and one gives a different answer. The page shows the answers of the two that agree. There is no proof on this machine.',
    }
  }
  return {
    mark: <AlertMark className="h-3.5 w-3.5 text-light-coral-600" />,
    tone: 'text-light-coral-800',
    title: 'The 3 RPCs give 3 different answers',
    short: 'No 2 RPCs agree',
    explanation:
      'Onay asked three RPCs, and each one gives a different answer. Onay cannot tell which one is right. The page shows the answers of RPC 1, and they can be wrong.',
  }
}

/** the state in a few words. A click opens the panel on the right with the details. */
export function ChainDataLine() {
  const c = useCase()
  const done = useChecks().chain
  const state = stateOf(c.chainData, done)
  const showPanel = usePanel()
  return (
    <button
      onClick={() => showPanel({ title: 'Chain data', wide: true, body: <ChainDataPanel c={c} done={done} /> })}
      style={PANE_CURSOR}
      className="group flex items-center gap-1.5 rounded outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400"
    >
      {state.mark}
      <span
        className={`font-medium underline decoration-dotted underline-offset-4 group-hover:decoration-solid ${state.tone}`}
      >
        {state.short}
      </span>
      <span className="text-gray-400">· block {c.source.block.toLocaleString('en-US')}</span>
    </button>
  )
}
