// Where the facts about the chain come from: one line under the network,
// and the panel that it opens. Helios checks each answer with a proof.
// An RPC endpoint is taken on trust.

import { useEffect, useState, type ReactNode } from 'react'
import { WarningIcon } from '../Icons.tsx'
import { chainReaderFor } from '../gates/helios.ts'
import type { Verification } from '../gates/verification.ts'
import { useReview } from './context.ts'
import { chainStateOf, codeRows, hostOf, readTone, rpcRows, type ChainTone, TONE_CLASS } from './chainState.ts'
import { remoteNameOf } from './contract.ts'
import { PaneLink } from './Panel.tsx'
import { PANE_CURSOR, usePanel } from './panelContext.ts'
import { AlertMark, CheckMark, Spinner } from './parts.tsx'
import { count, short } from './words.ts'

export function ChainMark({ tone }: { tone: ChainTone }) {
  if (tone === 'wait') return <Spinner />
  if (tone === 'proven') return <CheckMark className="h-3.5 w-3.5 text-green-700" />
  if (tone === 'same') return <CheckMark className="h-3.5 w-3.5 text-gray-400" />
  if (tone === 'warn') return <WarningIcon className="h-3.5 w-3.5 shrink-0" />
  return <AlertMark className="h-3.5 w-3.5 text-light-coral-600" />
}

export const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="pt-7 pb-2 text-sm font-semibold text-gray-900">{children}</h3>
)

export const Address = ({ children }: { children: string }) => (
  <span className="font-mono text-xs break-all text-gray-500">{children}</span>
)

// One line of a list: the thing on the left, its result on the right.
export function Line({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-gray-100 py-2 last:border-b-0">
      <span className="min-w-0 text-sm text-gray-900">{left}</span>
      <span className="shrink-0 text-sm">{right}</span>
    </div>
  )
}

// A result on the right of a line.
export function Result({ tone, children }: { tone: ChainTone; children: ReactNode }) {
  return (
    <span className={`flex items-center gap-1.5 ${tone === 'wait' ? 'text-gray-400' : TONE_CLASS[tone]}`}>
      <ChainMark tone={tone} />
      {children}
    </span>
  )
}

