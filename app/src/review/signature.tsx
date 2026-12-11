// The sections of the review for a request to sign data: typed data
// (EIP-712) or a plain message. Such a request runs nothing on the
// chain, so the page has no simulation. For the forms that Onay knows (a
// permit, an order, a transaction of a Safe), it says what the signature
// gives to the one who holds it.

import { hexlify } from 'ethers'
import { useMemo, useState, type ReactNode } from 'react'
import { inputOf } from '../clear-signing/render.ts'
import { fieldsOf, type Fields } from '../compare/fields.ts'
import { structOf } from '../compare/message.ts'
import { UNKNOWN } from '../gates/simulation.ts'
import type { Hex } from '../messages.ts'
import { Network } from './CompareSection.tsx'
import { targetOf } from './contract.ts'
import { useReview } from './context.ts'
import { useAddressFacts, useInnerCall, usePrices, useSafe, useTokenLists, useTokens } from './hooks.ts'
import { PaneLink } from './Panel.tsx'
import { usePanel } from './panelContext.ts'
import { Alert, ArgList, Fact, Groups, InfoIcon, Loading, Note, Section, Spinner, TabBar } from './parts.tsx'
import { accountOf, siteOf } from './request.ts'
import {
  orderView,
  permitViews,
  pricedOf,
  recognisedOf,
  refundView,
  signInOf,
  tokensOf,
  typedRows,
  unsignedOf,
  type Recognised,
  type SignIn,
  type TypedRow,
} from './signature.ts'
import { AllowanceList, ChangeColumn } from './SimulationSection.tsx'
import { ClearFields, Provenance } from './TransactionSection.tsx'
import { clearViewOf } from './transaction.ts'
import { checksum, coinText, count, short } from './words.ts'
import { coinOf } from '../rpc/catalog.ts'

type TypedFields = Extract<Fields, { kind: 'typedData' }>
type MessageFields = Extract<Fields, { kind: 'message' }>

// What the request asks to sign, and the form that Onay knows it as.
function useSignature() {
  const { request } = useReview()
  return useMemo(() => {
    const fields = fieldsOf(request)
    const input = inputOf(request)
    const account = accountOf(request)
    const typed = input.kind === 'typedData' ? input.typed : null
    const recognised = recognisedOf(request)
    const signIn =
      fields.kind === 'message' && fields.text !== null ? signInOf(fields.text, siteOf(request), fields.signer) : null
    return { fields, typed, account, recognised, signIn }
  }, [request])
}

const Label = ({ children }: { children: ReactNode }) => (
  <p className="pt-5 pb-2 text-xs font-medium text-gray-500">{children}</p>
)

// ---------- Simulation Results ----------

type Known<Kind extends Recognised['kind']> = Extract<Recognised, { kind: Kind }>

function Permits({ permit }: { permit: Known<'permit'> }) {
  const { verification } = useReview()
  const { chain } = verification
  const block = verification.head?.block ?? null
  const sources = useTokenLists(verification.chainId ?? 0)
  const tokens = useTokens(chain, block, tokensOf(permit))
  const facts = useAddressFacts(
    chain,
    block,
    permit.permits.map((item) => item.spender),
    verification.chainId,
  )
  if (tokens?.state === 'running' || (tokens === null && verification.status === 'running')) {
    return <Loading>Reading the token from the chain</Loading>
  }
  const known = tokens?.state === 'known' ? tokens.value : {}
  return (
    <>
      {tokens?.state !== 'known' && (
        <Alert tone="amber" className="mb-3">
          <b className="font-semibold">
            Onay could not read the token from the chain
            {tokens?.state === 'failed' ? `: ${tokens.reason}` : ''}.
          </b>{' '}
          The amount below is in the smallest unit of the token.
        </Alert>
      )}
      <AllowanceList
        signed
        allowances={permitViews(permit.permits, known, sources)}
        facts={facts}
        asked={sources.asked}
        pending={chain !== null && block !== null}
      />
    </>
  )
}

