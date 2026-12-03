// The sections of the review page for a request to sign data: typed data (EIP-712) or a plain
// message. Such a request runs nothing on the chain, so the page has no simulation. For the forms
// that it knows (a permit, an order), it says what the signature gives to the one who holds it.
import { useState, type ReactNode } from 'react'
import type { RealCase, SignatureRequest } from '../../data/cases/types'
import { WarningIcon } from '../Icons'
import { Hint } from '../cases/Hint'
import { InfoIcon } from '../cases/marks'
import { PaneLink, usePanel } from '../cases/SidePanel'
import { ClearSigning } from './ClearSigning'
import { useCase } from './context'
import { ChatIcon, CopyButton, DataIcon, Fact, LLM_PROMPT_SIGNATURE, Section, short } from './parts'
import { AllowanceList, ChangeColumn, Note } from './sections'

/** the signature of the open case. These sections show only for a case that has one. */
function useSignature(): [RealCase, SignatureRequest] {
  const c = useCase()
  return [c, c.signature as SignatureRequest]
}

// ---------- Simulation Results ----------

export function SignatureSimulation() {
  const [c, s] = useSignature()
  const known = c.allowances.length > 0 || s.order !== null || s.safeTx !== null || s.signIn !== null
  const safeTx = s.safeTx
  return (
    <Section title="Simulation Results">
      <p className="flex items-start gap-1.5 text-sm text-gray-600">
        <span className="pt-[3px]">
          <InfoIcon />
        </span>
        <span>
          Your signature sends no transaction now, so there is nothing to simulate.{' '}
          {s.signIn
            ? 'A sign-in message gives the site a proof that the account is yours.'
            : 'But the one who holds it can use it on the chain later, with no new request to you.'}
        </span>
      </p>
      {c.allowances.length > 0 && (
        <>
          <p className="pt-5 pb-2 text-xs font-medium text-gray-500">What the signature allows · {s.recognised}</p>
          <AllowanceList signed allowances={c.allowances} />
        </>
      )}
      {s.order && (
        <>
          <p className="pt-5 pb-2 text-xs font-medium text-gray-500">If someone fills this order · {s.recognised}</p>
          <div className="grid gap-x-10 gap-y-5 @min-[620px]:grid-cols-2">
            <ChangeColumn title="Out" sign="−" changes={s.order.changes} />
            <ChangeColumn title="In" sign="+" changes={s.order.changes} align="right" />
          </div>
          <p className="pt-3 text-xs leading-relaxed text-gray-500">
            {s.order.fees.map((fee, i) => (
              <span key={i} className="block">
                The other side also pays {fee.amount} {fee.symbol} to{' '}
                <span className="font-mono">{short(fee.recipient)}</span>.
              </span>
            ))}
            <span className="block">
              {s.order.ends === 'never'
                ? 'The order has no end date.'
                : `Someone can fill the order until ${s.order.ends}.`}
            </span>
          </p>
        </>
      )}
      {safeTx && (
        <>
          <p className="pt-5 pb-2 text-xs font-medium text-gray-500">What the signature allows · {s.recognised}</p>
          <p className="pb-3 text-sm text-gray-700">
            The Safe <span className="font-mono text-xs text-gray-500">{short(c.contract?.address ?? '')}</span> can run
            the transaction below when{' '}
            <span className="font-medium text-gray-900">
              {safeTx.threshold} of its {safeTx.owners} owners
            </span>{' '}
            signed it. Your signature is one of them. Onay did not simulate the transaction of the Safe.
          </p>
          {safeTx.operation === 'delegate call' && (
            <p className="mb-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-gray-800 ring-1 ring-amber-300">
              <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <b className="font-semibold">
                This is a delegate call: the code of the other contract runs with the funds and the data of the Safe.
              </b>
            </p>
          )}
          {safeTx.toBlockLists.length > 0 && (
            <p className="mb-3 flex items-start gap-2 rounded-lg bg-light-coral-100/50 px-3 py-2 text-sm text-gray-800 ring-1 ring-light-coral-300">
              <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <b className="font-semibold">
                {safeTx.toBlockLists.join(' and ')} reports the address that the Safe calls as a scam.
              </b>
            </p>
          )}
          <dl className="border-y border-gray-200">
            <Fact label="The Safe calls" narrow>
              {safeTx.toName ?? (safeTx.toIsContract ? 'Unknown contract' : 'An account')}
              <span className="block pt-0.5 font-mono text-[13px] break-all">{safeTx.to}</span>
            </Fact>
            <Fact label="Function" narrow>
              {safeTx.call ? (
                <>
                  <span className="font-mono text-xs break-words">{safeTx.call.signature}</span>
                  {safeTx.call.args.map((arg, i) => (
                    <span key={i} className="block pt-1 font-mono text-xs break-all text-gray-600">
                      {arg.name}: {arg.value}
                    </span>
                  ))}
                </>
              ) : safeTx.dataBytes === 0 ? (
                'no call data'
              ) : (
                `${safeTx.dataBytes} bytes of call data that Onay cannot decode`
              )}
            </Fact>
            <Fact label="ETH sent" narrow>
              {safeTx.value}
            </Fact>
          </dl>
        </>
      )}
      {!known && (
        <p className="pt-3 text-sm text-gray-600">
          {s.form === 'typedData'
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

/** one value of the typed data. A part of a struct or of a list stands further right. */
const TypedRow = ({ depth, name, type, value }: { depth: number; name: string; type: string; value: string }) => (
  <div style={{ marginLeft: depth * 14 }} className={depth > 0 ? 'border-l-2 border-gray-200 pl-3' : ''}>
    <div className="grid grid-cols-[190px_minmax(0,1fr)] items-baseline gap-x-4 border-b border-gray-100 py-2">
      <dt className="text-sm break-words text-gray-900">
        {name} <span className="block font-mono text-[11px] text-gray-400">{type}</span>
      </dt>
      <dd className="min-w-0 font-mono text-xs leading-relaxed break-all text-gray-700">
        {value === '' && !type.endsWith(']') && !/^(u?int|bytes|address|bool|string)/.test(type) ? null : value}
      </dd>
    </div>
  </div>
)

const TypedLabel = ({ children }: { children: ReactNode }) => (
  <p className="pt-4 pb-1 font-mono text-[11px] tracking-wide text-gray-400">{children}</p>
)

/** the message of the typed data: each value that the signature covers, with its name and its type */
function MessageRows({ s }: { s: SignatureRequest }) {
  return (
    <dl className="border-t border-gray-100">
      {s.rows?.map((row, i) => (
        <TypedRow key={i} {...row} />
      ))}
    </dl>
  )
}

export function MessageSection() {
  const [c, s] = useSignature()
  const typed = s.typedData
  const tabs = typed ? TYPED_TABS : TEXT_TABS
  const [tab, setTab] = useState<Tab>(tabs[0].id)
  const cs = c.clearSigning
  return (
    <Section title="Your Message">
      <div role="tablist" className="flex gap-6 border-b border-gray-200">
        {tabs.map(({ id, name }) => (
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
            No Clear Signing descriptor for this message
          </p>
          <p className="pt-2 text-sm text-gray-500">
            Onay cannot show the action and its fields. The Typed Data tab shows each value that you sign.
          </p>
        </div>
      )}
      {tab === 'clear' && cs && (
        <div className="pt-5">
          <ClearSigning model={cs} />
          <p className="pt-5">
            {c.attested ? (
              <Note>Descriptor attested by an auditor that you trust</Note>
            ) : (
              <Hint label={<Note>Descriptor not attested by someone you trust</Note>}>
                <b className="block pb-1.5 font-semibold text-gray-900">This descriptor is not attested</b>
                <span className="block">
                  A descriptor is the file that tells Onay how to show this message: the name of the action and the
                  label of each field. This one comes from the public Clear Signing registry.
                  {cs.owner ? ` It names ${cs.owner} as its owner.` : ''}
                </span>
                <span className="block pt-2">
                  No auditor that you trust attested this one, so a label can be wrong, or a field can be absent.
                  Compare it with the Typed Data tab.
                </span>
              </Hint>
            )}
          </p>
        </div>
      )}

      {tab === 'typed' && typed && (
        <div className="pt-4">
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-gray-500">
            <span className="pt-px">
              <InfoIcon />
            </span>
            The fields below are the ones that the signature covers, with the names and the types that the site gave.
          </p>
          <TypedLabel>signer</TypedLabel>
          <p className="border-y border-gray-100 py-2 font-mono text-xs break-all text-gray-700">{c.from.address}</p>
          <TypedLabel>domain · EIP712Domain</TypedLabel>
          <dl className="border-t border-gray-100">
            {typed.types.EIP712Domain.map((part) => (
              <TypedRow
                key={part.name}
                depth={0}
                name={part.name}
                type={part.type}
                value={String(typed.domain[part.name])}
              />
            ))}
          </dl>
          <TypedLabel>message · {typed.primaryType}</TypedLabel>
          <MessageRows s={s} />
        </div>
      )}

      {tab === 'text' && (
        <div className="pt-4">
          <pre className="rounded-lg border border-gray-200 bg-gray-50 p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-gray-900">
            {s.text}
          </pre>
          {s.signIn && (
            <p className="pt-4">
              {s.signIn.sameSite && s.signIn.sameAccount ? (
                <Note>
                  A Sign-In with Ethereum message for {s.signIn.domain}, the site that asks, and for your account
                </Note>
              ) : (
                <span className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-gray-800 ring-1 ring-amber-300">
                  <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <b className="font-semibold">
                    {s.signIn.sameSite
                      ? 'This sign-in message names an account that is not yours.'
                      : `This sign-in message is for ${s.signIn.domain}, but ${c.site.host} asks you to sign it.`}
                  </b>
                </span>
              )}
            </p>
          )}
        </div>
      )}

      {tab === 'raw' && (
        <>
          <p className="pt-4 text-xs text-gray-400">
            {typed ? `The request, method ${c.request.method}` : 'The bytes of the message'}
          </p>
          <textarea
            readOnly
            spellCheck={false}
            value={typed ? JSON.stringify(typed, null, 2) : c.request.calldata}
            className="mt-2 block h-56 w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400"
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

/** a hash in groups of four characters, to compare by eye */
function Hash({ label, value }: { label: string; value: string }) {
  const groups = value.slice(2).match(/.{1,4}/g) ?? []
  return (
    <div className="py-2 first:pt-0 last:pb-0">
      <p className="font-mono text-xs text-gray-500">{label}</p>
      <p className="flex flex-wrap gap-x-2.5 gap-y-1.5 pt-2 font-mono text-sm text-gray-900">
        <span className="border-b border-dotted border-gray-300">0x</span>
        {groups.map((group, i) => (
          <span key={i} className="border-b border-dotted border-gray-300">
            {group}
          </span>
        ))}
      </p>
    </div>
  )
}

export function SignatureCompare() {
  const [c, s] = useSignature()
  const showPanel = usePanel()
  const [raw, setRaw] = useState(false)
  const [wallets, setWallets] = useState(false)
  const typed = s.typedData
  return (
    <Section
      action
      title="Compare with your wallet"
      note={<p className="pt-1.5 text-sm text-cerulean-blue-700">The wallet must show the same values.</p>}
    >
      <dl className="rounded-2xl bg-white px-5 py-1.5">
        {typed && (
          <Fact label="Network">
            {c.network.name} <span className="pl-1.5 text-xs text-gray-400">chainId: {c.network.chainId}</span>
          </Fact>
        )}
        <Fact label="Signer">
          {c.from.name}
          <span className="block pt-0.5 font-mono text-[13px] break-all">{c.from.address}</span>
        </Fact>
        {typed && (
          <>
            <Fact label="Verifying contract" sub="MetaMask names it Interacting with">
              {c.contract?.name}
              <span className="block pt-0.5 font-mono text-[13px] break-all">
                {String(typed.domain.verifyingContract)}
              </span>
            </Fact>
            <Fact label="Message type">
              <span className="font-mono text-[13px]">{typed.primaryType}</span>
            </Fact>
          </>
        )}
      </dl>
      {!typed && (
        <div className="mt-3 rounded-2xl bg-white px-5 py-4">
          <p className="font-mono text-xs text-gray-500">Message text</p>
          <pre className="max-h-48 overflow-auto pt-2 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-gray-900">
            {s.text}
          </pre>
        </div>
      )}
      {typed && (
        <div className="mt-3 rounded-2xl bg-white px-5 py-4">
          <p className="font-mono text-xs text-gray-500">Message fields · {typed.primaryType}</p>
          <div className="pt-2">
            <MessageRows s={s} />
          </div>
          <button
            onClick={() => setWallets((v) => !v)}
            aria-expanded={wallets}
            className="mt-3 cursor-pointer text-xs font-medium text-gray-500 hover:text-cerulean-blue-600"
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
        </div>
      )}
      <div className="mt-3 rounded-2xl bg-white px-5 py-4">
        {typed ? (
          <>
            <Hash label="Domain Hash" value={s.domainHash ?? ''} />
            <Hash label="Message Hash" value={s.messageHash ?? ''} />
            <Hash label="EIP-712 Digest" value={s.digest} />
          </>
        ) : (
          <Hash label="ERC-191 Digest" value={s.digest} />
        )}
        <p className="pt-3 text-xs text-gray-500">
          {s.safeTx && 'The Safe app shows the EIP-712 Digest as the safeTxHash. '}
          Not all wallets show {typed ? 'these hashes' : 'this digest'}.{' '}
          <PaneLink
            onClick={() => showPanel({ title: 'The digest of a message', body: DIGEST_HELP })}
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
        {raw ? 'Hide' : 'Show'} {typed ? 'raw typed data' : 'the bytes of the message'}{' '}
        <span className="text-[10px]">{raw ? '▴' : '▾'}</span>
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

/** the results of the checks of Onay for a signature request, as text for an AI */
function checksOf(c: RealCase, s: SignatureRequest) {
  return JSON.stringify(
    {
      site: { host: c.site.host, state: c.site.state },
      network: s.typedData ? c.network : undefined,
      request: {
        method: c.request.method,
        account: c.from.address,
        typedData: s.typedData,
        message: s.text,
      },
      domainHash: s.domainHash,
      messageHash: s.messageHash,
      digest: s.digest,
      chainData: c.chainData,
      clearSigning: c.clearSigning
        ? {
            action: c.clearSigning.intent,
            fields: c.clearSigning.fields,
            descriptorOwner: c.clearSigning.owner,
            attested: c.attested,
          }
        : 'no descriptor for this message',
      simulation: 'none: a signature runs nothing on the chain',
      knownForm: s.recognised ?? 'none',
      allowancesThatTheSignatureGives: c.allowances,
      orderIfFilled: s.order ?? undefined,
      signIn: s.signIn ?? undefined,
      verifyingContract: c.contract ?? undefined,
      trustedLists: c.trustedLists,
      blockLists: c.blockLists,
    },
    null,
    2,
  )
}

export function SignatureAsk() {
  const [c, s] = useSignature()
  return (
    <Section title="Ask your AI">
      <div className="flex flex-wrap gap-3">
        <CopyButton primary icon={<ChatIcon />} text={() => LLM_PROMPT_SIGNATURE + checksOf(c, s)}>
          Copy full prompt
        </CopyButton>
        <CopyButton icon={<DataIcon />} text={() => checksOf(c, s)}>
          Copy signature checks
        </CopyButton>
      </div>
    </Section>
  )
}
