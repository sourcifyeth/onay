// What the app knows about one address: the address book of the user,
// the lists, and the look-alike check. An attacker can make an address
// with the same first and last characters as one that the user knows
// ("address poisoning"), so an address that the app does not know is
// compared with the ones of the user. This module has no browser or
// Tauri calls, so the tests run it.

import type { ListEntry } from '../clear-signing/tokenLists.ts'
import { bookEntry, type BookEntry } from '../context/book.ts'
import { hitsFor, sourceOf, tokenListHits, type Hit, type ListState } from '../context/lists.ts'
import type { Hex } from '../messages.ts'

// The book and the lists, as the stores have them.
export type Sources = {
  book: BookEntry[]
  lists: ListState[]
  tokenLists: ListEntry[]
}

export type Known = {
  // The account that signs the request.
  you: boolean
  book: BookEntry | null
  trusted: Hit[]
  blocked: Hit[]
}

const isAddress = (value: string) => /^0x[0-9a-fA-F]{40}$/.test(value)

// `chainId` null: the request names no network, so only the book counts.
export function knownAs(sources: Sources, chainId: number | null, you: string | null, address: string): Known {
  const hits =
    chainId === null || !isAddress(address)
      ? []
      : [
          ...hitsFor(sources.lists, chainId, address as Hex),
          ...tokenListHits(sources.tokenLists, chainId, address as Hex),
        ]
  return {
    you: you !== null && you.toLowerCase() === address.toLowerCase(),
    book: bookEntry(sources.book, address),
    trusted: hits.filter((hit) => hit.kind === 'allow'),
    blocked: hits.filter((hit) => hit.kind === 'block'),
  }
}

// True if neither the user nor a list knows the address.
export const isUnknown = ({ you, book, trusted, blocked }: Known) =>
  !you && !book && trusted.length === 0 && blocked.length === 0

// The lists of deployments: their label is the name of the address. The
// label of another list says what the address is, such as "token".
const NAMING_LISTS = new Set([sourceOf('safe').name, sourceOf('uniswap').name])

// The name that a trusted list gives to the address: the name of a token
// in a token list, or the label of a list of deployments. Null: the list
// gives none.
export function nameIn(hit: Hit): string | null {
  if (hit.kind !== 'allow') return null
  if (hit.name) return hit.name
  return NAMING_LISTS.has(hit.list) && hit.label !== '' ? hit.label : null
}

// The first trusted list that names the address. Null: no list names it.
export const namingHit = (trusted: Hit[]): Hit | null => trusted.find((hit) => nameIn(hit) !== null) ?? null

export const listName = (trusted: Hit[]): string | null => {
  const hit = namingHit(trusted)
  return hit ? nameIn(hit) : null
}

// Whose claim the name of a list is, for a hover.
export const listNameTitle = (hit: Hit) =>
  `The name that the list “${hit.list}” gives to this address. Onay did not check it on this machine.`

// What a list says about the address, after the name of the list.
export function hitText(hit: Hit): string {
  const name = nameIn(hit)
  if (name !== null) return `names it “${name}”`
  if (hit.label === '' || hit.label === 'address') return 'has it'
  return hit.kind === 'block' ? `reports it: ${hit.label}` : `has it as a ${hit.label}`
}

// An address that the user knows, for the look-alike check.
export type Reference = { address: string; name: string; you: boolean }

export type LookAlike = Reference & {
  // 'typo': a few characters differ. 'lookalike': the start and the end
  // are the same.
  kind: 'typo' | 'lookalike'
  // The same characters at the start and at the end, without `0x`.
  start: number
  end: number
  // The characters that differ, of 40.
  differs: number
}

// The rule of the Ambire wallet.
export const MIN_SIDE = 2
export const MIN_BOTH_SIDES = 7
export const MAX_TYPO = 3

