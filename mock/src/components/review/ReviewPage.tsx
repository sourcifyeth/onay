// The mock of the review page. Each case is one real transaction. The sidebar on the left is the
// case browser: it belongs to the mock, not to Onay. The view switches at its bottom change how the
// page is drawn, not what the case is.
import { useEffect, useState } from 'react'
import { CASES, GROUPS, caseOf } from '../../data/cases'
import type { RealCase } from '../../data/cases/types'
import { PaneLink, PanelProvider, usePanel } from '../cases/SidePanel'
import { Address } from '../address/Address'
import { OnayLogo } from '../OnayLogo'
import { Backdrop } from './Backdrop'
import { ChainDataLine } from './ChainData'
import { CaseProvider } from './CaseProvider'
import { ChecksContext, useCase, useChecks } from './context'
import { ChainDataPanel } from './panels'
import { Check, MacWindow, MockSidebar, Pick, ThreatBubble, WIDTHS } from './parts'
import { AskSection, CompareSection, ContractSection, SimulationSection, TransactionSection } from './sections'
import { MessageSection, SignatureAsk, SignatureCompare, SignatureSimulation } from './signature'
import { SiteLine, SiteMark } from './SiteMark'

/** the content of the app window for one case */
export function Review() {
  const c = useCase()
  const chainDone = useChecks().chain
  const showPanel = usePanel()
  const signature = c.signature
  // a plain message names no network and no contract, so the page reads nothing from the chain for it
  const onChain = signature?.form !== 'message'
  return (
    <div className="mx-auto w-full max-w-4xl">
      {c.chainData === 'rpc-none' && chainDone && onChain && (
        // the chain data is the base of the whole page, so this problem shows above all of it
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
            Onay asked 3 RPCs. In some reads, no 2 RPCs gave the same answer. Onay cannot tell which one is right. The
            amounts and the other values on this page come from the first RPC that answered, and they can be wrong.
          </p>
          <p className="pt-3">
            <PaneLink
              onClick={() =>
                showPanel({ title: 'Chain data', wide: true, body: <ChainDataPanel c={c} done={chainDone} /> })
              }
              className="text-sm font-semibold text-white"
            >
              See how the RPCs answered
            </PaneLink>
          </p>
        </div>
      )}
      <header className="px-6 pb-7 @min-[800px]:px-9">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xl text-gray-600">
          <SiteMark site={c.site} />
          <span>asks you to sign a {signature ? 'message' : 'transaction'}</span>
        </p>
        <SiteLine site={c.site} />
        <div className="flex flex-col items-start gap-y-2 pt-3 text-sm">
          {onChain && (
            <>
              <span className="flex items-center gap-2">
                <span className="text-gray-500">Network</span>
                <span className="flex items-center gap-1.5 font-medium text-gray-900">
                  <img src="chains/1.png" alt="" className="h-4 w-4 shrink-0 rounded-full object-contain" />
                  {c.network.name}
                </span>
                <span className="text-xs text-gray-400">chainId: {c.network.chainId}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="text-gray-500">Chain data</span>
                <ChainDataLine />
              </span>
            </>
          )}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-gray-500">{signature ? 'Your Account:' : 'From Your Account:'}</span>
            {c.from.name && <span className="font-medium text-gray-900">{c.from.name}</span>}
            <Address address={c.from.address} look="value" full plain />
          </span>
        </div>
      </header>
      <div className="flex flex-col gap-5">
        {signature ? (
          <>
            <SignatureSimulation />
            <MessageSection />
            <ContractSection />
            <SignatureCompare />
            <SignatureAsk />
          </>
        ) : (
          <>
            <SimulationSection />
            <TransactionSection />
            <ContractSection />
            <CompareSection />
            <AskSection />
          </>
        )}
      </div>
    </div>
  )
}

