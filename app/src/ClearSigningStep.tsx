// The step of the review that shows what the request asks to sign, in
// words. An ERC-7730 descriptor renders the intent and the fields; one
// that no trusted auditor attested shows as a preview with a warning. A
// second tab shows the calldata as the verified ABI (Application Binary
// Interface) decodes it, and a third the raw request. Taken from the
// mock's transaction card.

import { useState, type ReactNode } from 'react'
import type { DisplayField, DisplayFieldGroup, DisplayModel, Warning } from '@ethereum-sourcify/clear-signing'
import { isFieldGroup } from '@ethereum-sourcify/clear-signing'
import { getAddress } from 'ethers'
import { chainById } from './chains.ts'
import { rawWords, type Decoded } from './clear-signing/decode.ts'
import { REGISTRY_URL } from './clear-signing/registry.ts'
import {
  formatAmount,
  reasonOf,
  rendered,
  type Call,
  type DescriptorSource,
  type Inner,
  type Rendering,
} from './clear-signing/render.ts'
import { chainInfoOf, type ClearSigning } from './clear-signing/store.ts'
import { structOf } from './compare/message.ts'
import { ExternalLink } from './ExternalLink.tsx'
import { ThirdPartyIcon } from './Icons.tsx'
import type { StepInfo } from './gates/verdict.ts'
import type { Verification } from './gates/verification.ts'
import { CollapsibleLog, Cursor } from './Log.tsx'
import type { Hex } from './messages.ts'
import { Hint, ListRow, Step } from './Step.tsx'
import { Tabs } from './Tabs.tsx'
import { MessageFields } from './TypedMessage.tsx'

// The native currency of the chain, for the amounts of the request.
type Currency = { symbol: string; decimals: number } | null

function amountText(value: bigint | null, currency: Currency): string {
  if (value === null) return 'not a quantity'
  if (!currency) return `${value.toString()} in the smallest unit`
  return `${formatAmount(value, currency.decimals)} ${currency.symbol}`
}

function short(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-cerulean-blue-100 px-2.5 py-0.5 text-sm font-medium text-cerulean-blue-700">
      {children}
    </span>
  )
}

const TONES = {
  amber: 'border-amber-400 bg-amber-50 text-amber-800',
  gray: 'border-gray-300 bg-gray-50 text-gray-600',
  red: 'border-light-coral-500 bg-light-coral-100/40 text-light-coral-700',
}

function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <p className={`rounded-lg border-l-2 px-3 py-2 text-xs leading-relaxed ${TONES[tone]}`}>{children}</p>
}

// The intent of a descriptor: a sentence, or labels with values.
function intentText(intent: DisplayModel['intent']): string {
  if (typeof intent === 'string') return intent
  if (!intent) return ''
  return Object.entries(intent)
    .map(([label, value]) => `${label}: ${value}`)
    .join(' · ')
}

