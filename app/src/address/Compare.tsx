// Two addresses, one above the other, so that the eye sees where they
// differ: an address that the app does not know, and the address of the
// user that it looks like. Both are in lower case: the case of a letter
// is not a part of the address.

import type { ReactNode } from 'react'
import { partsOf, type LookAlike } from './known.ts'

function Marked({
  address,
  other,
  alike,
  fresh,
}: {
  address: string
  other: string
  alike: LookAlike
  fresh: boolean
}) {
  // A typo has few other characters, so they show on the known address too.
  const known = alike.kind === 'typo' ? 'bg-gray-200 font-semibold text-gray-900' : 'text-gray-500'
  return (
    <>
      <span className="text-gray-900">0x</span>
      {partsOf(address, other, alike).map((part, index) => (
        <span
          key={index}
          className={part.same ? 'text-gray-900' : fresh ? 'bg-light-coral-100 font-semibold text-[#c11f23]' : known}
        >
          {part.text}
        </span>
      ))}
    </>
  )
}

export function Compare({
  address,
  alike,
  action,
  size = 'text-[10.5px]',
}: {
  address: string
  alike: LookAlike
  // A button next to the new address, such as "Copy".
  action?: ReactNode
  size?: string
}) {
  const whose = alike.you
    ? 'Your account'
    : alike.name
      ? `“${alike.name}” in your Address Book`
      : 'In your Address Book'
  return (
    <div className="rounded-lg bg-white px-2 py-2 ring-1 ring-light-coral-300">
      <p className="flex items-center justify-between gap-2 text-[11px] leading-5 text-gray-500">
        This address
        {action}
      </p>
      <p className={`font-mono leading-5 whitespace-nowrap ${size}`}>
        <Marked address={address} other={alike.address} alike={alike} fresh />
      </p>
      <p className="pt-1.5 text-[11px] leading-5 text-gray-500">{whose}</p>
      <p className={`font-mono leading-5 whitespace-nowrap ${size}`}>
        <Marked address={alike.address} other={address} alike={alike} fresh={false} />
      </p>
    </div>
  )
}
