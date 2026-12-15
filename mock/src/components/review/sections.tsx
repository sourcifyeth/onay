// The sections of the review page. Each one reads the case, which is a real transaction.
import { useState, type ReactNode } from 'react'
import type { AccountEffects, Change, ClearModel, EventWarning, RealCase } from '../../data/cases/types'
import { Address } from '../address/Address'
import { listNameTitle, namingHit, useKnown } from '../address/book'
import { WarningIcon } from '../Icons'
import { Hint } from '../cases/Hint'
import { AlertMark, CheckMark, InfoIcon, Spinner } from '../cases/marks'
import { PaneLink, usePanel } from '../cases/SidePanel'
import { ClearSigning } from './ClearSigning'
import { useCase, useChecks } from './context'
import { ContractPanel, SimulationPanel, SourcePanel } from './panels'
import { Bang, Seal, Tick } from './SiteMark'
import {
  AddressBookIcon,
  Alert,
  ArgList,
  ChatIcon,
  CopyButton,
  copyText,
  DataIcon,
  DIGEST_HELP,
  Fact,
  LLM_PROMPT,
  Section,
} from './parts'

/** whose claim a dollar value is, for its hover */
const PRICE_SOURCE = 'A price of DefiLlama. Onay did not check it on this machine.'
const NAME_SOURCE =
  'The name of the source code that Sourcify holds for this address. Onay did not check it on this machine.'

const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// ---------- Simulation Results ----------

/** what the page knows about one token of the simulation */
interface TokenFacts {
  symbol: string
  name?: string | null
  /** absent for ETH */
  address?: string
  /** the token lists of the user that hold the token */
  lists?: string[]
  nft?: boolean
  icon?: string
}

const factsOf = (change: Change): TokenFacts => ({ ...change, address: change.token })

/** 'native' is the coin of the network. An NFT has no state, because token lists hold only fungible tokens. */
const tokenState = (token: TokenFacts) =>
  !token.address ? 'native' : token.nft ? 'none' : token.lists?.length ? 'listed' : 'unlisted'

/** the seal of a token, in the form of the seal of the site: blue with a tick if a token list holds the token, amber with a mark if none does */
function TokenSeal({ known, size }: { known: boolean; size?: string }) {
  return (
    <Seal className={known ? 'text-[#1d9bf0]' : 'text-amber-500'} size={size}>
      {known ? <Tick /> : <Bang />}
    </Seal>
  )
}

/**
 * The icon of a token. If it does not load, the first letter of the symbol. A badge at the corner
 * says if a token list holds the token.
 */
function TokenIcon({ token, small = false }: { token: TokenFacts; small?: boolean }) {
  const [failed, setFailed] = useState(false)
  const state = tokenState(token)
  const size = small ? 'h-5 w-5' : 'h-6 w-6'
  return (
    <span className={`relative shrink-0 ${size}`}>
      {failed || !token.icon ? (
        // the letter stands for a picture, so it is not text of the page
        <span
          aria-hidden
          data-letter={token.symbol[0]}
          className={`flex items-center justify-center rounded-full bg-gray-200 text-[11px] font-semibold text-gray-600 before:content-[attr(data-letter)] ${size}`}
        />
      ) : (
        <img
          src={token.icon}
          alt=""
          onError={() => setFailed(true)}
          className={`rounded-full object-contain ${size}`}
        />
      )}
      {state !== 'none' && (
        <span className="absolute -top-1.5 -right-1.5">
          <TokenSeal known={state !== 'unlisted'} />
        </span>
      )}
    </span>
  )
}

/** a small button that copies an address */
function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={async () => {
        await copyText(address)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
      }}
      className="cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-medium text-cerulean-blue-600 ring-1 ring-gray-200 hover:bg-gray-50"
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

