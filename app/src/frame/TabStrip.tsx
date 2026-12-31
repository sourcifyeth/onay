// The top of the app window: the logo, one tab for the home page and one
// for each signing request, the button that opens the paste page, and the
// button that opens the settings. The row of tabs scrolls sideways, and
// the tab that the window shows stays in view.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { requestKey } from '../gates/verification.ts'
import { WarningIcon } from '../Icons.tsx'
import type { SigningRequest } from '../messages.ts'
import { OnayLogo, ThreatBubble } from '../review/OnayLogo.tsx'
import { Spinner } from '../review/parts.tsx'
import { Address } from '../address/Address.tsx'
import { activeKey, type Active } from './tabs.ts'
import { useRequestInfo, type RequestInfo } from './useRequest.ts'

// The icon of the site of a request. A phishing site copies the icon of
// the real one, so a reported site gets a warning mark.
export function SiteIcon({ info }: { info: Pick<RequestInfo, 'host' | 'site' | 'pasted'> }) {
  const [failed, setFailed] = useState(false)
  const { host, site, pasted } = info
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
  if (site?.state === 'scam') return <WarningIcon className="h-4 w-4 shrink-0" />
  if (host === null || site?.state === 'unknown') {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-400 text-[10px] font-semibold text-gray-500">
        ?
      </span>
    )
  }
  if (site?.icon && !failed) {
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
      {host.split('.').at(-2)?.[0]?.toUpperCase() ?? '?'}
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

// One tab. `onClose` adds the button that closes it. `dim`: the wallet
// answered the request, or the request is closed. `tall`: the tab has two lines.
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
  dim?: boolean
  alarm?: boolean
  tall?: boolean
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
      data-tab
      data-selected={selected}
      title={title}
      className={`group flex ${tall ? 'h-10' : 'h-8'} shrink-0 items-center rounded-lg text-[13px] font-medium transition-colors ${tone}`}
    >
      <button
        onClick={onSelect}
        aria-current={selected ? 'page' : undefined}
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

function RequestTab({
  request,
  selected,
  onSelect,
  onClose,
}: {
  request: SigningRequest
  selected: boolean
  onSelect: () => void
  onClose: () => void
}) {
  const info = useRequestInfo(request)
  return (
    <Tab
      selected={selected}
      dim={info.over}
      alarm={info.alarmed}
      tall
      title={[`${info.who} ${info.what}`, info.account && `from ${info.account}`, info.time, info.sentence]
        .filter(Boolean)
        .join(' · ')}
      onSelect={onSelect}
      onClose={onClose}
    >
      <SiteIcon info={info} />
      <span className="flex min-w-0 flex-col items-start">
        <span className="max-w-full truncate leading-4">{info.tab}</span>
        {info.account && (
          <span className="max-w-full truncate font-mono text-[10px] leading-3 font-normal opacity-70">
            From: <Address address={info.account} look="tiny" plain scope={{ chainId: null, you: info.account }} />
          </span>
        )}
      </span>
      {info.running && <Spinner />}
      {info.over && <span className="shrink-0 text-[11px] font-normal">{info.state}</span>}
    </Tab>
  )
}

// The logo for an open request. The eye shows alarm for a phishing site
// and for a scam contract, and it says so.
function AlarmLogo({ request }: { request: SigningRequest }) {
  const { alarmed } = useRequestInfo(request)
  return (
    <>
      <OnayLogo height={26} alarm={alarmed} />
      {alarmed && <ThreatBubble />}
    </>
  )
}

export function TabStrip({
  requests,
  active,
  pasteOpen,
  attention,
  onSelect,
  onClose,
}: {
  // The requests with a tab, the oldest first.
  requests: SigningRequest[]
  active: Active
  // The paste page has a tab.
  pasteOpen: boolean
  // The home page has something that waits for the user, such as a pairing code.
  attention: boolean
  onSelect: (next: Active) => void
  // Closes the tab of a request by its key, or the tab of the paste page.
  onClose: (key: string) => void
}) {
  const strip = useRef<HTMLDivElement>(null)
  const openKey = activeKey(active)
  const opened = active.kind === 'request' ? requests.find((request) => requestKey(request) === active.key) : undefined
  // The sides of the row that hide tabs.
  const [hidden, setHidden] = useState({ left: false, right: false })

  const measure = () => {
    const row = strip.current
    if (!row) return
    const left = row.scrollLeft > 1
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1
    setHidden((was) => (was.left === left && was.right === right ? was : { left, right }))
  }

  // The tab that the window shows stays in view.
  useEffect(() => {
    const row = strip.current
    const tab = row?.querySelector<HTMLElement>('[data-selected="true"]')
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
      <span className="relative flex shrink-0">
        {/* The home page shows a large eye that follows the cursor, so this one stays still there. */}
        {opened ? (
          <AlarmLogo key={openKey} request={opened} />
        ) : (
          <OnayLogo height={26} still={active.kind === 'home'} />
        )}
      </span>
      <nav aria-label="Pages" className="flex min-w-0 flex-1 items-center gap-1">
        {/* The home tab does not scroll with the requests. */}
        <Tab selected={active.kind === 'home'} title="Home" onSelect={() => onSelect({ kind: 'home' })}>
          <HomeIcon />
          Home
          {attention && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cerulean-blue-500" />}
        </Tab>
        <div
          ref={strip}
          onScroll={measure}
          // The wheel of a mouse moves the row sideways.
          onWheel={(event) => {
            if (strip.current && event.deltaX === 0) strip.current.scrollLeft += event.deltaY
          }}
          // A side that hides tabs fades out.
          style={{
            maskImage: `linear-gradient(to right, ${hidden.left ? 'transparent, black 28px' : 'black, black'}, ${
              hidden.right ? 'black calc(100% - 28px), transparent' : 'black'
            })`,
          }}
          className="relative flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none]"
        >
          {requests.map((request) => {
            const key = requestKey(request)
            return (
              <RequestTab
                key={key}
                request={request}
                selected={openKey === key}
                onSelect={() => onSelect({ kind: 'request', key })}
                onClose={() => onClose(key)}
              />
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
      </nav>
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
