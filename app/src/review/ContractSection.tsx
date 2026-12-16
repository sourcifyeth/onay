// The "Contract" section: the contract that the request calls, or that
// checks the signature. Its name, the state of its source code, its
// proxy, the lists that know it, and the answers of the security
// providers. The details open in the panel.

import { Address } from '../address/Address.tsx'
import { useKnown } from '../address/hooks.ts'
import { listNameTitle, nameIn, namingHit } from '../address/known.ts'
import type { ReactNode } from 'react'
import type { Contract } from '../gates/contracts.ts'
import { UNKNOWN } from '../gates/simulation.ts'
import { WarningIcon } from '../Icons.tsx'
import type { Hex } from '../messages.ts'
import { Logs } from './ChainData.tsx'
import {
  blockListsOf,
  checkLines,
  deploymentOf,
  providersOf,
  sourceNote,
  targetOf,
  trustedListsOf,
  type ProviderView,
  type TargetView,
} from './contract.ts'
import { useReview } from './context.ts'
import { useInteractions, type Interactions } from './hooks.ts'
import { PaneLink } from './Panel.tsx'
import { usePanel } from './panelContext.ts'
import { Alert, AlertMark, CheckMark, Fact, Hint, Negative, OutLink, Positive, Section, Spinner } from './parts.tsx'
import { accountOf } from './request.ts'
import { checksum } from './words.ts'
import { coinLabel, coinOf } from '../rpc/catalog.ts'

const OFAC = 'OFAC sanctions'