/** the details of a token: where it is known from, and its full address */
function TokenDetails({ token }: { token: TokenFacts }) {
  const c = useCase()
  const asked = c.tokenLists ?? []
  const state = tokenState(token)
  return (
    <span className="block cursor-default rounded-xl border border-gray-200 bg-white p-4 text-left text-sm leading-relaxed font-normal whitespace-normal text-gray-600 shadow-lg">
      <span className="flex items-center gap-2.5 pb-3">
        <TokenIcon token={token} />
        <span className="min-w-0">
          <b className="block font-semibold break-words text-gray-900">
            {state === 'native' ? c.coin.name : (token.name ?? token.symbol)}
          </b>
          <span className="block text-xs text-gray-500">
            {token.symbol}
            {token.nft && ' · NFT collection'}
          </span>
        </span>
      </span>
      {state === 'native' && (
        <span className="flex items-start gap-2 text-gray-800">
          <span className="mt-0.5">
            <TokenSeal known size="h-[18px] w-[18px]" />
          </span>
          <span>
            The currency of the network. It is not a token contract, so it has no address and nobody can make a copy of
            it.
            <span className="block pt-1.5 text-xs text-gray-500">
              {c.coin.symbol === 'native coin'
                ? 'The chain list of the app has no coin for this network. Onay counts the amount with 18 decimals.'
                : 'Its name and its decimals come from the chain list of ethereum-lists/chains.'}
            </span>
          </span>
        </span>
      )}
      {state === 'listed' && (
        <>
          <span className="flex items-center gap-2 font-medium text-gray-900">
            <TokenSeal known size="h-[18px] w-[18px]" />
            Found in your token lists
          </span>
          <span className="flex flex-wrap gap-1.5 pt-2 pl-6">
            {token.lists?.map((list) => (
              <span
                key={list}
                className="rounded-full bg-[#f1f5fc] px-2.5 py-0.5 text-xs font-medium text-gray-800 ring-1 ring-[#dbe4f5]"
              >
                {list}
              </span>
            ))}
          </span>
          {asked.length > (token.lists?.length ?? 0) && (
            <span className="block pt-1.5 pl-6 text-xs text-gray-500">
              Not in: {asked.filter((list) => !token.lists?.includes(list)).join(', ')}
            </span>
          )}
        </>
      )}
      {state === 'unlisted' && (
        <span className="block rounded-lg bg-amber-50 px-3 py-2 text-gray-800 ring-1 ring-amber-300">
          <span className="flex items-center gap-2 font-semibold text-gray-900">
            <TokenSeal known={false} size="h-[18px] w-[18px]" />
            Not in your token lists
          </span>
          <span className="block pt-1">
            Anyone can make a token with any name and symbol. Compare the address with a source that you trust.
          </span>
          <span className="block pt-1.5 text-xs text-gray-500">Looked up in: {asked.join(', ')}</span>
        </span>
      )}
      {state === 'none' && (
        <span className="block">
          Token lists hold only fungible tokens, so Onay did not look up this collection in them.
        </span>
      )}
      {token.address && (
        <span className="mt-3 block border-t border-gray-100 pt-3">
          <span className="flex items-center justify-between pb-1 text-xs text-gray-500">
            {token.nft ? 'Collection address' : 'Token address'}
            <CopyAddress address={token.address} />
          </span>
          <span className="block font-mono text-xs break-all text-gray-900 select-all">{token.address}</span>
        </span>
      )}
      {state !== 'native' && (
        <span className="block pt-3 text-xs text-gray-500">
          The name and the symbol are the answers of the token contract.
          {state === 'listed' && ' A token list is a claim of its publisher.'}
        </span>
      )}
    </span>
  )
}

/**
 * A token with its details on hover. The details line up with the row that holds the token: that
 * row must be `relative`.
 */
function TokenHint({
  token,
  align = 'left',
  className,
  children,
}: {
  token: TokenFacts
  /** the side of the row that the details line up with */
  align?: 'left' | 'right'
  className: string
  children: ReactNode
}) {
  return (
    <span
      tabIndex={0}
      className={`group/token cursor-help rounded outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400 ${className}`}
    >
      {children}
      <span
        role="tooltip"
        className={`invisible absolute top-full z-20 -mt-2 w-96 max-w-[calc(100vw-3rem)] pt-2 opacity-0 transition-opacity group-hover/token:visible group-hover/token:opacity-100 group-focus-within/token:visible group-focus-within/token:opacity-100 ${
          align === 'right' ? 'right-0' : 'left-0'
        }`}
      >
        <TokenDetails token={token} />
      </span>
    </span>
  )
}

