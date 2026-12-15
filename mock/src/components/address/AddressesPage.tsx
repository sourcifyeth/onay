// A gallery for the review of the user: how an address shows at each place of the app, in each
// state, and the card of its hover. The book is in memory, so each form works.
import type { ReactNode } from 'react'
import { WarningIcon } from '../Icons'
import { OnayLogo } from '../OnayLogo'
import { CheckMark } from '../cases/marks'
import { Alert } from '../review/parts'
import { Address } from './Address'
import { AddressCard } from './Card'
import { Compare } from './Compare'
import { BlockedBadge, BookBadge, LookAlikeBadge, TrustedBadge, UnknownBadge } from './badges'
import { AddressStyleContext, type Cue, type Place } from './style'
import {
  DAI,
  FAKE_USDC,
  LOOKALIKE,
  NICK,
  OLD_FRIEND,
  OTHER,
  PERMIT2,
  ROUTER,
  SANCTIONED,
  STRANGER,
  STRANGER_TWIN,
  TYPO,
  POISON_TITLE,
  USDC,
  YOU,
  YOUR_TWIN,
  alikeText,
  bookRows,
  listNameTitle,
  namingHit,
  removeEntry,
  resetBook,
  useBookState,
  useKnown,
  useLookAlike,
} from './book'

function Block({ title, about, children }: { title: string; about?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white px-8 py-7 shadow-[0_10px_30px_-14px_rgba(7,30,82,0.22)]">
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      {about && <p className="max-w-[760px] pt-1.5 text-sm leading-relaxed text-gray-600">{about}</p>}
      <div className="pt-5">{children}</div>
    </section>
  )
}

