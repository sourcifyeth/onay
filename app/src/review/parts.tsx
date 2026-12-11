// The parts that the sections of the review share: the card of a section,
// the rows of a list, the small marks, a hint, and a copy button.

import { useState, type ReactNode } from 'react'
import { ExternalLink } from '../ExternalLink.tsx'
import { WarningIcon } from '../Icons.tsx'
import { chainIconOf } from '../rpc/catalog.ts'
import { PaneLink } from './Panel.tsx'
import { copyText } from './clipboard.ts'
import type { ArgNode } from './transaction.ts'

// One section of the review: a soft card. In a wide window the title is on
// the left of the content. Below 800 px it is above the content.
export function Section({
  title,
  note,
  onDetails,
  action = false,
  children,
}: {
  title: string
  note?: ReactNode
  // Opens the details of the section in the panel.
  onDetails?: () => void
  // The section asks the user to do something: it gets a blue card.
  action?: boolean
  children: ReactNode
}) {
  return (
    <section
      className={`rounded-3xl px-6 py-7 @min-[800px]:grid @min-[800px]:grid-cols-[190px_minmax(0,1fr)] @min-[800px]:gap-x-8 @min-[800px]:px-9 @min-[800px]:py-9 ${
        action
          ? 'bg-cerulean-blue-100 ring-2 ring-cerulean-blue-400'
          : 'bg-white shadow-[0_10px_30px_-14px_rgba(7,30,82,0.22)]'
      }`}
    >
      <div className="flex items-baseline justify-between gap-4 pb-4 @min-[800px]:block @min-[800px]:pb-0 [&>p]:pt-0 @min-[800px]:[&>p]:pt-1.5">
        <h2 className={`font-semibold ${action ? 'text-lg text-cerulean-blue-700' : 'text-base text-gray-900'}`}>
          {title}
        </h2>
        {note}
      </div>
      <div className="min-w-0">
        {children}
        {onDetails && (
          <div className="pt-4">
            <PaneLink onClick={onDetails}>Details</PaneLink>
          </div>
        )}
      </div>
    </section>
  )
}

// One row of a list of facts: the key, and next to it the value.
export function Fact({
  label,
  sub,
  narrow = false,
  children,
}: {
  label: string
  sub?: string
  narrow?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={`grid gap-x-4 border-b border-gray-100 py-2.5 last:border-b-0 ${
        narrow ? 'grid-cols-[130px_minmax(0,1fr)]' : 'grid-cols-[170px_minmax(0,1fr)]'
      }`}
    >
      <dt className="text-sm text-gray-500">{label}</dt>
      <dd className="min-w-0 text-sm text-gray-900">
        {children}
        {sub && <span className="block pt-0.5 text-xs text-gray-500">{sub}</span>}
      </dd>
    </div>
  )
}

export function Spinner() {
  return (
    <span className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-[1.5px] border-gray-300 border-t-cerulean-blue-500" />
  )
}

// A line that says that a part of the page still loads.
export function Loading({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm text-gray-500">
      <Spinner />
      {children}
    </p>
  )
}

export const InfoIcon = () => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden>
    <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <path d="M8 7.2v4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="8" cy="4.8" r="0.95" fill="currentColor" />
  </svg>
)

// A white tick in a filled circle, in the color of the text.
export const CheckMark = ({ className }: { className: string }) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} aria-hidden>
    <circle cx="8" cy="8" r="8" fill="currentColor" />
    <path
      d="M4.6 8.3l2.3 2.3 4.5-4.9"
      fill="none"
      stroke="#fff"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

// A white exclamation mark in a filled circle: a problem.
export const AlertMark = ({ className }: { className: string }) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} aria-hidden>
    <circle cx="8" cy="8" r="8" fill="currentColor" />
    <path d="M8 4.2v4.6" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
    <circle cx="8" cy="11.6" r="1.1" fill="#fff" />
  </svg>
)

// A line with a green tick in front: a positive result.
export function Positive({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-start gap-2 py-0.5">
      <CheckMark className="mt-[3px] h-3.5 w-3.5 text-green-700" />
      <span className="min-w-0">{children}</span>
    </span>
  )
}

