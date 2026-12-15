// What the mock knows about an address: the address book of the user, the lists of the user and the
// public lists. All of it stays in memory, so a reload gives the first state again.
import { createContext, useContext, useSyncExternalStore } from 'react'

export type BookEntry = { name: string; notes: string; added: string }
export type ListKind = 'allow' | 'block'
/** one list that holds the address, and what the list says about it */
export type ListHit = {
  list: string
  kind: ListKind
  label: string
  own: boolean
  /** the words of the app for this hit, in a real case */
  says?: string
}
export type OwnList = { id: string; name: string; kind: ListKind }

export type Known = {
  /** the account that signs the request */
  you: boolean
  book: BookEntry | null
  trusted: ListHit[]
  blocked: ListHit[]
}

/** one list that holds an address of a real case. `label` is the name that the list gives, or empty. */
export type CaseHit = { list: string; label: string; text: string }
/** the answers of the lists in one run of the app, for each address in lower case */
export type CaseKnown = Record<string, { trusted: CaseHit[]; blocked: CaseHit[] }>
/** a real case: the account that signs, and the answers of the lists. Null: the made-up world of the gallery. */
export type World = { you: string; known: CaseKnown }
export const WorldContext = createContext<World | null>(null)
export const useWorld = () => useContext(WorldContext)

export const MAX_NAME = 60
export const MAX_NOTES = 280

export const VITALIK = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
export const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
export const NICK = '0xb8c2C29ee19D8307cb7255e1Cd9CbDE883A267d5'
export const ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D'
export const DAI = '0x6B175474E89094C44Da98b954EedeAC495271d0F'
export const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3'
/** made up for the mock: the same first and last characters as the address of Nick */
export const LOOKALIKE = '0xb8c2A14F0c3E7d92B6a5D1f48E0C7b39F5a267d5'
/** an address of the Lazarus Group, as the OFAC list names it. Mock data, not checked here. */
export const SANCTIONED = '0x098B716B8Aaf21512996dC57EB0615e2383E2f96'
/** made up for the mock: an address that the user saved, and that a block list reports later */
export const OLD_FRIEND = '0x4F2c9B1e7A6d3085C1bE94d7F03a6E5b8D21c9A7'
/** made up for the mock: a contract that no list knows */
export const STRANGER = '0x61C3b7E94a0D2f58B6e1A93c7D40F8e2B5a9D306'
/** made up for the mock: the address of Nick with two other characters */
export const TYPO = '0xb8c2C29ee19D8307cb7265e1Cd8CbDE883A267d5'
/** made up for the mock: the same first and last four characters as the account that signs */
export const YOUR_TWIN = '0xd8dA91E3c07F5b2A4D68e0C3917Bf5a2E64c6045'
/** made up for the mock: the same first and last four characters as STRANGER */
export const STRANGER_TWIN = '0x61C3F09a5E2d7B4c8A1f63D0e9B27C5a4f1ED306'
/** made up for the mock: a second address that no list knows, and that looks like no other */
export const OTHER = '0x3fA9c1D7e2B4605F8aE3d91C6b70F2a5E8c4B19d'

/** made up for the mock: a token on no list, whose own code answers with the name of USDC */
export const FAKE_USDC = '0x7E3a9C5d1B4f6082A9cD35e1F07b2C48d6A0B913'

/** the name that the code of a contract gives for itself. It is the claim of that contract. */
const SELF_NAMES: Record<string, string> = { [FAKE_USDC.toLowerCase()]: 'USD Coin (USDC)' }
export const selfName = (address: string): string | null => SELF_NAMES[address.toLowerCase()] ?? null

/** the account that signs in the mock */
export const YOU = VITALIK

const PUBLIC_LISTS: { list: string; kind: ListKind; entries: Record<string, string> }[] = [
  {
    list: 'Uniswap deployments',
    kind: 'allow',
    entries: { [ROUTER.toLowerCase()]: 'Uniswap V2: Router 2', [PERMIT2.toLowerCase()]: 'Permit2' },
  },
  { list: 'PQ1 token list', kind: 'allow', entries: { [USDC.toLowerCase()]: 'USD Coin (USDC)' } },
  // a list that says only that the address is a token (DAI), and a list with another form of a name (USDC)
  {
    list: 'Uniswap Labs Default token list',
    kind: 'allow',
    entries: { [DAI.toLowerCase()]: 'token', [USDC.toLowerCase()]: 'USDCoin (USDC)' },
  },
  { list: 'OFAC sanctions', kind: 'block', entries: { [SANCTIONED.toLowerCase()]: 'Lazarus Group' } },
  { list: 'ScamSniffer', kind: 'block', entries: { [OLD_FRIEND.toLowerCase()]: 'address of a wallet drainer' } },
]