function Variants({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 min-[900px]:grid-cols-2">{children}</div>
}

function Variant({ label, about, children }: { label: string; about: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-[#f6f8fc] px-5 py-4 ring-1 ring-gray-200">
      <p className="flex flex-wrap items-baseline gap-x-2 pb-3">
        <span className="rounded-md bg-cerulean-blue-500 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
          {label}
        </span>
        <span className="text-xs text-gray-600">{about}</span>
      </p>
      {children}
    </div>
  )
}

/** the same addresses in each variant: in a sentence, as a value, and as the address of the "Contract" section */
function Sample({ cue = 'none', place = 'before' }: { cue?: Cue; place?: Place }) {
  const amount = <span className="font-medium text-gray-900">10 USDC</span>
  const row = 'py-2 text-sm text-gray-700'
  return (
    <AddressStyleContext.Provider value={{ cue, place }}>
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white px-4">
        <li className={row}>
          You send {amount} to <Address address={NICK} />
        </li>
        <li className={row}>
          You allow <Address address={ROUTER} /> to spend <span className="font-medium text-amber-700">all USDC</span>
        </li>
        <li className={row}>
          You send <span className="font-medium text-gray-900">25 DAI</span> <Address address={DAI} /> to{' '}
          <Address address={STRANGER} />
        </li>
        <li className={row}>
          You send {amount} to <Address address={LOOKALIKE} />
        </li>
        <li className={row}>
          You send {amount} to <Address address={SANCTIONED} />
        </li>
        <li className="grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-x-3 py-2">
          <span className="text-xs text-gray-500">recipient</span>
          <span className="min-w-0">
            <Address address={STRANGER} look="value" full />
          </span>
        </li>
        <li className="grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-x-3 py-2">
          <span className="text-xs text-gray-500">spender</span>
          <span className="min-w-0">
            <Address address={ROUTER} look="value" full />
          </span>
        </li>
        <li className="py-2.5 leading-relaxed">
          <span className="block text-xs text-gray-500">Contract</span>
          <Address address={USDC} look="big" full />
        </li>
      </ul>
    </AddressStyleContext.Provider>
  )
}

const CUES: { cue: Cue; label: string; about: string }[] = [
  { cue: 'none', label: 'H1 · no sign', about: 'No sign. Only the pointer and a grey field on hover.' },
  {
    cue: 'dotted',
    label: 'H2 · dotted line',
    about: 'A dotted line under the address, as under the links that open the side panel.',
  },
  {
    cue: 'dotted-all',
    label: 'H3 · dotted line, name too',
    about: 'The dotted line goes under the name and the address.',
  },
  { cue: 'dashed', label: 'H4 · dashed line', about: 'A dashed line under the address.' },
  { cue: 'solid', label: 'H5 · thin line', about: 'A thin grey line under the address.' },
  {
    cue: 'chip',
    label: 'H6 · grey field (chosen)',
    about: 'The badge, the name and the address stand in a grey field at all times.',
  },
  { cue: 'outline', label: 'H7 · frame', about: 'A thin frame around the badge, the name and the address.' },
  { cue: 'caret', label: 'H8 · small arrow', about: 'A small arrow after the address, as on a menu.' },
  { cue: 'dots', label: 'H9 · three dots', about: 'Three dots after the address: there is more.' },
  { cue: 'blue', label: 'H10 · blue address', about: 'The address in the blue of a link, with no line.' },
]

const PLACES: { place: Place; label: string; about: string }[] = [
  {
    place: 'before',
    label: 'P1 · in front (chosen)',
    about: 'The badge is the first thing, before the name and the address.',
  },
  { place: 'top-left', label: 'P2 · top left corner', about: 'A small badge on the top left corner of the text.' },
  {
    place: 'top-right',
    label: 'P3 · top right corner',
    about: 'A small badge on the top right corner of the text, as on the icon of a token.',
  },
  { place: 'after', label: 'P4 · at the end', about: 'The badge follows the address.' },
  {
    place: 'between',
    label: 'P5 · between name and address',
    about: 'The name comes first, then the badge, then the address.',
  },
  { place: 'chip-left', label: 'P6 · in a field, left', about: 'A grey field holds the badge on its left side.' },
  { place: 'chip-right', label: 'P7 · in a field, right', about: 'A grey field holds the badge on its right side.' },
]

const MIXES: { cue: Cue; place: Place; label: string; about: string }[] = [
  { cue: 'dotted', place: 'before', label: 'M1 · H2 + P1', about: 'Dotted line, badge in front.' },
  { cue: 'dotted', place: 'top-right', label: 'M2 · H2 + P3', about: 'Dotted line, badge on the top right corner.' },
  {
    cue: 'dotted-all',
    place: 'top-left',
    label: 'M3 · H3 + P2',
    about: 'Dotted line under all, badge on the top left corner.',
  },
  { cue: 'chip', place: 'top-right', label: 'M4 · H6 + P3', about: 'Grey field, badge on its top right corner.' },
  { cue: 'outline', place: 'after', label: 'M5 · H7 + P4', about: 'Frame, badge at the end.' },
  { cue: 'caret', place: 'before', label: 'M6 · H8 + P1', about: 'Badge in front, small arrow at the end.' },
]

const ProxyPill = () => (
  <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold tracking-wide text-gray-700 uppercase ring-1 ring-gray-300">
    Proxy
  </span>
)

const SourceMark = ({ verified }: { verified: boolean }) =>
  verified ? (
    <span className="flex items-center gap-1 text-sm font-medium text-green-700">
      <CheckMark className="h-4 w-4" />
      Source code verified
    </span>
  ) : (
    <span className="flex items-center gap-1.5 text-sm font-medium text-amber-700">
      <WarningIcon className="h-4 w-4 shrink-0" />
      Source code not verified
    </span>
  )

/** the head of the "Contract" section, as the review page draws it */
function ContractHead({
  address,
  contract,
  proxy = false,
  verified = true,
  note,
}: {
  address: string
  /** the name in the verified source code. Null: no source code. */
  contract: string | null
  proxy?: boolean
  verified?: boolean
  note?: ReactNode
}) {
  // The name of a trusted list is the title. The name in the source code is then in the card.
  const listed = namingHit(useKnown(address).trusted)
  return (
    <div className="rounded-2xl bg-white px-5 py-5 shadow-[0_10px_30px_-14px_rgba(7,30,82,0.22)]">
      <p className="pb-3 text-sm font-semibold text-gray-900">Contract</p>
      {note}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span title={listed ? listNameTitle(listed) : undefined} className="text-lg font-semibold text-gray-900">
          {listed?.label ?? contract ?? 'Unknown contract'}
        </span>
        {proxy && <ProxyPill />}
        <SourceMark verified={verified} />
      </p>
      <p className="pt-2 leading-relaxed">
        <Address
          address={address}
          look="big"
          full
          named
          code={contract}
          codeNote={verified ? 'Verified on this machine.' : undefined}
        />
      </p>
    </div>
  )
}

/** the rows of the simulation, as the review page writes them */
function Sentences() {
  const amount = <span className="text-base font-medium text-gray-900">10 USDC</span>
  return (
    <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white px-4">
      <li className="py-2.5 text-sm text-gray-700">
        You send {amount} to <Address address={NICK} />
      </li>
      <li className="py-2.5 text-sm text-gray-700">
        You send {amount} to <Address address={LOOKALIKE} />
      </li>
      <li className="py-2.5 text-sm text-gray-700">
        You allow <Address address={ROUTER} /> to spend{' '}
        <span className="text-base font-medium text-amber-700">all your USDC</span>
      </li>
      <li className="py-2.5 text-sm text-gray-700">
        You allow <Address address={PERMIT2} /> to spend{' '}
        <span className="text-base font-medium text-amber-700">all your USDC</span>
      </li>
      <li className="py-2.5 text-sm text-gray-700">
        You allow <Address address={STRANGER} /> to spend{' '}
        <span className="text-base font-medium text-amber-700">all your USDC</span>
      </li>
      <li className="py-2.5 text-sm text-gray-700">
        You send <span className="text-base font-medium text-gray-900">25 DAI</span> <Address address={DAI} /> to{' '}
        <Address address={SANCTIONED} />
      </li>
      <li className="py-2.5 text-sm text-gray-700">
        You send {amount} to <Address address={OLD_FRIEND} />
      </li>
    </ul>
  )
}

const ClipboardIcon = () => (
  <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-gray-500" aria-hidden>
    <rect x="3" y="2.6" width="10" height="11.4" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <rect x="5.6" y="1.4" width="4.8" height="2.6" rx="0.8" fill="currentColor" />
  </svg>
)

/** one tab of the tab row. The title is a button, and the address is next to it, not inside it. */
function Tab({
  title,
  icon,
  selected = false,
  children,
}: {
  title: string
  icon: ReactNode
  selected?: boolean
  children: ReactNode
}) {
  return (
    <span
      className={`flex h-10 shrink-0 items-center gap-1.5 rounded-lg pr-3 pl-2.5 text-[13px] font-medium ${
        selected
          ? 'bg-cerulean-blue-100 text-cerulean-blue-700 ring-1 ring-cerulean-blue-300'
          : 'text-gray-700 hover:bg-gray-100'
      }`}
    >
      {icon}
      <span className="flex min-w-0 flex-col items-start">
        <button className="max-w-full cursor-pointer truncate leading-4">{title}</button>
        <span className="font-mono text-[10px] leading-3 font-normal">
          <span className="opacity-70">From: </span>
          {children}
        </span>
      </span>
    </span>
  )
}

const Dot = ({ color }: { color: string }) => (
  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full" style={{ background: color }}>
    <span className="h-1.5 w-1.5 rounded-full bg-white" />
  </span>
)

function TabRow() {
  const props = { look: 'tiny', plain: true } as const
  return (
    <div className="flex h-[52px] items-center gap-3 overflow-hidden rounded-xl border border-gray-200 bg-white pr-3 pl-4 shadow-[0_6px_16px_-6px_rgba(7,30,82,0.18)]">
      <OnayLogo height={22} still />
      <span className="flex min-w-0 items-center gap-1">
        <Tab title="app.uniswap.org" icon={<Dot color="#ff007a" />} selected>
          <Address address={NICK} {...props} />
        </Tab>
        <Tab title="Pasted request" icon={<ClipboardIcon />}>
          <Address address={YOU} {...props} />
        </Tab>
        <Tab title="stake.lido.fi" icon={<Dot color="#00a3ff" />}>
          <Address address={STRANGER} {...props} />
        </Tab>
      </span>
    </div>
  )
}

/** one value of the ABI tab */
function Arg({ name, type, children }: { name: string; type: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,170px)_minmax(0,1fr)] items-baseline gap-x-4 border-b border-gray-100 py-2 last:border-b-0">
      <dt className="text-sm break-words text-gray-900">
        {name} <span className="block font-mono text-[11px] text-gray-400">{type}</span>
      </dt>
      <dd className="min-w-0 font-mono text-xs leading-relaxed break-all text-gray-700">{children}</dd>
    </div>
  )
}