function Order({ order, account }: { order: Known<'order'>; account: Hex }) {
  const { verification } = useReview()
  const block = verification.head?.block ?? null
  const sources = useTokenLists(verification.chainId ?? 0)
  const tokens = useTokens(verification.chain, block, tokensOf(order))
  const { prices, asking } = usePrices(verification.chainId, pricedOf(order))
  if (tokens?.state === 'running' || (tokens === null && verification.status === 'running')) {
    return <Loading>Reading the tokens of the order from the chain</Loading>
  }
  const view = orderView(order, account, tokens?.state === 'known' ? tokens.value : {}, sources, prices)
  return (
    <>
      {tokens !== null && tokens.state === 'failed' && (
        <Alert tone="amber" className="mb-3">
          <b className="font-semibold">Onay could not read the tokens from the chain: {tokens.reason}.</b>
        </Alert>
      )}
      {view.disguised.map((symbol) => (
        <Alert key={symbol} tone="amber" className="mb-3">
          <b className="font-semibold">
            The order names {symbol} as an NFT, but its contract answers as a token with amounts.
          </b>{' '}
          Seaport moves an NFT with the call that also moves an amount of such a token. The row shows the amount that
          the order can move.
        </Alert>
      ))}
      <div className="grid gap-x-10 gap-y-5 @min-[620px]:grid-cols-2">
        <ChangeColumn title="Out" sign="−" changes={view.changes} asked={sources.asked} asking={asking} />
        <ChangeColumn title="In" sign="+" changes={view.changes} asked={sources.asked} asking={asking} align="right" />
      </div>
      <p className="pt-3 text-xs leading-relaxed text-gray-500">
        {view.fees.map((fee, index) => (
          <span key={index} className="block">
            The other side also pays {[fee.amount, fee.symbol].filter(Boolean).join(' ')} to{' '}
            <span className="font-mono">{short(fee.recipient)}</span>.
          </span>
        ))}
        {view.moving && (
          <span className="block">
            An amount of this order changes with time. Each row shows the worst amount for you: the most that leaves
            your account, and the least that enters it.
          </span>
        )}
        <span className="block">
          {view.ends === 'never' ? 'The order has no end date.' : `Someone can fill the order until ${view.ends}.`}
        </span>
      </p>
    </>
  )
}

