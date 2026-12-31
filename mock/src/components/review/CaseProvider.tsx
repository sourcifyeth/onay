// Gives one case to the page that shows it.
import { useMemo, type ReactNode } from 'react'
import type { RealCase } from '../../data/cases/types'
import { WorldContext } from '../address/book'
import { CaseContext } from './context'

/** gives the case to the page, and its account and list answers to each address of the page */
export function CaseProvider({ value, children }: { value: RealCase; children: ReactNode }) {
  const world = useMemo(() => ({ you: value.from.address, known: value.known }), [value])
  return (
    <CaseContext.Provider value={value}>
      <WorldContext.Provider value={world}>{children}</WorldContext.Provider>
    </CaseContext.Provider>
  )
}
