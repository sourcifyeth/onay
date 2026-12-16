// The variants of how an address shows, for the gallery. The user chose the grey field ('chip')
// with the badge in front ('before') on 2026-12-14: the pages use this pair.
import { createContext, useContext } from 'react'

/** how an address shows that a hover opens its card */
export type Cue = 'none' | 'dotted' | 'dotted-all' | 'dashed' | 'solid' | 'chip' | 'outline' | 'caret' | 'blue' | 'dots'

/** where the badge is */
export type Place = 'before' | 'after' | 'between' | 'top-left' | 'top-right' | 'chip-left' | 'chip-right'

export type AddressStyle = { cue: Cue; place: Place }

export const AddressStyleContext = createContext<AddressStyle>({ cue: 'chip', place: 'before' })
export const useAddressStyle = () => useContext(AddressStyleContext)