function SafeTransaction({ safeTx }: { safeTx: Known<'safeTx'> }) {
  const { verification } = useReview()
  const { chain } = verification
  const block = verification.head?.block ?? null
  const safe = useSafe(chain, block, safeTx.safe)
  const receiver = safeTx.refund?.receiver ?? null
  const facts = useAddressFacts(chain, block, receiver ? [safeTx.to, receiver] : [safeTx.to], verification.chainId)
  const call = useInnerCall(chain, block, safeTx.to, safeTx.data)
  const tokens = useTokens(chain, block, tokensOf(safeTx))
  const waiting = verification.status === 'running' && block === null
  const target = facts[safeTx.to]
  const dataBytes = (safeTx.data.length - 2) / 2
  const coin = coinOf(verification.chainId)
  const refund = safeTx.refund && refundView(safeTx.refund, tokens?.state === 'known' ? tokens.value : {}, coin)
  const upTo = refund?.atMost ? 'up to ' : ''
  return (
    <>
      <p className="pb-3 text-sm text-gray-700">
        The Safe <span className="font-mono text-xs text-gray-500">{short(checksum(safeTx.safe))}</span> can run the
        transaction below when{' '}
        {safe?.state === 'known' ? (
          <span className="font-medium text-gray-900">
            {safe.value.threshold} of its {safe.value.owners} owners
          </span>
        ) : safe?.state === 'running' || waiting ? (
          <span className="inline-flex align-middle">
            <Spinner />
          </span>
        ) : (
          <span className="font-medium text-gray-900">enough of its owners</span>
        )}{' '}
        signed it. Your signature is one of them. Onay did not simulate the transaction of the Safe.
      </p>
      {safe?.state === 'failed' && (
        <Alert tone="amber" className="mb-3">
          <b className="font-semibold">Onay could not read the owners of the Safe: {safe.reason}.</b>
        </Alert>
      )}
      {safeTx.delegate && (
        <Alert tone="amber" className="mb-3">
          <b className="font-semibold">
            This is a delegate call: the code of the other contract runs with the funds and the data of the Safe.
          </b>
        </Alert>
      )}
      {target && target.blockLists.length > 0 && (
        <Alert tone="red" className="mb-3">
          <b className="font-semibold">
            {target.blockLists.join(' and ')} reports the address that the Safe calls as a scam.
          </b>
        </Alert>
      )}
      {refund && (
        <Alert tone="amber" className="mb-3">
          <b className="font-semibold">
            The Safe also pays a refund for gas to{' '}
            {refund.receiver ? (
              <span className="font-mono">{short(refund.receiver)}</span>
            ) : (
              'the account that sends the transaction'
            )}
            .
          </b>{' '}
          It pays {upTo}
          {refund.forEachGas} {refund.symbol} for each unit of gas that the transaction uses, and {upTo}
          {refund.onTop} {refund.symbol} on top.
          {refund.token && (
            <>
              {' '}
              The token is <span className="font-mono">{short(refund.token)}</span>
              {tokens?.state === 'known' ? '.' : ', and the amounts are in its smallest unit.'}
            </>
          )}
        </Alert>
      )}
      {receiver && (facts[receiver]?.blockLists.length ?? 0) > 0 && (
        <Alert tone="red" className="mb-3">
          <b className="font-semibold">
            {facts[receiver].blockLists.join(' and ')} reports the address that gets the refund as a scam.
          </b>
        </Alert>
      )}
      <dl className="border-y border-gray-200">
        <Fact label="The Safe calls" narrow>
          {target ? (
            (target.name ??
            (target.kind === 'account'
              ? 'An account'
              : target.kind === 'delegated'
                ? 'An account that runs the code of a delegate (EIP-7702)'
                : target.kind === null
                  ? 'An address'
                  : 'Unknown contract'))
          ) : chain && block !== null ? (
            <Spinner />
          ) : waiting ? (
            <Spinner />
          ) : (
            'An address'
          )}
          <span className="block pt-0.5 font-mono text-[13px] break-all">{checksum(safeTx.to)}</span>
        </Fact>
        <Fact label="Function" narrow>
          {call?.state === 'running' || (waiting && dataBytes > 0) ? (
            <span className="flex items-center gap-2 text-gray-500">
              <Spinner />
              checking the source code of the contract
            </span>
          ) : call?.state === 'known' && call.value ? (
            <>
              <span className="font-mono text-xs break-words">{call.value.signature}</span>
              <div className="mt-1.5 border-t border-gray-100">
                <ArgList args={call.value.args} />
              </div>
            </>
          ) : dataBytes === 0 ? (
            'no call data'
          ) : (
            `${dataBytes} bytes of call data that Onay cannot decode`
          )}
        </Fact>
        <Fact label={`${coin} sent`} narrow>
          {coinText(safeTx.value, coin)}
        </Fact>
      </dl>
    </>
  )
}

