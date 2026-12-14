// Parts that the sections of the settings share.

import { useState, type ComponentProps, type ReactNode } from 'react'
import { ThirdPartyIcon } from '../Icons.tsx'
import { shownKey } from '../rpc/providers.ts'

export const BUTTON =
  'cursor-pointer rounded-lg bg-cerulean-blue-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-cerulean-blue-600 disabled:cursor-default disabled:opacity-40'
export const PLAIN =
  'cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-800'
export const QUIET = 'cursor-pointer font-mono text-xs text-gray-400 hover:text-cerulean-blue-600'
export const INPUT =
  'w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-1.5 font-mono text-xs text-gray-800 placeholder:text-gray-400 focus:border-cerulean-blue-400 focus:outline-none'
export const LINK = 'cursor-pointer font-medium text-cerulean-blue-600 underline-offset-2 hover:underline'
export const LABEL = 'text-xs font-medium text-gray-700'
export const DASHED =
  'mt-2 w-full cursor-pointer rounded-xl border border-dashed border-gray-300 px-4 py-2 text-left text-sm text-gray-500 hover:border-cerulean-blue-400 hover:text-cerulean-blue-600'
export const PROBLEM = 'text-xs font-medium text-light-coral-800'

export const CheckMark = ({ className = 'h-3.5 w-3.5 text-green-700' }: { className?: string }) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} aria-hidden>
    <path
      d="M3 8.5l3.2 3.2L13 5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

// The button that shows or hides a key. An open eye: a click shows the
// key. An eye with a line: a click hides it. `what` names the thing, such
// as "the key".
export function EyeButton({
  shown,
  what,
  onToggle,
  className = '',
}: {
  shown: boolean
  what: string
  onToggle: () => void
  className?: string
}) {
  const label = `${shown ? 'Hide' : 'Show'} ${what}`
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={shown}
      onClick={onToggle}
      className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:text-cerulean-blue-600 ${className}`}
    >
      <svg
        viewBox="0 0 20 20"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10Z" />
        <circle cx="10" cy="10" r="2.4" />
        {shown && <path d="M3.5 3.5l13 13" />}
      </svg>
    </button>
  )
}

// A field for a key or a token. The text is hidden until the user asks
// for it with the eye.
export function SecretInput({
  what,
  className = '',
  ...input
}: Omit<ComponentProps<'input'>, 'type' | 'className'> & { what: string; className?: string }) {
  const [shown, setShown] = useState(false)
  return (
    <span className={`relative block w-full ${className}`}>
      <input
        {...input}
        type={shown ? 'text' : 'password'}
        autoComplete="off"
        spellCheck={false}
        className={`bg-white pr-9 ${INPUT}`}
      />
      <EyeButton
        shown={shown}
        what={what}
        onToggle={() => setShown(!shown)}
        className="absolute inset-y-0 right-1.5 my-auto"
      />
    </span>
  )
}

// The name of a section, at the top of its page, with one line about it.
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-1">
      <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
      {children && <p className="pt-1 text-sm text-gray-600">{children}</p>}
    </div>
  )
}

// One part of a section: a soft card, as the sections of the review page.
export function Card({ title, note, children }: { title?: ReactNode; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white px-6 py-6 shadow-[0_10px_30px_-14px_rgba(7,30,82,0.22)]">
      {title && (
        <div className="flex items-baseline justify-between gap-4 pb-2">
          <h3 className="text-base font-semibold text-gray-900">{title}</h3>
          {note}
        </div>
      )}
      {children}
    </section>
  )
}

// A group of settings inside a card: a box with its own title.
export function Group({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-3.5 ring-1 ring-gray-200">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-900">{title}</h4>
        {note}
      </div>
      <div className="pt-2.5">{children}</div>
    </div>
  )
}

// A small mark with a few words.
export function Badge({ tone, children }: { tone: 'green' | 'gray' | 'amber' | 'blue'; children: ReactNode }) {
  const color = {
    green: 'bg-green-50 text-green-700',
    gray: 'bg-gray-100 text-gray-600',
    amber: 'bg-amber-50 text-amber-800',
    blue: 'bg-cerulean-blue-100 text-cerulean-blue-700',
  }[tone]
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${color}`}>{children}</span>
  )
}

export const Text = ({ children }: { children: ReactNode }) => (
  <p className="pb-3 text-sm leading-relaxed text-gray-600">{children}</p>
)

export function Switch({
  id,
  on,
  label,
  onChange,
}: {
  id?: string
  on: boolean
  label: string
  onChange: (on: boolean) => void
}) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${on ? 'bg-cerulean-blue-500' : 'bg-gray-300'}`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4.5' : 'translate-x-0.5'}`}
      />
    </button>
  )
}

