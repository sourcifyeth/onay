// The book and the lists of the app, for an address on a page.

import { useMemo, useSyncExternalStore } from 'react'
import { tokenListStore } from '../clear-signing/tokenLists.ts'
import { bookStore } from '../context/book.ts'
import { addressListStore } from '../context/lists.ts'
import { knownAs, lookAlikeIn, poisoned, type Known, type LookAlike, type Sources } from './known.ts'
import type { Receiver } from './receivers.ts'
import { useAddressScope, type AddressScope } from './scope.ts'

export function useSources(): Sources {
  const book = useSyncExternalStore(bookStore.subscribe, bookStore.getSnapshot)
  const lists = useSyncExternalStore(addressListStore.subscribe, addressListStore.getSnapshot)
  const tokenLists = useSyncExternalStore(tokenListStore.subscribe, tokenListStore.getSnapshot)
  return useMemo(() => ({ book, lists, tokenLists }), [book, lists, tokenLists])
}

// What the app knows about an address, and the address of the user that
// it looks like, if any. `scope` is for a place outside a review.
export function useKnown(address: string, scope?: AddressScope): { known: Known; alike: LookAlike | null } {
  const sources = useSources()
  const page = useAddressScope()
  const { chainId, you } = scope ?? page
  // A list can hold many addresses, so the lookup runs only after a change.
  return useMemo(
    () => ({
      known: knownAs(sources, chainId, you, address),
      alike: lookAlikeIn(sources, chainId, you, address),
    }),
    [sources, chainId, you, address],
  )
}

// The receivers of the request that look like an address of the user.
export function usePoisoned(receivers: Receiver[]): (Receiver & { alike: LookAlike })[] {
  const sources = useSources()
  const { chainId, you } = useAddressScope()
  return useMemo(() => {
    const found = poisoned(
      sources,
      chainId,
      you,
      receivers.map((receiver) => receiver.address),
    )
    return found.map(({ address, alike }) => ({
      ...(receivers.find((receiver) => receiver.address === address) as Receiver),
      alike,
    }))
  }, [sources, chainId, you, receivers])
}
