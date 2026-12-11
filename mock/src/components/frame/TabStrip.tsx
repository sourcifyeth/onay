// The top of the app window: the logo, one tab for the home page and one for each signing request,
// the button that opens the paste page, and the button that opens the settings. The row of tabs
// scrolls sideways, and the tab that the window shows stays in view.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { caseOf } from '../../data/cases'
import type { Site } from '../../data/cases/types'
import { WarningIcon } from '../Icons'
import { Spinner } from '../cases/marks'
import { OnayLogo } from '../OnayLogo'
import { short, ThreatBubble } from '../review/parts'
import { alarmedBy, type Active, type RequestTab } from './state'

/** the icon of the site of a request. A phishing site copies the icon of the real one, so a reported site gets a warning mark. */
export function SiteIcon({ site, pasted = false }: { site: Site; pasted?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (pasted) {
    return (
      <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-gray-500" aria-hidden>
        <path
          d="M5.5 2.5h5v2h-5zM4 3.5H3v10h10v-10h-1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (site.state === 'scam') return <WarningIcon className="h-4 w-4 shrink-0" />
  if (site.state === 'unknown') {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-400 text-[10px] font-semibold text-gray-500">
        ?
      </span>
    )
  }
  if (site.icon && !failed) {
    return (
      <img
        src={site.icon}
        alt=""
        onError={() => setFailed(true)}
        className="h-4 w-4 shrink-0 rounded-full object-cover"
      />
    )
  }
  return (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gray-700 text-[9px] font-semibold text-white">
      {site.host.split('.').at(-2)?.[0]?.toUpperCase() ?? '?'}
    </span>
  )
}

const HomeIcon = () => (
  <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden>
    <path
      d="M2.5 7.5L8 2.5l5.5 5M4 6.5v7h3v-4h2v4h3v-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const GearIcon = () => (
  <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" aria-hidden>
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M8.3 1.5h3.4l.5 2.3 1.5.9 2.2-.8 1.7 3-1.7 1.5v1.7l1.7 1.5-1.7 3-2.2-.8-1.5.9-.5 2.3H8.3l-.5-2.3-1.5-.9-2.2.8-1.7-3 1.7-1.5V8.4L2.4 6.9l1.7-3 2.2.8 1.5-.9zM10 7.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6z"
    />
  </svg>
)

/** one tab. `onClose` adds the button that closes it. `tall`: the tab has two lines. */
function Tab({
  selected,
  title,
  dim = false,
  alarm = false,
  tall = false,
  onSelect,
  onClose,
  children,
}: {
  selected: boolean
  title: string
  tall?: boolean
  /** the request is over: the wallet signed or rejected it */
  dim?: boolean
  alarm?: boolean
  onSelect: () => void
  onClose?: () => void
  children: ReactNode
}) {
  const tone = selected
    ? alarm
      ? 'bg-light-coral-100/70 text-light-coral-800 ring-1 ring-light-coral-400'
      : 'bg-cerulean-blue-100 text-cerulean-blue-700 ring-1 ring-cerulean-blue-300'
    : `hover:bg-gray-100 ${dim ? 'text-gray-400' : 'text-gray-700'}`
  return (
    <span
      role="tab"
      aria-selected={selected}
      title={title}
      className={`group flex ${tall ? 'h-10' : 'h-8'} shrink-0 items-center rounded-lg text-[13px] font-medium transition-colors ${tone}`}
    >
      <button
        onClick={onSelect}
        className={`flex h-full max-w-[190px] cursor-pointer items-center gap-1.5 rounded-lg pl-2.5 outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400 ${onClose ? 'pr-1' : 'pr-3'}`}
      >
        {children}
      </button>
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Close the tab"
          title="Close the tab"
          className={`mr-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded text-sm leading-none hover:bg-black/10 ${
            selected ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover:opacity-70 hover:!opacity-100'
          }`}
        >
          ×
        </button>
      )}
    </span>
  )
}