// A source of data that the user can turn off. The yellow mark says that
// its data is a claim of `claim`.
export function Source({
  id,
  name,
  claim = name,
  tag,
  on,
  onChange,
  actions,
  children,
}: {
  id?: string
  name: string
  claim?: string
  tag?: { text: string; block?: boolean }
  on: boolean
  onChange: (on: boolean) => void
  // The buttons at the end of the row.
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <Switch id={id} on={on} label={`Use ${name}`} onChange={onChange} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium break-all text-gray-900">
          <ThirdPartyIcon className="h-3.5 w-3.5 shrink-0" title={`A claim of ${claim}, not checked here`} />
          {name}
          {tag && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${tag.block ? 'bg-light-coral-100 text-light-coral-700' : 'bg-green-50 text-green-700'}`}
            >
              {tag.text}
            </span>
          )}
        </p>
        <div className="pt-0.5 text-xs leading-relaxed text-gray-500">{children}</div>
      </div>
      {actions && <span className="flex shrink-0 gap-3 pt-0.5">{actions}</span>}
    </div>
  )
}

// A field for a key. After the save, the page shows only the end of the
// key, until the user asks for all of it with the eye. `check` gives the
// problem of a text that is no key, or null.
export function KeyField({
  id,
  name,
  saved,
  check,
  onSave,
}: {
  id?: string
  name: string
  // The saved key. Empty: none.
  saved: string
  check: (key: string) => string | null
  // An empty key removes the saved one.
  onSave: (key: string) => void
}) {
  const [key, setKey] = useState('')
  const [reveal, setReveal] = useState(false)
  const value = key.trim()
  const problem = value === '' ? null : check(value)
  if (saved !== '') {
    return (
      <p id={id} tabIndex={-1} className="flex flex-wrap items-center gap-x-3 text-sm text-gray-800 outline-none">
        <span className="font-medium">{name}</span>
        <span className="flex min-w-0 items-center gap-x-1">
          <span className="font-mono text-xs break-all">{shownKey(saved, reveal)}</span>
          <EyeButton shown={reveal} what={`the ${name}`} onToggle={() => setReveal(!reveal)} />
        </span>
        <button
          className={QUIET}
          onClick={() => {
            setReveal(false)
            onSave('')
          }}
        >
          remove the key
        </button>
      </p>
    )
  }
  const save = () => {
    if (value === '' || problem !== null) return
    setKey('')
    onSave(value)
  }
  return (
    <div>
      <div className="flex items-center gap-3">
        <SecretInput
          id={id}
          value={key}
          what={`the ${name}`}
          placeholder={name}
          aria-label={name}
          onChange={(event) => setKey(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && save()}
        />
        <button className={`shrink-0 ${BUTTON}`} disabled={value === '' || problem !== null} onClick={save}>
          Save
        </button>
      </div>
      {problem && <p className={`pt-1.5 ${PROBLEM}`}>{problem}</p>}
    </div>
  )
}

// A small form inside a card: its fields, and the buttons that save or
// close it.
export function Form({
  valid,
  save,
  onSave,
  onCancel,
  children,
}: {
  valid: boolean
  save: string
  onSave: () => void
  onCancel: () => void
  children: ReactNode
}) {
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-gray-50 px-4 py-3.5 ring-1 ring-gray-200">
      {children}
      <div className="flex gap-3">
        <button className={BUTTON} disabled={!valid} onClick={onSave}>
          {save}
        </button>
        <button className={PLAIN} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export function Field({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-1 bg-white ${INPUT}`}
      />
    </label>
  )
}

// A field for many entries, one on each line.
export function Lines({
  label,
  value,
  placeholder,
  onChange,
  max,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
  // Set for a short text in plain words: the most characters of it.
  max?: number
}) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <textarea
        value={value}
        placeholder={placeholder}
        rows={max === undefined ? 5 : 2}
        maxLength={max}
        spellCheck={max !== undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-1 resize-y bg-white ${max === undefined ? 'font-mono text-xs leading-5' : 'leading-snug'} ${INPUT}`}
      />
    </label>
  )
}

// What a form understood, and how many lines it did not.
export function Count({ good, bad, noun }: { good: number; bad: number; noun: [string, string] }) {
  if (good + bad === 0) return null
  return (
    <p className="text-xs text-gray-500">
      {good} {noun[good === 1 ? 0 : 1]}
      {bad > 0 && (
        <span className="text-light-coral-800">
          {' '}
          · {bad} {bad === 1 ? 'line' : 'lines'} not understood
        </span>
      )}
    </p>
  )
}
