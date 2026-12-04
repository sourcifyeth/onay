// The "Your Transaction" section: what the request asks to sign. The
// first tab shows it as an ERC-7730 Clear Signing descriptor renders it,
// the second as the verified ABI (Application Binary Interface) decodes
// it, the third as the wallet gets it.

import { useState, type ReactNode } from 'react'
import { reasonOf, type Call } from '../clear-signing/render.ts'
import type { ClearSigning } from '../clear-signing/store.ts'
import { fieldsOf } from '../compare/fields.ts'
import { useReview } from './context.ts'
import { Alert, Hint, InfoIcon, Loading, Note, Section, Spinner, TabBar } from './parts.tsx'
import { abiOfCall, abiState, argRows, clearViewOfCall, rawText, runsOf, type ClearView } from './transaction.ts'
import { checksum } from './words.ts'

type Tab = 'clear' | 'abi' | 'raw'
const TABS: { id: Tab; name: string }[] = [
  { id: 'clear', name: 'Clear Signing' },
  { id: 'abi', name: 'ABI Decoded' },
  { id: 'raw', name: 'Raw' },
]

const GroupName = ({ children }: { children: ReactNode }) => (
  <p className="pt-3 pb-1 text-[11px] font-semibold tracking-wider text-gray-400 uppercase">{children}</p>
)

// The action of the descriptor as a band, then a row for each field.
export function ClearFields({ view }: { view: ClearView }) {
  return (
    <div>
      <div className="-mx-3 mb-2 grid grid-cols-[160px_minmax(0,1fr)] items-baseline gap-x-4 rounded-lg bg-cerulean-blue-100 px-3 py-2.5 text-2xl font-semibold text-cerulean-blue-700">
        <span>Action</span>
        <span>{view.action}</span>
      </div>
      {runsOf(view.fields).map((run, index) => (
        <div key={index}>
          {run.group && <GroupName>{run.group}</GroupName>}
          {run.fields.map((field, at) => (
            <div key={at} className="grid grid-cols-[160px_minmax(0,1fr)] items-baseline gap-x-4 py-1.5">
              <span className="text-sm text-gray-500">{field.label}</span>
              <span className="min-w-0 text-sm break-words text-gray-900">
                {field.value}
                {field.warning && <span className="block pt-0.5 text-xs text-amber-700">{field.warning}</span>}
              </span>
            </div>
          ))}
        </div>
      ))}
      {view.warnings.map((warning) => (
        <Alert key={warning} tone="amber" className="mt-3">
          {warning}
        </Alert>
      ))}
    </div>
  )
}

// Where the rendering comes from, and if an auditor of the user
// attested it. `message`: the descriptor renders a message, not a call.
export function Provenance({ view, message = false }: { view: ClearView; message?: boolean }) {
  const other = message ? 'Typed Data' : 'ABI Decoded'
  if (view.template) {
    const [list] = view.template
    return (
      <Hint label={<Note>Shown with the token template · {list}</Note>}>
        <b className="block pb-1.5 font-semibold text-gray-900">The token template</b>
        <span className="block">
          This contract has no descriptor of its own. The token list "{list}" says that it is a token, so Onay shows the
          call with its template for the token standard.
        </span>
        <span className="block pt-2">The list is a claim of its publisher. Compare with the {other} tab.</span>
      </Hint>
    )
  }
  if (view.attested) return <Note>Descriptor attested by an auditor that you trust</Note>
  const why = view.attestationError
    ? `Onay could not check the attestation of this descriptor (${view.attestationError}), so a label can be wrong, or a field can be absent.`
    : message
      ? 'No auditor that you trust attested this one, so a label can be wrong, or a field can be absent.'
      : 'An attestation is a signed statement of an auditor that they reviewed the descriptor. No auditor that you trust attested this one, so a label can be wrong, or a field can be absent.'
  return (
    <Hint label={<Note>Descriptor not attested by someone you trust</Note>}>
      <b className="block pb-1.5 font-semibold text-gray-900">This descriptor is not attested</b>
      <span className="block">
        A descriptor is the file that tells Onay how to show this {message ? 'message' : 'call'}: the name of the action
        and the label of each field. This one comes from the public Clear Signing registry.
        {view.owner ? ` It names ${view.owner} as its owner.` : ''}
      </span>
      {message ? (
        <span className="block pt-2">
          {why} Compare it with the {other} tab.
        </span>
      ) : (
        <>
          <span className="block pt-2">{why}</span>
          <span className="block pt-2">
            Compare it with the {other} tab. You choose the auditors that you trust in the settings.
          </span>
        </>
      )}
    </Hint>
  )
}

