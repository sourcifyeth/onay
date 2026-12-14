// The details of the simulation in the panel: the state that the run
// read and changed, its events and its calls.

import type { ReactNode } from 'react'
import { UNKNOWN, type Simulation } from '../gates/simulation.ts'
import type { Hex } from '../messages.ts'
import { Address } from '../address/Address.tsx'
import { ChainMark, Heading, Logs } from './ChainData.tsx'
import { basisOf, readTone, TONE_CLASS } from './chainState.ts'
import { remoteNameOf } from './contract.ts'
import { useReview } from './context.ts'
import { accountRows, callRows, changedContracts, eventViews } from './details.ts'
import { count } from './words.ts'
import { coinOf } from '../rpc/catalog.ts'

const Delta = ({ children }: { children: ReactNode }) => (
  <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 font-medium whitespace-nowrap text-gray-700">{children}</span>
)

function Details({ simulation }: { simulation: Simulation }) {
  const { verification, context, tally } = useReview()
  const { contracts } = verification
  const you = simulation.calls[0]?.call.from ?? UNKNOWN
  // The simulation ran, so its reads ended well.
  const tone = readTone(verification, tally)
  const block = simulation.header.number.toLocaleString('en-US')
  const remote = (address: Hex) => remoteNameOf(context, address)
  const coin = coinOf(verification.chainId)
  const accounts = accountRows(simulation, contracts, you, coin, remote)
  const others = changedContracts(accounts)
  const { events, more: moreEvents } = eventViews(simulation, contracts, you, remote)
  const { calls, more: moreCalls } = callRows(simulation, contracts, you, coin, remote)
  const lines = verification.lines.filter((line) => line.source === 'evm').map((line) => line.text)
  return (
    <div>
      <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className={`flex items-center gap-2 text-base font-semibold ${TONE_CLASS[tone]}`}>
          <span className="flex scale-110">
            <ChainMark tone={tone} />
          </span>
          {basisOf(verification, tally)}
        </span>
        <span className="font-mono text-xs text-gray-400">block {block}</span>
      </p>
      <p className="pt-2 text-xs text-gray-500">
        Estimated on the state of block {block}. The result can differ when the transaction is mined.
      </p>
      {simulation.readsGasPrice && (
        <p className="pt-2 text-xs text-amber-700">
          The code of this transaction reads the gas price. Your wallet sets the price, so the code can take another
          path on the chain.
        </p>
      )}

      {others.length > 0 && (
        <>
          <p className="pt-5 text-sm text-gray-900">
            The transaction changes data in {count(others.length, 'contract')}:
          </p>
          <ul className="list-disc pt-1 pl-5">
            {others.map((account) => (
              <li key={account.address} className="py-0.5">
                <span className="text-sm font-medium text-gray-900">{account.name}</span>{' '}
                <Address address={account.address} full named />
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="pt-3 text-sm text-gray-900">
        State read: {simulation.reads.accounts} accounts and {simulation.reads.slots} storage slots
      </p>

      <Heading>State changes</Heading>
      <p className="pb-2 text-xs text-gray-500">Each balance, nonce and storage slot that the run changed.</p>
      {accounts.map((account) => (
        <div key={account.address} className="border-t border-gray-100 py-3">
          <p>
            <span className="text-sm font-medium text-gray-900">{account.name}</span>{' '}
            <Address address={account.address} full named />
          </p>
          {account.implementation && (
            <p className="text-xs text-gray-500">
              Implementation: <span className="text-gray-900">{account.implementation.name}</span>{' '}
              <Address address={account.implementation.address} full named />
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
              {slot.variables.map((variable) => (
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
        {events.length === 0 && <p className="py-2 text-sm text-gray-500">The run has no events.</p>}
        {events.map((event, index) => (
          <div
            key={index}
            className="grid grid-cols-[150px_minmax(0,1fr)] gap-x-4 border-b border-gray-100 py-2 last:border-b-0"
          >
            <span className="text-sm break-words text-gray-500">{event.contract}</span>
            <span className="font-mono text-xs leading-relaxed break-all text-gray-900">
              {event.name}(
              {event.args.map(([name, value], at) => (
                <span key={at}>
                  <span className="text-gray-400">{name}: </span>
                  {value}
                  {at < event.args.length - 1 && ', '}
                </span>
              ))}
              )
            </span>
          </div>
        ))}
        {moreEvents > 0 && <p className="py-2 text-xs text-gray-500">and {moreEvents} more events</p>}
      </div>

      <Heading>Call tree</Heading>
      <div className="border-t border-gray-200 pt-2">
        {calls.map((call, index) => (
          <p key={index} className="py-1 text-xs" style={{ paddingLeft: Math.min(call.depth, 8) * 20 }}>
            <span className="font-mono text-gray-400">{call.type}</span>{' '}
            {call.address && <Address address={call.address} look="tree" named />}{' '}
            <span className="text-sm text-gray-900">{call.name}</span>{' '}
            <span className="font-mono text-gray-400">{call.selector}</span>
            {call.value && <span className="pl-1.5 text-gray-700">{call.value}</span>}
            {call.error && <span className="pl-1.5 font-medium text-light-coral-800">{call.error}</span>}
          </p>
        ))}
        {moreCalls > 0 && <p className="py-1 text-xs text-gray-500">and {moreCalls} more calls</p>}
      </div>

      <Logs lines={lines} />
    </div>
  )
}

export function SimulationPanel() {
  const { simulation } = useReview().verification
  if (simulation.status !== 'passed') return <p>The simulation has no result.</p>
  return <Details simulation={simulation.value} />
}