export function SignatureSimulation() {
  const { fields, recognised, signIn, account } = useSignature()
  return (
    <Section title="Simulation Results">
      <p className="flex items-start gap-1.5 text-sm text-gray-600">
        <span className="pt-[3px]">
          <InfoIcon />
        </span>
        <span>
          Your signature sends no transaction now, so there is nothing to simulate.{' '}
          {signIn
            ? 'A sign-in message gives the site a proof that the account is yours.'
            : 'But the one who holds it can use it on the chain later, with no new request to you.'}
        </span>
      </p>
      {recognised?.kind === 'permit' && (
        <>
          <Label>What the signature allows · {recognised.label}</Label>
          <Permits permit={recognised} />
        </>
      )}
      {recognised?.kind === 'order' && account && (
        <>
          <Label>If someone fills this order · {recognised.label}</Label>
          <Order order={recognised} account={account} />
        </>
      )}
      {recognised?.kind === 'safeTx' && (
        <>
          <Label>What the signature allows · {recognised.label}</Label>
          <SafeTransaction safeTx={recognised} />
        </>
      )}
      {!recognised && !signIn && (
        <p className="pt-3 text-sm text-gray-600">
          {fields.kind === 'typedData'
            ? 'Onay does not know this kind of message, so it cannot say what the signature gives. Read each field below.'
            : 'Onay cannot say what the site does with this signature. Read the text below.'}
        </p>
      )}
    </Section>
  )
}

// ---------- Your Message ----------

type Tab = 'clear' | 'typed' | 'text' | 'raw'
const TYPED_TABS: { id: Tab; name: string }[] = [
  { id: 'clear', name: 'Clear Signing' },
  { id: 'typed', name: 'Typed Data' },
  { id: 'raw', name: 'Raw' },
]
const TEXT_TABS: { id: Tab; name: string }[] = [
  { id: 'text', name: 'Message' },
  { id: 'raw', name: 'Raw' },
]

// One value of the typed data. A part of a struct or of a list stands
// further right.
const Row = ({ depth, name, type, value }: TypedRow) => (
  <div style={{ marginLeft: depth * 14 }} className={depth > 0 ? 'border-l-2 border-gray-200 pl-3' : ''}>
    <div className="grid grid-cols-[190px_minmax(0,1fr)] items-baseline gap-x-4 border-b border-gray-100 py-2">
      <dt className="text-sm break-words text-gray-900">
        {name} <span className="block font-mono text-[11px] text-gray-400">{type}</span>
      </dt>
      <dd className="min-w-0 font-mono text-xs leading-relaxed break-all text-gray-700">{value}</dd>
    </div>
  </div>
)

const TypedLabel = ({ children }: { children: ReactNode }) => (
  <p className="pt-4 pb-1 font-mono text-[11px] tracking-wide text-gray-400">{children}</p>
)

// The values that the signature covers, each with its name and its type.
function Rows({ rows, more }: { rows: TypedRow[]; more: number }) {
  return (
    <>
      <dl className="border-t border-gray-100">
        {rows.map((row, index) => (
          <Row key={index} {...row} />
        ))}
      </dl>
      {more > 0 && (
        <p className="pt-2 text-xs leading-relaxed text-amber-700">
          and {count(more, 'more value')}. The raw typed data holds each of them.
        </p>
      )}
    </>
  )
}

// The names in the data that the signature does not cover.
function Unsigned({ names }: { names: string[] }) {
  if (names.length === 0) return null
  return (
    <p className="pt-2 text-xs leading-relaxed text-amber-700">
      Not signed, because the type does not list it: <span className="font-mono">{names.join(', ')}</span>
    </p>
  )
}

const AREA =
  'mt-2 block h-56 w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400'

function ClearTab() {
  const { verification, clearSigning } = useReview()
  const rendering = clearSigning?.rendering ?? null
  if (!clearSigning || (clearSigning.status === 'running' && rendering === null)) {
    if (verification.status !== 'running' && !verification.chain) {
      return (
        <p className="pt-5 text-sm text-gray-500">Onay did not check this request, so it shows no Clear Signing.</p>
      )
    }
    return (
      <div className="pt-5">
        <Loading>
          {verification.head === null && verification.status === 'running'
            ? 'Waiting for the chain data'
            : 'Reading the Clear Signing registry'}
        </Loading>
      </div>
    )
  }
  const view =
    rendering?.kind === 'typedData'
      ? clearViewOf(rendering.display, rendering.source, rendering.attested, rendering.attestationError)
      : null
  if (!view) {
    return (
      <div className="pt-5">
        <p className="flex items-center gap-1.5 text-sm text-gray-500">
          <InfoIcon />
          No Clear Signing descriptor for this message
        </p>
        <p className="pt-2 text-sm text-gray-500">
          Onay cannot show the action and its fields. The Typed Data tab shows each value that you sign.
        </p>
        {clearSigning.registryError && (
          <Alert tone="amber" className="mt-3">
            Onay could not fetch the index of the registry ({clearSigning.registryError}).
          </Alert>
        )}
      </div>
    )
  }
  return (
    <div className="pt-5">
      <ClearFields view={view} />
      <p className="pt-5">
        <Provenance view={view} message />
      </p>
    </div>
  )
}

