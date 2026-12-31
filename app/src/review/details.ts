// What the details panel of the simulation shows: the accounts and the
// storage slots that the run changed, its events and its calls, each
// with the name of the contract. This module has no browser or Tauri
// calls, so the tests run it as it is.

import type { Contract } from '../gates/contracts.ts'
import type { Variable } from '../gates/layout.ts'
import { UNKNOWN, type Simulation } from '../gates/simulation.ts'
import type { Hex } from '../messages.ts'
import { eventRows, implementationsOf, stateChanges } from '../simulationCard.ts'
import { amountText, checksum, coinText } from './words.ts'
import type { Coin } from '../rpc/catalog.ts'

const MAX_SLOTS = 10
const MAX_EVENTS = 40
const MAX_CALLS = 60

function verifiedName(address: Hex, contracts: Contract[]): string | null {
  const contract = contracts.find((item) => item.address === address)
  return contract?.sourcify.status === 'passed' ? contract.sourcify.value.claim.name : null
}

const hasCode = (address: Hex, simulation: Simulation) =>
  simulation.touched.some((touched) => touched.address === address)

// The name of an address in the details: "you", the name of the
// verified source code, or for a proxy the name of the code that ran on
// its storage. Null if no verified name exists.
export function detailName(address: Hex, simulation: Simulation, contracts: Contract[], you: Hex): string | null {
  if (address === you) return 'you'
  const [implementation] = implementationsOf(address, simulation, contracts, you)
  if (implementation?.name) return `${implementation.name} (proxy)`
  return verifiedName(address, contracts)
}

// The name that a remote source claims for a contract, such as a block
// explorer. Null if none claims one.
export type RemoteName = (address: Hex) => string | null

const noRemote: RemoteName = () => null

const labelOf = (address: Hex, simulation: Simulation, contracts: Contract[], you: Hex, remote: RemoteName) =>
  detailName(address, simulation, contracts, you) ??
  (hasCode(address, simulation) ? (remote(address) ?? 'Unknown contract') : 'account')

export type ValueChange = { label: string; from: string; to: string; delta?: string }

export type SlotRow = { slot: Hex; from: Hex; to: Hex; variables: Variable[] }

export type AccountRow = {
  name: string
  address: string
  implementation: { name: string; address: string } | null
  values: ValueChange[]
  slots: SlotRow[]
  moreSlots: number
}

// Each account with a balance, a nonce or a storage slot that the run
// changed.
export function accountRows(
  simulation: Simulation,
  contracts: Contract[],
  you: Hex,
  coin: Coin,
  remote: RemoteName = noRemote,
): AccountRow[] {
  const bySlots = new Map(stateChanges(simulation, contracts).map((change) => [change.address, change.slots]))
  const addresses: Hex[] = []
  for (const address of [...simulation.diff.accounts.map((account) => account.address), ...bySlots.keys()]) {
    if (!addresses.includes(address)) addresses.push(address)
  }
  // A fixed order: by address, and the slots of an account by slot.
  addresses.sort()
  return addresses.map((address) => {
    const account = simulation.diff.accounts.find((item) => item.address === address)
    const values: ValueChange[] = []
    if (account && account.balance.before !== account.balance.after) {
      const { before, after } = account.balance
      const up = after > before
      values.push({
        label: `${coin.symbol} balance`,
        from: amountText(before, coin.decimals),
        to: amountText(after, coin.decimals),
        delta: `${up ? '+' : '−'} ${coinText(up ? after - before : before - after, coin)}`,
      })
    }
    if (account && account.nonce.before !== account.nonce.after) {
      values.push({ label: 'nonce', from: String(account.nonce.before), to: String(account.nonce.after) })
    }
    const slots = [...(bySlots.get(address) ?? [])].sort((a, b) => (a.slot < b.slot ? -1 : a.slot > b.slot ? 1 : 0))
    const [implementation] = implementationsOf(address, simulation, contracts, you)
    return {
      name: labelOf(address, simulation, contracts, you, remote),
      address: checksum(address),
      implementation: implementation
        ? { name: implementation.name ?? 'implementation', address: checksum(implementation.address) }
        : null,
      values,
      slots: slots.slice(0, MAX_SLOTS).map(({ slot, before, after, variables }) => ({
        slot,
        from: before,
        to: after,
        variables,
      })),
      moreSlots: Math.max(0, slots.length - MAX_SLOTS),
    }
  })
}

export type EventView = { contract: string; address: string; name: string; args: [string, string][] }

// The events of the run, with the names of a verified ABI or of a token
// standard. An address that is the account shows as "you".
export function eventViews(
  simulation: Simulation,
  contracts: Contract[],
  you: Hex,
  remote: RemoteName = noRemote,
): { events: EventView[]; more: number } {
  const rows = eventRows(simulation, contracts)
  const show = (value: string) => (value.toLowerCase() === you ? 'you' : value)
  const events = rows.slice(0, MAX_EVENTS).map(({ log, decoded }) => ({
    contract: detailName(log.address, simulation, contracts, you) ?? remote(log.address) ?? 'Unknown contract',
    address: checksum(log.address),
    name: decoded ? decoded.name : 'no ABI',
    args: decoded
      ? decoded.params.map(({ name, value }): [string, string] => [name, show(value)])
      : ([
          ['topic0', log.topics[0] ?? ''],
          ['data', log.data.slice(0, 138)],
        ] as [string, string][]),
  }))
  return { events, more: Math.max(0, rows.length - MAX_EVENTS) }
}

export type CallRow = {
  depth: number
  type: string
  address: string | null
  name: string
  selector: string
  value: string | null
  error: string | null
}

// The calls of the run, in order.
export function callRows(
  simulation: Simulation,
  contracts: Contract[],
  you: Hex,
  coin: Coin,
  remote: RemoteName = noRemote,
): { calls: CallRow[]; more: number } {
  const frames = simulation.calls.flatMap((call) => call.frames)
  const calls = frames.slice(0, MAX_CALLS).map((frame) => {
    // A create has no address before it runs.
    const known = frame.address !== UNKNOWN || frame.kind !== 'create'
    return {
      depth: frame.depth,
      type: frame.kind,
      address: known ? checksum(frame.address) : null,
      name: frame.kind === 'create' ? 'new contract' : labelOf(frame.address, simulation, contracts, you, remote),
      selector: frame.selector ?? '',
      value: frame.value > 0n ? coinText(frame.value, coin) : null,
      error: frame.error,
    }
  })
  return { calls, more: Math.max(0, frames.length - MAX_CALLS) }
}

// The contracts with data that the run changed, apart from the account.
export const changedContracts = (rows: AccountRow[]) =>
  rows.filter((row) => row.name !== 'you' && row.name !== 'account')
