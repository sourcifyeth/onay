// The mock of the whole app window: the tab row, the home page, one tab for each signing request,
// the paste page and the settings. The sidebar on the left belongs to the mock, not to Onay: it
// plays the site that sends a request, the wallet that answers, and the state of the machine.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CASES, GROUPS, caseOf } from '../../data/cases'
import { PanelProvider, useClosePanel } from '../cases/SidePanel'
import { Backdrop } from '../review/Backdrop'
import { CaseProvider } from '../review/CaseProvider'
import { ChecksContext } from '../review/context'
import { Check, MacWindow, MockSidebar, Pick, WIDTHS } from '../review/parts'
import { Review } from '../review/ReviewPage'
import { HomeTab } from './HomeTab'
import { PasteTab } from './PasteTab'
import { SettingsTab } from './SettingsTab'
import { alarmedBy, type Active, type AppState, type RequestTab } from './state'
import { TabStrip } from './TabStrip'

const FIRST_START: AppState = {
  extension: 'none',
  chain: 'synced',
  providers: [],
  customRpcs: [],
  auditors: false,
  etherscanKey: false,
  blockscoutKey: false,
  update: false,
  dismissed: [],
}

const DONE = { chain: true, source: true }

/** the tabs that the mock starts with, so that the tab row shows at once */
const START_TABS: RequestTab[] = [
  { id: 'r1', caseId: 'uniswap-v2-swap', pasted: false, time: '13:41', outcome: 'signed', checks: DONE },
  { id: 'r2', caseId: 'lido-stake', pasted: false, time: '13:58', outcome: null, checks: DONE },
  { id: 'r3', caseId: 'fake-claim', pasted: false, time: '14:02', outcome: null, checks: DONE },
]

const ALL_SET: AppState = {
  ...FIRST_START,
  extension: 'connected',
  providers: ['drpc'],
  auditors: true,
  etherscanKey: true,
  blockscoutKey: true,
}

/** the states of the machine that a link can ask for, with `?state=` */
const STATES: Record<string, { app: AppState; tabs: RequestTab[] }> = {
  ready: { app: { ...FIRST_START, extension: 'connected' }, tabs: START_TABS },
  first: { app: FIRST_START, tabs: [] },
  pairing: { app: { ...FIRST_START, extension: 'pairing' }, tabs: START_TABS },
  limited: { app: { ...FIRST_START, extension: 'connected', chain: 'limited' }, tabs: START_TABS },
  failed: { app: { ...FIRST_START, extension: 'connected', chain: 'failed' }, tabs: START_TABS },
  done: { app: ALL_SET, tabs: START_TABS },
}

// A link can ask for a state of the machine, for example `?state=first`.
const START = STATES[new URLSearchParams(window.location.search).get('state') ?? ''] ?? STATES.ready

const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** a new tab starts with a closed panel and a page at its top */
function TabReset({ tab }: { tab: string }) {
  const close = useClosePanel()
  const mark = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    close()
    mark.current?.closest('.overflow-y-auto')?.scrollTo({ top: 0 })
  }, [tab, close])
  return <span ref={mark} hidden />
}

