// The "Compare with your wallet" section: the values to find in the
// wallet before you confirm there. A site can show Onay one request and
// the wallet another. A value that differs gives it away.

import { useState } from 'react'
import { chainName } from '../chains.ts'
import { fieldsOf, type CallFields } from '../compare/fields.ts'
import { useReview } from './context.ts'
import { PaneLink } from './Panel.tsx'
import { usePanel } from './panelContext.ts'
import { Alert, Fact, Groups, Section } from './parts.tsx'
import { coinText } from './words.ts'
import { coinOf } from '../rpc/catalog.ts'

// The explanation of the Calldata Digest, for the panel.
export const DIGEST_HELP = (
  <>
    <p>
      The calldata is the part of a transaction that tells the contract what to do. It is long, and a person cannot read
      it.
    </p>
    <p className="pt-3">
      The Calldata Digest is a short fingerprint of the calldata. If one byte of the calldata changes, the digest
      changes too.
    </p>
    <p className="pt-3">
      A wallet that supports ERC-8213 shows the same digest on its confirmation screen. If the two digests are the same,
      the wallet signs the calldata that Onay checked.
    </p>
    <p className="pt-3">The digest covers only the calldata. Compare the network, the address and the amount too.</p>
    <p className="pt-3">Not all wallets show the digest yet. If your wallet does not, compare the other values.</p>
  </>
)

export function Network({ chainId }: { chainId: number | null }) {
  if (chainId === null) return <span className="text-amber-700">The request names no network</span>
  return (
    <>
      {chainName(chainId)} <span className="pl-1.5 text-xs text-gray-400">chainId: {chainId}</span>
    </>
  )
}

function Digest({ call }: { call: CallFields }) {
  const showPanel = usePanel()
  const [raw, setRaw] = useState(false)
  return (
    <>
      <div className="mt-3 rounded-2xl bg-white px-5 py-4">
        <p className="font-mono text-xs text-gray-500">ERC-8213 Calldata Digest</p>
        {call.digest ? (
          <Groups value={call.digest} />
        ) : (
          <p className="pt-2 text-sm text-gray-600">The request has no calldata, so it has no digest.</p>
        )}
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
      {call.digest && (
        <>
          <button
            onClick={() => setRaw((v) => !v)}
            aria-expanded={raw}
            className="mt-4 text-xs font-medium text-cerulean-blue-600 hover:text-cerulean-blue-700"
          >
            {raw ? 'Hide raw calldata' : 'Show raw calldata'} <span className="text-[10px]">{raw ? '▴' : '▾'}</span>
          </button>
          {raw && (
            <textarea
              readOnly
              spellCheck={false}
              value={call.data}
              onFocus={(event) => event.target.select()}
              className="mt-2 block h-32 w-full resize-y rounded-xl border border-cerulean-blue-200 bg-white p-3 font-mono text-[11px] leading-relaxed break-all text-gray-700 outline-none focus:border-cerulean-blue-400"
            />
          )}
        </>
      )}
    </>
  )
}

function CallFacts({ call }: { call: CallFields }) {
  const { verification } = useReview()
  return (
    <>
      <Fact label="To">
        <span className="font-mono text-[13px] break-all">{call.to ?? 'a new contract'}</span>
      </Fact>
      <Fact label="Amount">
        {call.value === null ? (
          <span className="text-amber-700">not a quantity that reads</span>
        ) : (
          coinText(call.value, coinOf(verification.chainId))
        )}
      </Fact>
    </>
  )
}

export function CompareSection() {
  const { request, verification } = useReview()
  const fields = fieldsOf(request)
  const note = <p className="pt-1.5 text-sm text-cerulean-blue-700">The wallet must show the same values.</p>
  if (fields.kind !== 'transaction' && fields.kind !== 'batch') {
    return (
      <Section action title="Compare with your wallet" note={note}>
        <p className="rounded-2xl bg-white px-5 py-4 text-sm text-gray-700">
          Onay has no values to compare{fields.kind === 'none' ? `: ${fields.reason}` : ''}.
        </p>
      </Section>
    )
  }
  const calls = fields.kind === 'transaction' ? [fields.call] : fields.calls
  const delegations = fields.kind === 'transaction' ? fields.delegations : []
  return (
    <Section action title="Compare with your wallet" note={note}>
      {delegations.length > 0 && (
        <Alert tone="amber" className="mb-3">
          <b className="font-semibold">This transaction gives your account the code of a contract (EIP-7702).</b>
          {delegations.map((delegation, index) => (
            <span key={index} className="block pt-0.5 font-mono text-xs break-all text-gray-700">
              {delegation.address}
              {delegation.chainId === 0n ? ' · on each network' : ''}
            </span>
          ))}
          <span className="block pt-1 text-xs text-gray-600">That code can then move everything in the account.</span>
        </Alert>
      )}
      <dl className="rounded-2xl bg-white px-5 py-1.5">
        <Fact label="Network">
          <Network chainId={verification.chainId} />
        </Fact>
        <Fact label="Signer">
          <span className="block pt-0.5 font-mono text-[13px] break-all">{fields.from ?? 'not given'}</span>
        </Fact>
        {calls.length === 1 ? <CallFacts call={calls[0]} /> : <Fact label="Calls">{calls.length} in one batch</Fact>}
      </dl>
      {calls.length === 1 ? (
        <Digest call={calls[0]} />
      ) : (
        calls.map((call, index) => (
          <div key={index} className="pt-4">
            <p className="pb-2 text-xs font-medium text-cerulean-blue-700">Call {index + 1}</p>
            <dl className="rounded-2xl bg-white px-5 py-1.5">
              <CallFacts call={call} />
            </dl>
            <Digest call={call} />
          </div>
        ))
      )}
    </Section>
  )
}