function AbiRows({ full }: { full: boolean }) {
  return (
    <dl>
      <Arg name="to" type="address">
        <Address address={NICK} look="value" full={full} />
      </Arg>
      <Arg name="amount" type="uint256">
        10000000
      </Arg>
      <div className="border-b border-gray-100 py-2 last:border-b-0">
        <div className="overflow-hidden rounded-lg border border-l-[3px] border-gray-200 border-l-cerulean-blue-300">
          <dt className="flex flex-wrap items-baseline gap-x-2 bg-gray-50 px-3 py-1.5 text-sm text-gray-900">
            <span className="font-medium">params</span>
            <span className="font-mono text-[11px] text-gray-500">tuple</span>
            <span className="text-xs text-gray-500">· 5 fields</span>
          </dt>
          <dd className="border-t border-gray-200 px-3">
            <dl>
              <Arg name="tokenIn" type="address">
                <Address address={USDC} look="value" full={full} />
              </Arg>
              <Arg name="tokenOut" type="address">
                <Address address={DAI} look="value" full={full} />
              </Arg>
              <Arg name="recipient" type="address">
                <Address address={LOOKALIKE} look="value" full={full} />
              </Arg>
              <Arg name="feeReceiver" type="address">
                <Address address={SANCTIONED} look="value" full={full} />
              </Arg>
              <Arg name="payer" type="address">
                <Address address={YOU} look="value" full={full} />
              </Arg>
            </dl>
          </dd>
        </div>
      </div>
    </dl>
  )
}