export function TabStrip({
  tabs,
  active,
  pasteOpen,
  attention,
  alarmed,
  still,
  onSelect,
  onClose,
}: {
  tabs: RequestTab[]
  active: Active
  /** the paste page has a tab */
  pasteOpen: boolean
  /** the home page has something that waits for the user, such as a pairing code */
  attention: boolean
  /** the page that the window shows has a threat: the eye shows alarm */
  alarmed: boolean
  /** the page shows a large eye that follows the cursor, so the eye of the logo stays still */
  still: boolean
  onSelect: (next: Active) => void
  /** closes the tab of a request, or the tab of the paste page */
  onClose: (id: string | 'paste') => void
}) {
  const strip = useRef<HTMLDivElement>(null)
  const activeKey = active.kind === 'request' ? active.id : active.kind
  // the sides of the row that hide tabs
  const [hidden, setHidden] = useState({ left: false, right: false })

  const measure = () => {
    const row = strip.current
    if (!row) return
    const left = row.scrollLeft > 1
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1
    setHidden((was) => (was.left === left && was.right === right ? was : { left, right }))
  }

  // the tab that the window shows stays in view
  useEffect(() => {
    const row = strip.current
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (row && tab) {
      const left = tab.offsetLeft - 20
      const right = tab.offsetLeft + tab.offsetWidth + 20
      if (left < row.scrollLeft) row.scrollLeft = left
      else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth
    }
    measure()
  })

  return (
    <header className="sticky top-0 z-30 flex h-[52px] items-center gap-3 border-b border-gray-200 bg-white pr-3 pl-5 shadow-[0_6px_16px_-6px_rgba(7,30,82,0.18)]">
      {/* the eye shows alarm for a phishing site and for a scam contract, and it says so */}
      <span className="relative flex shrink-0">
        <OnayLogo height={26} alarm={alarmed} still={still} />
        {alarmed && <ThreatBubble key={activeKey} />}
      </span>
      <span role="tablist" className="flex min-w-0 flex-1 items-center gap-1">
        {/* the home tab does not scroll with the requests */}
        <Tab selected={active.kind === 'home'} title="Home" onSelect={() => onSelect({ kind: 'home' })}>
          <HomeIcon />
          Home
          {attention && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cerulean-blue-500" />}
        </Tab>
        <div
          ref={strip}
          onScroll={measure}
          // the wheel of a mouse moves the row sideways
          onWheel={(event) => {
            if (strip.current && event.deltaX === 0) strip.current.scrollLeft += event.deltaY
          }}
          // a side that hides tabs fades out
          style={{
            maskImage: `linear-gradient(to right, ${hidden.left ? 'transparent, black 28px' : 'black, black'}, ${
              hidden.right ? 'black calc(100% - 28px), transparent' : 'black'
            })`,
          }}
          className="relative flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none]"
        >
          {tabs.map((tab) => {
            const c = caseOf(tab.caseId)
            const alarm = alarmedBy(c)
            const running = !tab.checks.chain || !tab.checks.source
            const what = c.signature ? 'message' : 'transaction'
            const state = tab.outcome
              ? `The wallet ${tab.outcome === 'signed' ? 'signed' : 'did not sign'}.`
              : running
                ? 'Checks are running.'
                : 'The wallet has the same request now.'
            return (
              <Tab
                key={tab.id}
                selected={active.kind === 'request' && active.id === tab.id}
                dim={tab.outcome !== null}
                alarm={alarm}
                tall
                title={`${tab.pasted ? 'You pasted' : c.site.host + ' asks for'} a ${what} · from ${c.from.address} · ${tab.time} · ${state}`}
                onSelect={() => onSelect({ kind: 'request', id: tab.id })}
                onClose={() => onClose(tab.id)}
              >
                <SiteIcon site={c.site} pasted={tab.pasted} />
                <span className="flex min-w-0 flex-col items-start">
                  <span className="max-w-full truncate leading-4">{tab.pasted ? 'Pasted request' : c.site.host}</span>
                  <span className="font-mono text-[10px] leading-3 font-normal opacity-70">
                    From: {short(c.from.address)}
                  </span>
                </span>
                {running && !tab.outcome && <Spinner />}
                {tab.outcome && <span className="shrink-0 text-[11px] font-normal">{tab.outcome}</span>}
              </Tab>
            )
          })}
          {pasteOpen && (
            <Tab
              selected={active.kind === 'paste'}
              title="Check a request yourself"
              onSelect={() => onSelect({ kind: 'paste' })}
              onClose={() => onClose('paste')}
            >
              <span className="truncate">New check</span>
            </Tab>
          )}
        </div>
        <button
          onClick={() => onSelect({ kind: 'paste' })}
          aria-label="Check a request yourself"
          title="Check a request yourself"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-lg leading-none text-gray-500 hover:bg-gray-100 hover:text-gray-800"
        >
          +
        </button>
      </span>
      <button
        onClick={() => onSelect({ kind: 'settings', section: 'rpcs' })}
        aria-label="Settings"
        aria-pressed={active.kind === 'settings'}
        title="Settings"
        className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors ${
          active.kind === 'settings'
            ? 'bg-cerulean-blue-100 text-cerulean-blue-700 ring-1 ring-cerulean-blue-300'
            : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'
        }`}
      >
        <GearIcon />
      </button>
    </header>
  )
}