function TypedTab({ fields }: { fields: TypedFields }) {
  const { typed } = useSignature()
  const domain = useMemo(() => (typed ? structOf(typed.types, 'EIP712Domain', typed.domain) : null), [typed])
  return (
    <div className="pt-4">
      <p className="flex items-start gap-1.5 text-xs leading-relaxed text-gray-500">
        <span className="pt-px">
          <InfoIcon />
        </span>
        The fields below are the ones that the signature covers, with the names and the types that the site gave.
      </p>
      <TypedLabel>signer</TypedLabel>
      <p className="border-y border-gray-100 py-2 font-mono text-xs break-all text-gray-700">{fields.signer}</p>
      <TypedLabel>domain · EIP712Domain</TypedLabel>
      {domain && <Rows {...typedRows(domain)} />}
      <Unsigned names={domain ? unsignedOf(domain) : []} />
      <TypedLabel>message · {fields.primaryType}</TypedLabel>
      <Rows {...typedRows(fields.message)} />
      <Unsigned names={unsignedOf(fields.message)} />
    </div>
  )
}

// The warnings for a text that can show differently from its bytes.
function TextWarnings({ fields }: { fields: MessageFields }) {
  return (
    <>
      {fields.text === null && (
        <p className="pt-3 text-xs text-gray-500">The message is not text, so it shows as hex.</p>
      )}
      {fields.hidden && (
        <Alert tone="amber" className="mt-3">
          <b className="font-semibold">
            The message has characters that do not show, or that change how the text shows, such as a zero-width space
            or a change of direction.
          </b>{' '}
          {fields.digest
            ? 'Compare the ERC-191 Digest, or the bytes, not the text.'
            : 'Compare the bytes, not the text.'}
        </Alert>
      )}
      {fields.nonAscii && !fields.hidden && (
        <p className="pt-3 text-xs text-amber-700">
          The message has letters outside ASCII, which can look like other letters.
          {fields.digest && ' The ERC-191 Digest tells them apart.'}
        </p>
      )}
    </>
  )
}

function TextTab({ fields, signIn }: { fields: MessageFields; signIn: SignIn | null }) {
  const host = siteOf(useReview().request)
  return (
    <div className="pt-4">
      <pre className="rounded-lg border border-gray-200 bg-gray-50 p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-gray-900">
        {fields.text ?? hexlify(fields.bytes)}
      </pre>
      <TextWarnings fields={fields} />
      {signIn && (
        <div className="pt-4">
          {signIn.sameSite && signIn.sameAccount ? (
            <Note>A Sign-In with Ethereum message for {signIn.domain}, the site that asks, and for your account</Note>
          ) : (
            <Alert tone="amber">
              <b className="font-semibold">
                {!signIn.sameSite
                  ? host
                    ? `This sign-in message is for ${signIn.domain}, but ${host} asks you to sign it.`
                    : `This sign-in message is for ${signIn.domain}.`
                  : 'This sign-in message names an account that is not yours.'}
              </b>
            </Alert>
          )}
        </div>
      )}
    </div>
  )
}