const CALLS = [
  { depth: 0, type: 'CALL', address: ROUTER, name: 'swapExactTokensForTokens', selector: '0x38ed1739' },
  { depth: 1, type: 'STATICCALL', address: STRANGER, name: 'getReserves', selector: '0x0902f1ac' },
  { depth: 1, type: 'CALL', address: USDC, name: 'transferFrom', selector: '0x23b872dd' },
  { depth: 2, type: 'DELEGATECALL', address: OLD_FRIEND, name: 'transferFrom', selector: '0x23b872dd' },
  { depth: 1, type: 'CALL', address: STRANGER, name: 'swap', selector: '0x022c0d9f' },
  { depth: 2, type: 'CALL', address: NICK, name: 'transfer', selector: '0xa9059cbb' },
]

function Legend() {
  const rows: { state: string; badge: ReactNode; address: string; hover: string }[] = [
    {
      state: 'In your Address Book',
      badge: <BookBadge />,
      address: NICK,
      hover: 'Your name, your notes, "Edit" and "Remove".',
    },
    {
      state: 'On a trusted list that names it',
      badge: <TrustedBadge />,
      address: ROUTER,
      hover: 'The list, and the name that it gives. No offer to save it.',
    },
    {
      state: 'On a trusted list with no name',
      badge: <TrustedBadge />,
      address: DAI,
      hover: 'The list. No offer to save it.',
    },
    {
      state: 'On a block list',
      badge: <BlockedBadge />,
      address: SANCTIONED,
      hover: 'The list, and what it reports. No offer to save it.',
    },
    {
      state: 'Not known',
      badge: <UnknownBadge />,
      address: STRANGER,
      hover: 'The form with "Name" and "Notes".',
    },
    { state: 'The account that signs', badge: null, address: YOU, hover: '"Name this account".' },
    {
      state: 'In the book, and on a trusted list',
      badge: <BookBadge />,
      address: PERMIT2,
      hover: 'Your name wins. The card shows your entry, then the list.',
    },
    {
      state: 'In the book, and on a block list',
      badge: (
        <span className="flex gap-0.5">
          <BlockedBadge />
          <BookBadge />
        </span>
      ),
      address: OLD_FRIEND,
      hover: 'The report first, then your entry.',
    },
    {
      state: 'Looks like an address you know',
      badge: <LookAlikeBadge />,
      address: LOOKALIKE,
      hover: 'The two addresses, one above the other, and the link “Add it anyway”.',
    },
    {
      state: 'A few characters differ from one you know',
      badge: <LookAlikeBadge />,
      address: TYPO,
      hover: 'The same card. It marks each character that differs.',
    },
  ]
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-gray-200 text-xs text-gray-500">
          <th className="w-12 py-2 font-medium" />
          <th className="py-2 pr-4 font-medium">State</th>
          <th className="py-2 pr-4 font-medium">How the address shows (move the pointer on it)</th>
          <th className="py-2 font-medium">The card of the hover</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.state} className="border-b border-gray-100 last:border-b-0">
            <td className="py-2.5">{row.badge}</td>
            <td className="py-2.5 pr-4 text-gray-900">{row.state}</td>
            <td className="py-2.5 pr-4">
              <Address address={row.address} />
            </td>
            <td className="py-2.5 text-xs text-gray-600">{row.hover}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** a card that is always open, to compare two forms of it */