// The values of each field, for the bold parts of the sentence.
function valuesOf(fields: DisplayModel['fields']): string[] {
  const values: string[] = []
  for (const item of fields ?? []) {
    if (isFieldGroup(item)) values.push(...valuesOf(item.fields))
    else if (item.value !== '') values.push(item.value)
  }
  return values
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// The sentence with the field values in bold, as the first row.
function Interpolated({ text, values }: { text: string; values: string[] }) {
  const sorted = [...new Set(values)].sort((a, b) => b.length - a.length)
  const parts = sorted.length === 0 ? [text] : text.split(new RegExp(`(${sorted.map(escape).join('|')})`))
  return (
    <p className="rounded-lg bg-cerulean-blue-100/50 px-4 py-3 text-[15px] leading-relaxed font-semibold text-gray-900">
      {parts.map((part, index) =>
        sorted.includes(part) ? (
          <strong key={index} className="font-bold">
            {part}
          </strong>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </p>
  )
}

function IntentToggle({ pill, open, onToggle }: { pill: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <p className="flex items-center justify-between gap-4 pb-2">
      <span className="min-w-0">{pill}</span>
      <button
        onClick={onToggle}
        className="shrink-0 font-mono text-xs text-gray-400 transition-colors hover:text-gray-600"
      >
        {open ? 'hide intent ▴' : 'show intent ▾'}
      </button>
    </p>
  )
}

// A warning of one field. An address without a name is no warning: the
// address shows as it is.
function FieldWarning({ warning }: { warning: Warning | undefined }) {
  if (!warning || warning.code === 'UNKNOWN_ADDRESS') return null
  return <p className="pt-0.5 text-right text-xs text-amber-700">⚠ {warning.message}</p>
}

function FieldValue({ field }: { field: DisplayField }) {
  const value = field.value
  if (field.fieldType === 'bytes') {
    return (
      <Hint what="bytes" text={value} className="font-mono text-xs break-all text-gray-700">
        {value.length > 66 ? `${value.slice(0, 34)}…${value.slice(-30)}` : value}
      </Hint>
    )
  }
  if (field.fieldType === 'address') {
    const named = field.rawAddress !== undefined && field.rawAddress !== value
    return (
      <Hint
        what={named ? 'address behind the name' : 'address'}
        text={field.rawAddress ?? value}
        className={`text-sm font-medium text-gray-800 ${named ? '' : 'font-mono text-[13px] break-all'}`}
      >
        {value}
      </Hint>
    )
  }
  if (field.rawEncryptedValue && field.warning?.code === 'DECRYPTION_FAILED') {
    return (
      <Hint what="encrypted value" text={field.rawEncryptedValue} className="text-sm font-medium text-gray-800">
        {value}
      </Hint>
    )
  }
  if (field.tokenAddress) {
    return (
      <Hint what="token contract" text={field.tokenAddress} className="text-sm font-medium text-gray-800">
        {value}
      </Hint>
    )
  }
  return <span className="text-sm font-medium text-gray-800">{value}</span>
}

// A call inside a call: the field holds calldata for another contract.
// The intent shows in the row; the fields open on request.
function Embedded({ field }: { field: DisplayField }) {
  const [open, setOpen] = useState(false)
  const embedded = field.embeddedCalldata!
  // The callee is the address the descriptor says this calldata goes to.
  const { display, callee } = embedded
  const chain = embedded.chainId !== undefined ? ` on chain ${embedded.chainId}` : ''
  const sentence = display.interpolatedIntent ?? intentText(display.intent)
  return (
    <div className="py-2.5">
      <div className="flex items-baseline justify-between gap-6">
        <dt className="shrink-0 text-sm text-gray-500">
          {field.label}
          <span className="ml-2 rounded-full border border-cerulean-blue-200 px-2 py-0.5 text-xs text-cerulean-blue-700">
            embedded call
          </span>
        </dt>
        <dd className="min-w-0 text-right">
          {rendered(display) ? (
            <span className="text-sm font-medium text-gray-800">
              {display.interpolatedIntent ?? intentText(display.intent)}
            </span>
          ) : (
            <span className="text-sm text-amber-700">no descriptor for this call</span>
          )}
          <span className="block text-xs text-gray-400">
            → {display.metadata?.contractName ?? 'contract'}{' '}
            {callee && (
              <Hint what="callee" text={callee} className="font-mono text-xs text-gray-400">
                {short(callee)}
              </Hint>
            )}
            {chain}
          </span>
          <FieldWarning warning={field.warning} />
          <span className="block pt-1.5">
            <button
              onClick={() => setOpen((v) => !v)}
              className="rounded-md border border-cerulean-blue-200 px-2.5 py-1 font-mono text-xs text-cerulean-blue-700 transition-colors hover:bg-cerulean-blue-100/50"
            >
              {open ? 'hide embedded call ▴' : 'show embedded call ▾'}
            </button>
          </span>
        </dd>
      </div>
      {open && (
        <div className="mt-2 rounded-lg border border-gray-200 p-3">
          {rendered(display) ? (
            <>
              <Interpolated text={sentence} values={display.interpolatedIntent ? valuesOf(display.fields) : []} />
              <dl className="mt-2 divide-y divide-gray-100 px-4">
                <FieldRows fields={display.fields} />
              </dl>
            </>
          ) : (
            <p className="py-2 font-mono text-xs break-all text-gray-500">{field.value}</p>
          )}
        </div>
      )}
    </div>
  )
}

function FieldRow({ field }: { field: DisplayField }) {
  if (field.embeddedCalldata) return <Embedded field={field} />
  return (
    <div className="py-2.5">
      {field.separator && <p className="pb-1 font-mono text-xs text-gray-500">{field.separator}</p>}
      <div className="flex items-baseline justify-between gap-6">
        <dt className="shrink-0 text-sm text-gray-500">{field.label}</dt>
        <dd className="min-w-0 text-right">
          <FieldValue field={field} />
          <FieldWarning warning={field.warning} />
        </dd>
      </div>
    </div>
  )
}

function FieldGroupView({ group }: { group: DisplayFieldGroup }) {
  const empty = group.warning?.code === 'EMPTY_ARRAY'
  return (
    <div className="py-2.5">
      {group.label && <p className="pb-1 text-sm font-medium text-gray-700">{group.label}</p>}
      {empty ? (
        <p className="text-xs text-gray-400">empty</p>
      ) : (
        <>
          <FieldWarning warning={group.warning} />
          <div className="border-l-2 border-gray-200 pl-3">
            <FieldList fields={group.fields} />
          </div>
        </>
      )}
    </div>
  )
}

function FieldRows({ fields }: { fields: DisplayModel['fields'] }) {
  return (fields ?? []).map((item, index) =>
    isFieldGroup(item) ? <FieldGroupView key={index} group={item} /> : <FieldRow key={index} field={item} />,
  )
}

function FieldList({ fields }: { fields: DisplayModel['fields'] }) {
  if (!fields || fields.length === 0) return null
  return (
    <dl className="divide-y divide-gray-100">
      <FieldRows fields={fields} />
    </dl>
  )
}

function Warnings({ warnings }: { warnings: Warning[] | undefined }) {
  const shown = warnings?.filter((warning) => warning.code !== 'UNKNOWN_ADDRESS') ?? []
  if (shown.length === 0) return null
  return (
    <div className="flex flex-col gap-2 pt-3">
      {shown.map((warning) => (
        <Notice key={warning.code + warning.message} tone="amber">
          {warning.message}
        </Notice>
      ))}
    </div>
  )
}

function Provenance({
  source,
  display,
  attested,
}: {
  source: DescriptorSource | null
  display: DisplayModel
  attested: boolean
}) {
  const owner = display.metadata?.owner
  if (source?.kind === 'template') {
    return (
      <p className="flex items-start gap-1.5 pt-3 font-mono text-[11px] leading-relaxed text-gray-400">
        <ThirdPartyIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" title="From a third party, not checked here" />
        <span>
          standard ERC-20 template · listed as a token by {source.lists.join(', ')}, a claim of the list, not checked
          here · the name and symbol of the token are its own claims, read from the chain
        </span>
      </p>
    )
  }
  const path = source?.kind === 'registry' ? source.path : null
  return (
    <p className="pt-3 font-mono text-[11px] leading-relaxed text-gray-400">
      <ExternalLink
        href={path ? `${REGISTRY_URL}/blob/master/${path}` : REGISTRY_URL}
        className="hover:text-cerulean-blue-600"
      >
        ERC-7730 descriptor{owner ? ` by ${owner}` : ''} from the registry ·{' '}
        {attested ? 'attested by an auditor you trust' : 'attestation not confirmed'} ↗
      </ExternalLink>
    </p>
  )
}

// A descriptor that no trusted auditor attested rendered the data, or
// one whose attestation could not be checked.
function Unattested({ state, error }: { state: ClearSigning; error: string | null }) {
  if (error) {
    return (
      <Notice tone="amber">
        Preview: the attestation of this descriptor could not be checked ({error}), so nothing says whether an auditor
        you trust reviewed it. The description shows as the registry holds it.
      </Notice>
    )
  }
  if (state.attesters.length === 0) {
    return (
      <Notice tone="amber">
        Preview: you trust no auditor yet, so no one has checked this description for you. Anyone can submit a
        descriptor to the registry. Choose auditors under settings → Clear Signing.
      </Notice>
    )
  }
  return (
    <Notice tone="red">
      <strong className="font-semibold">Warning:</strong> no auditor you trust attested this descriptor in the registry.
      Anyone can submit a descriptor, so this description is unreviewed.
    </Notice>
  )
}

// A descriptor rendered the data: sentence, action, fields.
function DisplayPane({
  display,
  source,
  attested,
  attestationError,
  state,
}: {
  display: DisplayModel
  source: DescriptorSource | null
  attested: boolean
  attestationError: string | null
  state: ClearSigning
}) {
  // The template has no metadata: the name is the token's own, from the
  // chain.
  const contractName = display.metadata?.contractName ?? (source?.kind === 'template' ? source.name : undefined)
  const owner = display.metadata?.owner
  const intent = intentText(display.intent)
  const sentence = display.interpolatedIntent
  return (
    <div>
      {!attested && (
        <div className="pb-3">
          <Unattested state={state} error={attestationError} />
        </div>
      )}
      <p className="pb-2 text-sm leading-relaxed text-gray-600">
        {contractName ? (
          <>
            Interacting with <span className="font-medium text-gray-800">{contractName}</span>
            {owner && (
              <>
                {' '}
                by <span className="font-medium text-gray-800">{owner}</span>
              </>
            )}
          </>
        ) : (
          'The descriptor does not name the contract.'
        )}
      </p>
      {sentence && <Interpolated text={sentence} values={valuesOf(display.fields)} />}
      <dl className="mt-2 divide-y divide-gray-100 px-4">
        <ListRow label="Action">
          <span className="inline-block rounded-lg bg-cerulean-blue-100/50 px-3 py-1 text-[15px] leading-relaxed font-semibold text-gray-900">
            {intent}
          </span>
        </ListRow>
        <FieldRows fields={display.fields} />
      </dl>
      <Warnings warnings={display.warnings} />
      <Provenance source={source} display={display} attested={attested} />
    </div>
  )
}

// Why no descriptor rendered the data.
function notRenderedText(display: DisplayModel, state: ClearSigning): string {
  const reason = reasonOf(display)
  switch (reason?.code) {
    case 'NO_DESCRIPTOR':
      return state.registryError
        ? `The index of the registry could not be fetched (${state.registryError}), so no descriptor was looked up.`
        : 'No ERC-7730 descriptor is registered for this contract, so there is no reviewed description of what this call does.'
    case 'NO_TRUSTED_ATTESTATION':
      // The preview failed too, so the descriptor cannot render this call.
      return 'The registry has a descriptor for this contract, but it does not render this call.'
    case 'DESCRIPTOR_FETCH_ERROR':
      return `The registry could not be reached, so no descriptor was checked. ${reason.message}`
    default:
      return reason?.message ?? 'The descriptor did not render this call.'
  }
}

function NotRendered({ display, state }: { display: DisplayModel; state: ClearSigning }) {
  return <Notice tone="amber">{notRenderedText(display, state)}</Notice>
}

// The calldata in ABI words: the last fallback, when neither a
// descriptor nor the ABI explains the call.
function RawWords({ data }: { data: Hex }) {
  const raw = rawWords(data)
  if (!raw) {
    return <p className="font-mono text-xs break-all text-gray-700">{data} · shorter than a selector</p>
  }
  return (
    <dl className="mt-3 divide-y divide-gray-100">
      <div className="flex items-baseline justify-between gap-6 py-1">
        <dt className="shrink-0 font-mono text-sm text-gray-500">selector</dt>
        <dd className="text-right font-mono text-sm text-gray-800">{raw.selector}</dd>
      </div>
      {raw.words.map((word, index) => (
        <div key={index} className="flex items-baseline justify-between gap-6 py-1">
          <dt className="shrink-0 font-mono text-sm text-gray-500">word {index}</dt>
          <dd className="text-right font-mono text-xs break-all text-gray-800">{word}</dd>
        </div>
      ))}
    </dl>
  )
}

const ABI_SOURCE =
  'The ABI (Application Binary Interface) comes from the source code verified in the step before: fetched from sourcify.dev, compiled on this machine, and matched to the code on the chain.'

// The calldata as the verified ABI decodes it, with the reason why no
// descriptor rendered it.
function CallDecoded({ call }: { call: Call }) {
  const { decoded } = call
  if (call.data === '0x') return <Notice tone="gray">A plain value transfer: no calldata, nothing to decode.</Notice>
  if (call.to === null) return <Creation />
  if (!decoded) {
    return (
      <Notice tone="amber">
        {call.verified
          ? 'The verified ABI of the contract has no function with the selector of this call, so the calldata cannot be decoded. A proxy, for example, forwards every call to its implementation through its fallback function.'
          : 'The source code of the contract is not verified, so the calldata cannot be decoded.'}
      </Notice>
    )
  }
  const by = call.decodedBy
  const viaImplementation = by && by.address !== call.to
  return (
    <div className="flex flex-col gap-2">
      <Notice tone="gray">
        The function and parameter names come from the ABI, not from a Clear Signing descriptor.{' '}
        {viaImplementation &&
          `The function is not in the ABI of the contract itself but in the ABI of ${by.name ?? 'the contract'} ${by.address}, whose code ran as this contract in the simulation, and which was verified the same way. ${
            by.proxyType
              ? `Sourcify also detects this contract as a ${by.proxyType} proxy with that implementation. `
              : 'Sourcify does not list it as a proxy implementation: it may be the facet of a diamond or a library. '
          }`}
        {ABI_SOURCE}
      </Notice>
      {/* The data parameter of execTransaction is the calldata of the inner transaction. */}
      <DecodedBlock decoded={decoded} fold={call.inner ? 2 : undefined} />
      {call.inner && <InnerBlock inner={call.inner} />}
    </div>
  )
}

// The transaction that a Safe runs inside execTransaction: its target,
// its value, and its calldata as the verified ABI of the target decodes
// it.
function InnerBlock({ inner }: { inner: Inner }) {
  const { call } = inner
  return (
    <div className="border-l-2 border-gray-200 pl-3">
      <p className="pb-1 text-sm font-medium text-gray-800">The transaction that the account runs</p>
      <p className="pb-2 text-xs leading-relaxed text-gray-500">
        The parameters to, value, data and operation above are a transaction of their own. The account runs it as the
        sender.
      </p>
      {inner.delegatecall && <DelegatecallNotice />}
      <dl className="divide-y divide-gray-100">
        <RawRow label="to">{call.to && getAddress(call.to)}</RawRow>
        <RawRow label="value">{String(call.value)}</RawRow>
        <RawRow label="operation">{inner.delegatecall ? '1 · delegatecall' : '0 · call'}</RawRow>
      </dl>
      <div className="pt-2">
        {call.data === '0x' ? (
          <p className="font-mono text-xs text-gray-500">no calldata: a plain value transfer</p>
        ) : call.decoded ? (
          <DecodedBlock decoded={call.decoded} />
        ) : (
          <Notice tone="amber">
            {call.verified
              ? 'The verified ABI of the target has no function with the selector of this calldata, so it cannot be decoded.'
              : 'The source code of the target is not verified, so its calldata cannot be decoded.'}
          </Notice>
        )}
      </div>
    </div>
  )
}

function DelegatecallNotice() {
  return (
    <Notice tone="amber">
      Operation 1 is a delegatecall: the account runs the code of the target as its own code. That code can change
      everything in the account, its owners too.
    </Notice>
  )
}

// The transaction that a smart account runs, as a descriptor renders
// it, or why no descriptor renders it.
function InnerPane({ call, state }: { call: Call; state: ClearSigning }) {
  const inner = call.inner
  if (!inner) return null
  if (inner.delegatecall) return <DelegatecallNotice />
  if (!inner.call.to || inner.call.data === '0x') return null
  if (!rendered(inner.call.display)) {
    return (
      <Notice tone="amber">
        This call makes the account run a transaction of its own, to{' '}
        <span className="font-mono">{getAddress(inner.call.to)}</span>. Nothing describes that transaction either.{' '}
        {inner.call.display && notRenderedText(inner.call.display, state)}
      </Notice>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <Notice tone="gray">
        This call makes the account run a transaction of its own. The description below is for that transaction, to{' '}
        <span className="font-mono">{getAddress(inner.call.to)}</span>.
      </Notice>
      <DisplayPane
        display={inner.call.display!}
        source={inner.call.source}
        attested={inner.call.attested}
        attestationError={inner.call.attestationError}
        state={state}
      />
    </div>
  )
}

// No descriptor rendered the call: why, and where the call shows
// instead. The raw words are the last fallback, when the ABI did not
// decode it either.
function Fallback({ call, state }: { call: Call; state: ClearSigning }) {
  return (
    <div className="flex flex-col gap-2">
      <Notice tone="amber">
        {call.display && notRenderedText(call.display, state)}
        {call.decoded
          ? ' The ABI-Decoded tab shows the call as the verified ABI decodes it.'
          : ' The ABI does not decode it either, so the calldata shows in ABI words below.'}
      </Notice>
      {!call.decoded && <RawWords data={call.data} />}
    </div>
  )
}

function Creation() {
  return (
    <Notice tone="amber">
      This transaction creates a contract: the calldata is its creation code. Nothing describes what the code does.
    </Notice>
  )
}

// A transfer of the native currency: no calldata, nothing to decode.
function Transfer({ call, currency }: { call: Call; currency: Currency }) {
  const amount = amountText(call.value, currency)
  const to = call.to ?? 'a new contract'
  return (
    <div>
      <Interpolated text={`Send ${amount} to ${to}`} values={[amount, to]} />
      <dl className="mt-2 divide-y divide-gray-100">
        <ListRow label="Amount">
          <span className="text-sm font-medium text-gray-800">{amount}</span>
        </ListRow>
        <ListRow label="To">
          {call.to ? (
            <Hint what="address" text={call.to} className="font-mono text-[13px] font-medium break-all text-gray-800">
              {call.to}
            </Hint>
          ) : (
            <span className="text-sm font-medium text-gray-800">{to}</span>
          )}
        </ListRow>
      </dl>
      <p className="pt-3 font-mono text-[11px] leading-relaxed text-gray-400">
        plain value transfer · no calldata · rendered by Onay
      </p>
    </div>
  )
}

function CallPane({ call, currency, state }: { call: Call; currency: Currency; state: ClearSigning }) {
  if (call.data === '0x') return <Transfer call={call} currency={currency} />
  if (call.to === null) return <Creation />
  if (rendered(call.display)) {
    return (
      <DisplayPane
        display={call.display!}
        source={call.source}
        attested={call.attested}
        attestationError={call.attestationError}
        state={state}
      />
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <Fallback call={call} state={state} />
      <InnerPane call={call} state={state} />
    </div>
  )
}

function BatchPane({
  rendering,
  currency,
  state,
}: {
  rendering: Rendering & { kind: 'batch' }
  currency: Currency
  state: ClearSigning
}) {
  const [showIntent, setShowIntent] = useState(false)
  const values = rendering.calls.flatMap((call) => valuesOf(call.display?.fields))
  return (
    <div>
      <IntentToggle
        pill={<Pill>Batch · {rendering.calls.length} calls</Pill>}
        open={showIntent}
        onToggle={() => setShowIntent((v) => !v)}
      />
      {showIntent &&
        (rendering.intent ? (
          <div className="pb-3">
            <Interpolated text={rendering.intent} values={values} />
          </div>
        ) : (
          <Notice tone="gray">Not every call has a reviewed sentence, so there is none for the batch.</Notice>
        ))}
      <div className="flex flex-col gap-2">
        {rendering.calls.map((call, index) => (
          <div key={index} className="rounded-lg border border-gray-200 p-3">
            <p className="pb-1 font-mono text-xs text-gray-400">
              call {index + 1} · {call.to ?? 'a new contract'}
            </p>
            <CallPane call={call} currency={currency} state={state} />
          </div>
        ))}
      </div>
    </div>
  )
}

function TypedDataPane({ rendering, state }: { rendering: Rendering & { kind: 'typedData' }; state: ClearSigning }) {
  if (rendered(rendering.display)) {
    return (
      <DisplayPane
        display={rendering.display}
        source={rendering.source}
        attested={rendering.attested}
        attestationError={rendering.attestationError}
        state={state}
      />
    )
  }
  const { typed } = rendering
  return (
    <div className="flex flex-col gap-2">
      <NotRendered display={rendering.display} state={state} />
      <Notice tone="gray">
        The fields below are the ones that the signature covers, with the names and the types that the site gave. No
        reviewed descriptor says what they mean.
      </Notice>
      <dl className="divide-y divide-gray-100">
        <RawRow label="signer">{getAddress(rendering.account)}</RawRow>
      </dl>
      <SectionLabel>domain · EIP712Domain</SectionLabel>
      <MessageFields struct={structOf(typed.types, 'EIP712Domain', typed.domain)} />
      <SectionLabel>message · {typed.primaryType}</SectionLabel>
      <MessageFields struct={structOf(typed.types, typed.primaryType, typed.message)} />
    </div>
  )
}

function ClearSigningPane({ state, currency }: { state: ClearSigning; currency: Currency }) {
  const { rendering } = state
  if (state.status === 'running') {
    return (
      <p className="font-mono text-xs text-gray-500">
        rendering <Cursor />
      </p>
    )
  }
  if (!rendering) return <Notice tone="amber">The rendering failed. The log below says why.</Notice>
  switch (rendering.kind) {
    case 'transaction':
      return <CallPane call={rendering.call} currency={currency} state={state} />
    case 'batch':
      return <BatchPane rendering={rendering} currency={currency} state={state} />
    case 'typedData':
      return <TypedDataPane rendering={rendering} state={state} />
    case 'none':
      return <Notice tone="amber">Nothing to render: {rendering.reason}.</Notice>
  }
}

function RawRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-1.5 font-mono text-xs">
      <dt className="shrink-0 text-gray-500">{label}</dt>
      <dd className="text-right break-all text-gray-800">{children}</dd>
    </div>
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="pt-3 pb-1 font-mono text-xs text-gray-500">{children}</p>
}

function CalldataBlock({ data }: { data: Hex }) {
  return (
    <p className="rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-xs leading-relaxed break-all text-gray-700">
      {data === '0x' ? '0x (empty)' : data}
    </p>
  )
}

// A parameter that shows in full only on demand, because another view
// shows what it holds.
function FoldedValue({ value }: { value: string }) {
  const [open, setOpen] = useState(false)
  const size = /^0x([0-9a-fA-F]{2})*$/.test(value) ? `${(value.length - 2) / 2} bytes` : `${value.length} characters`
  return (
    <>
      <span className="text-gray-500">{size} · the transaction below</span>
      <button
        onClick={() => setOpen((shown) => !shown)}
        className="ml-2 text-gray-400 transition-colors hover:text-gray-600"
      >
        {open ? 'hide ▴' : 'show ▾'}
      </button>
      {open && <span className="block pt-1">{value}</span>}
    </>
  )
}

// `fold` is the index of a parameter that shows folded.
function DecodedBlock({ decoded, fold }: { decoded: Decoded; fold?: number }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
      <dl className="divide-y divide-gray-200/70">
        <div className="pb-1.5 font-mono text-xs">
          <dt className="text-gray-500">function</dt>
          <dd className="pt-0.5 break-all text-gray-800">
            <span className="font-medium">{decoded.name}</span>
            <span className="text-gray-400"> · </span>
            <ExternalLink
              href={`https://4byte.sourcify.dev/?q=${decoded.selector}`}
              title="Look up this selector on 4byte.sourcify.dev"
              className="text-cerulean-blue-600 hover:underline"
            >
              {decoded.selector} ↗
            </ExternalLink>
          </dd>
        </div>
        {decoded.params.length === 0 && <p className="pt-1.5 font-mono text-xs text-gray-500">no parameters</p>}
        {decoded.params.map((param, index) => (
          <div key={index} className="py-1.5 font-mono text-xs">
            <dt className="text-gray-500">
              {param.name} <span className="text-gray-400">{param.type}</span>
            </dt>
            <dd className="pt-0.5 break-all text-gray-800">
              {index === fold ? <FoldedValue value={param.value} /> : param.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function DecodedPane({ state }: { state: ClearSigning }) {
  const { rendering } = state
  if (state.status === 'running') {
    return (
      <p className="font-mono text-xs text-gray-500">
        rendering <Cursor />
      </p>
    )
  }
  if (!rendering || rendering.kind === 'none' || rendering.kind === 'typedData') {
    return <Notice tone="gray">Nothing to decode.</Notice>
  }
  if (rendering.kind === 'transaction') return <CallDecoded call={rendering.call} />
  return (
    <div className="flex flex-col gap-2">
      {rendering.calls.map((call, index) => (
        <div key={index} className="rounded-lg border border-gray-200 p-3">
          <p className="pb-1 font-mono text-xs text-gray-400">
            call {index + 1} · {call.to ?? 'a new contract'}
          </p>
          <CallDecoded call={call} />
        </div>
      ))}
    </div>
  )
}

function CallRaw({ call, currency }: { call: Call; currency: Currency }) {
  return (
    <>
      <dl className="divide-y divide-gray-100">
        <RawRow label="to">{call.to ?? 'none · creates a contract'}</RawRow>
        <RawRow label="value">{amountText(call.value, currency)}</RawRow>
      </dl>
      <SectionLabel>calldata</SectionLabel>
      <CalldataBlock data={call.data} />
    </>
  )
}

function RawPane({ state, chainId, currency }: { state: ClearSigning; chainId: number; currency: Currency }) {
  const { rendering } = state
  if (!rendering || rendering.kind === 'none') return <Notice tone="gray">Nothing to show.</Notice>
  switch (rendering.kind) {
    case 'transaction':
      return (
        <div>
          <dl className="divide-y divide-gray-100">
            <RawRow label="chainId">{chainId}</RawRow>
            <RawRow label="from">{rendering.from ?? 'not given'}</RawRow>
          </dl>
          <CallRaw call={rendering.call} currency={currency} />
        </div>
      )
    case 'batch':
      return (
        <div>
          <dl className="divide-y divide-gray-100">
            <RawRow label="chainId">{chainId}</RawRow>
            <RawRow label="from">{rendering.from ?? 'not given'}</RawRow>
            <RawRow label="calls">{rendering.calls.length}</RawRow>
          </dl>
          {rendering.calls.map((call, index) => (
            <div key={index}>
              <SectionLabel>call {index + 1}</SectionLabel>
              <div className="rounded-lg border border-gray-200 p-3">
                <CallRaw call={call} currency={currency} />
              </div>
            </div>
          ))}
        </div>
      )
    case 'typedData': {
      const { account, ...typed } = rendering.typed
      return (
        <div>
          <dl className="divide-y divide-gray-100">
            <RawRow label="signer">{account}</RawRow>
            <RawRow label="verifying contract">{String(typed.domain.verifyingContract ?? 'none')}</RawRow>
            <RawRow label="chainId">{String(typed.domain.chainId ?? 'none')}</RawRow>
            <RawRow label="primaryType">{typed.primaryType}</RawRow>
          </dl>
          <SectionLabel>typed data</SectionLabel>
          <pre className="overflow-x-auto rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-xs leading-relaxed text-gray-700">
            {JSON.stringify(typed, null, 2)}
          </pre>
        </div>
      )
    }
  }
}

type Tab = { label: string; content: ReactNode }

// The labels say what each tab holds. The ABI tab shows for every
// transaction, the raw tab always.
function tabsOf(state: ClearSigning, chainId: number, currency: Currency): Tab[] {
  const { rendering } = state
  const clear = { label: 'Clear Signing', content: <ClearSigningPane state={state} currency={currency} /> }
  const raw = { label: 'Raw', content: <RawPane state={state} chainId={chainId} currency={currency} /> }
  if (state.status === 'running' || !rendering || rendering.kind === 'none') return [clear, raw]
  if (rendering.kind === 'typedData') {
    return [{ ...clear, label: rendered(rendering.display) ? 'Clear Signing' : 'Message' }, raw]
  }
  const calls = rendering.kind === 'batch' ? rendering.calls : [rendering.call]
  const withData = calls.filter((call) => call.to !== null && call.data !== '0x')
  const decoded = {
    label: withData.some((call) => call.decoded) || withData.length === 0 ? 'ABI-Decoded' : 'No ABI-Decoding',
    content: <DecodedPane state={state} />,
  }
  const anyRendered =
    withData.length === 0 ||
    withData.some((call) => rendered(call.display) || rendered(call.inner?.call.display ?? null))
  return [{ ...clear, label: anyRendered ? 'Clear Signing' : 'No Clear Signing' }, decoded, raw]
}

// The tab that opens first. Without a descriptor, the ABI decoding is
// the best view of the call.
function firstTab(tabs: Tab[]): string | undefined {
  const none = tabs.some((tab) => tab.label === 'No Clear Signing')
  return none && tabs.some((tab) => tab.label === 'ABI-Decoded') ? 'ABI-Decoded' : undefined
}

const EXPLAINER =
  'An ERC-7730 descriptor explains a call in plain words: what it does, and what each value means. A descriptor counts as reviewed only after an auditor you trust attested it; one that none did shows as a preview with a warning, since a wrong description can hide what you sign. The ABI-Decoded tab shows the call as the verified source code decodes it, with or without a descriptor.'

// The page starts Clear Signing and gives its state, since the verdict
// of the review needs it too.
export function ClearSigningStep({
  step,
  verification,
  state,
}: {
  step: StepInfo
  verification: Verification
  state: ClearSigning
}) {
  const chainId = verification.chainId ?? 0
  const currency = chainInfoOf(chainById(chainId))?.nativeCurrency ?? null
  const tabs = tabsOf(state, chainId, currency)
  return (
    <Step step={step} explainer={EXPLAINER}>
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <Tabs tabs={tabs} first={firstTab(tabs)} />
        <div className="pt-3">
          <CollapsibleLog lines={state.lines} />
        </div>
      </section>
    </Step>
  )
}