export function MessageSection() {
  const { request } = useReview()
  const { fields, signIn } = useSignature()
  const typed = fields.kind === 'typedData'
  const tabs = typed ? TYPED_TABS : TEXT_TABS
  const [tab, setTab] = useState<Tab>(tabs[0].id)
  if (fields.kind !== 'typedData' && fields.kind !== 'message') {
    return (
      <Section title="Your Message">
        <p className="text-sm text-gray-600">
          Onay cannot show this request{fields.kind === 'none' ? `: ${fields.reason}` : ''}.
        </p>
      </Section>
    )
  }
  return (
    <Section title="Your Message">
      <TabBar tabs={tabs} tab={tab} onPick={setTab} />
      {tab === 'clear' && <ClearTab />}
      {tab === 'typed' && fields.kind === 'typedData' && <TypedTab fields={fields} />}
      {tab === 'text' && fields.kind === 'message' && <TextTab fields={fields} signIn={signIn} />}
      {tab === 'raw' && (
        <>
          <p className="pt-4 text-xs text-gray-400">
            {fields.kind === 'typedData' ? `The request, method ${request.method}` : 'The bytes of the message'}
          </p>
          <textarea
            readOnly
            spellCheck={false}
            value={fields.kind === 'typedData' ? fields.json : hexlify(fields.bytes)}
            className={AREA}
          />
        </>
      )}
    </Section>
  )
}

// ---------- Compare with your wallet ----------

const DIGEST_HELP: ReactNode = (
  <div className="space-y-3">
    <p>
      The digest is the 32 bytes that your account signs. Your wallet computes it from the message. If the digest in
      your wallet is the same as here, your wallet signs the message that Onay shows.
    </p>
    <p>
      For typed data the digest has two parts. The <b className="font-semibold text-gray-900">Domain Hash</b> says for
      which app, which network and which contract the message is. The{' '}
      <b className="font-semibold text-gray-900">Message Hash</b> is the content of the message.
    </p>
    <p>
      A hardware wallet that cannot show a message in words shows these two hashes. Many browser wallets show none of
      the three values. Then compare the fields of the message.
    </p>
  </div>
)

function Hash({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-2 first:pt-0 last:pb-0">
      <p className="font-mono text-xs text-gray-500">{label}</p>
      <Groups value={value} />
    </div>
  )
}

const White = ({ children }: { children: ReactNode }) => (
  <div className="mt-3 rounded-2xl bg-white px-5 py-4">{children}</div>
)

// The request as the site sent it: the typed data, or the bytes of the
// message.
function rawOf(params: unknown, fields: TypedFields | MessageFields): string {
  if (fields.kind === 'message') return hexlify(fields.bytes)
  const sent = Array.isArray(params) ? params[1] : undefined
  return typeof sent === 'string' ? sent : JSON.stringify(sent)
}

function VerifyingContract({ address }: { address: string | null }) {
  const { request, verification, context } = useReview()
  if (address === null) return <span className="text-amber-700">none</span>
  const contract = verification.contracts.find((item) => item.address === address.toLowerCase())
  const name = contract ? targetOf(contract, verification, context, accountOf(request) ?? UNKNOWN).name : null
  return (
    <>
      {name}
      <span className="block pt-0.5 font-mono text-[13px] break-all">{address}</span>
    </>
  )
}