export const OWN_LISTS: OwnList[] = [
  { id: 'own-allow', name: 'My trusted contracts', kind: 'allow' },
  { id: 'own-block', name: 'My block list', kind: 'block' },
]

type State = {
  book: Record<string, BookEntry>
  /** the addresses of each list of the user */
  own: Record<string, string[]>
}

/** false: a page with real cases, so the book starts empty */
let gallery = true

const first = (): State => ({
  book: !gallery
    ? {}
    : {
        [NICK.toLowerCase()]: { name: 'Nick', notes: 'Checked the address with him on a call.', added: '2 Dec 2026' },
        [PERMIT2.toLowerCase()]: { name: 'Permit2 of Uniswap', notes: '', added: '20 Nov 2026' },
        [OLD_FRIEND.toLowerCase()]: {
          name: 'Old OTC desk',
          notes: 'Used for one trade in 2024.',
          added: '14 Mar 2024',
        },
      },
  own: { 'own-allow': [], 'own-block': [] },
})

let state = first()

/** for a page with real cases: the made-up entries of the gallery go away */
export function startEmpty() {
  gallery = false
  state = first()
}
const listeners = new Set<() => void>()
const set = (next: State) => {
  state = next
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

/** saves an address in the book, or changes its entry */
export function saveEntry(address: string, name: string, notes: string) {
  const key = address.toLowerCase()
  const old = state.book[key]
  const entry: BookEntry = {
    name: oneLine(name).slice(0, MAX_NAME),
    notes: notes.trim().slice(0, MAX_NOTES),
    added: old?.added ?? 'today',
  }
  set({ ...state, book: { ...state.book, [key]: entry } })
}

export function removeEntry(address: string) {
  const book = { ...state.book }
  delete book[address.toLowerCase()]
  set({ ...state, book })
}

export function addToList(listId: string, address: string) {
  const key = address.toLowerCase()
  const old = state.own[listId] ?? []
  if (!old.includes(key)) set({ ...state, own: { ...state.own, [listId]: [...old, key] } })
}

export function removeFromList(listId: string, address: string) {
  const key = address.toLowerCase()
  set({ ...state, own: { ...state.own, [listId]: (state.own[listId] ?? []).filter((other) => other !== key) } })
}

export const resetBook = () => set(first())

/** all that the book and the lists say about one address. The lookup compares the full address. */
export function knownAs(current: State, address: string, world: World | null = null): Known {
  const key = address.toLowerCase()
  const hits: ListHit[] = []
  if (world) {
    const found = world.known[key]
    for (const [kind, all] of [
      ['allow', found?.trusted ?? []],
      ['block', found?.blocked ?? []],
    ] as const) {
      for (const hit of all) hits.push({ list: hit.list, kind, label: hit.label, own: false, says: hit.text })
    }
  } else {
    for (const { list, kind, entries } of PUBLIC_LISTS) {
      if (entries[key]) hits.push({ list, kind, label: entries[key], own: false })
    }
  }
  for (const list of OWN_LISTS) {
    if (current.own[list.id]?.includes(key)) hits.push({ list: list.name, kind: list.kind, label: '', own: true })
  }
  return {
    you: key === (world?.you ?? YOU).toLowerCase(),
    book: current.book[key] ?? null,
    trusted: hits.filter((hit) => hit.kind === 'allow'),
    blocked: hits.filter((hit) => hit.kind === 'block'),
  }
}

/** an address that the user knows, for the look-alike check */
export type Reference = { address: string; name: string; you: boolean }

/** how an address that is not known looks like one that the user knows */
export type LookAlike = Reference & {
  /** 'typo': a few characters differ. 'lookalike': the start and the end are the same. */
  kind: 'typo' | 'lookalike'
  /** the same characters at the start and at the end, without `0x` */
  start: number
  end: number
  /** the characters that differ, of 40 */
  differs: number
}

const MIN_SIDE = 2
const MIN_BOTH_SIDES = 7
const MAX_TYPO = 3

/** the same characters at the start and at the end of two addresses, and the count that differs */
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

/**
 * The address of `known` that `address` looks like. The rule is the one of the Ambire wallet: at
 * least 2 same characters at the start, at least 2 at the end, and at least 7 in total. A typo is
 * an address with at most 3 other characters. Null: it looks like none, or it is one of them.
 */
export function lookAlikeOf(address: string, known: Reference[]): LookAlike | null {
  let best: LookAlike | null = null
  for (const reference of known) {
    const { start, end, differs } = sameEnds(address, reference.address)
    if (differs === 0) return null
    const typo = differs <= MAX_TYPO
    if (!typo && !(start >= MIN_SIDE && end >= MIN_SIDE && start + end >= MIN_BOTH_SIDES)) continue
    const match: LookAlike = { ...reference, kind: typo ? 'typo' : 'lookalike', start, end, differs }
    // the nearest one: the fewest other characters, then the most same characters at the two ends
    if (!best || differs < best.differs || (differs === best.differs && start + end > best.start + best.end)) {
      best = match
    }
  }
  return best
}

/** the look-alike check of the mock: only for an address that is not known, against the book and the own account */
export function lookAlikeIn(current: State, address: string, world: World | null = null): LookAlike | null {
  const { you, book, trusted, blocked } = knownAs(current, address, world)
  if (you || book || trusted.length > 0 || blocked.length > 0) return null
  const known: Reference[] = [
    { address: world?.you ?? YOU, name: '', you: true },
    ...Object.entries(current.book).map(([key, entry]) => ({
      address: DISPLAY[key] ?? key,
      name: entry.name,
      you: false,
    })),
  ]
  return lookAlikeOf(address, known)
}

/** whose address it looks like, in words */
export const referenceText = (alike: Reference) =>
  alike.you ? 'your account' : alike.name ? `“${alike.name}”` : 'an address of your Address Book'

/** a label of a list that works as a name. A list of the user has no label, and "token" names nothing. */
const isName = (label: string) => label !== '' && label.toLowerCase() !== 'token'

/** the first trusted list that gives a name to the address. Null: no list names it. */
export const namingHit = (trusted: ListHit[]): ListHit | null => trusted.find((hit) => isName(hit.label)) ?? null

/** the name that a trusted list gives to the address. Null: no list names it. */
export const listName = (trusted: ListHit[]): string | null => namingHit(trusted)?.label ?? null

/** whose claim the name of a list is, for a hover */
export const listNameTitle = (hit: ListHit) =>
  `The name that the list “${hit.list}” gives to this address. Onay did not check it on this machine.`

/** what a list says about the address, in words. Empty: the list only holds it. */
export const hitText = (hit: ListHit): string =>
  hit.says !== undefined
    ? hit.says
    : hit.label === ''
      ? ''
      : !isName(hit.label)
        ? `has it as a ${hit.label}`
        : hit.kind === 'block'
          ? `reports it as “${hit.label}”`
          : `names it “${hit.label}”`

export const useBookState = () => useSyncExternalStore(subscribe, () => state)
export const useKnown = (address: string) => knownAs(useBookState(), address, useWorld())
/** what the two addresses share, in one line */
export const alikeLine = (alike: LookAlike) =>
  alike.kind === 'typo'
    ? `${40 - alike.differs} of 40 characters are the same.`
    : `Same first ${alike.start} and last ${alike.end} characters.`

/** the title of each warning about a look-alike */
export const POISON_TITLE = 'Potential address poisoning'

/** whose address it looks like, as one sentence. `what` names the address: "This address", "The receiver". */
export const alikeText = (alike: LookAlike, what = 'This address') =>
  `${what} looks like ${alike.you ? 'your account' : `${referenceText(alike)} from your Address Book`}, but it is another address.`

export const useLookAlike = (address: string) => lookAlikeIn(useBookState(), address, useWorld())

/** the rows of the Address Book section of the settings, the newest first */
export const bookRows = (current: State) =>
  Object.entries(current.book)
    .map(([address, entry]) => ({ address: DISPLAY[address] ?? address, ...entry }))
    .reverse()

/** the checksum form of the addresses of the mock */
const DISPLAY: Record<string, string> = Object.fromEntries(
  [
    VITALIK,
    USDC,
    NICK,
    ROUTER,
    DAI,
    PERMIT2,
    LOOKALIKE,
    SANCTIONED,
    OLD_FRIEND,
    STRANGER,
    TYPO,
    YOUR_TWIN,
    STRANGER_TWIN,
    FAKE_USDC,
    OTHER,
  ].map((address) => [address.toLowerCase(), address]),
)

export const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`
