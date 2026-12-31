// The review of one signing request: who asks, on which network, and the
// sections with the results of the checks. Each section shows its result
// when its check ends, and a small spinner until then. The page gives no
// verdict. The window frame draws the tab row above it.

import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { Address } from '../address/Address.tsx'
import { usePoisoned } from '../address/hooks.ts'
import { receiversOf, type Receiver } from '../address/receivers.ts'
import { AddressScopeContext } from '../address/scope.ts'
import { chainName } from '../chains.ts'
import { clearSigningFor, type ClearSigning } from '../clear-signing/store.ts'
import { contextFor, type Context } from '../context/store.ts'
import { alarmStore } from '../frame/alarms.ts'
import { compareStore } from '../gates/helios.ts'
import { requestKey, verificationFor } from '../gates/verification.ts'
import type { Hex, SigningRequest } from '../messages.ts'
import { reviewKey } from '../rpc/compare.ts'
import { AskSection } from './AskSection.tsx'
import { ChainAlarm, ChainDataLine } from './ChainData.tsx'
import { rpcAgreement } from './chainState.ts'
import { CompareSection } from './CompareSection.tsx'
import { blockListsOf } from './contract.ts'
import { ContractSection } from './ContractSection.tsx'
import { ReviewContext, type Review } from './context.ts'
import { useAddressFacts } from './hooks.ts'
import { PanelHost, PanelProvider } from './Panel.tsx'
import { PoisonAlerts } from './PoisonAlerts.tsx'
import { Alert, ChainIcon } from './parts.tsx'
import { accountOf, kindOf, siteOf, whatOf } from './request.ts'
import { empoweredOf, recognisedOf } from './signature.ts'
import { MessageSection, SignatureCompare, SignatureSimulation } from './signature.tsx'
import { SimulationSection } from './SimulationSection.tsx'
import { SiteLine, SiteMark } from './SiteMark.tsx'
import type { SiteCheck } from './site.ts'
import { useSite } from './siteStore.ts'
import { TransactionSection } from './TransactionSection.tsx'

const OUTCOME_TEXT = {
  fulfilled: 'The wallet signed this request.',
  rejected: 'The wallet did not sign this request.',
  // Onay cannot see the answer to a request through WalletConnect.
  closed: 'This request is closed. Check in your wallet if it signed.',
}

// A store that never changes, for a check that did not start.
const NOTHING = { subscribe: () => () => {}, getSnapshot: () => null }

// True if a block list reports the site, a contract of the request, the
// spender of an allowance, or an address that a signature gives power
// to: the eye of the logo in the tab row then shows alarm.
function useAlarm(review: Review, signed: Hex[], scamSite: boolean): boolean {
  const { verification, context } = review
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

export function ReviewPage({ request }: { request: SigningRequest }) {
  const store = verificationFor(request)
  const verification = useSyncExternalStore(store.subscribe, store.getSnapshot)
  // Clear Signing and the lookups follow the run. They do not wait for
  // the compile of the source code.
  const done = verification.status !== 'running'
  const clearStore = verification.chain ? clearSigningFor(request, store) : NOTHING
  const contextStore = contextFor(request, store) ?? NOTHING
  const clearSigning = useSyncExternalStore<ClearSigning | null>(clearStore.subscribe, clearStore.getSnapshot)
  const context = useSyncExternalStore<Context | null>(contextStore.subscribe, contextStore.getSnapshot)
  const tallies = useSyncExternalStore(compareStore.subscribe, compareStore.getSnapshot)
  const { chain, head } = verification
  const tally = (chain && head && tallies[reviewKey(chain.id, head.block)]) || null
  const review: Review = { request, verification, clearSigning, context, tally }
  const split = rpcAgreement(head?.rpcs ?? [], tally) === 'split'
  // True while a check of the page still runs.
  const busy = !done || clearSigning?.status === 'running' || context?.status === 'running'

  const host = siteOf(request)
  const site = useSite(host)
  const signed = useMemo(() => empoweredOf(recognisedOf(request)), [request])
  const account = accountOf(request)
  const { chainId } = verification
  const scope = useMemo(() => ({ chainId, you: account }), [chainId, account])
  const run = verification.simulation.status === 'passed' ? verification.simulation.value : null
  const receivers = useMemo(() => receiversOf(run, signed), [run, signed])
  return (
    <AddressScopeContext.Provider value={scope}>
      <Page {...{ request, review, receivers, signed, site, host, busy, split }} />
    </AddressScopeContext.Provider>
  )
}

// The page, inside the scope of its addresses.
function Page({
  request,
  review,
  receivers,
  signed,
  site,
  host,
  busy,
  split,
}: {
  request: SigningRequest
  review: Review
  receivers: Receiver[]
  signed: Hex[]
  site: SiteCheck | null
  host: string | null
  busy: boolean
  split: boolean
}) {
  const { verification } = review
  const poison = usePoisoned(receivers)
  const alarmed = useAlarm(review, signed, site?.state === 'scam') || poison.length > 0
  // The tab of the request shows the alarm, also while another page is open.
  const key = requestKey(request)
  useEffect(() => alarmStore.report(key, alarmed), [key, alarmed])
  const message = kindOf(request) === 'message'
  const account = accountOf(request)
  const { chainId } = verification
  // A plain message names no network and no contract.
  const onChain = chainId !== null
  const what = whatOf(request)

  return (
    <ReviewContext.Provider value={review}>
      <PanelProvider>
        <div className="mx-auto w-full max-w-4xl" data-busy={busy}>
          {request.outcome && (
            <p className="mb-6 rounded-2xl bg-white px-6 py-3 text-sm text-gray-700 ring-1 ring-gray-200">
              <b className="font-semibold text-gray-900">{OUTCOME_TEXT[request.outcome]}</b> The page stays here until
              you close the tab.
            </p>
          )}
          {split && <ChainAlarm />}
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
                <b className="font-semibold">Onay cannot check the site of this request.</b> The request comes from a
                frame that hides its address, so no list of sites applies.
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
                      <ChainIcon chainId={chainId} name={chainName(chainId)} />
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
                  <Address address={account} look="value" full plain />
                </span>
              )}
            </div>
          </header>
          <PoisonAlerts found={poison} />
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
        <PanelHost />
      </PanelProvider>
    </ReviewContext.Provider>
  )
}