/** one side of the balance changes: what leaves, or what arrives, with the total at the bottom */
export function ChangeColumn({
  title,
  sign,
  changes,
  align = 'left',
}: {
  title: string
  sign: Change['sign']
  changes: Change[]
  /** the side of a row that the details of its token line up with */
  align?: 'left' | 'right'
}) {
  const rows = changes.filter((change) => change.sign === sign)
  const priced = rows.filter((change) => change.usd !== null)
  const total = priced.reduce((sum, change) => sum + (change.usd ?? 0), 0)
  return (
    <div className="flex flex-col">
      <p className="border-b border-gray-200 pb-1.5 text-[11px] font-medium tracking-wide text-gray-400 uppercase">
        {title}
      </p>
      <ul className="flex-1 divide-y divide-gray-100">
        {rows.map((change, i) => (
          <li key={i} className="relative flex items-start gap-2.5 py-2">
            <TokenHint token={factsOf(change)} align={align} className="flex min-w-0 items-start gap-2.5">
              <TokenIcon token={factsOf(change)} />
              <span
                className={`min-w-0 text-base leading-6 font-medium break-words ${sign === '−' ? 'text-[#ec5151]' : 'text-[#27c193]'}`}
              >
                <span className="whitespace-nowrap">
                  {change.sign} {change.nft ? change.symbol : change.amount}
                </span>{' '}
                {change.nft ? change.amount : change.symbol}
              </span>
            </TokenHint>
            <span
              title={change.usd !== null ? PRICE_SOURCE : undefined}
              className="ml-auto shrink-0 text-sm leading-6 text-gray-500"
            >
              {change.usd !== null ? `≈ ${usd(change.usd)}` : change.nft ? 'NFT' : 'no price'}
            </span>
          </li>
        ))}
        {rows.length === 0 && <li className="py-2 text-base leading-6 font-medium text-gray-400">Nothing</li>}
      </ul>
      <p className="flex items-baseline justify-between border-t border-gray-200 pt-2.5 text-sm">
        <span className="text-gray-500">Total {title.toLowerCase()}</span>
        <span className="font-semibold text-gray-900">
          {rows.length > 0 && priced.length < rows.length
            ? priced.length
              ? `≈ ${usd(total)} + no price`
              : 'unknown'
            : `≈ ${usd(total)}`}
        </span>
      </p>
    </div>
  )
}

/**
 * The allowances of a request. For a signature (`signed`), no allowance exists yet: the one who holds
 * the signature can set it, so each row also says until when.
 */