// A line with a grey cross in front: a negative result.
export function Negative({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-start gap-2 py-0.5 text-gray-500">
      <span className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-gray-300 text-[9px] leading-none font-bold text-white">
        ×
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  )
}

// The seal of a site or of a token. `className` gives its color.
export function Seal({
  className,
  size = 'h-4 w-4',
  children,
}: {
  className: string
  size?: string
  children: ReactNode
}) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${size} ${className}`} aria-hidden>
      <path
        fill="currentColor"
        stroke="#fff"
        strokeWidth="2.2"
        paintOrder="stroke"
        d="M12 1.5l2.6 2.1 3.3-.3 1 3.2 2.9 1.7-1.3 3 1.3 3.1-2.9 1.7-1 3.2-3.3-.3L12 22.5l-2.6-2.1-3.3.3-1-3.2-2.9-1.7 1.3-3.1-1.3-3 2.9-1.7 1-3.2 3.3.3z"
      />
      {children}
    </svg>
  )
}

export const Tick = () => (
  <path
    d="M7.8 12.3l2.8 2.8 5.6-5.9"
    fill="none"
    stroke="#fff"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

export const Bang = () => (
  <>
    <path d="M12 7v6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="12" cy="16.8" r="1.5" fill="#fff" />
  </>
)

// A text with a longer explanation that opens below it on hover or on focus.
export function Hint({
  label,
  align = 'left',
  children,
}: {
  label: ReactNode
  // The side of the label that the explanation lines up with.
  align?: 'left' | 'right'
  children: ReactNode
}) {
  return (
    <span className="group relative inline-flex">
      <span
        tabIndex={0}
        className="cursor-help rounded outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400"
      >
        {label}
      </span>
      <span
        role="tooltip"
        className={`invisible absolute top-full z-20 w-80 pt-2 text-left opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${
          align === 'right' ? 'right-0' : 'left-0'
        }`}
      >
        <span className="block rounded-xl border border-gray-200 bg-white p-4 text-sm leading-relaxed font-normal text-gray-600 shadow-lg">
          {children}
        </span>
      </span>
    </span>
  )
}

// A small grey note with the info mark.
export const Note = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center gap-1.5 text-xs text-gray-400">
    <InfoIcon />
    {children}
  </span>
)

// A red box for a problem, an amber box for a warning.
export function Alert({
  tone,
  className = '',
  children,
}: {
  tone: 'red' | 'amber'
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm text-gray-800 ring-1 ${
        tone === 'red' ? 'bg-light-coral-100/50 ring-light-coral-300' : 'bg-amber-50 ring-amber-300'
      } ${className}`}
    >
      <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

const TickIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden>
    <path
      d="M4.5 10.5l3.6 3.6 7.400-8"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

// A button that copies a text and says so for a moment.
export function CopyButton({
  text,
  icon,
  primary = false,
  children,
}: {
  text: () => string
  icon: ReactNode
  primary?: boolean
  children: ReactNode
}) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await copyText(text())
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }
  return (
    <button
      onClick={copy}
      className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
        primary
          ? 'bg-cerulean-blue-500 text-white hover:bg-cerulean-blue-600'
          : 'bg-white text-gray-800 ring-1 ring-gray-300 hover:bg-gray-50 hover:ring-gray-400'
      }`}
    >
      {copied ? <TickIcon /> : icon}
      {copied ? 'Copied' : children}
    </button>
  )
}

// The logo of a chain. A chain with no logo in the app shows the first
// letter of its name.
export function ChainIcon({ chainId, name }: { chainId: number | null; name: string }) {
  const icon = chainIconOf(chainId)
  return icon ? (
    <img src={icon} alt="" className="h-4 w-4 shrink-0 rounded-full object-contain" />
  ) : (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gray-200 text-[9px] font-semibold text-gray-600">
      {name.trim()[0]?.toUpperCase() ?? '?'}
    </span>
  )
}

// A small button that copies an address.
export function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={async () => {
        await copyText(address)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
      }}
      className="rounded-md px-1.5 py-0.5 text-xs font-medium text-cerulean-blue-600 ring-1 ring-gray-200 hover:bg-gray-50"
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

// A link to a page outside the app, in the look of the review.
export function OutLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <ExternalLink
      href={href}
      className="text-cerulean-blue-600 underline underline-offset-2 hover:text-cerulean-blue-700"
    >
      {children}
    </ExternalLink>
  )
}

// A hash in groups of four characters, to compare by eye.
export function Groups({ value }: { value: string }) {
  const groups = value.slice(2).match(/.{1,4}/g) ?? []
  return (
    <p className="flex flex-wrap gap-x-2.5 gap-y-1.5 pt-2 font-mono text-sm text-gray-900">
      <span className="border-b border-dotted border-gray-300">0x</span>
      {groups.map((group, index) => (
        <span key={index} className="border-b border-dotted border-gray-300">
          {group}
        </span>
      ))}
    </p>
  )
}

// The tabs of a section.
export function TabBar<T extends string>({
  tabs,
  tab,
  onPick,
}: {
  tabs: { id: T; name: string }[]
  tab: T
  onPick: (id: T) => void
}) {
  return (
    <div role="tablist" className="flex gap-6 border-b border-gray-200">
      {tabs.map(({ id, name }) => (
        <button
          key={id}
          role="tab"
          aria-selected={tab === id}
          onClick={() => onPick(id)}
          className={`-mb-px border-b-2 pb-2 text-sm font-medium ${
            tab === id
              ? 'border-cerulean-blue-500 text-cerulean-blue-700'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  )
}