function OpenCard({ address, lists = false }: { address: string; lists?: boolean }) {
  return (
    <div className="w-[328px] max-w-full rounded-xl border border-gray-200 bg-white p-3.5 shadow-[0_14px_36px_-10px_rgba(7,30,82,0.35)]">
      <AddressCard address={address} lists={lists} />
    </div>
  )
}

/** a section of the review page, in small */
function ReviewSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-4 shadow-[0_10px_30px_-14px_rgba(7,30,82,0.22)]">
      <p className="pb-2 text-sm font-semibold text-gray-900">{title}</p>
      {children}
    </div>
  )
}

/** the warning of the review page: a red box above the sections, with the two addresses */
function ReviewWarning({ address }: { address: string }) {
  const alike = useLookAlike(address)
  return (
    <div className="flex max-w-[560px] flex-col gap-3">
      {alike && (
        <Alert tone="red">
          <p className="font-semibold text-light-coral-800">{POISON_TITLE}</p>
          <p className="pt-0.5 pb-2">{alikeText(alike, 'The receiver')}</p>
          <Compare address={address} alike={alike} size="text-[11px]" />
        </Alert>
      )}
      <ReviewSection title="Simulation Results">
        <p className="text-sm text-gray-700">
          You send <span className="text-base font-medium text-gray-900">10 USDC</span> to <Address address={address} />
        </p>
      </ReviewSection>
    </div>
  )
}

