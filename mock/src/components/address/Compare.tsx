// Two addresses, one above the other, so that the eye sees where they differ: an address that is
// not known, and the address of the user that it looks like. The characters that differ are red on
// the new address. Both are in lower case: the case of a letter is not a part of the address.
import type { ReactNode } from 'react'
import { referenceText, type LookAlike } from './book'

/** the parts of `address` that are the same as in `other`, and the parts that differ */
function partsOf(address: string, other: string, alike: LookAlike): { text: string; same: boolean }[] {
  const [mine, theirs] = [address.slice(2).toLowerCase(), other.slice(2).toLowerCase()]
  const parts: { text: string; same: boolean }[] = []
  for (let index = 0; index < mine.length; index += 1) {
    // A look-alike has the same start and the same end. A character in the middle that is the
    // same by chance does not count.
    const same =
      alike.kind === 'typo' ? mine[index] === theirs[index] : index < alike.start || index >= mine.length - alike.end
    const last = parts[parts.length - 1]
    if (last && last.same === same) last.text += mine[index]
    else parts.push({ text: mine[index], same })
  }
  return parts
}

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
  // A typo has few other characters: they must show on the known address too.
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
  /** a button next to the new address, such as "Copy" */
  action?: ReactNode
  size?: string
}) {
  const whose = alike.you ? 'Your account' : `${referenceText(alike)} in your Address Book`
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