// How many parts a struct or a list has, in words.
function countText(arg: Extract<ArgNode, { kind: string }>): string {
  if (arg.kind === 'struct') return arg.count === 1 ? '1 field' : `${arg.count} fields`
  if (arg.count === 0) return 'empty'
  return arg.count === 1 ? '1 item' : `${arg.count} items`
}

// The size of a hex value, in words.
function byteCount(value: string): string {
  const bytes = (value.length - 2) / 2
  return bytes === 1 ? '1 byte' : `${bytes.toLocaleString('en-US')} bytes`
}

// A value of the type bytes, in a box that scrolls.
function BytesBox({ name, value }: { name: string; value: string }) {
  const rows = Math.min(6, Math.max(1, Math.ceil(value.length / 64)))
  return (
    <textarea
      readOnly
      spellCheck={false}
      rows={rows}
      value={value}
      aria-label={name}
      className="block w-full resize-y rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400"
    />
  )
}

function Arg({ arg }: { arg: ArgNode }) {
  if ('value' in arg) {
    const box = arg.type === 'bytes' && arg.value.length > 2
    return (
      <div className="grid grid-cols-[minmax(0,170px)_minmax(0,1fr)] items-baseline gap-x-4 border-b border-gray-100 py-2 last:border-b-0">
        <dt className="text-sm break-words text-gray-900">
          {arg.name}{' '}
          <span className="block font-mono text-[11px] text-gray-400">
            {arg.type}
            {box && ` · ${byteCount(arg.value)}`}
          </span>
        </dt>
        <dd className="min-w-0 font-mono text-xs leading-relaxed break-all text-gray-700">
          {box ? <BytesBox name={arg.name} value={arg.value} /> : arg.value}
        </dd>
      </div>
    )
  }
  return (
    <div className="border-b border-gray-100 py-2 last:border-b-0">
      <div className="overflow-hidden rounded-lg border border-l-[3px] border-gray-200 border-l-cerulean-blue-300">
        <dt className="flex flex-wrap items-baseline gap-x-2 bg-gray-50 px-3 py-1.5 text-sm text-gray-900">
          <span className="font-medium">{arg.name}</span>
          <span className="font-mono text-[11px] text-gray-500">{arg.type}</span>
          <span className="text-xs text-gray-500">· {countText(arg)}</span>
        </dt>
        {arg.parts.length > 0 && (
          <dd className="border-t border-gray-200 px-3">
            <ArgList args={arg.parts} />
          </dd>
        )}
      </div>
    </div>
  )
}

// The values of a call. The parts of a struct or of a list stand one
// step in, behind a line.
export function ArgList({ args }: { args: ArgNode[] }) {
  return (
    <dl>
      {args.map((arg, index) => (
        <Arg key={index} arg={arg} />
      ))}
    </dl>
  )
}