/** the cases of the mock, in groups. A click opens a case. */
function CaseBrowser({ current, onPick }: { current: RealCase; onPick: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <span className="font-mono text-[11px] tracking-wide text-slate-500 uppercase">
        mock · {CASES.length} cases from mainnet
      </span>
      {GROUPS.map((group) => (
        <div key={group} className="flex flex-col gap-1">
          <p className="pb-0.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{group}</p>
          {CASES.filter((item) => item.group === group).map((item) => (
            <button
              key={item.id}
              onClick={() => onPick(item.id)}
              aria-current={item.id === current.id}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors ${
                item.id === current.id
                  ? 'border-[#159BFA] bg-[#159BFA]/20 text-white'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/40 hover:bg-white/10'
              }`}
            >
              <span className="block text-[13px] leading-snug font-medium">{item.title}</span>
              <span className="flex flex-wrap gap-1 pt-1">
                {item.tags.map((tag) => (
                  <span key={tag} className="rounded bg-white/10 px-1.5 py-px font-mono text-[10px] text-slate-300">
                    {tag}
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

/** what the open case is, and where its data comes from */
function CaseNote({ c }: { c: RealCase }) {
  const day = new Date(c.source.time).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return (
    <div className="rounded-lg bg-white/5 px-3 py-3 text-xs leading-relaxed text-slate-300 ring-1 ring-white/10">
      <p className="font-semibold text-white">{c.title}</p>
      <p className="pt-1">{c.purpose}</p>
      <p className="pt-2 text-slate-400">
        {!c.signature
          ? 'A real transaction of '
          : c.signature.usedBy
            ? `A real signature. The page rebuilds the signed data from ${c.signature.usedBy.what}, and the signature over it gives this account. That transaction is of `
            : 'A message made by hand, for a real account. The page reads the chain at '}
        {day}
        {c.signature?.usedBy ? '. The page reads the block before it: block ' : ', block '}
        {c.source.block.toLocaleString('en-US')}.{' '}
        {c.source.explorer && c.source.txHash && (
          <a
            href={c.source.explorer}
            target="_blank"
            rel="noreferrer"
            className="text-[#6cc0ff] underline underline-offset-2"
          >
            {c.source.txHash.slice(0, 10)}…
          </a>
        )}
      </p>
      <p className="pt-1 text-slate-400">Chosen by hand, not from the chain: {c.handSet.join('; ')}.</p>
    </div>
  )
}

const param = (name: string) => new URLSearchParams(window.location.search).get(name)

export function ReviewPage() {
  const [caseId, setCaseId] = useState(() => caseOf(param('case')).id)
  const [width, setWidth] = useState(960)
  // the slow checks that still run
  const [chainRuns, setChainRuns] = useState(false)
  const [sourceRuns, setSourceRuns] = useState(false)
  const c = caseOf(caseId)
  // the eye shows alarm for a phishing site, and for a contract or a spender on a block list
  const alarmed =
    c.site.state === 'scam' ||
    c.blockLists.length > 0 ||
    c.allowances.some((allowance) => allowance.blockLists.length > 0) ||
    Boolean(c.signature?.safeTx?.toBlockLists.length)

  // the address names the case, so that a link opens the same page
  useEffect(() => {
    window.history.replaceState(null, '', `?case=${caseId}`)
  }, [caseId])
  // Alt with the up or the down arrow key goes to the case before or after
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLTextAreaElement || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
      const at = CASES.findIndex((item) => item.id === caseId)
      const next = CASES[at + (event.key === 'ArrowDown' ? 1 : -1)]
      if (next && event.altKey) setCaseId(next.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [caseId])

  return (
    <div className="flex h-screen overflow-hidden bg-[#0d1424]">
      <MockSidebar>
        <CaseNote c={c} />
        <CaseBrowser current={c} onPick={setCaseId} />
        <div className="flex flex-col gap-4 border-t border-white/10 pt-5">
          <span className="font-mono text-[11px] tracking-wide text-slate-500 uppercase">view</span>
          <span className="flex flex-col items-start gap-1.5 text-xs text-slate-400">
            window width
            <Pick
              value={String(width)}
              options={WIDTHS.map((w) => [String(w), `${w} px`])}
              onChange={(w) => setWidth(Number(w))}
            />
          </span>
          <span className="flex flex-col items-start gap-1.5 text-xs text-slate-400">
            slow checks that still run
            <Check checked={chainRuns} onChange={setChainRuns}>
              chain data check
            </Check>
            <Check checked={sourceRuns} onChange={setSourceRuns}>
              local verification
            </Check>
          </span>
        </div>
      </MockSidebar>
      <CaseProvider value={c}>
        <ChecksContext.Provider value={{ chain: !chainRuns, source: !sourceRuns }}>
          <Backdrop c={c}>
            {/* a new case starts with a closed panel and a page at its top */}
            <PanelProvider key={c.id}>
              <MacWindow title="Onay" width={width}>
                <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3 shadow-[0_6px_16px_-6px_rgba(7,30,82,0.18)]">
                  {/* the eye shows alarm for a phishing site and for a scam contract, and it says so */}
                  <span className="relative flex">
                    <OnayLogo alarm={alarmed} />
                    {alarmed && <ThreatBubble />}
                  </span>
                  <span className="font-mono text-xs text-gray-400">settings</span>
                </header>
                <main className="px-6 py-8 @min-[800px]:px-12">
                  <Review />
                </main>
              </MacWindow>
            </PanelProvider>
          </Backdrop>
        </ChecksContext.Provider>
      </CaseProvider>
    </div>
  )
}
