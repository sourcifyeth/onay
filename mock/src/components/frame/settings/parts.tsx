// Parts that the sections of the settings share.
import { useState, type ReactNode } from 'react'
import { ThirdPartyIcon } from '../../Icons'

export const BUTTON =
  'cursor-pointer rounded-lg bg-cerulean-blue-500 px-4 py-1.5 text-xs font-medium text-white hover:bg-cerulean-blue-600 disabled:cursor-default disabled:opacity-40'
export const PLAIN =
  'cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-800'
export const QUIET = 'cursor-pointer font-mono text-xs text-gray-400 hover:text-cerulean-blue-600'
export const INPUT =
  'w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-1.5 font-mono text-xs text-gray-800 placeholder:text-gray-400 focus:border-cerulean-blue-400 focus:outline-none'
export const LINK = 'cursor-pointer font-medium text-cerulean-blue-600 underline-offset-2 hover:underline'

export const LABEL = 'text-xs font-medium text-gray-700'

/** the name of a section, at the top of its page, with one line about it */
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-1">
      <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
      {children && <p className="pt-1 text-sm text-gray-600">{children}</p>}
    </div>
  )
}

/** one part of a section: a soft card, as the sections of the review page */
export function Card({ title, note, children }: { title?: string; note?: ReactNode; children: ReactNode }) {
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

/** a group of settings inside a card: a box with its own title */
export function Group({
  title,
  icon,
  note,
  children,
}: {
  title: string
  /** a mark in front of the title */
  icon?: ReactNode
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="rounded-2xl bg-white px-4 py-3.5 ring-1 ring-gray-200">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          {icon}
          {title}
        </h4>
        {note}
      </div>
      <div className="pt-2.5">{children}</div>
    </div>
  )
}

/** a small mark with a few words */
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

export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button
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

/** a source of data that the user can turn off. The yellow mark says that its data is a claim. */
export function Source({
  name,
  tag,
  onRemove,
  children,
}: {
  name: string
  tag?: { text: string; block?: boolean }
  /** set for a source that the user added */
  onRemove?: () => void
  children: ReactNode
}) {
  const [on, setOn] = useState(true)
  return (
    <div className="flex items-start gap-3 py-3">
      <Switch on={on} label={`Use ${name}`} onChange={setOn} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-gray-900">
          <ThirdPartyIcon className="h-3.5 w-3.5 shrink-0" title={`A claim of ${name}, not checked here`} />
          {name}
          {tag && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${tag.block ? 'bg-light-coral-100 text-light-coral-700' : 'bg-green-50 text-green-700'}`}
            >
              {tag.text}
            </span>
          )}
        </p>
        <p className="pt-0.5 text-xs leading-relaxed text-gray-500">{children}</p>
      </div>
      {onRemove && (
        <button className={`shrink-0 ${QUIET}`} onClick={onRemove}>
          remove
        </button>
      )}
    </div>
  )
}

/** a field for a key. After the save, the page shows only the end of the key. */
export function KeyField({
  name,
  saved,
  end,
  onSave,
  onRemove,
}: {
  name: string
  saved: boolean
  /** the last characters of the saved key */
  end: string
  onSave: () => void
  onRemove: () => void
}) {
  const [key, setKey] = useState('')
  if (saved) {
    return (
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-gray-800">
        <span className="font-medium">{name}</span>
        <span className="font-mono text-xs">••••••••{end}</span>
        <button className={QUIET} onClick={onRemove}>
          remove the key
        </button>
      </p>
    )
  }
  return (
    <div className="flex items-center gap-3">
      <input
        value={key}
        type="password"
        placeholder={name}
        aria-label={name}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setKey(event.target.value)}
        className={INPUT}
      />
      <button
        className={`shrink-0 ${BUTTON}`}
        disabled={!key.trim()}
        onClick={() => {
          setKey('')
          onSave()
        }}
      >
        Save
      </button>
    </div>
  )
}
