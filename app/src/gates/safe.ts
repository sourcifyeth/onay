// A Safe is a smart account: the call execTransaction makes the Safe
// run a transaction of its own. The signer of the request only pays the
// fee, and the assets that move are those of the Safe. This module has
// no browser or Tauri calls, so the tests run it as it is.

import type { Decoded } from '../clear-signing/decode.ts'
import type { Hex } from '../messages.ts'

// execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)
export const EXEC_TRANSACTION: Hex = '0x6a761202'

// The account that runs a transaction of its own in the request: the
// target of the first call of execTransaction. Null if no call is one.
// The selector alone does not prove that the target is a Safe. The
// effects of the target are read from the chain state in each case.
export function accountOf(calls: { from: Hex; to: Hex; data: Hex }[]): Hex | null {
  const call = calls.find(({ from, to, data }) => data.toLowerCase().startsWith(EXEC_TRANSACTION) && to !== from)
  return call ? call.to : null
}

// The transaction that the account runs.
export type InnerCall = {
  to: Hex
  value: bigint
  data: Hex
  // True for operation 1: the account runs the code of the target as
  // its own code.
  delegatecall: boolean
}

// The inner transaction of a decoded execTransaction. Null for any
// other function, or if a parameter does not read.
export function innerCallOf(decoded: Decoded): InnerCall | null {
  if (decoded.selector !== EXEC_TRANSACTION) return null
  const [to, value, data, operation] = decoded.params
  if (to?.type !== 'address' || value?.type !== 'uint256' || data?.type !== 'bytes' || operation?.type !== 'uint8') {
    return null
  }
  if (
    !/^0x[0-9a-fA-F]{40}$/.test(to.value) ||
    !/^[0-9]+$/.test(value.value) ||
    !/^0x([0-9a-f]{2})*$/.test(data.value)
  ) {
    return null
  }
  if (operation.value !== '0' && operation.value !== '1') return null
  return {
    to: to.value.toLowerCase() as Hex,
    value: BigInt(value.value),
    data: data.value as Hex,
    delegatecall: operation.value === '1',
  }
}
