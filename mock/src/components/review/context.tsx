// The case that the page shows, and which of the slow checks are done.
import { createContext, useContext } from 'react'
import type { RealCase } from '../../data/cases/types'

export const CaseContext = createContext<RealCase>(null as unknown as RealCase)
export const useCase = () => useContext(CaseContext)

/** the two slow checks: the check of the chain data, and the source code check on this machine */
export const ChecksContext = createContext({ chain: true, source: true })
export const useChecks = () => useContext(ChecksContext)
