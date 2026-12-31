// The addresses that a request gives assets or power to: the address
// that each call goes to, the receivers of the assets that the senders
// send, the spenders of the allowances, and the addresses that a
// signature gives power to. The review warns when one of them looks
// like an address of the user. This module has no browser or Tauri
// calls, so the tests run it.

import { TOPICS } from '../gates/effects.ts'
import type { Simulation } from '../gates/simulation.ts'
import type { Hex } from '../messages.ts'

export type Role = 'target' | 'receiver' | 'spender' | 'signed'

export type Receiver = { address: Hex; role: Role }

// How a warning names the address.
export const ROLE_TEXT: Record<Role, string> = {
  target: 'The address that you call',
  receiver: 'The receiver',
  spender: 'The spender',
  signed: 'An address of this signature',
}

// The address in a topic of an event: its last 20 bytes.
const topicAddress = (topic: Hex | undefined): Hex | null =>
  topic && topic.length === 66 ? (`0x${topic.slice(26)}`.toLowerCase() as Hex) : null

// The topic of the sender and of the receiver, for each transfer event.
const TRANSFERS: Record<string, [number, number]> = {
  [TOPICS.transfer]: [1, 2],
  [TOPICS.transferSingle]: [2, 3],
  [TOPICS.transferBatch]: [2, 3],
}

// Each address one time, with its first role.
export function receiversOf(simulation: Simulation | null, signed: Hex[]): Receiver[] {
  const found = new Map<string, Receiver>()
  const add = (address: Hex | null, role: Role) => {
    const key = address?.toLowerCase()
    if (address && key && !found.has(key)) found.set(key, { address, role })
  }
  if (simulation) {
    // The senders: the account of the request, and an account that runs a
    // transaction of its own, such as a Safe.
    const senders = new Set(simulation.calls.map(({ call }) => call.from.toLowerCase()))
    if (simulation.account) senders.add(simulation.account.address.toLowerCase())
    for (const { call, logs } of simulation.calls) {
      add(call.to, 'target')
      for (const log of logs) {
        const places = TRANSFERS[log.topics[0]]
        if (!places) continue
        const from = topicAddress(log.topics[places[0]])
        if (from && senders.has(from)) add(topicAddress(log.topics[places[1]]), 'receiver')
      }
    }
    for (const state of [simulation.effects, simulation.account?.effects]) {
      if (state?.status !== 'passed') continue
      for (const permission of state.value.permissions) if (permission.after !== 0n) add(permission.spender, 'spender')
    }
  }
  for (const address of signed) add(address, 'signed')
  return [...found.values()]
}
