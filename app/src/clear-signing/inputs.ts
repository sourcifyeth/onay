// When the rendering of a request runs again while its run goes on.

import { abiOf, type Contract } from '../gates/contracts.ts'
import type { Verification } from '../gates/run.ts'
import type { Hex } from '../messages.ts'

const waits = (status: string) => status === 'waiting' || status === 'running'

// What a rendering takes from the run, as text: the rendering runs again
// when the text changes. `asked` holds the contracts whose ABI the last
// rendering asked for. Empty until the rendering can start: it reads
// the chain, so it waits for the head or for the end of the run.
export function inputsKey(verification: Verification, asked: ReadonlySet<Hex>): string {
  if (verification.head === null && verification.status === 'running') return ''
  const simulation = waits(verification.simulation.status) ? 'pending' : verification.simulation.status
  const stage = (contract: Contract) => {
    const abi = abiOf(contract)
    return abi ? (abi.claimed ? 'claimed' : 'verified') : waits(contract.sourcify.status) ? 'pending' : 'none'
  }
  const contracts = verification.contracts
    .filter((contract) => asked.has(contract.address))
    .map((contract) => `${contract.address}:${stage(contract)}`)
  return ['ready', simulation, ...contracts].join('|')
}
