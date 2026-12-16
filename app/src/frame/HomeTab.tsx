// The home page of the app. It answers one question: is Onay ready to
// check the next request? All is in the middle: the large eye, which
// follows the cursor, the readiness as the headline, the open steps of the
// setup as a list, and the signing requests that have a tab. The page does
// not use the cards of the review page, so that the two do not look alike.

import { invoke } from '@tauri-apps/api/core'
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { chainHealthStore, chainStore, retryHelios, rpcSettingsStore } from '../chains.ts'
import { attesterStore } from '../clear-signing/attesters.ts'
import { contextSettingsStore } from '../context/settings.ts'
import { EXAMPLES } from '../examples.ts'
import { ExternalLink } from '../ExternalLink.tsx'
import { errorText } from '../gates/gate.ts'
import { requestKey } from '../gates/verification.ts'
import type { AddRequestArgs, SigningRequest, Snapshot } from '../messages.ts'
import { readPaste } from '../paste.ts'
import { OnayEye } from '../review/OnayLogo.tsx'
import { knownChain, usedSource } from '../rpc/sources.ts'
import { updateStore } from '../updateCheck.ts'
import { statusOf } from '../updateStore.ts'
import { hostOf } from '../url.ts'
import { homeOf, type ChainState, type Home, type Issue, type StepItem, type Tone } from './home.ts'
import { setupStore } from './setupStore.ts'
import { SiteIcon } from './TabStrip.tsx'
import type { Active, SettingsSection } from './tabs.ts'
import { useRequestInfo } from './useRequest.ts'

const LINK = 'cursor-pointer font-medium text-cerulean-blue-600 underline-offset-2 hover:underline'
const PRIMARY =
  'cursor-pointer rounded-lg bg-cerulean-blue-500 px-4 py-1.5 text-xs font-medium whitespace-nowrap text-white hover:bg-cerulean-blue-600'
const PLAIN =
  'cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-1.5 text-xs font-medium whitespace-nowrap text-gray-600 hover:text-gray-900'

const DOT: Record<Tone, string> = {
  good: 'bg-green-600',
  wait: 'bg-cerulean-blue-400 animate-pulse',
  warn: 'bg-amber-500',
  bad: 'bg-light-coral-600',
}

const TONE_TEXT: Record<Tone, string> = {
  good: 'text-green-700',
  wait: 'text-cerulean-blue-600',
  warn: 'text-amber-700',
  bad: 'text-light-coral-800',
}

// The state of what Onay depends on, as one line of dots.
function StatusDots({ home }: { home: Home }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-6 gap-y-1 pt-4 text-[13px] text-gray-600">
      {home.status.map((status) => (
        <li key={status.id} className="flex items-center gap-1.5" title={status.label}>
          <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${DOT[status.tone]}`} />
          {status.state}
        </li>
      ))}
    </ul>
  )
}

// The code that the extension and the app must both show, and the answer
// of the user.
function PairCode({
  pairing,
  onPair,
}: {
  pairing: NonNullable<Home['pairing']>
  onPair: (connection: number, approve: boolean) => void
}) {
  return (
    <div className="border-y border-cerulean-blue-200 px-8 py-4">
      <p className="font-mono text-3xl font-semibold tracking-widest text-gray-900" aria-label="Pairing code">
        {pairing.code}
      </p>
      <p className="pt-1.5 text-sm text-gray-600">
        Approve only if the extension in {pairing.browser} shows the same code.
      </p>
      <p className="flex justify-center gap-2.5 pt-3">
        <button className={PRIMARY} onClick={() => onPair(pairing.id, true)}>
          Approve
        </button>
        <button className={PLAIN} onClick={() => onPair(pairing.id, false)}>
          Reject
        </button>
      </p>
    </div>
  )
}

function IssueLine({ issue, go }: { issue: Issue; go: (section: SettingsSection) => void }) {
  const { to, retry } = issue
  return (
    <li className="flex flex-wrap items-baseline justify-center gap-x-2">
      <span className={TONE_TEXT[issue.tone]}>{issue.text}</span>
      {retry !== undefined && (
        <button className={LINK} onClick={() => retryHelios(retry)}>
          Try again now
        </button>
      )}
      {to && 'href' in to && (
        <ExternalLink href={to.href} className={LINK}>
          {issue.action}
        </ExternalLink>
      )}
      {to && 'section' in to && (
        <button className={LINK} onClick={() => go(to.section)}>
          {issue.action}
        </button>
      )}
    </li>
  )
}

// A number in a circle, for a step. The next step to do is filled.
function Numeral({ children, solid }: { children: ReactNode; solid: boolean }) {
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
        solid ? 'bg-cerulean-blue-500 text-white' : 'border-2 border-cerulean-blue-300 text-cerulean-blue-600'
      }`}
    >
      {children}
    </span>
  )
}

function Step({ step, at, go }: { step: StepItem; at: number; go: (section: SettingsSection) => void }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
      <Numeral solid={at === 0}>{at + 1}</Numeral>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-gray-900">
          {step.title}
          {step.optional && <span className="pl-2 text-xs font-normal text-gray-400">optional</span>}
        </span>
        <span className="block text-[13px] leading-snug text-gray-600">{step.text}</span>
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <button onClick={() => go(step.section)} className={PRIMARY}>
          {step.action}
        </button>
        <button
          onClick={() => setupStore.dismiss(step.id)}
          title="You find this in the settings at any time"
          className="cursor-pointer text-xs text-gray-400 hover:text-gray-700"
        >
          Dismiss
        </button>
      </span>
    </li>
  )
}

