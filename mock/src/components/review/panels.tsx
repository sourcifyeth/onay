// The content of the large panels on the right: where the chain data comes from, the details of the
// simulation, the source code verification, and the facts about the contract. Each one reads the
// case, which is the trace of a real transaction.
import { useState, type ReactNode } from 'react'
import type { RealCase } from '../../data/cases/types'
import { WarningIcon } from '../Icons'
import { AlertMark, CheckMark, Spinner } from '../cases/marks'
import { RPCS, stateOf } from './ChainData'
import { Fact, Positive, short } from './parts'

const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="pt-7 pb-2 text-sm font-semibold text-gray-900">{children}</h3>
)
const Address = ({ children }: { children: string }) => (
  <span className="font-mono text-xs break-all text-gray-500">{children}</span>
)

/** one line of a list: the thing on the left, its result on the right */
function Line({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-gray-100 py-2 last:border-b-0">
      <span className="min-w-0 text-sm text-gray-900">{left}</span>
      <span className="shrink-0 text-sm">{right}</span>
    </div>
  )
}

/** a result on the right of a line: proven, the same from each RPC, still open, a warning, or a problem */
function Result({ kind, children }: { kind: 'proven' | 'same' | 'wait' | 'warn' | 'bad'; children: ReactNode }) {
  if (kind === 'wait') {
    return (
      <span className="flex items-center gap-1.5 text-gray-400">
        <Spinner />
        {children}
      </span>
    )
  }
  if (kind === 'warn') {
    return (
      <span className="flex items-center gap-1.5 text-amber-700">
        <WarningIcon className="h-3.5 w-3.5 shrink-0" />
        {children}
      </span>
    )
  }
  const tone = kind === 'proven' ? 'text-green-700' : kind === 'same' ? 'text-gray-500' : 'text-light-coral-800'
  return (
    <span className={`flex items-center gap-1.5 ${tone}`}>
      {kind === 'bad' ? (
        <AlertMark className="h-3.5 w-3.5 text-light-coral-600" />
      ) : (
        <CheckMark className={`h-3.5 w-3.5 ${kind === 'proven' ? 'text-green-700' : 'text-gray-400'}`} />
      )}
      {children}
    </span>
  )
}