export function sameEnds(a: string, b: string): { start: number; end: number; differs: number } {
  const [x, y] = [a.toLowerCase().slice(2), b.toLowerCase().slice(2)]
  let start = 0
  while (start < 40 && x[start] === y[start]) start += 1
  let end = 0
  while (end < 40 - start && x[39 - end] === y[39 - end]) end += 1
  let differs = 0
  for (let index = 0; index < 40; index += 1) if (x[index] !== y[index]) differs += 1
  return { start, end, differs }
}

// The address of `known` that `address` looks like: at least 2 same
// characters at the start, at least 2 at the end, and at least 7 in
// total. An address with at most 3 other characters is a typo. Null: it
// looks like none, or it is one of them.
export function lookAlikeOf(address: string, known: Reference[]): LookAlike | null {
  if (!isAddress(address)) return null
  let best: LookAlike | null = null
  for (const reference of known) {
    if (!isAddress(reference.address)) continue
    const { start, end, differs } = sameEnds(address, reference.address)
    if (differs === 0) return null
    const typo = differs <= MAX_TYPO
    if (!typo && !(start >= MIN_SIDE && end >= MIN_SIDE && start + end >= MIN_BOTH_SIDES)) continue
    // The nearest one: the fewest other characters, then the most same
    // characters at the two ends.
    if (!best || differs < best.differs || (differs === best.differs && start + end > best.start + best.end)) {
      best = { ...reference, kind: typo ? 'typo' : 'lookalike', start, end, differs }
    }
  }
  return best
}

// The addresses that the user knows: the account that signs, and the
// address book. The lists are not part of it: they hold many addresses,
// so a match by chance is likely.
export const referencesOf = (book: BookEntry[], you: string | null): Reference[] => [
  ...(you ? [{ address: you, name: '', you: true }] : []),
  ...book.map((entry) => ({ address: entry.address, name: entry.name, you: false })),
]

// The look-alike check of one address. Only an address that neither the
// user nor a list knows is checked.
export function lookAlikeIn(
  sources: Sources,
  chainId: number | null,
  you: string | null,
  address: string,
): LookAlike | null {
  if (!isUnknown(knownAs(sources, chainId, you, address))) return null
  return lookAlikeOf(address, referencesOf(sources.book, you))
}

export const POISON_TITLE = 'Potential address poisoning'

// Whose address it is, in words.
export const referenceText = (alike: Reference) =>
  alike.you ? 'your account' : alike.name ? `“${alike.name}” from your Address Book` : 'an address of your Address Book'

// `what` names the address: "This address", "The receiver".
export const alikeText = (alike: Reference, what = 'This address') =>
  `${what} looks like ${referenceText(alike)}, but it is another address.`

// What the two addresses share, in one line.
export const alikeLine = (alike: LookAlike) =>
  alike.kind === 'typo'
    ? `${40 - alike.differs} of 40 characters are the same.`
    : `Same first ${alike.start} and last ${alike.end} characters.`

export type Part = { text: string; same: boolean }

// The 40 characters of `address` in lower case, in parts that are the
// same as in `other` and parts that differ. A look-alike has the same
// start and the same end: a character in the middle that is the same by
// chance does not count.
export function partsOf(address: string, other: string, alike: Pick<LookAlike, 'kind' | 'start' | 'end'>): Part[] {
  const [mine, theirs] = [address.slice(2).toLowerCase(), other.slice(2).toLowerCase()]
  const parts: Part[] = []
  for (let index = 0; index < mine.length; index += 1) {
    const same =
      alike.kind === 'typo' ? mine[index] === theirs[index] : index < alike.start || index >= mine.length - alike.end
    const last = parts[parts.length - 1]
    if (last && last.same === same) last.text += mine[index]
    else parts.push({ text: mine[index], same })
  }
  return parts
}

// The receivers of a request that look like an address of the user,
// each one time.
export function poisoned(
  sources: Sources,
  chainId: number | null,
  you: string | null,
  receivers: string[],
): { address: string; alike: LookAlike }[] {
  const found: { address: string; alike: LookAlike }[] = []
  const seen = new Set<string>()
  for (const address of receivers) {
    const key = address.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const alike = lookAlikeIn(sources, chainId, you, address)
    if (alike) found.push({ address, alike })
  }
  return found
}
