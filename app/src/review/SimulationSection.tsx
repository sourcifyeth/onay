// The "Simulation Results" section: what leaves and what enters the
// account, as two columns, and the allowances. The details of the run
// open in the panel.

import { MAX_TOKENS, type Effects } from '../gates/effects.ts'
import { reverted, UNKNOWN, type Simulation } from '../gates/simulation.ts'
import type { Verification } from '../gates/verification.ts'
import { createdContracts, errorOf, nameOf, sourceOf, warningText, type Owner } from '../simulationCard.ts'
import { bookText } from '../context/book.ts'
import type { AddressFacts } from './addresses.ts'
import { useReview } from './context.ts'
import { SIGNATURE_SOURCE } from '../gates/errors.ts'
import { useAddressFacts, useErrorNames, usePrices, useTokenLists } from './hooks.ts'
import { usePanel } from './panelContext.ts'
import { Alert, Loading, Section, Spinner } from './parts.tsx'
import { SimulationPanel } from './SimulationPanel.tsx'
import {
  allowancesOf,
  changesOf,
  pricedTokens,
  totalText,
  type AllowanceView,
  type ChangeView,
  type TokenSources,
} from './simulation.ts'
import { TokenHint, TokenIcon } from './tokens.tsx'
import { checksum, count, dollarText, short } from './words.ts'

const PRICE_SOURCE = 'A price of DefiLlama. Onay did not check it on this machine.'
const NAME_SOURCE =
  'The name of the source code that Sourcify holds for this address. Onay did not check it on this machine.'

// One side of the balance changes: what leaves, or what arrives, with
// the total at the bottom.
export function ChangeColumn({
  title,
  sign,
  changes,
  asked,
  asking = false,
  align = 'left',
}: {
  title: string
  sign: ChangeView['sign']
  changes: ChangeView[]
  asked: string[]
  // True while the prices are on the way.
  asking?: boolean
  // The side of a row that the details of its token line up with.
  align?: 'left' | 'right'
}) {
  const rows = changes.filter((change) => change.sign === sign)
  return (
    <div className="flex flex-col">
      <p className="border-b border-gray-200 pb-1.5 text-[11px] font-medium tracking-wide text-gray-400 uppercase">
        {title}
      </p>
      <ul className="flex-1 divide-y divide-gray-100">
        {rows.map((change, index) => (
          <li key={index} className="relative flex items-start gap-2.5 py-2">
            <TokenHint token={change.token} asked={asked} align={align} className="flex min-w-0 items-start gap-2.5">
              <TokenIcon token={change.token} />
              <span
                className={`min-w-0 text-base leading-6 font-medium break-words ${sign === '−' ? 'text-[#ec5151]' : 'text-[#27c193]'}`}
              >
                <span className="whitespace-nowrap">
                  {change.sign} {change.token.nft ? change.token.symbol : change.amount}
                </span>{' '}
                {change.token.nft ? change.amount : change.token.symbol}
              </span>
            </TokenHint>
            <span
              title={change.usd !== null ? PRICE_SOURCE : undefined}
              className="ml-auto shrink-0 text-sm leading-6 text-gray-500"
            >
              {change.usd !== null ? (
                `≈ ${dollarText(change.usd)}`
              ) : change.token.nft ? (
                'NFT'
              ) : asking ? (
                <Spinner />
              ) : (
                'no price'
              )}
            </span>
          </li>
        ))}
        {rows.length === 0 && <li className="py-2 text-base leading-6 font-medium text-gray-400">Nothing</li>}
      </ul>
      <p className="flex items-baseline justify-between border-t border-gray-200 pt-2.5 text-sm">
        <span className="text-gray-500">Total {title.toLowerCase()}</span>
        <span className="font-semibold text-gray-900">{asking ? <Spinner /> : totalText(rows, dollarText)}</span>
      </p>
    </div>
  )
}