const Chip = ({ red = false, children }: { red?: boolean; children: ReactNode }) => (
  <span
    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ${
      red
        ? 'bg-light-coral-100/60 text-light-coral-800 ring-light-coral-300'
        : 'bg-[#f1f5fc] text-gray-800 ring-[#dbe4f5]'
    }`}
  >
    {children}
  </span>
)

const Cross = () => (
  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-gray-300 text-[9px] leading-none font-bold text-white">
    ×
  </span>
)

function RemoteLink({ place }: { place: TargetView['remote'][number] }) {
  return place.url ? <OutLink href={place.url}>{place.name}</OutLink> : <span>{place.name}</span>
}

const verifiedPlaces = (target: TargetView) => target.remote.filter((place) => place.state === 'verified')

// The state of the source code in a few words, with the remote sources
// on hover.
function SourceMark({ target }: { target: TargetView }) {
  const places = verifiedPlaces(target)
  const label =
    target.source === 'none' ? (
      <span className="flex items-center gap-1.5 text-sm font-medium text-amber-700">
        <WarningIcon className="h-4 w-4 shrink-0" />
        Source code not verified
      </span>
    ) : target.source === 'differs' ? (
      <span className="flex items-center gap-1.5 text-sm font-medium text-light-coral-800">
        <AlertMark className="h-4 w-4 text-light-coral-600" />
        Source code check failed on this machine
      </span>
    ) : target.source === 'remote' ? (
      <span className="flex items-center gap-1 text-sm font-medium text-gray-600">
        <CheckMark className="h-4 w-4 text-gray-400" />
        Verified on {places.map((place) => place.name).join(' and ')}, not checked here
      </span>
    ) : target.source === 'local' ? (
      <span className="flex items-center gap-1 text-sm font-medium text-green-700">
        <CheckMark className="h-4 w-4" />
        Source code verified
      </span>
    ) : (
      <span className="flex flex-wrap items-center gap-x-1.5 text-sm">
        {places.length > 0 && (
          <>
            <CheckMark className="h-4 w-4 text-gray-400" />
            <span className="font-medium text-gray-600">
              Verified on {places.map((place) => place.name).join(' and ')}
            </span>
            <span className="text-gray-300">·</span>
          </>
        )}
        <Spinner />
        <span className="text-gray-500">compiling on this machine</span>
      </span>
    )
  return (
    <Hint label={label}>
      {target.source === 'none' ? (
        <span className="flex items-center gap-2 text-base font-semibold text-amber-700">
          <WarningIcon className="h-5 w-5 shrink-0" />
          No verified source code
        </span>
      ) : target.source === 'differs' ? (
        <span className="block text-base font-semibold text-light-coral-800">
          This machine did not get the code on the chain from the source code
          {target.sourceReason && (
            <span className="block pt-1 text-xs font-normal text-gray-600">{target.sourceReason}</span>
          )}
        </span>
      ) : target.source === 'remote' ? (
        <span className="block text-base font-semibold text-gray-700">Not checked on this machine</span>
      ) : target.source === 'local' ? (
        <span className="flex items-center gap-2 text-base font-semibold text-green-700">
          <CheckMark className="h-5 w-5" />
          Verified on this machine
        </span>
      ) : (
        <span className="flex items-center gap-2.5 text-base font-semibold text-gray-600">
          <Spinner />
          Compiling on this machine
        </span>
      )}
      <span className="mt-3 block border-t border-gray-100 pt-3 text-xs text-gray-500">Remote sources</span>
      <ul className="pt-1">
        {target.remote.map((place) => (
          <li
            key={place.name}
            className={`flex items-center gap-2 py-0.5 ${place.state === 'verified' ? 'text-green-700' : 'text-gray-400'}`}
          >
            {place.state === 'verified' ? (
              <CheckMark className="h-3.5 w-3.5" />
            ) : place.state === 'running' ? (
              <Spinner />
            ) : (
              <Cross />
            )}
            <RemoteLink place={place} />
            {place.state === 'unknown' && <span className="text-xs">no answer</span>}
          </li>
        ))}
      </ul>
    </Hint>
  )
}

// The source code verification: where it is verified, with which
// settings, and the other contracts of the run.
function SourcePanel({ address }: { address: Hex }) {
  const { verification, context, request } = useReview()
  const contract = verification.contracts.find((item) => item.address === address)
  if (!contract) return null
  const target = targetOf(contract, verification, context, accountOf(request) ?? UNKNOWN)
  const implementations = [...(target.proxy?.implementations ?? [])].sort((a, b) => Number(b.used) - Number(a.used))
  return (
    <>
      <dl>
        <Fact label="This machine">
          {target.source === 'local' ? (
            <Positive>compiled the source code here, and the result is the code on the chain</Positive>
          ) : target.source === 'compiling' ? (
            <span className="flex items-center gap-2 text-gray-500">
              <Spinner />
              compiling the source code, to compare the result with the code on the chain
            </span>
          ) : target.source === 'differs' ? (
            <span className="flex items-start gap-2 text-light-coral-800">
              <AlertMark className="mt-[3px] h-3.5 w-3.5 text-light-coral-600" />
              <span className="min-w-0">
                compiled the source code of Sourcify here, and the result is not the code on the chain
                {target.sourceReason && <span className="block text-xs text-gray-600">{target.sourceReason}</span>}
              </span>
            </span>
          ) : (
            <Negative>no source code to compile</Negative>
          )}
        </Fact>
        <Fact label="Remote sources">
          {target.remote.map((place) =>
            place.state === 'verified' ? (
              <Positive key={place.name}>
                <RemoteLink place={place} />
                <span className="text-gray-500"> · {place.what ?? 'verified'}</span>
              </Positive>
            ) : place.state === 'running' ? (
              <span key={place.name} className="flex items-center gap-2 py-0.5 text-gray-500">
                <Spinner />
                <span>
                  <RemoteLink place={place} /> · asking
                </span>
              </span>
            ) : (
              <Negative key={place.name}>
                <RemoteLink place={place} /> ·{' '}
                {place.state === 'not verified' ? 'not verified' : `unknown${place.what ? ` · ${place.what}` : ''}`}
              </Negative>
            ),
          )}
        </Fact>
        {target.proxy && (
          <Fact label="Proxy for" sub={target.proxy.type ? `kind: ${target.proxy.type}` : undefined}>
            {implementations.map((item) => (
              <span key={item.address} className="block pb-2 last:pb-0">
                <span className="flex flex-wrap items-center gap-x-2">
                  <span className="font-medium">{item.name ?? 'Unknown contract'}</span>
                  {item.used && (
                    <span className="rounded bg-cerulean-blue-100 px-1.5 py-px text-[11px] font-medium text-cerulean-blue-700">
                      runs in this transaction
                    </span>
                  )}
                </span>
                <span className="block font-mono text-xs break-all text-gray-500">{item.address}</span>
              </span>
            ))}
          </Fact>
        )}
        {target.facts.map(([label, value]) => (
          <Fact key={label} label={label}>
            <span className="font-mono text-[13px] break-all">{value}</span>
          </Fact>
        ))}
        {target.others.length > 0 && (
          <Fact label="Other contracts called">
            {target.others.map((other) => (
              <span key={other.address} className="block pb-2 last:pb-0">
                <span className="flex flex-wrap items-center gap-x-2">
                  <span className="font-medium">{other.name}</span>
                  {other.state === 'unverified' ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-amber-700">
                      <WarningIcon className="h-3.5 w-3.5" />
                      no verified source code
                    </span>
                  ) : other.state === 'verified' ? (
                    <span className="flex items-center gap-1 text-xs text-green-700">
                      <CheckMark className="h-3 w-3" />
                      verified
                    </span>
                  ) : other.state === 'remote' ? (
                    <span className="text-xs text-gray-500">
                      verified on {other.by.join(' and ')}, not checked here
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Spinner />
                      checking the source code
                    </span>
                  )}
                </span>
                <span className="block font-mono text-xs break-all text-gray-500">{other.address}</span>
              </span>
            ))}
          </Fact>
        )}
      </dl>
      <Logs lines={checkLines(verification.lines, address)} />
    </>
  )
}

const Unknown = ({ running }: { running: boolean }) =>
  running ? (
    <span className="flex items-center gap-2 text-gray-500">
      <Spinner />
      asking
    </span>
  ) : (
    <span className="text-gray-400">not known</span>
  )

// The facts about the contract and its deployer.
function ContractPanel({ address }: { address: Hex }) {
  const { context, verification } = useReview()
  const profile = context?.profiles[address]
  if (!profile) {
    return (
      <p className="flex items-center gap-2 text-gray-500">
        <Spinner />
        Asking the chain and the explorers
      </p>
    )
  }
  const coin = coinOf(verification.chainId)
  const view = deploymentOf(profile, coin)
  const holdings = `${coinLabel(coin)} holdings`
  const running = context?.status === 'running'
  const { deployer } = view
  return (
    <dl>
      <Fact label="Deployed" sub={view.block !== null ? `block ${view.block.toLocaleString('en-US')}` : undefined}>
        {view.deployed ?? <Unknown running={running} />}
      </Fact>
      <Fact label="Creation transaction">
        {view.creationTx ? (
          <span className="font-mono text-[13px] break-all">{view.creationTx}</span>
        ) : (
          <Unknown running={running} />
        )}
      </Fact>
      <Fact label={holdings}>{view.balance ?? <Unknown running={running} />}</Fact>
      <Fact label="Deployer">
        {deployer ? (
          <>
            <Address address={deployer.address} look="value" full />
            <dl className="mt-2 border-l-2 border-gray-200 pl-4">
              <Fact narrow label="Kind">
                {deployer.kind ?? <Unknown running={running} />}
              </Fact>
              <Fact narrow label="Transactions sent">
                {deployer.sent ?? <Unknown running={running} />}
              </Fact>
              <Fact narrow label="First transaction">
                {deployer.first ?? <Unknown running={running} />}
              </Fact>
              <Fact narrow label={holdings}>
                {deployer.balance ?? <Unknown running={running} />}
              </Fact>
            </dl>
          </>
        ) : (
          <Unknown running={running} />
        )}
      </Fact>
    </dl>
  )
}

// The public Blockscout answered, because the PRO API refused the chain.
const OPEN_NOTE = 'The plan of your Blockscout key does not have this chain, so the public Blockscout answered.'

// `trusted`: the trusted lists that know the address. The warning of a
// provider stays next to them: the page does not choose between two claims.
function Provider({ provider, trusted }: { provider: ProviderView; trusted: string[] }) {
  return (
    <span className="block py-0.5">
      {provider.name}:{' '}
      {provider.state === 'running' ? (
        <span className="inline-flex items-center gap-1.5 text-gray-400">
          <Spinner />
          asking
        </span>
      ) : provider.state === 'unknown' ? (
        <span className="text-gray-400">
          {provider.answer}
          {provider.open && <span className="block text-xs">{OPEN_NOTE}</span>}
        </span>
      ) : (
        <Hint
          label={
            <span
              className={`border-b border-dotted ${
                provider.state === 'bad' ? 'border-light-coral-400 font-medium text-light-coral-800' : 'border-gray-400'
              }`}
            >
              {provider.answer}
            </span>
          }
        >
          {provider.state === 'bad' ? (
            <>
              <b className="block pb-1.5 font-semibold text-gray-900">Why {provider.name} warns</b>
              {provider.reasons.map((reason) => (
                <span key={reason.field} className="block pb-2">
                  <span className="font-medium text-light-coral-800">{reason.text}</span>
                  {reason.meaning && <span className="block">{reason.meaning}</span>}
                  <span className="block font-mono text-[11px] text-gray-400">{reason.field}</span>
                </span>
              ))}
              <span className="block">Source: {provider.sources.join(', ')}. It gives no reason for this address.</span>
              {trusted.length > 0 && (
                <span className="block pt-2">
                  {trusted.join(', ')} {trusted.length === 1 ? 'knows' : 'know'} this address. Onay shows both claims.
                </span>
              )}
            </>
          ) : (
            <>
              <b className="block pb-1.5 font-semibold text-gray-900">A claim of {provider.name}</b>
              {provider.name} has no warning for this address.
            </>
          )}
          {provider.open && <span className="block pt-2">{OPEN_NOTE}</span>}
        </Hint>
      )}
    </span>
  )
}

// How often the account used the contract before.
function InteractionLine({
  interactions,
  you,
  signature,
}: {
  interactions: Interactions
  you: string
  signature: boolean
}) {
  const who = (
    <>
      You (<Address address={you} plain />)
    </>
  )
  if (interactions.state === 'running') {
    return (
      <p className="flex items-center gap-2 pt-2 text-sm text-gray-500">
        <Spinner />
        Counting your earlier transactions to this contract
      </p>
    )
  }
  const known = interactions.state === 'known' ? interactions.count : null
  if (signature) {
    // A signature is not a transaction to the contract, so a count of
    // zero is usual here.
    if (known === null) return null
    return (
      <p className="pt-2 text-sm text-gray-600">
        {who} sent{' '}
        <span className="font-medium text-gray-900">
          {known === 0 ? 'no' : known.toLocaleString('en-US')} {known === 1 ? 'transaction' : 'transactions'}
        </span>{' '}
        to this contract before
      </p>
    )
  }
  if (known === 0) {
    return (
      <Alert tone="amber" className="mt-3">
        {who} <b className="font-semibold">never</b> interacted with this contract
      </Alert>
    )
  }
  return (
    <p className="pt-2 text-sm text-gray-600">
      {known !== null ? (
        <>
          {who} interacted{' '}
          <span className="font-medium text-gray-900">
            {known.toLocaleString('en-US')} {known === 1 ? 'time' : 'times'}
          </span>{' '}
          with this contract
        </>
      ) : (
        <>
          How often {who} interacted with this contract is not known
          {interactions.state === 'off' && ': Onay asks Etherscan for it, and the settings have no Etherscan API key'}
          {interactions.state === 'failed' && `: ${interactions.reason}`}
        </>
      )}
    </p>
  )
}

function Receiver({ contract, delegated }: { contract: Contract; delegated: boolean }) {
  const { context } = useReview()
  const account = context?.accounts[contract.address]
  const hits = account?.lists.state === 'known' ? account.lists.value.hits : []
  const blocked = blockListsOf(hits)
  return (
    <Section title="Receiver">
      {blocked.length > 0 && (
        <Alert tone="red" className="mb-4">
          <b className="font-semibold">{blocked.join(' and ')} reports this address.</b>
        </Alert>
      )}
      <p className="text-lg font-semibold text-gray-900">An account</p>
      <p className="pt-2 leading-relaxed">
        <Address address={contract.address} look="big" full />
      </p>
      <p className="pt-2 text-sm text-gray-600">
        {delegated
          ? 'This address is an account that runs the code of a contract (EIP-7702).'
          : 'This address is an account. It has no contract code.'}
      </p>
    </Section>
  )
}

function ContractCard({ contract, signature }: { contract: Contract; signature: boolean }) {
  const { verification, context, request } = useReview()
  const showPanel = usePanel()
  const you = accountOf(request)
  const target = targetOf(contract, verification, context, you ?? UNKNOWN)
  // The name of a trusted list is the title. The name in the source code
  // is then in the card of the address.
  const listed = namingHit(useKnown(contract.address).known.trusted)
  const note = sourceNote(target)
  const profile = context?.profiles[contract.address]
  const interactions = useInteractions(verification.chainId, you, contract.address, verification.head?.block ?? null)
  const hits = profile?.lists.state === 'known' ? profile.lists.value.hits : []
  const listsPending = !profile || profile.lists.state === 'pending'
  const blocked = blockListsOf(hits)
  const scams = blocked.filter((list) => list !== OFAC)
  const trusted = trustedListsOf(hits)
  const deployerBlocks = (profile?.blocked ?? []).filter((item) => item.of === 'deployer')
  const unverified = target.others.filter((other) => other.state === 'unverified')
  const proxy = target.proxy
  // Of many implementations, the page shows the ones that this
  // transaction runs, or the first three.
  const used = proxy?.implementations.filter((item) => item.used) ?? []
  const shown = used.length ? used : (proxy?.implementations.slice(0, 3) ?? [])
  const openSource = () =>
    showPanel({ title: 'Source code verification', wide: true, body: <SourcePanel address={contract.address} /> })
  return (
    <Section title="Contract">
      {scams.length > 0 && (
        <Alert tone="red" className="mb-4">
          <b className="font-semibold">{scams.join(' and ')} reports this contract as a scam.</b>
        </Alert>
      )}
      {blocked.includes(OFAC) && (
        <Alert tone="red" className="mb-4">
          <b className="font-semibold">This contract is on the OFAC sanctions list.</b>
        </Alert>
      )}
      {deployerBlocks.map((item) => (
        <Alert key={`${item.source} ${item.value}`} tone="red" className="mb-4">
          <b className="font-semibold">
            {item.source} reports the deployer of this contract: {item.value}.
          </b>
        </Alert>
      ))}
      {unverified.length > 0 && (
        <Alert tone="amber" className="mb-4">
          <b className="font-semibold">
            This transaction also calls {unverified.length}{' '}
            {unverified.length === 1 ? 'contract that has' : 'contracts that have'} no verified source code.
          </b>
          {unverified.map((other) => (
            <span key={other.address} className="block pt-0.5">
              <Address address={other.address} look="value" full />
            </span>
          ))}
          <span className="block pt-1 text-xs text-gray-600">Onay cannot read what this code does.</span>
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span title={listed ? listNameTitle(listed) : undefined} className="text-lg font-semibold text-gray-900">
          {(listed && nameIn(listed)) ?? target.name ?? 'Unknown contract'}
        </span>
        {proxy && (
          <Hint
            label={
              <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold tracking-wide text-gray-700 uppercase ring-1 ring-gray-300">
                Proxy
              </span>
            }
          >
            <b className="block pb-1.5 font-semibold text-gray-900">A proxy contract</b>
            <span className="block">
              This address holds the funds and the data, but its code is in another contract. The owner of the proxy can
              point it to new code.
            </span>
            {proxy.type && <span className="block pt-2 text-xs text-gray-500">Kind: {proxy.type}</span>}
          </Hint>
        )}
        <SourceMark target={target} />
      </div>
      <p className="pt-2 leading-relaxed">
        <Address
          address={target.address}
          look="big"
          full
          named
          code={note === null ? null : target.name}
          codeNote={note ?? undefined}
        />
      </p>
      {signature && (
        <p className="pt-2 text-sm text-gray-600">
          The message names this contract as its verifying contract: the contract that checks the signature.
        </p>
      )}
      {proxy && (
        <div className="mt-2 ml-1 border-l-2 border-gray-200 pl-4 text-sm text-gray-600">
          {proxy.implementations.length === 1 ? (
            <p>The code of this proxy is in:</p>
          ) : (
            <p>
              This proxy can run the code of{' '}
              <span className="font-medium text-gray-900">{proxy.implementations.length} contracts</span>.{' '}
              {shown.some((item) => item.used) ? 'This transaction runs:' : 'The first ones:'}
            </p>
          )}
          <ul className="pt-1">
            {shown.map((item) => (
              <li key={item.address} className="flex flex-wrap items-baseline gap-x-2 py-0.5">
                <span className="font-medium text-gray-900">{item.name ?? 'Unknown contract'}</span>
                <Address address={item.address} look="value" full named />
              </li>
            ))}
          </ul>
          {proxy.implementations.length > shown.length && (
            <p className="pt-1">
              <PaneLink onClick={openSource}>See all {proxy.implementations.length}</PaneLink>
            </p>
          )}
        </div>
      )}
      {you && <InteractionLine interactions={interactions} you={checksum(you)} signature={signature} />}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3 pt-4">
        {blocked.length > 0 && (
          <>
            <span className="text-xs text-gray-500">Found in these block lists</span>
            <span className="flex flex-wrap gap-2">
              {blocked.map((list) => (
                <Chip key={list} red>
                  <AlertMark className="h-3 w-3 text-light-coral-600" />
                  {list}
                </Chip>
              ))}
            </span>
          </>
        )}
        <span className="text-xs text-gray-500">Found in these trusted lists</span>
        <span className="flex flex-wrap gap-2">
          {listsPending ? (
            <span className="flex items-center gap-2 text-sm text-gray-400">
              <Spinner />
              reading the lists
            </span>
          ) : (
            trusted.length === 0 && <span className="text-sm text-gray-400">none</span>
          )}
          {trusted.map((list) => (
            <Chip key={list}>{list}</Chip>
          ))}
        </span>
        <span className="text-xs text-gray-500">Security providers</span>
        <span className="text-sm text-gray-900">
          {profile ? (
            providersOf(profile, context?.blockscoutRefused).map((provider) => (
              <Provider key={provider.name} provider={provider} trusted={trusted} />
            ))
          ) : (
            <span className="flex items-center gap-2 text-sm text-gray-400">
              <Spinner />
              asking
            </span>
          )}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 pt-5">
        <PaneLink onClick={openSource}>Source code verification details</PaneLink>
        <PaneLink
          onClick={() =>
            showPanel({ title: 'Contract details', wide: true, body: <ContractPanel address={contract.address} /> })
          }
        >
          Contract details
        </PaneLink>
      </div>
    </Section>
  )
}

// One card for each address that the request names.
export function ContractSection({ signature = false }: { signature?: boolean }) {
  const { verification } = useReview()
  const named = verification.contracts.filter(
    (contract) => contract.foundBy === 'request' && !contract.implementationOf,
  )
  return named.map((contract) => {
    const { helios } = contract
    const reading = helios.status === 'waiting' || helios.status === 'running'
    // Sourcify answered before the chain: the address is a contract.
    if (reading && contract.claim) {
      return <ContractCard key={contract.address} contract={contract} signature={signature} />
    }
    if (reading) {
      return (
        <Section key={contract.address} title="Contract">
          <p className="pb-2 leading-relaxed">
            <Address address={contract.address} look="big" full named />
          </p>
          <p className="flex items-center gap-2 text-sm text-gray-500">
            <Spinner />
            Reading the code of this address from the chain
          </p>
        </Section>
      )
    }
    if (helios.status === 'failed') {
      return (
        <Section key={contract.address} title="Contract">
          <p className="pb-3 leading-relaxed">
            <Address address={contract.address} look="big" full named />
          </p>
          <Alert tone="red">
            <b className="font-semibold">Onay could not read this address from the chain: {helios.reason}</b>
          </Alert>
        </Section>
      )
    }
    const code = helios.status === 'passed' ? helios.value.code : '0x'
    if (code === '0x' || code.startsWith('0xef0100')) {
      return <Receiver key={contract.address} contract={contract} delegated={code !== '0x'} />
    }
    return <ContractCard key={contract.address} contract={contract} signature={signature} />
  })
}