export function AllowanceList({
  allowances,
  signed = false,
  owner = 'you',
}: {
  allowances: RealCase['allowances']
  signed?: boolean
  /** whose allowances these are: the account of the user, or the account that the call makes run a transaction */
  owner?: 'you' | 'account'
}) {
  return (
    <ul className="divide-y divide-gray-100 border-y border-gray-200">
      {allowances.map((allowance, i) => (
        <li key={i} className="relative py-2.5 text-sm text-gray-700">
          {signed ? '' : owner === 'you' ? 'You allow ' : 'It allows '}
          <Address
            address={allowance.spender}
            own={allowance.spenderName}
            ownTitle={NAME_SOURCE}
            fallback={signed ? 'An address with no name' : 'an address with no name'}
          />{' '}
          {signed ? 'can spend' : 'to spend'}{' '}
          <TokenHint
            token={{
              symbol: allowance.token,
              name: allowance.tokenName,
              address: allowance.tokenAddress,
              lists: allowance.tokenLists,
              icon: allowance.icon,
            }}
            className={`inline-flex items-center gap-1.5 align-bottom text-base font-medium whitespace-nowrap ${
              allowance.amount === 'unlimited' || allowance.amount === 'all' ? 'text-amber-700' : 'text-gray-900'
            }`}
          >
            {allowance.amount === 'all' ? (owner === 'you' ? 'all your' : 'all its') : allowance.amount}
            <TokenIcon
              small
              token={{
                symbol: allowance.token,
                address: allowance.tokenAddress,
                lists: allowance.tokenLists,
                icon: allowance.icon,
              }}
            />
            {allowance.token}
          </TokenHint>
          {allowance.deadline !== undefined && (
            <span className="block pt-1.5 text-xs leading-relaxed text-gray-500">
              {allowance.expires === null || allowance.expires === undefined
                ? 'The allowance has no end date.'
                : allowance.expires === 'never'
                  ? 'The allowance has no practical end date.'
                  : `The allowance ends on ${allowance.expires}.`}{' '}
              {allowance.deadline === 'never'
                ? 'The signature has no practical end date: its holder can use it at any time.'
                : `Its holder can use the signature until ${allowance.deadline}.`}
            </span>
          )}
          {allowance.spenderIsContract === false && (
            <span className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-gray-800 ring-1 ring-amber-300">
              <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <b className="font-semibold">This spender is an account, not a contract.</b>
            </span>
          )}
          {allowance.blockLists.length > 0 && (
            <span className="mt-2 flex items-start gap-2 rounded-lg bg-light-coral-100/50 px-3 py-2 text-sm text-gray-800 ring-1 ring-light-coral-300">
              <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <b className="font-semibold">{allowance.blockLists.join(' and ')} reports this address as a scam.</b>
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

/** the balance changes and the allowances of one account */
function Effect({
  changes,
  allowances,
  warnings,
  owner,
}: {
  changes: Change[]
  allowances: RealCase['allowances']
  warnings: EventWarning[]
  owner: 'you' | 'account'
}) {
  const mine = owner === 'you'
  return (
    <>
      {warnings.map((warning) => (
        <Alert key={warning.title} tone="amber" className="mb-4">
          <b className="font-semibold">{warning.title}</b>{' '}
          <span className="block pt-0.5 text-xs text-gray-600">
            The contract <Address address={warning.contract} named /> emitted the event
            {warning.unverified ? ', and its source code is not verified' : ''}. Its own answer shows no change for{' '}
            {mine ? 'you' : 'the account'}. A contract can emit any event: an event alone is no proof.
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
          <ChangeColumn title="Out" sign="−" changes={changes} />
          <ChangeColumn title="In" sign="+" changes={changes} align="right" />
        </div>
      )}
      {allowances.length > 0 && (
        <>
          <p className="pt-5 pb-2 text-xs font-medium text-gray-500">Allowances</p>
          <AllowanceList allowances={allowances} owner={owner} />
        </>
      )}
    </>
  )
}

/** the allowances of the account in the form of the allowances of the case */
const allowancesOf = (effects: AccountEffects): RealCase['allowances'] =>
  effects.allowances.map((allowance) => ({ ...allowance, spenderName: null, blockLists: [] }))

export function SimulationSection() {
  const c = useCase()
  const done = useChecks().chain
  const showPanel = usePanel()
  const account = c.account
  return (
    <Section
      title="Simulation Results"
      onDetails={() =>
        showPanel({ title: 'Simulation details', wide: true, body: <SimulationPanel c={c} done={done} /> })
      }
    >
      {c.reverted && (
        <Alert tone="red" className="mb-4">
          <b className="font-semibold">The transaction fails in the simulation: {c.reverted}</b>
        </Alert>
      )}
      <Effect changes={c.changes} allowances={c.allowances} warnings={c.eventWarnings} owner="you" />
      {account && (
        <div className="mt-5 border-t border-gray-200 pt-5">
          <p className="pb-3 text-sm text-gray-700">
            The transaction makes the account <Address address={account.address} own={account.name} /> run a transaction
            of its own. If it is your account, such as a Safe that you own, these are your assets too.
          </p>
          {account.effects ? (
            <Effect
              changes={account.effects.changes}
              allowances={allowancesOf(account.effects)}
              warnings={account.effects.warnings}
              owner="account"
            />
          ) : (
            <p className="text-sm text-amber-700">Its assets could not be read.</p>
          )}
        </div>
      )}
    </Section>
  )
}

// ---------- Your Transaction ----------

type Tab = 'clear' | 'abi' | 'raw'
const TABS: { id: Tab; name: string }[] = [
  { id: 'clear', name: 'Clear Signing' },
  { id: 'abi', name: 'ABI Decoded' },
  { id: 'raw', name: 'Raw' },
]
export const Note = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center gap-1.5 text-xs text-gray-400">
    <InfoIcon />
    {children}
  </span>
)

/** where the rendering comes from, and if an auditor of the user attested it */
function Provenance({ model, attested }: { model: ClearModel; attested: boolean }) {
  if (model.template) {
    return (
      <Hint label={<Note>Shown with the token template · {model.template}</Note>}>
        <b className="block pb-1.5 font-semibold text-gray-900">The token template</b>
        <span className="block">
          This contract has no descriptor of its own. The token list "{model.template}" says that it is a token, so Onay
          shows the call with its template for the token standard.
        </span>
        <span className="block pt-2">The list is a claim of its publisher. Compare with the ABI Decoded tab.</span>
      </Hint>
    )
  }
  if (attested) return <Note>Descriptor attested by an auditor that you trust</Note>
  return (
    <Hint label={<Note>Descriptor not attested by someone you trust</Note>}>
      <b className="block pb-1.5 font-semibold text-gray-900">This descriptor is not attested</b>
      <span className="block">
        A descriptor is the file that tells Onay how to show this call: the name of the action and the label of each
        field. This one comes from the public Clear Signing registry.
        {model.owner ? ` It names ${model.owner} as its owner.` : ''}
      </span>
      <span className="block pt-2">
        An attestation is a signed statement of an auditor that they reviewed the descriptor. No auditor that you trust
        attested this one, so a label can be wrong, or a field can be absent.
      </span>
      <span className="block pt-2">
        Compare it with the ABI Decoded tab. You choose the auditors that you trust in the settings.
      </span>
    </Hint>
  )
}

/**
 * The transaction that a smart account runs inside the call, such as a Safe. The description is not
 * for the call that the user signs, so a warning comes first.
 */
function InnerCall({ inner }: { inner: NonNullable<RealCase['inner']> }) {
  const view = inner.clear
  return (
    <div className="mt-4">
      <Alert tone="amber">
        <b className="font-semibold">
          {view
            ? 'The description below is not for a transaction of your account.'
            : 'The account that you call runs a transaction of its own.'}
        </b>{' '}
        Your call tells the account <Address address={inner.account} /> to run a transaction to{' '}
        <Address address={inner.to} />.{' '}
        {view
          ? 'That account is its sender, and the assets that move are the assets of that account.'
          : 'No descriptor describes that transaction either.'}
      </Alert>
      {view && (
        <div className="pt-4">
          <ClearSigning model={view} appWarnings />
          <p className="pt-5">
            <Provenance model={view} attested={view.attested} />
          </p>
        </div>
      )}
    </div>
  )
}

export function TransactionSection() {
  const c = useCase()
  const [tab, setTab] = useState<Tab>('clear')
  const cs = c.clearSigning
  const raw = JSON.stringify(
    {
      chainId: c.network.chainId,
      from: c.from.address,
      to: c.request.to,
      value: c.request.valueHex,
      data: c.request.calldata,
    },
    null,
    2,
  )
  return (
    <Section title="Your Transaction">
      <div role="tablist" className="flex gap-6 border-b border-gray-200">
        {TABS.map(({ id, name }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`-mb-px cursor-pointer border-b-2 pb-2 text-sm font-medium ${
              tab === id
                ? 'border-cerulean-blue-500 text-cerulean-blue-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      {tab === 'clear' && !cs && (
        <div className="pt-5">
          <p className="flex items-center gap-1.5 text-sm text-gray-500">
            <InfoIcon />
            No Clear Signing descriptor for this contract
          </p>
          <p className="pt-2 text-sm text-gray-500">
            Onay cannot show the action and its fields.{' '}
            {c.decoded
              ? 'The ABI Decoded tab shows the call as the verified source code decodes it.'
              : 'The contract has no verified source code, so only the raw data can show.'}
          </p>
          {c.inner && <InnerCall inner={c.inner} />}
        </div>
      )}
      {tab === 'clear' && cs && (
        <div className="pt-5">
          <ClearSigning model={cs} />
          <p className="pt-5">
            <Provenance model={cs} attested={c.attested} />
          </p>
        </div>
      )}

      {tab === 'abi' && !c.decoded && (
        <p className="flex items-center gap-1.5 pt-5 text-sm text-gray-500">
          <InfoIcon />
          {c.request.calldata === '0x'
            ? 'The request has no calldata.'
            : 'No ABI: the source code of this contract is not verified.'}
        </p>
      )}
      {tab === 'abi' && c.decoded && (
        <div className="pt-4">
          <p className="font-mono text-xs break-words text-gray-900">{c.decoded.signature}</p>
          <p className="pt-1 pb-3 text-xs text-gray-400">
            selector <span className="font-mono">{c.decoded.selector}</span>
            {c.decoded.by && (
              <>
                {' '}
                · from the ABI of {c.decoded.by.name}{' '}
                <Address address={c.decoded.by.address} named={Boolean(c.decoded.by.name)} />, the code that runs as
                this contract
              </>
            )}
          </p>
          <div className="border-y border-gray-100">
            {c.decoded.args.length === 0 && (
              <p className="py-2 text-sm text-gray-500">This function has no arguments.</p>
            )}
            <ArgList args={c.decoded.args} />
          </div>
          {(c.decoded.more ?? 0) > 0 && (
            <p className="pt-2 text-xs text-gray-500">
              and {c.decoded.more} more {c.decoded.more === 1 ? 'value' : 'values'}. The Raw tab shows the full
              calldata.
            </p>
          )}
        </div>
      )}

      {tab === 'raw' && (
        <textarea
          readOnly
          spellCheck={false}
          value={raw}
          className="mt-4 block h-56 w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400"
        />
      )}
    </Section>
  )
}

// ---------- Contract ----------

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

export function ContractSection() {
  const c = useCase()
  const done = useChecks().source
  const showPanel = usePanel()
  const target = c.contract
  // The name of a trusted list is the title. The name in the source code is then in the card.
  const listed = namingHit(useKnown(target?.address ?? '').trusted)
  if (!target) return null
  const you = (
    <>
      You (<Address address={c.from.address} plain />)
    </>
  )
  if (!target.isContract) {
    return (
      <Section title="Receiver">
        <p className="text-lg font-semibold text-gray-900">{target.name ?? 'An account'}</p>
        <p className="pt-2 leading-relaxed">
          <Address address={target.address} look="big" full />
        </p>
        <p className="pt-2 text-sm text-gray-600">This address is an account. It has no contract code.</p>
      </Section>
    )
  }
  const unverified = c.others.filter((other) => other.state === 'unverified')
  const remote = target.remote ?? []
  const verifiedPlaces = remote.filter((place) => place.verified)
  const local = Boolean(remote.find((place) => place.name === 'Sourcify')?.verified)
  const proxy = target.proxy?.implementations.length ? target.proxy : null
  // of many implementations, the page shows the ones that this transaction runs, or the first three
  const used = proxy?.implementations.filter((item) => item.used) ?? []
  const shown = used.length ? used : (proxy?.implementations.slice(0, 3) ?? [])
  // the trusted lists that hold the contract, as the lists of the user answer
  const lists = c.trustedLists
  return (
    <Section title="Contract">
      {c.blockLists.length > 0 && (
        <p className="mb-4 flex items-start gap-2 rounded-lg bg-light-coral-100/50 px-3 py-2 text-sm text-gray-800 ring-1 ring-light-coral-300">
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <b className="font-semibold">{c.blockLists.join(' and ')} reports this contract as a scam.</b>
        </p>
      )}
      {target.deployerBlocks?.map((text) => (
        <Alert key={text} tone="red" className="mb-4">
          <b className="font-semibold">{text}</b>
        </Alert>
      ))}
      {unverified.length > 0 && (
        <div className="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-gray-800 ring-1 ring-amber-300">
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0">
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
          </div>
        </div>
      )}

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span title={listed ? listNameTitle(listed) : undefined} className="text-lg font-semibold text-gray-900">
          {listed?.label ?? target.name ?? 'Unknown contract'}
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
        <Hint
          label={
            !target.verified ? (
              <span className="flex items-center gap-1.5 text-sm font-medium text-amber-700">
                <WarningIcon className="h-4 w-4 shrink-0" />
                Source code not verified
              </span>
            ) : !local ? (
              <span className="flex items-center gap-1 text-sm font-medium text-gray-600">
                <CheckMark className="h-4 w-4 text-gray-400" />
                Verified on {verifiedPlaces.map((place) => place.name).join(' and ')}, not checked here
              </span>
            ) : done ? (
              <span className="flex items-center gap-1 text-sm font-medium text-green-700">
                <CheckMark className="h-4 w-4" />
                Source code verified
              </span>
            ) : (
              <span className="flex flex-wrap items-center gap-x-1.5 text-sm">
                <Spinner />
                <span className="text-gray-500">Compiling on this machine</span>
                <span className="text-gray-300">·</span>
                <CheckMark className="h-4 w-4 text-green-700" />
                <span className="font-medium text-green-700">{verifiedPlaces.length} remote sources</span>
              </span>
            )
          }
        >
          {!target.verified ? (
            <span className="flex items-center gap-2 text-base font-semibold text-amber-700">
              <WarningIcon className="h-5 w-5 shrink-0" />
              No verified source code
            </span>
          ) : !local ? (
            <span className="block text-base font-semibold text-gray-700">Not checked on this machine</span>
          ) : done ? (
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
            {remote.map((place) => (
              <li
                key={place.name}
                className={`flex items-center gap-2 py-0.5 ${place.verified ? 'text-green-700' : 'text-gray-400'}`}
              >
                {place.verified ? (
                  <CheckMark className="h-3.5 w-3.5" />
                ) : (
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-gray-300 text-[9px] leading-none font-bold text-white">
                    ×
                  </span>
                )}
                <a
                  href={place.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cerulean-blue-600 underline underline-offset-2 hover:text-cerulean-blue-700"
                >
                  {place.name}
                </a>
              </li>
            ))}
          </ul>
        </Hint>
      </p>
      <p className="pt-2 leading-relaxed">
        <Address
          address={target.address}
          look="big"
          full
          named
          code={target.name}
          codeNote={
            !local
              ? `A claim of ${verifiedPlaces.map((place) => place.name).join(' and ')}. Not checked on this machine.`
              : done
                ? 'Verified on this machine.'
                : 'A claim of Sourcify. This machine is compiling the source code.'
          }
        />
      </p>
      {c.signature && (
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
              <PaneLink
                onClick={() =>
                  showPanel({ title: 'Source code verification', wide: true, body: <SourcePanel c={c} done={done} /> })
                }
              >
                See all {proxy.implementations.length}
              </PaneLink>
            </p>
          )}
        </div>
      )}
      {c.signature ? (
        // a signature is not a transaction to the contract, so a count of zero is usual here
        target.interactions !== null &&
        target.interactions !== undefined && (
          <p className="pt-2 text-sm text-gray-600">
            {you} sent{' '}
            <span className="font-medium text-gray-900">
              {target.interactions === 0 ? 'no' : target.interactions.toLocaleString('en-US')}{' '}
              {target.interactions === 1 ? 'transaction' : 'transactions'}
            </span>{' '}
            to this contract before
          </p>
        )
      ) : target.interactions === 0 ? (
        // a first use of a contract is worth a second look, so it shows as a warning
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-gray-800 ring-1 ring-amber-300">
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {you} <b className="font-semibold">never</b> interacted with this contract
          </span>
        </p>
      ) : (
        <p className="pt-2 text-sm text-gray-600">
          {target.interactions ? (
            <>
              {you} interacted{' '}
              <span className="font-medium text-gray-900">
                {target.interactions.toLocaleString('en-US')} {target.interactions === 1 ? 'time' : 'times'}
              </span>{' '}
              with this contract
            </>
          ) : (
            <>How often {you} interacted with this contract is not known</>
          )}
        </p>
      )}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3 pt-4">
        {c.blockLists.length > 0 && (
          <>
            <span className="text-xs text-gray-500">Found in these block lists</span>
            <span className="flex flex-wrap gap-2">
              {c.blockLists.map((list) => (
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
          {lists.length === 0 && <span className="text-sm text-gray-400">none</span>}
          {lists.map((list) => (
            <Chip key={list}>
              {list === 'Your Address Book' && <AddressBookIcon />}
              {list}
            </Chip>
          ))}
        </span>
        <span className="text-xs text-gray-500">Security providers</span>
        <span className="text-sm text-gray-900">
          {target.providers?.map((provider) => (
            <span key={provider.name} className="block py-0.5">
              {provider.name}:{' '}
              {provider.state === 'unknown' ? (
                <span className="text-gray-400">{provider.answer}</span>
              ) : (
                <Hint
                  label={
                    <span
                      className={`border-b border-dotted ${
                        provider.state === 'bad'
                          ? 'border-light-coral-400 font-medium text-light-coral-800'
                          : 'border-gray-400'
                      }`}
                    >
                      {provider.answer}
                    </span>
                  }
                >
                  {provider.state === 'bad' ? (
                    <>
                      <b className="block pb-1.5 font-semibold text-gray-900">Why {provider.name} warns</b>
                      {(provider.reasons ?? []).map((reason) => (
                        <span key={reason.field} className="block pb-2">
                          <span className="font-medium text-light-coral-800">{reason.text}</span>
                          {reason.meaning && <span className="block">{reason.meaning}</span>}
                          <span className="block font-mono text-[11px] text-gray-400">{reason.field}</span>
                        </span>
                      ))}
                      <span className="block">
                        Source: {(provider.sources ?? []).join(', ')}. It gives no reason for this address.
                      </span>
                      {lists.length > 0 && (
                        <span className="block pt-2">
                          {lists.join(', ')} {lists.length === 1 ? 'knows' : 'know'} this address. Onay shows both
                          claims.
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <b className="block pb-1.5 font-semibold text-gray-900">A claim of {provider.name}</b>
                      {provider.name} has no warning for this address.
                    </>
                  )}
                </Hint>
              )}
            </span>
          ))}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 pt-5">
        <PaneLink
          onClick={() =>
            showPanel({ title: 'Source code verification', wide: true, body: <SourcePanel c={c} done={done} /> })
          }
        >
          Source code verification details
        </PaneLink>
        <PaneLink onClick={() => showPanel({ title: 'Contract details', wide: true, body: <ContractPanel c={c} /> })}>
          Contract details
        </PaneLink>
      </div>
    </Section>
  )
}

// ---------- Compare with your wallet ----------

export function CompareSection() {
  const c = useCase()
  const showPanel = usePanel()
  const [raw, setRaw] = useState(false)
  const groups = c.request.digest.slice(2).match(/.{1,4}/g) ?? []
  return (
    <Section
      action
      title="Compare with your wallet"
      note={<p className="pt-1.5 text-sm text-cerulean-blue-700">The wallet must show the same values.</p>}
    >
      <dl className="rounded-2xl bg-white px-5 py-1.5">
        <Fact label="Network">
          {c.network.name} <span className="pl-1.5 text-xs text-gray-400">chainId: {c.network.chainId}</span>
        </Fact>
        <Fact label="Signer">
          {c.from.name}
          <span className="block pt-0.5 font-mono text-[13px] break-all">{c.from.address}</span>
        </Fact>
        <Fact label="To">
          <span className="font-mono text-[13px] break-all">{c.request.to ?? 'a new contract'}</span>
        </Fact>
        <Fact label="Amount">{c.request.value}</Fact>
      </dl>
      <div className="mt-3 rounded-2xl bg-white px-5 py-4">
        <p className="font-mono text-xs text-gray-500">ERC-8213 Calldata Digest</p>
        <p className="flex flex-wrap gap-x-2.5 gap-y-1.5 pt-2 font-mono text-sm text-gray-900">
          <span className="border-b border-dotted border-gray-300">0x</span>
          {groups.map((group, i) => (
            <span key={i} className="border-b border-dotted border-gray-300">
              {group}
            </span>
          ))}
        </p>
        <p className="pt-3 text-xs text-gray-500">
          Not all wallets support calldata digest.{' '}
          <PaneLink
            onClick={() => showPanel({ title: 'ERC-8213 Calldata Digest', body: DIGEST_HELP })}
            className="text-gray-500 hover:text-cerulean-blue-600"
          >
            What's this
          </PaneLink>
        </p>
      </div>
      <button
        onClick={() => setRaw((v) => !v)}
        aria-expanded={raw}
        className="mt-4 cursor-pointer text-xs font-medium text-cerulean-blue-600 hover:text-cerulean-blue-700"
      >
        {raw ? 'Hide raw calldata' : 'Show raw calldata'} <span className="text-[10px]">{raw ? '▴' : '▾'}</span>
      </button>
      {raw && (
        <textarea
          readOnly
          spellCheck={false}
          value={c.request.calldata}
          onFocus={(event) => event.target.select()}
          className="mt-2 block h-32 w-full resize-y rounded-xl border border-cerulean-blue-200 bg-white p-3 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400"
        />
      )}
    </Section>
  )
}

// ---------- Ask your AI ----------

/** the results of the checks of Onay for this request, as text for an AI */
function checksOf(c: RealCase) {
  return JSON.stringify(
    {
      site: { host: c.site.host, state: c.site.state },
      network: c.network,
      request: {
        method: c.request.method,
        from: c.from.address,
        to: c.request.to,
        value: c.request.valueHex,
        data: c.request.calldata,
      },
      calldataDigest: c.request.digest,
      chainData: c.chainData,
      clearSigning: c.clearSigning
        ? {
            action: c.clearSigning.intent,
            fields: c.clearSigning.fields,
            descriptorOwner: c.clearSigning.owner,
            attested: c.attested,
          }
        : 'no descriptor for this contract',
      abiDecoded: c.decoded ?? 'no ABI',
      simulation: {
        block: c.source.block,
        reverted: c.reverted,
        tokenBalanceChanges: c.changes.map(({ sign, amount, symbol, token, usd }) => ({
          sign,
          amount,
          symbol,
          token,
          usd,
        })),
        allowances: c.allowances,
        calls: c.details.calls,
        events: c.details.events,
      },
      contract: c.contract,
      trustedLists: c.trustedLists,
      blockLists: c.blockLists,
      otherContractsCalled: c.others,
    },
    null,
    2,
  )
}

export function AskSection() {
  const c = useCase()
  return (
    <Section title="Ask your AI">
      <div className="flex flex-wrap gap-3">
        <CopyButton primary icon={<ChatIcon />} text={() => LLM_PROMPT + checksOf(c)}>
          Copy full prompt
        </CopyButton>
        <CopyButton icon={<DataIcon />} text={() => checksOf(c)}>
          Copy transaction checks
        </CopyButton>
      </div>
    </Section>
  )
}