// Why no descriptor rendered a call, if the reason is not only that the
// registry has none.
function failureText(call: Call, state: ClearSigning): string | null {
  const reason = reasonOf(call.display)
  if (state.registryError) return `Onay could not fetch the index of the registry (${state.registryError}).`
  if (reason?.code === 'DESCRIPTOR_FETCH_ERROR') return `Onay could not reach the registry. ${reason.message}`
  if (reason?.code === 'NO_TRUSTED_ATTESTATION') {
    return 'The registry has a descriptor for this contract, but it does not render this call.'
  }
  return null
}

const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`

// The transaction that a smart account runs inside the call, such as a
// Safe. The description is not for the call that the user signs, so a
// warning comes first.
function InnerCall({ call }: { call: Call }) {
  const inner = call.inner
  if (!inner || !call.to) return null
  if (inner.delegatecall) {
    return (
      <Alert tone="amber" className="mt-4">
        <b className="font-semibold">The account runs the code of another contract as its own code.</b> This is a
        delegate call. That code can change everything in the account, its owners too.
      </Alert>
    )
  }
  if (!inner.call.to || inner.call.data === '0x') return null
  const view = clearViewOfCall(inner.call)
  return (
    <div className="mt-4">
      <Alert tone="amber">
        <b className="font-semibold">
          {view
            ? 'The description below is not for a transaction of your account.'
            : 'The account that you call runs a transaction of its own.'}
        </b>{' '}
        Your call tells the account <span className="font-mono text-xs">{short(checksum(call.to))}</span> to run a
        transaction to <span className="font-mono text-xs">{short(checksum(inner.call.to))}</span>.{' '}
        {view
          ? 'That account is its sender, and the assets that move are the assets of that account.'
          : 'No descriptor describes that transaction either.'}
      </Alert>
      {view && (
        <div className="pt-4">
          <ClearFields view={view} />
          <p className="pt-5">
            <Provenance view={view} />
          </p>
        </div>
      )}
    </div>
  )
}

function ClearTab({ call, state }: { call: Call; state: ClearSigning }) {
  const view = clearViewOfCall(call)
  if (view) {
    return (
      <div className="pt-5">
        <ClearFields view={view} />
        <p className="pt-5">
          <Provenance view={view} />
        </p>
      </div>
    )
  }
  const failure = failureText(call, state)
  return (
    <div className="pt-5">
      <p className="flex items-center gap-1.5 text-sm text-gray-500">
        <InfoIcon />
        {call.to === null
          ? 'This transaction creates a contract'
          : call.data === '0x'
            ? 'A plain transfer: the request has no calldata'
            : 'No Clear Signing descriptor for this contract'}
      </p>
      <p className="pt-2 text-sm text-gray-500">
        {call.to === null ? (
          'The calldata is the code that creates the contract. No descriptor describes what that code does.'
        ) : call.data === '0x' ? (
          'The request only sends the amount to the address. The Compare section shows both.'
        ) : (
          <>
            Onay cannot show the action and its fields.{' '}
            {call.decoded
              ? 'The ABI Decoded tab shows the call as the verified source code decodes it.'
              : 'The contract has no verified source code, so only the raw data can show.'}
          </>
        )}
      </p>
      {failure && (
        <Alert tone="amber" className="mt-3">
          {failure}
        </Alert>
      )}
      <InnerCall call={call} />
    </div>
  )
}

function AbiTab({ call }: { call: Call }) {
  const { verification } = useReview()
  const { contracts } = verification
  const { decoded } = call
  const abi = abiOfCall(call, contracts)
  const args = decoded && abi ? argRows(abi, call.data) : null
  const state = abiState(call, verification)
  if ((!decoded || !args) && state === 'pending') {
    return (
      <div className="pt-5">
        <Loading>Asking Sourcify for the ABI of the contract</Loading>
      </div>
    )
  }
  if ((!decoded || !args) && state === 'claimed') {
    return (
      <p className="flex items-center gap-1.5 pt-5 text-sm text-gray-500">
        <InfoIcon />
        The ABI that Sourcify gives for this contract has no function with the selector of this call. The check of the
        source code on this machine still runs.
      </p>
    )
  }
  if (!decoded || !args) {
    return (
      <p className="flex items-center gap-1.5 pt-5 text-sm text-gray-500">
        <InfoIcon />
        {call.data === '0x'
          ? 'The request has no calldata.'
          : call.to === null
            ? 'The calldata is the code of a new contract. No ABI decodes it.'
            : call.verified
              ? 'The verified ABI of this contract has no function with the selector of this call.'
              : 'No ABI: the source code of this contract is not verified.'}
      </p>
    )
  }
  const by = call.decodedBy
  return (
    <div className="pt-4">
      <p className="font-mono text-xs break-words text-gray-900">{decoded.signature}</p>
      <p className="pt-1 pb-3 text-xs text-gray-400">
        selector <span className="font-mono">{decoded.selector}</span>
        {by && by.address !== call.to && (
          <>
            {' '}
            · from the ABI of {by.name ?? 'the contract'}{' '}
            <span className="font-mono">{short(checksum(by.address))}</span>, the code that runs as this contract
          </>
        )}
      </p>
      {by?.claimed && (
        <p className="flex items-start gap-2 pb-3 text-xs leading-relaxed text-amber-700">
          <span className="pt-px">
            <Spinner />
          </span>
          Decoded with the ABI that Sourcify gives. The check of the source code on this machine still runs.
        </p>
      )}
      <dl className="border-t border-gray-100">
        {args.rows.length === 0 && <p className="py-2 text-sm text-gray-500">This function has no arguments.</p>}
        {args.rows.map((arg, index) => (
          <div
            key={index}
            className="grid grid-cols-[190px_minmax(0,1fr)] items-baseline gap-x-4 border-b border-gray-100 py-2"
          >
            <dt className="text-sm break-words text-gray-900">
              {arg.name} <span className="block font-mono text-[11px] text-gray-400">{arg.type}</span>
            </dt>
            <dd className="min-w-0 font-mono text-xs leading-relaxed break-all text-gray-700">{arg.value}</dd>
          </div>
        ))}
      </dl>
      {args.more > 0 && (
        <p className="pt-2 text-xs text-gray-500">
          and {args.more} more {args.more === 1 ? 'value' : 'values'}. The Raw tab shows the full calldata.
        </p>
      )}
    </div>
  )
}

// One call of the request in the open tab.
function CallView({ tab, call, state }: { tab: Tab; call: Call; state: ClearSigning }) {
  return tab === 'clear' ? <ClearTab call={call} state={state} /> : <AbiTab call={call} />
}

export function TransactionSection() {
  const { request, verification, clearSigning } = useReview()
  const [tab, setTab] = useState<Tab>('clear')
  const raw = rawText(verification.chainId, fieldsOf(request))
  const rendering = clearSigning?.rendering ?? null
  const calls =
    rendering?.kind === 'transaction' ? [rendering.call] : rendering?.kind === 'batch' ? rendering.calls : []
  return (
    <Section title="Your Transaction">
      <TabBar tabs={TABS} tab={tab} onPick={setTab} />
      {tab === 'raw' ? (
        <textarea
          readOnly
          spellCheck={false}
          value={raw ?? JSON.stringify({ method: request.method, params: request.params }, null, 2)}
          className="mt-4 block h-56 w-full resize-y rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400"
        />
      ) : !clearSigning && verification.status !== 'running' && !verification.chain ? (
        <p className="pt-5 text-sm text-gray-500">Onay did not check this request, so it shows no decoded form.</p>
      ) : !clearSigning || (clearSigning.status === 'running' && rendering === null) ? (
        <div className="pt-5">
          <Loading>
            {verification.head === null && verification.status === 'running'
              ? 'Waiting for the chain data'
              : 'Reading the Clear Signing registry'}
          </Loading>
        </div>
      ) : calls.length === 0 ? (
        <p className="flex items-center gap-1.5 pt-5 text-sm text-gray-500">
          <InfoIcon />
          {rendering?.kind === 'none'
            ? `Onay cannot show this request: ${rendering.reason}.`
            : 'Onay cannot show this request.'}
        </p>
      ) : calls.length === 1 ? (
        <CallView tab={tab} call={calls[0]} state={clearSigning} />
      ) : (
        <div>
          <p className="pt-4 text-sm text-gray-600">This request is a batch of {calls.length} calls.</p>
          {calls.map((call, index) => (
            <div key={index} className="mt-4 rounded-xl px-4 pb-4 ring-1 ring-gray-200">
              <p className="pt-3 font-mono text-xs text-gray-400">
                call {index + 1} · {call.to ? checksum(call.to) : 'a new contract'}
              </p>
              <CallView tab={tab} call={call} state={clearSigning} />
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}
