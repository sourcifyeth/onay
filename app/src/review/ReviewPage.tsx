// The review of one signing request: who asks, on which network, and the
// sections with the results of the checks. Each section shows its result
// when its check ends, and a small spinner until then. The page gives no
// verdict.

import { useMemo, useSyncExternalStore } from 'react'
import { chainName } from '../chains.ts'
import { clearSigningFor, type ClearSigning } from '../clear-signing/store.ts'
import { contextFor, type Context } from '../context/store.ts'
import { verificationFor } from '../gates/verification.ts'
import type { SigningRequest } from '../messages.ts'
import { AskSection } from './AskSection.tsx'
import { ChainDataLine } from './ChainData.tsx'
import { CompareSection } from './CompareSection.tsx'
import { blockListsOf } from './contract.ts'
import { ContractSection } from './ContractSection.tsx'
import { ReviewContext, type Review } from './context.ts'
import { useAddressFacts } from './hooks.ts'
import { OnayLogo, ThreatBubble } from './OnayLogo.tsx'
import { PanelHost, PanelProvider } from './Panel.tsx'
import { Alert } from './parts.tsx'
import { accountOf, kindOf, siteOf } from './request.ts'
import { empoweredOf, recognisedOf } from './signature.ts'
import { MessageSection, SignatureCompare, SignatureSimulation } from './signature.tsx'
import { SimulationSection } from './SimulationSection.tsx'
import { SiteLine, SiteMark } from './SiteMark.tsx'
import { useSite } from './siteStore.ts'
import { TransactionSection } from './TransactionSection.tsx'
import { checksum } from './words.ts'

// A store that never changes, for a check that did not start.
const NOTHING = { subscribe: () => () => {}, getSnapshot: () => null }

// What a method asks for.
const WHAT: Record<string, string> = {
  eth_sendTransaction: 'a transaction',
  eth_signTransaction: 'a transaction',
  wallet_sendCalls: 'a batch of transactions',
}

// True if a block list reports the site, a contract of the request, the
// spender of an allowance, or an address that a signature gives power
// to: the eye of the logo then shows alarm.
function useAlarm(review: Review, scamSite: boolean): boolean {
  const { request, verification, context } = review
  const signed = useMemo(() => empoweredOf(recognisedOf(request)), [request])
  const simulation = verification.simulation.status === 'passed' ? verification.simulation.value : null
  const effects = [simulation?.effects, simulation?.account?.effects].flatMap((state) =>
    state?.status === 'passed' ? [state.value] : [],
  )
  const spenders = effects.flatMap((effect) =>
    effect.permissions.filter((permission) => permission.after !== 0n).map((permission) => permission.spender),
  )
  const facts = useAddressFacts(
    verification.chain,
    verification.head?.block ?? null,
    [...spenders, ...signed],
    verification.chainId,
  )
  if (scamSite) return true
  if (Object.values(facts).some((fact) => fact.blockLists.length > 0)) return true
  const named = [...Object.values(context?.profiles ?? {}), ...Object.values(context?.accounts ?? {})]
  return named.some(
    (profile) =>
      profile !== undefined &&
      (profile.blocked.length > 0 ||
        (profile.lists.state === 'known' && blockListsOf(profile.lists.value.hits).length > 0)),
  )
}

export function ReviewPage({
  request,
  onBack,
  onSettings,
}: {
  request: SigningRequest
  onBack: () => void
  onSettings: () => void
}) {
  const store = verificationFor(request)
  const verification = useSyncExternalStore(store.subscribe, store.getSnapshot)
  // Clear Signing and the lookups take the result of the run, so they
  // start when the run ends.
  const done = verification.status !== 'running'
  const clearStore = done && verification.chain ? clearSigningFor(request, verification) : NOTHING
  const contextStore = done ? contextFor(request, verification) : NOTHING
  const clearSigning = useSyncExternalStore<ClearSigning | null>(clearStore.subscribe, clearStore.getSnapshot)
  const context = useSyncExternalStore<Context | null>(contextStore.subscribe, contextStore.getSnapshot)
  const review: Review = { request, verification, clearSigning, context }
  // True while a check of the page still runs.
  const busy = !done || clearSigning?.status === 'running' || context?.status === 'running'

  const host = siteOf(request)
  const site = useSite(host)
  const alarmed = useAlarm(review, site?.state === 'scam')
  const message = kindOf(request) === 'message'
  const account = accountOf(request)
  const { chainId } = verification
  // A plain message names no network and no contract.
  const onChain = chainId !== null
  const what = request.signed ? 'a signed transaction' : (WHAT[request.method] ?? 'a message')

  return (
    <ReviewContext.Provider value={review}>
      <PanelProvider>
        <div className="@container min-h-screen bg-[#f1f4f9] font-sans" data-busy={busy}>
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3 shadow-[0_6px_16px_-6px_rgba(7,30,82,0.18)]">
            <span className="relative flex">
              <OnayLogo alarm={alarmed} />
              {alarmed && <ThreatBubble />}
            </span>
            <span className="flex items-center gap-5 font-mono text-xs text-gray-400">
              <button onClick={onBack} className="hover:text-gray-600">
                all requests
              </button>
              <button onClick={onSettings} className="hover:text-gray-600">
                settings
              </button>
            </span>
          </header>
          <main className="px-6 py-8 @min-[800px]:px-12">
            <div className="mx-auto w-full max-w-4xl">
              <header className="px-6 pb-7 @min-[800px]:px-9">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xl text-gray-600">
                  {host ? (
                    <>
                      <SiteMark host={host} site={site} />
                      <span>asks you to sign {what}</span>
                    </>
                  ) : request.source === 'paste' ? (
                    <span>You pasted {what}</span>
                  ) : (
                    <span>A page with no address asks you to sign {what}</span>
                  )}
                </div>
                <SiteLine site={site} />
                {!host && request.source !== 'paste' && (
                  <Alert tone="amber" className="mt-3">
                    <b className="font-semibold">Onay cannot check the site of this request.</b> The request comes from
                    a frame that hides its address, so no list of sites applies.
                  </Alert>
                )}
                {verification.stopped && (
                  <Alert tone="red" className="mt-3">
                    <b className="font-semibold">Onay could not check this request: {verification.stopped}.</b>
                  </Alert>
                )}
                <div className="flex flex-col items-start gap-y-2 pt-3 text-sm">
                  {onChain && (
                    <>
                      <span className="flex items-center gap-2">
                        <span className="text-gray-500">Network</span>
                        <span className="flex items-center gap-1.5 font-medium text-gray-900">
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#627eea] text-[9px] text-white">
                            Ξ
                          </span>
                          {chainName(chainId)}
                        </span>
                        <span className="text-xs text-gray-400">chainId: {chainId}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-gray-500">Chain data</span>
                        <ChainDataLine />
                      </span>
                    </>
                  )}
                  {account && (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-gray-500">{message ? 'Your Account:' : 'From Your Account:'}</span>
                      <span className="font-mono text-xs text-gray-600">{checksum(account)}</span>
                    </span>
                  )}
                </div>
              </header>
              <div className="flex flex-col gap-5">
                {message ? (
                  <>
                    <SignatureSimulation />
                    <MessageSection />
                    <ContractSection signature />
                    <SignatureCompare />
                    <AskSection site={site} signature />
                  </>
                ) : (
                  <>
                    <SimulationSection />
                    <TransactionSection />
                    <ContractSection />
                    <CompareSection />
                    <AskSection site={site} />
                  </>
                )}
              </div>
            </div>
          </main>
          <PanelHost />
        </div>
      </PanelProvider>
    </ReviewContext.Provider>
  )
}