function BookSection() {
  const rows = bookRows(useBookState())
  return (
    <div className="rounded-2xl bg-gray-50 px-5 py-4 ring-1 ring-gray-200">
      {rows.length === 0 ? (
        <p className="text-sm text-gray-600">No address yet.</p>
      ) : (
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-200 text-xs text-gray-500">
              <th className="py-1.5 pr-4 font-medium">Name and address</th>
              <th className="py-1.5 pr-4 font-medium">Notes</th>
              <th className="py-1.5 pr-4 font-medium">Added</th>
              <th className="py-1.5 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((row) => (
              <tr key={row.address} className="align-top">
                <td className="py-2.5 pr-4 text-sm">
                  <Address address={row.address} look="value" full />
                </td>
                <td className="max-w-[260px] py-2.5 pr-4 text-[13px] leading-snug break-words whitespace-pre-wrap text-gray-700">
                  {row.notes || <span className="text-gray-400">no notes</span>}
                </td>
                <td className="py-2.5 pr-4 text-xs whitespace-nowrap text-gray-400">{row.added}</td>
                <td className="py-2.5 text-right">
                  <button
                    className="cursor-pointer text-xs text-gray-500 hover:text-light-coral-800"
                    onClick={() => removeEntry(row.address)}
                  >
                    remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export function AddressesPage() {
  return (
    <div className="min-h-screen bg-[#f1f4f9] pb-40">
      <header className="mx-auto flex max-w-[1120px] items-start justify-between gap-6 px-6 pt-10 pb-7">
        <div>
          <p className="flex items-center gap-3">
            <OnayLogo height={28} still />
            <span className="rounded-md bg-[#0d1424] px-2 py-0.5 font-mono text-[11px] text-slate-200">mock</span>
          </p>
          <h1 className="pt-4 text-2xl font-semibold text-gray-900">Each address says if you know it</h1>
          <p className="max-w-[720px] pt-2 text-sm leading-relaxed text-gray-600">
            Each place that shows an address asks your Address Book and your lists. A badge gives the answer. Move the
            pointer on an address, or go to it with the Tab key, to open its card. The forms work: an address that you
            save changes at each place of this page. A reload brings the first state back.
          </p>
        </div>
        <button
          onClick={resetBook}
          className="mt-1 shrink-0 cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
        >
          Back to the first state
        </button>
      </header>

      <main className="mx-auto flex max-w-[1120px] flex-col gap-6 px-6">
        <Block
          title="Decided · T · The name of the contract in the “Contract” section"
          about={
            <>
              One name shows. If a trusted list names the address, the title is that name, and the name in the source
              code is in the card: move the pointer on the address. If no list names it, the title is the name in the
              source code, as before. The name never comes from the answer of the contract. A token shows no icon here:
              the icon is for the assets only.
            </>
          }
        >
          <Variants>
            <Variant
              label="a token on two lists"
              about="The title is the name of the first list. The card shows both lists and “FiatTokenProxy”."
            >
              <ContractHead address={USDC} contract="FiatTokenProxy" proxy />
            </Variant>
            <Variant
              label="a contract on a list of deployments"
              about="The Uniswap deployments list names the router. The card has “UniswapV2Router02”."
            >
              <ContractHead address={ROUTER} contract="UniswapV2Router02" />
            </Variant>
            <Variant
              label="a list with no name"
              about="DAI is on a list that gives no name, such as a list of addresses that you added. The title stays the name in the source code."
            >
              <ContractHead address={DAI} contract="Dai" />
            </Variant>
            <Variant
              label="on no list"
              about="No list has this contract. The title is the name in the source code, and the badge is the question mark."
            >
              <ContractHead address={STRANGER} contract="RewardsDistributor" />
            </Variant>
            <Variant
              label="a token that copies the name"
              about="No list has this address. Its own code answers “USD Coin (USDC)”. That name shows nowhere in the section. The amber box is an idea, not decided."
            >
              <ContractHead
                address={FAKE_USDC}
                contract={null}
                verified={false}
                note={
                  <Alert tone="amber" className="mb-3">
                    <b className="font-semibold">
                      This contract calls itself “USD Coin (USDC)”, and no token list of yours has it.
                    </b>
                    <span className="block pt-0.5 text-xs text-gray-600">
                      Your lists have a USDC at another address. Any contract can give any name.
                    </span>
                  </Alert>
                }
              />
            </Variant>
          </Variants>
        </Block>

        <Block
          title="New · H · How an address shows that a hover opens its card"
          about="Ten ways. Each box shows the same addresses: one from your Address Book, one with a name from a trusted list, a token on a list, an unknown address, a look-alike, and one on a block list. The badge stays in front in all of them. A look-alike keeps its wavy red line."
        >
          <Variants>
            {CUES.map(({ cue, label, about }) => (
              <Variant key={cue} label={label} about={about}>
                <Sample cue={cue} />
              </Variant>
            ))}
          </Variants>
        </Block>

        <Block
          title="New · P · Where the badge is"
          about="Seven places for the tick, the book, the question mark and the red badges. The hover sign is H1 (none), so that only the place differs."
        >
          <Variants>
            {PLACES.map(({ place, label, about }) => (
              <Variant key={place} label={label} about={about}>
                <Sample cue="none" place={place} />
              </Variant>
            ))}
          </Variants>
        </Block>

        <Block
          title="New · M · Some pairs of the two"
          about="A hover sign and a place together. Tell me a pair by its two codes if you want another one."
        >
          <Variants>
            {MIXES.map(({ cue, place, label, about }) => (
              <Variant key={label} label={label} about={about}>
                <Sample cue={cue} place={place} />
              </Variant>
            ))}
          </Variants>
        </Block>

        <Block
          title="1 · The states of an address"
          about="The badge is always in front. A name follows it if your Address Book or a trusted list gives one. The name never stands in place of the address: the short address is always next to it."
        >
          <Legend />
        </Block>

        <Block
          title="2 · A look-alike address"
          about={
            <>
              An attacker makes an address with the same first and last characters as one that you know (“address
              poisoning”). Onay compares each address that it does not know with your Address Book and with the account
              that signs. A red diamond marks a look-alike, and each warning has the title “Potential address
              poisoning”.
            </>
          }
        >
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 px-4 text-sm text-gray-700">
            {[
              { address: NICK, note: 'the address that you saved' },
              { address: LOOKALIKE, note: 'same first 4 and last 6 characters' },
              { address: TYPO, note: '2 characters differ' },
              { address: YOUR_TWIN, note: 'looks like the account that signs' },
            ].map(({ address, note }) => (
              <li key={address} className="py-2.5">
                You send <span className="text-base font-medium text-gray-900">10 USDC</span> to{' '}
                <Address address={address} />
                <span className="pl-3 text-xs text-gray-400">{note}</span>
              </li>
            ))}
          </ul>
          <p className="pt-5 pb-2 text-sm text-gray-700">
            <b className="font-semibold text-gray-900">Try it.</b> Save the first address. The second one then turns
            red.
          </p>
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 px-4 text-sm text-gray-700">
            <li className="py-2.5">
              <Address address={STRANGER} full />
            </li>
            <li className="py-2.5">
              <Address address={STRANGER_TWIN} full />
            </li>
          </ul>
        </Block>

        <Block
          title="2b · The card of a look-alike address"
          about="The card shows the two addresses one above the other. The characters that differ are red. The form is closed: the small link “Add it anyway” opens it."
        >
          <div className="flex flex-wrap items-start gap-5">
            <OpenCard address={LOOKALIKE} />
            <OpenCard address={TYPO} />
          </div>
        </Block>

        <Block
          title="2c · The warning on the review page"
          about="A look-alike as the receiver of a transfer gets a red box above the sections of the review page, with the two addresses. It does not stop the user."
        >
          <ReviewWarning address={LOOKALIKE} />
        </Block>

        <Block
          title="3 · In a sentence of the simulation"
          about="The badge, then the name, then the short address. The third row has the name of a trusted list, the fourth one your own name for an address that a list knows too."
        >
          <Sentences />
        </Block>

        <Block
          title="4 · The tab row"
          about="The second line of a tab names the account that signs. The first tab has an account with a name, the second one has none yet (its card offers “Name this account”), the third one shows how an address that is not known looks at this size."
        >
          <TabRow />
        </Block>

        <Block
          title="5 · The ABI tab"
          about="A value of the type “address” gets the same badge and the same name, also inside a tuple."
        >
          <Variants>
            <Variant label="Variant A" about="The full address, as the tab shows it today.">
              <AbiRows full />
            </Variant>
            <Variant label="Variant B" about="The short address. The card has the full one.">
              <AbiRows full={false} />
            </Variant>
          </Variants>
        </Block>

        <Block title="6 · The call tree" about="Each call names the address that it calls.">
          <div className="rounded-xl border border-gray-200 px-4 py-2">
            {CALLS.map((call, index) => (
              <p key={index} className="py-1 text-xs" style={{ paddingLeft: call.depth * 20 }}>
                <span className="font-mono text-gray-400">{call.type}</span>{' '}
                <Address address={call.address} look="tree" />{' '}
                <span className="text-sm text-gray-900">{call.name}</span>{' '}
                <span className="font-mono text-gray-400">{call.selector}</span>
              </p>
            ))}
          </div>
        </Block>

        <Block
          title="7 · The “Contract” section"
          about="The section shows the full address in large text. The lists of the section stay: the badge is the short form of them."
        >
          <div className="grid grid-cols-1 gap-4 min-[900px]:grid-cols-3">
            {[
              { name: 'FiatTokenProxy', address: USDC },
              { name: 'A contract with no name', address: STRANGER },
              { name: 'An account', address: SANCTIONED },
            ].map(({ name, address }) => (
              <div key={address} className="rounded-2xl bg-[#f6f8fc] px-5 py-4 ring-1 ring-gray-200">
                <p className="text-lg font-semibold text-gray-900">{name}</p>
                <p className="pt-2 leading-relaxed">
                  <Address address={address} look="big" full />
                </p>
              </div>
            ))}
          </div>
        </Block>

        <Block
          title="8 · The card of an address that is not known"
          about="Only an address that is not known gets an offer. These two cards are always open here, so that you can compare them. The same two forms open on a hover of the two addresses below them."
        >
          <Variants>
            <Variant label="Variant A" about="Only the Address Book, with a name and notes.">
              <OpenCard address={STRANGER} lists={false} />
              <p className="pt-4 text-sm text-gray-700">
                Hover: <Address address={OTHER} />
              </p>
            </Variant>
            <Variant label="Variant B" about="The Address Book, and below it your own allow list and block list.">
              <OpenCard address={STRANGER} lists />
              <p className="pt-4 text-sm text-gray-700">
                Hover: <Address address={OTHER} lists />
              </p>
            </Variant>
          </Variants>
        </Block>

        <Block
          title="9 · Settings, Address Book"
          about="Each entry gets notes. The table shows what you save on this page."
        >
          <BookSection />
        </Block>

        <Block title="Open points">
          <ul className="flex max-w-[820px] list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-gray-700">
            <li>
              <b className="font-semibold text-gray-900">The rule for a look-alike.</b> The rule of Ambire: at least 2
              same characters at the start, at least 2 at the end, at least 7 in total. At most 3 other characters count
              as a typo. Onay checks only an address that it does not know.
            </li>
            <li>
              <b className="font-semibold text-gray-900">Past receivers.</b> Ambire also compares with the addresses
              that you sent to before. Onay keeps no history, so this mock compares only with your Address Book and with
              the account that signs. An explorer such as Etherscan could give the past receivers, as its claim.
            </li>
            <li>
              <b className="font-semibold text-gray-900">Addresses of trusted lists.</b> This mock does not compare with
              them: the lists hold many addresses, so false alarms are likely. Say so if they must count.
            </li>
            <li>
              <b className="font-semibold text-gray-900">The ABI tab.</b> Block 5 has the two variants: the full address
              (A), or the short one (B).
            </li>
            <li>
              <b className="font-semibold text-gray-900">The card of an address that is not known.</b> Block 8 has the
              two variants: only the Address Book (A), or also your own lists (B).
            </li>
            <li>
              <b className="font-semibold text-gray-900">Your own lists.</b> In variant B of block 8, an address that
              you put on one of your lists is then an address of a list: its card shows the list and “remove”, and no
              form for a name.
            </li>
            <li>
              <b className="font-semibold text-gray-900">The name of a contract from its source code.</b> The review
              writes “UniswapV2Router02” in a sentence today. Here the sentence shows the name of the list (“Uniswap V2:
              Router 2”) and not both names.
            </li>
            <li>
              <b className="font-semibold text-gray-900">A name with no notes, notes with no name.</b> The form accepts
              both. Notes have at most 280 characters.
            </li>
          </ul>
        </Block>
      </main>
    </div>
  )
}
