// The request that a page shows, for each address on it: its network
// and the account that signs. The lists are for a network, and the
// look-alike check compares with the account.

import { createContext, useContext } from 'react'

export type AddressScope = { chainId: number | null; you: string | null }

export const AddressScopeContext = createContext<AddressScope>({ chainId: null, you: null })

export const useAddressScope = () => useContext(AddressScopeContext)
