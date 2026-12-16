// The pieces of the home page: the line of the state, the pairing code and the problems, the
// actions of a step of the setup, and the list of the requests with the button to paste one.
import type { ReactNode } from 'react'
import { SiteIcon } from '../TabStrip'
import type { Home, StepItem, Tone } from './model'
import { TONE_TEXT, stateTone } from './tones'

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

/** the state of what Onay depends on, as one line of dots */
export function StatusDots({ home }: { home: Home }) {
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

/** the code that the extension and the app must both show, and the answer of the user */
function PairCode({ home }: { home: Home }) {
  return (
    <div className="border-y border-cerulean-blue-200 px-8 py-4">
      <p className="font-mono text-3xl font-semibold tracking-widest text-gray-900" aria-label="Pairing code">
        482 917
      </p>
      <p className="pt-1.5 text-sm text-gray-600">Approve only if the extension in Chrome shows the same code.</p>
      <p className="flex justify-center gap-2.5 pt-3">
        <button className={PRIMARY} onClick={() => home.pair(true)}>
          Approve
        </button>
        <button className={PLAIN} onClick={() => home.pair(false)}>
          Reject
        </button>
      </p>
    </div>
  )
}

/** the pairing code and the problems, if any. Each problem has the way to solve it. */
export function Alerts({ home }: { home: Home }) {
  if (!home.pairing && home.issues.length === 0) return null
  return (
    <div className="flex flex-col items-center gap-4 pt-5 text-center">
      {home.pairing && <PairCode home={home} />}
      {home.issues.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {home.issues.map((issue) => (
            <li key={issue.id} className="flex flex-wrap items-baseline justify-center gap-x-2">
              <span className={TONE_TEXT[issue.tone]}>{issue.text}</span>
              {issue.retry && (
                <button className={LINK} onClick={issue.retry}>
                  Try again now
                </button>
              )}
              {issue.run ? (
                <button className={LINK} onClick={issue.run}>
                  {issue.action}
                </button>
              ) : (
                <span className={LINK}>{issue.action}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** a number in a circle, for a step. The next step to do is filled. */
export function Numeral({ children, solid }: { children: ReactNode; solid: boolean }) {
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

/** the two actions of a step: do it, or take it off the list */
export function StepActions({ step }: { step: StepItem }) {
  return (
    <span className="flex shrink-0 items-center gap-3">
      <button onClick={step.run} className={PRIMARY}>
        {step.action}
      </button>
      <button
        onClick={step.dismiss}
        title="You find this in the settings at any time"
        className="cursor-pointer text-xs text-gray-400 hover:text-gray-700"
      >
        Dismiss
      </button>
    </span>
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

/** the requests that have a tab, the newest first, and the button that opens the paste page */
export function Requests({ home }: { home: Home }) {
  return (
    <>
      <div className="flex items-center justify-between gap-4 pb-2">
        <h2 className="font-mono text-[11px] font-medium tracking-[0.14em] text-gray-400 uppercase">
          Signing requests{home.requests.length > 0 && ` · ${home.requests.length}`}
        </h2>
        <button
          onClick={home.paste}
          className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-cerulean-blue-300 bg-white px-3 py-1.5 text-xs font-medium whitespace-nowrap text-cerulean-blue-700 hover:border-cerulean-blue-500"
        >
          <ClipboardIcon />
          Paste a request
        </button>
      </div>
      {home.requests.length === 0 ? (
        <p className="border-t border-gray-200 py-3 text-sm text-gray-500">Nothing yet.</p>
      ) : (
        <ul className="border-t border-gray-200">
          {home.requests.map((request) => (
            <li key={request.id} className="border-b border-gray-200">
              <button onClick={request.open} className="group flex w-full cursor-pointer items-center gap-2.5 py-3">
                <SiteIcon site={request.site} pasted={request.pasted} />
                <span className="min-w-0 flex-1 truncate text-left text-sm">
                  <span
                    className={`font-semibold group-hover:underline ${
                      request.alarmed ? 'text-light-coral-800' : request.over ? 'text-gray-500' : 'text-gray-900'
                    }`}
                  >
                    {request.who}
                  </span>
                  <span className="text-gray-500"> {request.what}</span>
                </span>
                <span className={`shrink-0 text-xs ${stateTone(request)}`}>
                  {request.alarmed ? 'potential threat' : request.state}
                </span>
                <span className="shrink-0 font-mono text-xs text-gray-400">{request.time}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="flex flex-wrap items-center gap-1.5 pt-3 text-xs text-gray-500">
        Try an example:
        {home.examples.map((example) => (
          <button
            key={example.label}
            onClick={example.run}
            className="cursor-pointer rounded-full border border-gray-300 bg-white px-2.5 py-0.5 text-gray-700 hover:border-cerulean-blue-400 hover:text-cerulean-blue-600"
          >
            {example.label}
          </button>
        ))}
      </p>
    </>
  )
}

/** the chains in one small line, for the bottom of the page */
export function ChainsFoot({ home }: { home: Home }) {
  return (
    <p className="mt-auto pt-9 text-center text-xs text-gray-500">
      Proof on {home.proven.join(', ')} · {home.unproven} more chains with no proof ·{' '}
      <button className={LINK} onClick={() => home.go('chains')}>
        Chains
      </button>
    </p>
  )
}