/** the log of a check, behind a link */
function Logs({ lines }: { lines: string[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="pt-6">
      <button
        onClick={() => setOpen((v) => !v)}
        className="cursor-pointer font-mono text-xs text-gray-400 hover:text-gray-700"
      >
        {open ? 'hide logs ▴' : 'show logs ▾'}
      </button>
      {open && (
        <div className="mt-2 overflow-x-auto rounded-xl bg-gray-50 px-4 py-3 font-mono text-[11px] leading-6 whitespace-pre text-gray-600 ring-1 ring-gray-200/70">
          {lines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}
    </div>
  )
}

/** where the chain data comes from: the Helios light client, or three RPCs */
export function ChainDataPanel({ c, done }: { c: RealCase; done: boolean }) {
  const source = c.chainData
  const state = stateOf(source, done)
  const helios = source === 'helios'
  const two = source === 'rpc-two' && done
  const none = source === 'rpc-none' && done
  const { details } = c
  const block = c.source.block.toLocaleString('en-US')
  // while the check runs, only the first reads have their result
  const ready = (i: number) => done || i < 2
  const good = helios ? 'proven' : 'same'
  const answers = c.differ
    ? none
      ? [c.differ.rpc1, c.differ.rpc2, c.differ.rpc3]
      : [c.differ.rpc1, c.differ.rpc1, c.differ.rpc2]
    : []
  const logs = c.logs
    ? c.logs.chain
    : helios
      ? [
          'waiting for the light client · Ethereum Mainnet',
          `head · block ${block} · hash ${short(c.source.blockHash)} ✓`,
          ...details.code
            .filter((_, i) => ready(i))
            .map((item) => `eth_getCode ${item.address} · ${item.bytes} bytes · merkle proof verified ✓`),
          ...(done
            ? [
                `state read · ${details.read.accounts} accounts · ${details.read.slots} storage slots · merkle proofs verified ✓`,
              ]
            : []),
        ]
      : [
          `asking 3 RPCs · ${RPCS.join(' · ')}`,
          `rpc 1 · block ${block} · hash ${short(c.source.blockHash)}`,
          ...(done
            ? [
                `rpc 2 · block ${block} · same ✓`,
                `rpc 3 · block ${block} · same ✓`,
                ...details.code.map((item) => `eth_getCode ${item.address} · ${item.bytes} bytes · same from all 3 ✓`),
                none || two
                  ? `${c.differ?.where} · different values ✗`
                  : `state read · ${details.read.accounts} accounts · ${details.read.slots} storage slots · same from all 3 ✓`,
              ]
            : ['rpc 2 · waiting', 'rpc 3 · waiting']),
        ]
  const rpcResult = (i: number) => {
    if (!done) return i === 0 ? <span className="text-gray-500">answered</span> : <Result kind="wait">waiting</Result>
    if (none) return <Result kind="bad">a different answer</Result>
    if (two && i === 2) return <Result kind="warn">a different answer</Result>
    return <Result kind="same">same answers</Result>
  }
  return (
    <div>
      <p className={`flex items-center gap-2 text-lg font-semibold ${state.tone}`}>
        <span className="flex scale-125">{state.mark}</span>
        {state.title}
      </p>
      <p className="pt-2">{state.explanation}</p>

      <div className="mt-5 border-t border-gray-200">
        {helios ? (
          <>
            <Line left="Block read" right={<Result kind="proven">{block}</Result>} />
            <Line
              left="Block hash"
              right={
                <Result kind="proven">
                  <span className="font-mono text-xs">{short(c.source.blockHash)}</span>
                </Result>
              }
            />
            <Line left="Answers from" right={<span className="font-mono text-xs text-gray-700">{c.rpc}</span>} />
          </>
        ) : (
          <>
            {RPCS.map((rpc, i) => (
              <Line
                key={rpc}
                left={
                  <>
                    RPC {i + 1} <span className="pl-2 font-mono text-xs text-gray-500">{rpc}</span>
                  </>
                }
                right={rpcResult(i)}
              />
            ))}
            <Line
              left="Block read"
              right={
                done ? <Result kind="same">{block} · same block hash</Result> : <Result kind="wait">{block}</Result>
              }
            />
          </>
        )}
      </div>

      {(two || none) && c.differ && (
        <>
          <Heading>Where the answers differ</Heading>
          <div
            className={`rounded-xl px-4 py-3 ring-1 ${none ? 'bg-light-coral-100/50 ring-light-coral-300' : 'bg-amber-50 ring-amber-300'}`}
          >
            <p className="text-sm font-medium text-gray-900">{c.differ.where}</p>
            {answers.map((answer, i) => (
              <p key={i} className="pt-1.5 font-mono text-xs break-all text-gray-700 first:pt-2">
                <span className="text-gray-500">RPC {i + 1}</span> {answer}
              </p>
            ))}
            <p className="pt-2 text-xs text-gray-600">
              {c.differ.note}{' '}
              {none
                ? 'The page uses the answer of RPC 1. It can be wrong.'
                : 'The page uses the answer that RPC 1 and RPC 2 give.'}
            </p>
          </div>
        </>
      )}

      <Heading>Contract code read from the chain</Heading>
      <div className="border-t border-gray-200">
        {details.code.length === 0 && <p className="py-2 text-sm text-gray-500">The run read no contract code.</p>}
        {details.code.map((contract, i) => (
          <Line
            key={contract.address}
            left={
              <>
                <span className="font-medium">{contract.name}</span>
                <span className="block">
                  <Address>{contract.address}</Address>
                </span>
              </>
            }
            right={
              ready(i) && (helios || done) ? (
                <Result kind={good}>{helios ? 'proof checked' : 'same code'}</Result>
              ) : (
                <Result kind="wait">{helios ? 'waiting for the proof' : 'waiting for the other RPCs'}</Result>
              )
            }
          />
        ))}
      </div>

      {!c.signature && (
        <>
          <Heading>State read for the simulation</Heading>
          <div className="border-t border-gray-200">
            <Line
              left={`${count(details.read.accounts, 'account')} and ${count(details.read.slots, 'storage slot')}`}
              right={
                !done ? (
                  <Result kind="wait">{helios ? 'waiting for the proofs' : 'waiting for the other RPCs'}</Result>
                ) : none ? (
                  <Result kind="bad">1 value is different on each RPC</Result>
                ) : two ? (
                  <Result kind="warn">1 value is different on RPC 3</Result>
                ) : (
                  <Result kind={good}>{helios ? 'proofs checked' : 'same answers'}</Result>
                )
              }
            />
          </div>
        </>
      )}

      <Logs lines={logs} />
    </div>
  )
}

/** a count with its noun: "1 account", "2 accounts" */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

const Delta = ({ children }: { children: ReactNode }) => (
  <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 font-medium whitespace-nowrap text-gray-700">{children}</span>
)

/** the details of the simulation: the state that it read and changed, its events and its calls */
export function SimulationPanel({ c, done }: { c: RealCase; done: boolean }) {
  const state = stateOf(c.chainData, done)
  const { details } = c
  const block = c.source.block.toLocaleString('en-US')
  const others = details.changes.filter((account) => account.name !== 'you' && account.name !== 'account')
  const basis =
    c.chainData === 'helios'
      ? done
        ? 'Simulated on proven state'
        : 'Simulated on state that Helios is still proving'
      : !done || c.chainData === 'rpc-agree'
        ? 'Simulated on the answers of 3 RPCs, with no proof'
        : c.chainData === 'rpc-two'
          ? 'Simulated on the answers that 2 of 3 RPCs give, with no proof'
          : 'Simulated on the answers of one RPC, and the RPCs do not agree'
  return (
    <div>
      <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className={`flex items-center gap-2 text-base font-semibold ${state.tone}`}>
          <span className="flex scale-110">{state.mark}</span>
          {basis}
        </span>
        <span className="font-mono text-xs text-gray-400">block {block}</span>
      </p>
      <p className="pt-2 text-xs text-gray-500">
        Estimated on the state of block {block}. The result can differ when the transaction is mined.
      </p>

      {others.length > 0 && (
        <>
          <p className="pt-5 text-sm text-gray-900">
            The transaction changes data in {others.length} {others.length === 1 ? 'contract' : 'contracts'}:
          </p>
          <ul className="list-disc pt-1 pl-5">
            {others.map((account) => (
              <li key={account.address} className="py-0.5">
                <span className="text-sm font-medium text-gray-900">{account.name}</span>{' '}
                <Address>{account.address}</Address>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="pt-3 text-sm text-gray-900">
        State read: {details.read.accounts} accounts and {details.read.slots} storage slots
      </p>

      <Heading>State changes</Heading>
      <p className="pb-2 text-xs text-gray-500">Each balance, nonce and storage slot that the run changed.</p>
      {details.changes.map((account) => (
        <div key={account.address} className="border-t border-gray-100 py-3">
          <p>
            <span className="text-sm font-medium text-gray-900">{account.name}</span>{' '}
            <Address>{account.address}</Address>
          </p>
          {account.implementation && (
            <p className="text-xs text-gray-500">
              Implementation: <span className="text-gray-900">{account.implementation.name}</span>{' '}
              <Address>{account.implementation.address}</Address>
            </p>
          )}
          {account.values.map((value) => (
            <p key={value.label} className="pt-1 font-mono text-xs text-gray-500">
              {value.label} {value.from} → <span className="text-gray-900">{value.to}</span>
              {value.delta && <Delta>{value.delta}</Delta>}
            </p>
          ))}
          {account.slots.map((slot) => (
            <div key={slot.slot} className="pt-2 pl-4 font-mono text-xs">
              <p className="break-all text-gray-500">slot {slot.slot}</p>
              {slot.variables?.map((variable) => (
                <p key={variable.name} className="break-all text-gray-700">
                  {variable.name} <span className="text-gray-400">{variable.type}</span> {variable.before} →{' '}
                  <span className="text-gray-900">{variable.after}</span>
                </p>
              ))}
              <p className="break-all text-gray-500">
                {slot.from} → <span className="text-gray-900">{slot.to}</span>
              </p>
            </div>
          ))}
          {account.moreSlots > 0 && (
            <p className="pt-2 pl-4 text-xs text-gray-500">and {account.moreSlots} more storage slots</p>
          )}
        </div>
      ))}

      <Heading>Events</Heading>
      <div className="border-t border-gray-200">
        {details.events.length === 0 && <p className="py-2 text-sm text-gray-500">The run has no events.</p>}
        {details.events.map((event, i) => (
          <div
            key={i}
            className="grid grid-cols-[150px_minmax(0,1fr)] gap-x-4 border-b border-gray-100 py-2 last:border-b-0"
          >
            <span className="text-sm break-words text-gray-500">{event.contract}</span>
            <span className="font-mono text-xs leading-relaxed break-all text-gray-900">
              {event.name}(
              {event.args.map(([name, value], j) => (
                <span key={j}>
                  <span className="text-gray-400">{name}: </span>
                  {value}
                  {j < event.args.length - 1 && ', '}
                </span>
              ))}
              )
            </span>
          </div>
        ))}
        {details.moreEvents > 0 && <p className="py-2 text-xs text-gray-500">and {details.moreEvents} more events</p>}
      </div>

      <Heading>Call tree</Heading>
      <div className="border-t border-gray-200 pt-2">
        {details.calls.map((call, i) => (
          <p key={i} className="py-1 text-xs" style={{ paddingLeft: Math.min(call.depth, 8) * 20 }}>
            <span className="font-mono text-gray-400">{call.type}</span>{' '}
            {call.address && <span className="font-mono text-gray-700">{short(call.address)}</span>}{' '}
            <span className="text-sm text-gray-900">{call.name}</span>{' '}
            <span className="font-mono text-gray-400">{call.selector}</span>
            {call.value && <span className="pl-1.5 text-gray-700">{call.value}</span>}
            {call.error && <span className="pl-1.5 font-medium text-light-coral-800">{call.error}</span>}
          </p>
        ))}
        {details.moreCalls > 0 && <p className="py-1 text-xs text-gray-500">and {details.moreCalls} more calls</p>}
      </div>

      <Logs
        lines={
          c.logs?.simulation ?? [
            `block ${block} · header ${c.chainData === 'helios' ? 'verified ✓' : 'from RPC 1'}`,
            ...details.calls
              .slice(0, 30)
              .map(
                (call) =>
                  `${call.type} ${call.address ?? ''} · ${call.selector}${call.value ? ` · ${call.value}` : ''}`,
              ),
            `executed · ${details.calls.length + details.moreCalls} messages · ${details.events.length + details.moreEvents} events ✓`,
            `state read · ${details.read.accounts} accounts · ${details.read.slots} storage slots${c.chainData === 'helios' ? ' · merkle proofs verified ✓' : ''}`,
          ]
        }
      />
    </div>
  )
}

/** a line with a grey cross in front: a negative result */
const Negative = ({ children }: { children: ReactNode }) => (
  <span className="flex items-start gap-2 py-0.5 text-gray-500">
    <span className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-gray-300 text-[9px] leading-none font-bold text-white">
      ×
    </span>
    <span className="min-w-0">{children}</span>
  </span>
)

/** the source code verification: where it is verified, with which settings, and the other contracts of the run */
export function SourcePanel({ c, done }: { c: RealCase; done: boolean }) {
  const target = c.contract
  if (!target?.isContract) return null
  const sourcify = target.remote?.find((place) => place.name === 'Sourcify')?.verified
  return (
    <>
      <dl>
        <Fact label="This machine">
          {!sourcify ? (
            <Negative>no source code to compile</Negative>
          ) : done ? (
            <Positive>compiled the source code here, and the result is the code on the chain</Positive>
          ) : (
            <span className="flex items-center gap-2 text-gray-500">
              <Spinner />
              compiling the source code, to compare the result with the code on the chain
            </span>
          )}
        </Fact>
        <Fact label="Remote sources">
          {target.remote?.map((place) => {
            const link = (
              <a
                href={place.url}
                target="_blank"
                rel="noreferrer"
                className="text-cerulean-blue-600 underline underline-offset-2 hover:text-cerulean-blue-700"
              >
                {place.name}
              </a>
            )
            return place.verified ? (
              <Positive key={place.name}>
                {link}
                <span className="text-gray-500"> · {place.what ?? 'verified'}</span>
              </Positive>
            ) : (
              <Negative key={place.name}>{link} · not verified</Negative>
            )
          })}
        </Fact>
        {target.proxy && target.proxy.implementations.length > 0 && (
          <Fact label="Proxy for" sub={target.proxy.type ? `kind: ${target.proxy.type}` : undefined}>
            {/* the ones that this transaction runs come first */}
            {[...target.proxy.implementations]
              .sort((a, b) => Number(b.used) - Number(a.used))
              .map((item) => (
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
        {target.source?.map(([label, value]) => (
          <Fact key={label} label={label}>
            <span className="font-mono text-[13px] break-all">{value}</span>
          </Fact>
        ))}
        {c.others.length > 0 && (
          <Fact label="Other contracts called">
            {c.others.map((other, i) => (
              <span key={other.address} className="block pb-2 last:pb-0">
                <span className="flex flex-wrap items-center gap-x-2">
                  <span className="font-medium">{other.name}</span>
                  {other.state === 'unverified' ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-amber-700">
                      <WarningIcon className="h-3.5 w-3.5" />
                      no verified source code
                    </span>
                  ) : other.state === 'remote' ? (
                    <span className="text-xs text-gray-500">
                      verified on {other.by.join(' and ')}, not checked here
                    </span>
                  ) : done || i < 1 ? (
                    <span className="flex items-center gap-1 text-xs text-green-700">
                      <CheckMark className="h-3 w-3" />
                      verified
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
      {/* the log of the check: the read of the code, Sourcify, the compiler */}
      <Logs lines={c.logs?.source ?? []} />
    </>
  )
}

/** the facts about the contract and its deployer */
export function ContractPanel({ c }: { c: RealCase }) {
  const target = c.contract
  if (!target?.isContract) return null
  const deployer = target.deployer
  const unknown = <span className="text-gray-400">not known</span>
  return (
    <dl>
      <Fact
        label="Deployed"
        sub={target.deployedBlock ? `block ${target.deployedBlock.toLocaleString('en-US')}` : undefined}
      >
        {target.deployed ?? unknown}
      </Fact>
      <Fact label="Creation transaction">
        {target.creationTx ? <span className="font-mono text-[13px] break-all">{target.creationTx}</span> : unknown}
      </Fact>
      <Fact label="ETH holdings">{target.balance ?? unknown}</Fact>
      <Fact label="Deployer">
        {deployer ? (
          <>
            <span className="font-mono text-[13px] break-all">{deployer.address}</span>
            <dl className="mt-2 border-l-2 border-gray-200 pl-4">
              <Fact narrow label="Kind">
                {deployer.isContract === null ? unknown : deployer.isContract ? 'a contract' : 'an account'}
              </Fact>
              <Fact narrow label="Transactions sent">
                {deployer.sent === null ? unknown : deployer.sent.toLocaleString('en-US')}
              </Fact>
              <Fact narrow label="First transaction">
                {deployer.first ?? unknown}
              </Fact>
              <Fact narrow label="ETH holdings">
                {deployer.balance ?? unknown}
              </Fact>
            </dl>
          </>
        ) : (
          unknown
        )}
      </Fact>
    </dl>
  )
}