// The allowances of a request. For a signature (`signed`), no allowance
// exists yet: the one who holds the signature can set it.
export function AllowanceList({
  allowances,
  facts,
  asked,
  owner = 'you',
  signed = false,
  pending = false,
}: {
  allowances: (AllowanceView & { expires?: string | null; deadline?: string })[]
  // The facts about each spender, by its address in lower case.
  facts: Record<string, AddressFacts>
  asked: string[]
  owner?: Owner
  signed?: boolean
  // True while the facts of a spender can still arrive.
  pending?: boolean
}) {
  return (
    <ul className="divide-y divide-gray-100 border-y border-gray-200">
      {allowances.map((allowance, index) => {
        const spender = facts[allowance.spender.toLowerCase()]
        const loud = allowance.amount === 'unlimited' || allowance.amount === 'all'
        const name = spender?.name ?? (signed ? 'An address with no name' : 'an address with no name')
        return (
          <li key={index} className="relative py-2.5 text-sm text-gray-700">
            {signed ? '' : owner === 'you' ? 'You allow ' : 'It allows '}
            {!spender && pending ? (
              <span className="inline-flex align-middle">
                <Spinner />
              </span>
            ) : (
              <span title={spender?.name ? NAME_SOURCE : undefined} className="font-medium text-gray-900">
                {name}
              </span>
            )}{' '}
            <span className="font-mono text-xs text-gray-500">{short(allowance.spender)}</span>{' '}
            {typeof spender?.book === 'string' && (
              <span className="text-xs font-medium text-green-700">({bookText(spender.book)}) </span>
            )}
            {allowance.revoked ? 'can no longer spend' : signed ? 'can spend' : 'to spend'}{' '}
            <TokenHint
              token={allowance.token}
              asked={asked}
              className={`inline-flex items-center gap-1.5 align-bottom text-base font-medium whitespace-nowrap ${
                loud ? 'text-amber-700' : 'text-gray-900'
              }`}
            >
              {allowance.revoked
                ? ''
                : allowance.amount === 'all'
                  ? owner === 'you'
                    ? 'all your'
                    : 'all its'
                  : allowance.amount}
              <TokenIcon small token={allowance.token} />
              {allowance.token.symbol}
            </TokenHint>
            {allowance.deadline !== undefined && (
              <span className="block pt-1.5 text-xs leading-relaxed text-gray-500">
                {allowance.expires === null || allowance.expires === undefined
                  ? 'The allowance has no end date.'
                  : allowance.expires === 'never'
                    ? 'The allowance has no practical end date.'
                    : allowance.expires === 'block'
                      ? 'The allowance ends with the block that uses the signature. In that block, the spender can take the amount.'
                      : `The allowance ends on ${allowance.expires}.`}{' '}
                {allowance.deadline === 'never'
                  ? 'The signature has no practical end date: its holder can use it at any time.'
                  : `Its holder can use the signature until ${allowance.deadline}.`}
              </span>
            )}
            {spender?.kind === 'account' && !allowance.revoked && (
              <Alert tone="amber" className="mt-2">
                <b className="font-semibold">This spender is an account, not a contract.</b>
              </Alert>
            )}
            {spender?.kind === 'delegated' && !allowance.revoked && (
              <Alert tone="amber" className="mt-2">
                <b className="font-semibold">
                  This spender is an account, not a contract. It runs the code of a delegate (EIP-7702).
                </b>
              </Alert>
            )}
            {spender && spender.blockLists.length > 0 && (
              <Alert tone="red" className="mt-2">
                <b className="font-semibold">{spender.blockLists.join(' and ')} reports this address as a scam.</b>
              </Alert>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// The balance changes and the allowances of one account.
function Effect({
  effects,
  owner,
  verification,
  sources,
}: {
  effects: Effects
  owner: Owner
  verification: Verification
  sources: TokenSources & { asked: string[] }
}) {
  const { prices, asking } = usePrices(sources.chainId, pricedTokens(effects))
  const changes = changesOf(effects, sources, prices)
  const allowances = allowancesOf(effects, sources)
  const facts = useAddressFacts(
    verification.chain,
    verification.head?.block ?? null,
    allowances.map((allowance) => allowance.spender),
    verification.chainId,
  )
  const mine = owner === 'you'
  return (
    <>
      {effects.unchecked > 0 && (
        <Alert tone="amber" className="mb-4">
          <b className="font-semibold">
            {mine ? 'The list of your assets is incomplete.' : 'The list of the assets of the account is incomplete.'}
          </b>{' '}
          The transaction touches {count(MAX_TOKENS + effects.unchecked, 'contract')} that could hold an asset of{' '}
          {mine ? 'yours' : 'the account'}. Onay asked only the first {MAX_TOKENS}, so an asset can move without a row
          below.
        </Alert>
      )}
      {effects.warnings.map((warning) => (
        <Alert key={`${warning.token} ${warning.direction}`} tone="amber" className="mb-4">
          <b className="font-semibold">{warningText(warning, effects.tokens, owner)}</b>{' '}
          <span className="block pt-0.5 text-xs text-gray-600">
            The contract {short(warning.token)} emitted the event
            {sourceOf(warning.token, verification.contracts) === 'unverified'
              ? ', and its source code is not verified'
              : ''}
            . Its own answer shows no change for {mine ? 'you' : 'the account'}. A contract can emit any event: an event
            alone is no proof.
          </span>
        </Alert>
      ))}
      <p className="pb-2 text-xs font-medium text-gray-500">Token balance changes</p>
      {changes.length === 0 ? (
        <p className="pb-1 text-base font-medium text-gray-400">
          {mine ? 'No token leaves or enters your account' : 'No token leaves or enters the account'}
        </p>
      ) : (
        <div className="grid gap-x-10 gap-y-5 @min-[620px]:grid-cols-2">
          <ChangeColumn title="Out" sign="−" changes={changes} asked={sources.asked} asking={asking} />
          <ChangeColumn title="In" sign="+" changes={changes} asked={sources.asked} asking={asking} align="right" />
        </div>
      )}
      {allowances.length > 0 && (
        <>
          <p className="pt-5 pb-2 text-xs font-medium text-gray-500">Allowances</p>
          <AllowanceList
            allowances={allowances}
            facts={facts}
            asked={sources.asked}
            owner={owner}
            pending={verification.chain !== null && verification.head !== null}
          />
        </>
      )}
    </>
  )
}

function Result({ simulation, verification }: { simulation: Simulation; verification: Verification }) {
  const sources = useTokenLists(verification.chainId ?? 0)
  const you = simulation.calls[0]?.call.from ?? UNKNOWN
  const failed = simulation.calls.flatMap((call) => call.frames.slice(0, 1)).find((frame) => frame.error !== null)
  const named = failed ? errorOf(failed, verification.contracts) : null
  // A custom error that no verified ABI of the run has: the signature
  // database can name it, as a claim.
  const claimed = useErrorNames(failed?.revert ?? null, failed !== undefined && named === null)
  const claim = claimed?.length ? (claimed.length === 1 ? claimed[0] : `one of ${claimed.join(', ')}`) : null
  const { effects, account } = simulation
  const created = createdContracts(simulation)
  return (
    <>
      {reverted(simulation) && (
        <Alert tone="red" className="mb-4">
          <b className="font-semibold">
            The transaction fails in the simulation: {named?.text ?? claim ?? failed?.error ?? 'reverted'}
          </b>
          {!named && claim && (
            <span className="block pt-0.5 text-xs text-gray-600">
              The name of the error is a claim of {SIGNATURE_SOURCE}. No verified ABI of the run has this error.
            </span>
          )}
        </Alert>
      )}
      {effects.status === 'passed' && (
        <Effect effects={effects.value} owner="you" verification={verification} sources={sources} />
      )}
      {effects.status === 'failed' && (
        <Alert tone="amber">
          <b className="font-semibold">Onay could not read the balance changes: {effects.reason}.</b>
        </Alert>
      )}
      {effects.status === 'skipped' && (
        <p className="pb-1 text-base font-medium text-gray-400">Nothing changes, because the transaction fails</p>
      )}
      {account && (
        <div className="mt-5 border-t border-gray-200 pt-5">
          <p className="pb-3 text-sm text-gray-700">
            The transaction makes the account{' '}
            {nameOf(account.address, verification.contracts, you) && (
              <span className="font-medium text-gray-900">{nameOf(account.address, verification.contracts, you)} </span>
            )}
            <span className="font-mono text-xs text-gray-500">{short(checksum(account.address))}</span> run a
            transaction of its own. If it is your account, such as a Safe that you own, these are your assets too.
          </p>
          {account.effects.status === 'passed' ? (
            <Effect effects={account.effects.value} owner="account" verification={verification} sources={sources} />
          ) : (
            <p className="text-sm text-amber-700">Its assets could not be read: {account.effects.reason}.</p>
          )}
        </div>
      )}
      {created.length > 0 && (
        <>
          <p className="pt-5 pb-2 text-xs font-medium text-gray-500">New contracts</p>
          <ul className="divide-y divide-gray-100 border-y border-gray-200">
            {created.map(({ address, creator }) => (
              <li key={address} className="py-2.5 text-sm text-gray-700">
                {creator === you ? 'You create' : `${short(checksum(creator))} creates`} a contract at{' '}
                <span className="font-mono text-xs break-all text-gray-900">{checksum(address)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

export function SimulationSection() {
  const { verification } = useReview()
  const showPanel = usePanel()
  const { simulation } = verification
  const details =
    simulation.status === 'passed'
      ? () =>
          showPanel({
            title: 'Simulation details',
            wide: true,
            body: <SimulationPanel />,
          })
      : undefined
  return (
    <Section title="Simulation Results" onDetails={details}>
      {(simulation.status === 'waiting' || simulation.status === 'running') && (
        <Loading>
          {verification.head ? 'Running the transaction on the state of the chain' : 'Waiting for the chain data'}
        </Loading>
      )}
      {simulation.status === 'skipped' && (
        <p className="text-sm text-gray-600">Onay did not simulate this request: {simulation.reason}.</p>
      )}
      {simulation.status === 'failed' && (
        <Alert tone="red">
          <b className="font-semibold">The simulation did not run: {simulation.reason}</b>
        </Alert>
      )}
      {simulation.status === 'passed' && <Result simulation={simulation.value} verification={verification} />}
    </Section>
  )
}
