// What the sections and the panels of one review read: the request and
// the stores of its checks. A panel reads it too, so that its content
// follows the checks while they run.

import { createContext, useContext } from 'react'
import type { ClearSigning } from '../clear-signing/store.ts'
import type { Context } from '../context/store.ts'
import type { Verification } from '../gates/verification.ts'
import type { Tally } from '../rpc/compare.ts'
import type { SigningRequest } from '../messages.ts'

export type Review = {
  request: SigningRequest
  verification: Verification
  // Null until the rendering starts, and for a request with no chain.
  clearSigning: ClearSigning | null
  // Null until the lookups start.
  context: Context | null
  // How the RPCs of the review agree. Null until a read was compared.
  tally: Tally | null
}

export const ReviewContext = createContext<Review>(null as unknown as Review)

export const useReview = () => useContext(ReviewContext)