/** the desktop behind the window, while no site asks for anything */
function Desk({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-w-0 flex-1 flex-col bg-[linear-gradient(160deg,#dfe7f5,#c9d6ee_55%,#b9c8e6)]">
      <div className="absolute inset-0 z-10 flex items-start justify-center overflow-auto px-6 pt-14 pb-10">
        {children}
      </div>
    </div>
  )
}

function Label({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[11px] tracking-wide text-slate-500 uppercase">{children}</span>
}

function Option({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span className="flex flex-col items-start gap-1.5 text-xs text-slate-400">
      {name}
      {children}
    </span>
  )
}

export function FramePage() {
  const [app, setApp] = useState<AppState>(START.app)
  const [tabs, setTabs] = useState<RequestTab[]>(START.tabs)
  const [active, setActive] = useState<Active>({ kind: 'home' })
  const [pasteOpen, setPasteOpen] = useState(false)
  const [width, setWidth] = useState(960)
  const [slow, setSlow] = useState(true)
  const count = useRef(START_TABS.length)

  const openTab = active.kind === 'request' ? tabs.find((tab) => tab.id === active.id) : undefined
  const openCase = openTab && caseOf(openTab.caseId)
  const activeKey = active.kind === 'request' ? active.id : active.kind
  // the site behind the window: the one of the open request, or of the newest request
  const behind = openCase ?? (tabs.length > 0 ? caseOf(tabs[tabs.length - 1].caseId) : null)

  const select = (next: Active) => {
    if (next.kind === 'paste') setPasteOpen(true)
    setActive(next)
  }

  /** a new request opens its tab and takes the focus */
  const send = (caseId: string, pasted = false) => {
    count.current += 1
    const id = `r${count.current}`
    const done = (check: 'chain' | 'source') => () =>
      setTabs((list) => list.map((tab) => (tab.id === id ? { ...tab, checks: { ...tab.checks, [check]: true } } : tab)))
    setTabs((list) => [
      ...list,
      { id, caseId, pasted, time: clock(), outcome: null, checks: slow ? { chain: false, source: false } : DONE },
    ])
    if (slow) {
      window.setTimeout(done('chain'), 2500)
      window.setTimeout(done('source'), 6000)
    }
    if (pasted) setPasteOpen(false)
    setActive({ kind: 'request', id })
  }

  const close = (id: string) => {
    if (id === 'paste') {
      setPasteOpen(false)
      if (active.kind === 'paste') setActive({ kind: 'home' })
      return
    }
    const at = tabs.findIndex((tab) => tab.id === id)
    const rest = tabs.filter((tab) => tab.id !== id)
    setTabs(rest)
    if (active.kind === 'request' && active.id === id) {
      // the tab on the right takes the place, then the tab on the left, then the home page
      const next = rest[at] ?? rest[at - 1]
      setActive(next ? { kind: 'request', id: next.id } : { kind: 'home' })
    }
  }

  const answer = (outcome: RequestTab['outcome']) =>
    setTabs((list) => list.map((tab) => (tab.id === openTab?.id ? { ...tab, outcome } : tab)))

  const appWindow = (
    <PanelProvider>
      <MacWindow title="Onay" width={width}>
        <TabStrip
          tabs={tabs}
          active={active}
          pasteOpen={pasteOpen}
          attention={app.extension === 'pairing' && active.kind !== 'home'}
          alarmed={Boolean(openCase && alarmedBy(openCase))}
          still={active.kind === 'home'}
          onSelect={select}
          onClose={close}
        />
        <TabReset tab={activeKey} />
        {/* the home page draws up to the edge of the window */}
        <main className={active.kind === 'home' ? '' : 'px-6 py-8 @min-[800px]:px-12'}>
          {active.kind === 'home' && (
            <HomeTab
              app={app}
              tabs={tabs}
              onApp={setApp}
              onSelect={select}
              onExample={(caseId) => send(caseId, true)}
            />
          )}
          {active.kind === 'paste' && <PasteTab onCheck={(caseId) => send(caseId, true)} />}
          {active.kind === 'settings' && (
            <SettingsTab
              section={active.section}
              app={app}
              onApp={setApp}
              onSection={(section) => setActive({ kind: 'settings', section })}
            />
          )}
          {openTab && openCase && (
            <CaseProvider value={openCase}>
              <ChecksContext.Provider value={openTab.checks}>
                {openTab.outcome && (
                  <p className="mx-auto mb-6 w-full max-w-4xl rounded-2xl bg-white px-6 py-3 text-sm text-gray-700 ring-1 ring-gray-200">
                    <b className="font-semibold text-gray-900">
                      The wallet {openTab.outcome === 'signed' ? 'signed' : 'did not sign'} this request.
                    </b>{' '}
                    The page stays here until you close the tab.
                  </p>
                )}
                {/* each request has its own page state */}
                <Review key={openTab.id} />
              </ChecksContext.Provider>
            </CaseProvider>
          )}
        </main>
      </MacWindow>
    </PanelProvider>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-[#0d1424]">
      <MockSidebar>
        <div className="rounded-lg bg-white/5 px-3 py-3 text-xs leading-relaxed text-slate-300 ring-1 ring-white/10">
          <p className="font-semibold text-white">The app window with tabs</p>
          <p className="pt-1">
            This sidebar plays the world around Onay. Send a request as a site does, answer it as the wallet does, and
            change the state of the machine.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Label>the wallet answers the open request</Label>
          <span className="flex gap-1.5">
            {(['signed', 'rejected'] as const).map((outcome) => (
              <button
                key={outcome}
                disabled={!openTab || openTab.pasted || openTab.outcome !== null}
                onClick={() => answer(outcome)}
                className="cursor-pointer rounded-md border border-white/30 bg-white/5 px-2.5 py-1 font-mono text-xs text-slate-200 hover:border-white/60 hover:bg-white/15 disabled:cursor-default disabled:opacity-30"
              >
                {outcome === 'signed' ? 'signs' : 'rejects'}
              </button>
            ))}
          </span>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 pt-5">
          <Label>state of the machine</Label>
          <span className="flex flex-wrap gap-1.5">
            <button
              onClick={() => {
                setApp(FIRST_START)
                setTabs([])
                setPasteOpen(false)
                setActive({ kind: 'home' })
              }}
              className="cursor-pointer rounded-md border border-white/30 bg-white/5 px-2.5 py-1 font-mono text-xs text-slate-200 hover:border-white/60 hover:bg-white/15"
            >
              first start
            </button>
            <button
              onClick={() => setApp(ALL_SET)}
              className="cursor-pointer rounded-md border border-white/30 bg-white/5 px-2.5 py-1 font-mono text-xs text-slate-200 hover:border-white/60 hover:bg-white/15"
            >
              all set up
            </button>
          </span>
          <Option name="browser extension">
            <Pick
              value={app.extension}
              options={[
                ['connected', 'connected'],
                ['pairing', 'asks to pair'],
                ['none', 'none'],
              ]}
              onChange={(extension) => setApp({ ...app, extension })}
            />
          </Option>
          <Option name="chain data of mainnet">
            <Pick
              value={app.chain}
              options={[
                ['synced', 'in sync'],
                ['syncing', 'syncing'],
                ['limited', 'rate limit'],
                ['failed', 'no answer'],
              ]}
              onChange={(chain) => setApp({ ...app, chain })}
            />
          </Option>
          <Option name="setup">
            <Check
              checked={app.providers.length > 0}
              onChange={(on) => setApp({ ...app, providers: on ? ['drpc'] : [] })}
            >
              RPC provider key
            </Check>
            <Check checked={app.auditors} onChange={(auditors) => setApp({ ...app, auditors })}>
              auditor chosen
            </Check>
            <Check checked={app.etherscanKey} onChange={(etherscanKey) => setApp({ ...app, etherscanKey })}>
              Etherscan key
            </Check>
            <Check checked={app.blockscoutKey} onChange={(blockscoutKey) => setApp({ ...app, blockscoutKey })}>
              Blockscout PRO API key
            </Check>
            <button
              disabled={app.dismissed.length === 0}
              onClick={() => setApp({ ...app, dismissed: [] })}
              className="cursor-pointer rounded-md border border-white/30 bg-white/5 px-2.5 py-1 font-mono text-xs text-slate-200 hover:border-white/60 hover:bg-white/15 disabled:cursor-default disabled:opacity-30"
            >
              show the dismissed steps again
            </button>
          </Option>
          <Option name="app">
            <Check checked={app.update} onChange={(update) => setApp({ ...app, update })}>
              a newer release exists
            </Check>
          </Option>
          <Option name="window width">
            <Pick
              value={String(width)}
              options={WIDTHS.map((w) => [String(w), `${w} px`])}
              onChange={(w) => setWidth(Number(w))}
            />
          </Option>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 pt-5">
          <Label>a site sends a request</Label>
          <Check checked={slow} onChange={setSlow}>
            the checks take a few seconds
          </Check>
          {GROUPS.map((group) => (
            <div key={group} className="flex flex-col gap-1">
              <p className="pb-0.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{group}</p>
              {CASES.filter((item) => item.group === group).map((item) => (
                <button
                  key={item.id}
                  onClick={() => send(item.id)}
                  className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-left text-slate-200 transition-colors hover:border-white/40 hover:bg-white/10"
                >
                  <span className="block text-[13px] leading-snug font-medium">{item.title}</span>
                  <span className="block font-mono text-[10px] text-slate-400">{item.site.host}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </MockSidebar>
      {behind ? <Backdrop c={behind}>{appWindow}</Backdrop> : <Desk>{appWindow}</Desk>}
    </div>
  )
}