const ClipboardIcon = () => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden>
    <path
      d="M5.5 2.5h5v2h-5zM4 3.5H3v10h10v-10h-1"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
)

function RequestRow({ request, onOpen }: { request: SigningRequest; onOpen: () => void }) {
  const info = useRequestInfo(request)
  const tone = info.alarmed
    ? 'text-light-coral-800'
    : info.over
      ? 'text-gray-400'
      : info.running
        ? 'text-cerulean-blue-600'
        : 'text-gray-900'
  return (
    <li className="border-b border-gray-200">
      <button onClick={onOpen} className="group flex w-full cursor-pointer items-center gap-2.5 py-3">
        <SiteIcon info={info} />
        <span className="min-w-0 flex-1 truncate text-left text-sm">
          <span
            className={`font-semibold group-hover:underline ${
              info.alarmed ? 'text-light-coral-800' : info.over ? 'text-gray-500' : 'text-gray-900'
            }`}
          >
            {info.who}
          </span>
          <span className="text-gray-500"> {info.what}</span>
        </span>
        <span className={`shrink-0 text-xs ${tone}`}>{info.alarmed ? 'potential threat' : info.state}</span>
        <span className="shrink-0 font-mono text-xs text-gray-400">{info.time}</span>
      </button>
    </li>
  )
}

// The example requests. A click sends one to the app as a pasted
// request, and its review opens in a new tab.
function Examples() {
  const [error, setError] = useState<string | null>(null)
  const run = (text: string) => {
    setError(null)
    invoke('add_request', readPaste(text) satisfies AddRequestArgs).catch((reason: unknown) =>
      setError(errorText(reason)),
    )
  }
  return (
    <>
      <p className="flex flex-wrap items-center gap-1.5 pt-3 text-xs text-gray-500">
        Try an example:
        {EXAMPLES.map((example) => (
          <button
            key={example.label}
            onClick={() => run(example.text)}
            className="cursor-pointer rounded-full border border-gray-300 bg-white px-2.5 py-0.5 text-gray-700 hover:border-cerulean-blue-400 hover:text-cerulean-blue-600"
          >
            {example.label}
          </button>
        ))}
      </p>
      {error && (
        <p role="alert" className="pt-2 text-sm text-light-coral-800">
          {error}
        </p>
      )}
    </>
  )
}