// The log of a check, behind a link.
export function Logs({ lines }: { lines: string[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="pt-6">
      <button onClick={() => setOpen((v) => !v)} className="font-mono text-xs text-gray-400 hover:text-gray-700">
        {open ? 'hide logs ▴' : 'show logs ▾'}
      </button>
      {open && (
        <div className="mt-2 overflow-x-auto rounded-xl bg-gray-50 px-4 py-3 font-mono text-[11px] leading-6 whitespace-pre text-gray-600 ring-1 ring-gray-200/70">
          {lines.map((line, index) => (
            <div key={index}>{line}</div>
          ))}
        </div>
      )}
    </div>
  )
}

// The hash of the block that the page reads. Helios checks it.
function useBlockHash(verification: Verification): string | null {
  const { chain, head } = verification
  const block = head?.block ?? null
  const [hash, setHash] = useState<string | null>(null)
  useEffect(() => {
    if (!chain || block === null) return
    let live = true
    chainReaderFor(chain, block)('eth_getBlockByNumber', [`0x${block.toString(16)}`, false]).then(
      (answer) => {
        const value = (answer as { hash?: unknown } | null)?.hash
        if (live && typeof value === 'string') setHash(value)
      },
      () => {},
    )
    return () => {
      live = false
    }
  }, [chain, block])
  return hash
}

export function ChainDataPanel() {
  const { verification, context, tally } = useReview()
  const state = chainStateOf(verification, tally)
  const hash = useBlockHash(verification)
  const { chain, head, simulation } = verification
  const helios = chain?.mode === 'helios'
  const good = readTone(verification, tally)
  const rows = codeRows(verification, (address) => remoteNameOf(context, address))
  const lines = verification.lines.filter((line) => line.source === chain?.mode).map((line) => line.text)
  return (
    <div>
      <p className={`flex items-center gap-2 text-lg font-semibold ${TONE_CLASS[state.tone]}`}>
        <span className="flex scale-125">
          <ChainMark tone={state.tone} />
        </span>
        {state.title}
      </p>
      <p className="pt-2">{state.explanation}</p>

      {head && chain && (
        <div className="mt-5 border-t border-gray-200">
          <Line left="Block read" right={<Result tone={good}>{head.block.toLocaleString('en-US')}</Result>} />
          {hash && (
            <Line
              left="Block hash"
              right={
                <Result tone={good}>
                  <span className="font-mono text-xs">{short(hash)}</span>
                </Result>
              }
            />
          )}
          {helios ? (
            <Line
              left="Answers from"
              right={<span className="font-mono text-xs text-gray-700">{hostOf(chain.executionRpc)}</span>}
            />
          ) : (
            rpcRows(verification, tally).map((row, index) => (
              <Line
                key={row.name}
                left={
                  <>
                    RPC {index + 1} <span className="pl-2 font-mono text-xs text-gray-500">{row.name}</span>
                    {row.reason && <span className="block pt-1 text-xs break-words text-gray-500">{row.reason}</span>}
                  </>
                }
                right={<Result tone={row.tone}>{row.text}</Result>}
              />
            ))
          )}
        </div>
      )}

      {tally && tally.methods.length > 0 && (
        <>
          <Heading>Where the answers differ</Heading>
          <p className="font-mono text-xs break-words text-gray-700">{tally.methods.join(' · ')}</p>
          <p className="pt-2 text-xs text-gray-600">
            {tally.outcome === 'split'
              ? 'In reads of these kinds, no 2 RPCs gave the same answer. For such a read, the page uses the answer of the first RPC that answered.'
              : 'In reads of these kinds, one RPC gave another answer. The page uses the answer that two RPCs give.'}
          </p>
        </>
      )}

      <Heading>Contract code read from the chain</Heading>
      <div className="border-t border-gray-200">
        {rows.length === 0 && <p className="py-2 text-sm text-gray-500">The run read no contract code.</p>}
        {rows.map((row) => (
          <Line
            key={row.address}
            left={
              <>
                <span className="font-medium">{row.name}</span>
                <span className="block">
                  <Address>{row.address}</Address>
                </span>
                {row.reason && (
                  <span className="block pt-1 text-xs break-words text-light-coral-800">{row.reason}</span>
                )}
              </>
            }
            right={
              row.state === 'read' ? (
                <Result tone={good}>
                  {helios ? 'proof checked' : good === 'same' ? 'same answers · no proof' : 'no proof'}
                </Result>
              ) : row.state === 'failed' ? (
                <Result tone="bad">not read</Result>
              ) : (
                <Result tone="wait">{helios ? 'waiting for the proof' : 'waiting for the RPC'}</Result>
              )
            }
          />
        ))}
      </div>

      {verification.runs && (
        <>
          <Heading>State read for the simulation</Heading>
          <div className="border-t border-gray-200">
            {simulation.status === 'passed' ? (
              <Line
                left={`${count(simulation.value.reads.accounts, 'account')} and ${count(simulation.value.reads.slots, 'storage slot')}`}
                right={
                  <Result tone={good}>
                    {helios ? 'proofs checked' : good === 'same' ? 'same answers · no proof' : 'no proof'}
                  </Result>
                }
              />
            ) : simulation.status === 'waiting' || simulation.status === 'running' ? (
              <Line
                left="The simulation runs"
                right={<Result tone="wait">{helios ? 'waiting for the proofs' : 'waiting'}</Result>}
              />
            ) : (
              <p className="py-2 text-sm text-gray-500">The simulation did not run.</p>
            )}
          </div>
        </>
      )}

      <Logs lines={lines} />
    </div>
  )
}

// The RPCs of the review do not agree. The chain data is the base of
// the whole page, so this problem shows above all of it.
export function ChainAlarm() {
  const { verification } = useReview()
  const showPanel = usePanel()
  const asked = verification.head?.rpcs?.length ?? 0
  return (
    <div
      role="alert"
      className="mb-8 rounded-3xl bg-[#d92d30] px-7 py-6 text-white shadow-[0_16px_36px_-14px_rgba(217,45,48,0.7)]"
    >
      <p className="flex items-center gap-3 text-xl font-semibold">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-lg font-bold text-[#d92d30]">
          !
        </span>
        The chain data is not reliable
      </p>
      <p className="pt-2 text-sm leading-relaxed text-white/95">
        Onay asked {asked} RPCs. In some reads, no 2 RPCs gave the same answer. Onay cannot tell which one is right. The
        amounts and the other values on this page come from the first RPC that answered, and they can be wrong.
      </p>
      <p className="pt-3">
        <PaneLink
          onClick={() => showPanel({ title: 'Chain data', wide: true, body: <ChainDataPanel /> })}
          className="text-sm font-semibold text-white"
        >
          See how the RPCs answered
        </PaneLink>
      </p>
    </div>
  )
}

// The state in a few words. A click opens the panel with the details.
export function ChainDataLine() {
  const { verification, tally } = useReview()
  const state = chainStateOf(verification, tally)
  const showPanel = usePanel()
  return (
    <button
      onClick={() => showPanel({ title: 'Chain data', wide: true, body: <ChainDataPanel /> })}
      style={PANE_CURSOR}
      className="group flex items-center gap-1.5 rounded outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400"
    >
      <ChainMark tone={state.tone} />
      <span
        className={`font-medium underline decoration-dotted underline-offset-4 group-hover:decoration-solid ${TONE_CLASS[state.tone]}`}
      >
        {state.short}
      </span>
      {verification.head && (
        <span className="text-gray-400">· block {verification.head.block.toLocaleString('en-US')}</span>
      )}
    </button>
  )
}