export function SignatureCompare() {
  const { request } = useReview()
  const { fields, recognised } = useSignature()
  const showPanel = usePanel()
  const [raw, setRaw] = useState(false)
  const [wallets, setWallets] = useState(false)
  const note = <p className="pt-1.5 text-sm text-cerulean-blue-700">The wallet must show the same values.</p>
  if (fields.kind !== 'typedData' && fields.kind !== 'message') {
    return (
      <Section action title="Compare with your wallet" note={note}>
        <p className="rounded-2xl bg-white px-5 py-4 text-sm text-gray-700">
          Onay has no values to compare{fields.kind === 'none' ? `: ${fields.reason}` : ''}.
        </p>
      </Section>
    )
  }
  const typed = fields.kind === 'typedData' ? fields : null
  const plain = fields.kind === 'message' ? fields : null
  const digest = typed ? typed.digests?.digest : plain?.digest
  return (
    <Section action title="Compare with your wallet" note={note}>
      <dl className="rounded-2xl bg-white px-5 py-1.5">
        {typed && (
          <Fact label="Network">
            {typed.domain.hasChain ? (
              <Network chainId={typed.domain.chainId} />
            ) : (
              <span className="text-amber-700">none · the signature holds on every network</span>
            )}
          </Fact>
        )}
        <Fact label="Signer">
          <span className="block pt-0.5 font-mono text-[13px] break-all">{fields.signer ?? 'not given'}</span>
        </Fact>
        {typed && (
          <>
            <Fact label="Verifying contract" sub="MetaMask names it Interacting with">
              <VerifyingContract address={typed.domain.verifyingContract} />
            </Fact>
            <Fact label="Message type">
              <span className="font-mono text-[13px]">{typed.primaryType}</span>
            </Fact>
          </>
        )}
      </dl>
      {plain && (
        <White>
          <p className="font-mono text-xs text-gray-500">Message text</p>
          <pre className="max-h-48 overflow-auto pt-2 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-gray-900">
            {plain.text ?? hexlify(plain.bytes)}
          </pre>
          <TextWarnings fields={plain} />
        </White>
      )}
      {typed && (
        <White>
          <p className="font-mono text-xs text-gray-500">Message fields · {typed.primaryType}</p>
          <div className="pt-2">
            <Rows {...typedRows(typed.message)} />
            <Unsigned names={unsignedOf(typed.message)} />
          </div>
          <button
            onClick={() => setWallets((open) => !open)}
            aria-expanded={wallets}
            className="mt-3 text-xs font-medium text-gray-500 hover:text-cerulean-blue-600"
          >
            How wallets show the message <span className="text-[10px]">{wallets ? '▴' : '▾'}</span>
          </button>
          {wallets && (
            <p className="pt-2 text-xs leading-relaxed text-gray-500">
              MetaMask and Ambire list the fields: MetaMask starts each name with a capital letter and shortens each
              address. Rabby, Phantom, Coinbase Wallet and Rainbow show JSON, and the order of its parts can differ. A
              hardware wallet can show only the Domain Hash and the Message Hash.
            </p>
          )}
        </White>
      )}
      <White>
        {typed?.digests && (
          <>
            <Hash label="Domain Hash" value={typed.digests.domainHash} />
            <Hash label="Message Hash" value={typed.digests.messageHash} />
            <Hash label="EIP-712 Digest" value={typed.digests.digest} />
          </>
        )}
        {plain?.digest && <Hash label="ERC-191 Digest" value={plain.digest} />}
        {!digest && <p className="text-sm text-amber-700">No digest: {fields.reason}.</p>}
        <p className="pt-3 text-xs text-gray-500">
          {recognised?.kind === 'safeTx' && digest && 'The Safe app shows the EIP-712 Digest as the safeTxHash. '}
          Not all wallets show {typed ? 'these hashes' : 'this digest'}.{' '}
          <PaneLink
            onClick={() => showPanel({ title: 'The digest of a message', body: DIGEST_HELP })}
            className="text-gray-500 hover:text-cerulean-blue-600"
          >
            What's this
          </PaneLink>
        </p>
      </White>
      <button
        onClick={() => setRaw((open) => !open)}
        aria-expanded={raw}
        className="mt-4 text-xs font-medium text-cerulean-blue-600 hover:text-cerulean-blue-700"
      >
        {raw ? 'Hide' : 'Show'} {typed ? 'raw typed data' : 'the bytes of the message'}{' '}
        <span className="text-[10px]">{raw ? '▴' : '▾'}</span>
      </button>
      {raw && (
        <textarea
          readOnly
          spellCheck={false}
          value={rawOf(request.params, fields)}
          onFocus={(event) => event.target.select()}
          className="mt-2 block h-32 w-full resize-y rounded-xl border border-cerulean-blue-200 bg-white p-3 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400"
        />
      )}
    </Section>
  )
}