export function HomeTab({
  snapshot,
  errors,
  requests,
  onSelect,
  onPair,
}: {
  // Null until the link to the browser answers.
  snapshot: Snapshot | null
  errors: string[]
  // The requests with a tab, the oldest first.
  requests: SigningRequest[]
  onSelect: (next: Active) => void
  onPair: (connection: number, approve: boolean) => void
}) {
  const chains = useSyncExternalStore(chainStore.subscribe, chainStore.getSnapshot)
  const health = useSyncExternalStore(chainHealthStore.subscribe, chainHealthStore.getSnapshot)
  const rpc = useSyncExternalStore(rpcSettingsStore.subscribe, rpcSettingsStore.getSnapshot)
  const attesters = useSyncExternalStore(attesterStore.subscribe, attesterStore.getSnapshot)
  const context = useSyncExternalStore(contextSettingsStore.subscribe, contextSettingsStore.getSnapshot)
  const update = useSyncExternalStore(updateStore.subscribe, updateStore.getSnapshot)
  const dismissed = useSyncExternalStore(setupStore.subscribe, setupStore.getSnapshot)

  const states: ChainState[] = chains
    .filter((chain) => chain.mode === 'helios' || health[chain.id]?.state === 'limited')
    .map((chain) => {
      const known = knownChain(chain.id, rpc)
      return {
        id: chain.id,
        name: chain.name,
        helios: chain.mode === 'helios',
        // The name of a provider, not its endpoint: the endpoint can hold a key.
        rpcHost: (known && usedSource(known, rpc)?.name) ?? hostOf(chain.executionRpc),
        health: health[chain.id],
      }
    })
  const home = homeOf({
    connections: (snapshot?.connections ?? []).map(({ id, browser, pairingCode }) => ({
      id,
      browser,
      code: pairingCode,
    })),
    errors,
    chains: states,
    chainCount: chains.length,
    ownRpc: rpc.providers.length > 0 || rpc.customRpcs.length > 0,
    auditors: attesters.length > 0,
    explorerKeys: context.etherscanKey !== '' && context.blockscoutKey !== '',
    dismissed,
    version: update.current,
    release: statusOf(update),
    latest: update.latest,
  })
  const go = (section: SettingsSection) => onSelect({ kind: 'settings', section })

  return (
    // The page fills the window below the tab row.
    <div className="flex min-h-[calc(100vh-52px)] flex-col items-center bg-[radial-gradient(70%_55%_at_50%_0%,#d7e9ff,#ffffff)] px-8 pt-12 pb-9">
      <header className="flex flex-col items-center text-center">
        {/* The eye is pink when something that Onay needs is missing. */}
        <OnayEye size={92} sad={home.head.tone === 'bad'} />
        <h1 className="pt-5 text-[32px] leading-tight font-semibold tracking-tight text-[#071E52]">
          {home.head.title}
        </h1>
        <p className="pt-1 text-sm text-gray-600">{home.head.text}</p>
        <StatusDots home={home} />
        {(home.pairing || home.issues.length > 0) && (
          <div className="flex flex-col items-center gap-4 pt-5 text-center">
            {home.pairing && <PairCode pairing={home.pairing} onPair={onPair} />}
            {home.issues.length > 0 && (
              <ul className="flex flex-col gap-1 text-sm">
                {home.issues.map((issue) => (
                  <IssueLine key={issue.id} issue={issue} go={go} />
                ))}
              </ul>
            )}
          </div>
        )}
      </header>

      {home.steps.length > 0 && (
        <section className="mt-9 w-full max-w-[640px]">
          <h2 className="pb-3 text-center text-base font-semibold text-[#071E52]">
            Finish the setup <span className="font-normal text-gray-400">· {home.steps.length} left</span>
          </h2>
          <ol className="divide-y divide-cerulean-blue-200 border-y-2 border-cerulean-blue-400">
            {home.steps.map((step, at) => (
              <Step key={step.id} step={step} at={at} go={go} />
            ))}
          </ol>
        </section>
      )}

      <section className="mt-10 w-full max-w-[640px]">
        <div className="flex items-center justify-between gap-4 pb-2">
          <h2 className="font-mono text-[11px] font-medium tracking-[0.14em] text-gray-400 uppercase">
            Signing requests{requests.length > 0 && ` · ${requests.length}`}
          </h2>
          <button
            onClick={() => onSelect({ kind: 'paste' })}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-cerulean-blue-300 bg-white px-3 py-1.5 text-xs font-medium whitespace-nowrap text-cerulean-blue-700 hover:border-cerulean-blue-500"
          >
            <ClipboardIcon />
            Paste a request
          </button>
        </div>
        {requests.length === 0 ? (
          <p className="border-t border-gray-200 py-3 text-sm text-gray-500">Nothing yet.</p>
        ) : (
          <ul className="border-t border-gray-200">
            {/* The newest request comes first. */}
            {requests.toReversed().map((request) => {
              const key = requestKey(request)
              return <RequestRow key={key} request={request} onOpen={() => onSelect({ kind: 'request', key })} />
            })}
          </ul>
        )}
        <Examples />
      </section>

      <p className="mt-auto pt-9 text-center text-xs text-gray-500">
        {home.proven.length > 0 && `Proof on ${home.proven.join(', ')} · `}
        {home.unproven} more chains with no proof ·{' '}
        <button className={LINK} onClick={() => go('chains')}>
          Chains
        </button>
      </p>
    </div>
  )
}
