// What the app knows about an address: the book and the lists, the name
// of a list, and the look-alike check.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  alikeLine,
  alikeText,
  hitText,
  listNameTitle,
  nameIn,
  namingHit,
  isUnknown,
  knownAs,
  listName,
  lookAlikeIn,
  lookAlikeOf,
  partsOf,
  poisoned,
  referencesOf,
  sameEnds,
  type Reference,
  type Sources,
} from '../src/address/known.ts'
import type { ListEntry } from '../src/clear-signing/tokenLists.ts'
import { parseBook } from '../src/context/book.ts'
import { newOwnState, newState, type Hit, type ListState } from '../src/context/lists.ts'

const YOU = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
const NICK = '0xb8c2C29ee19D8307cb7255e1Cd9CbDE883A267d5'
// The same first 4 and last 6 characters as the address of Nick.
const LOOKALIKE = '0xb8c2A14F0c3E7d92B6a5D1f48E0C7b39F5a267d5'
// The address of Nick with two other characters.
const TYPO = '0xb8c2C29ee19D8307cb7265e1Cd8CbDE883A267d5'
// The same first and last four characters as the account that signs.
const YOUR_TWIN = '0xd8dA91E3c07F5b2A4D68e0C3917Bf5a2E64c6045'
const ROUTER = '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D'
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
const DRAINER = '0x4F2c9B1e7A6d3085C1bE94d7F03a6E5b8D21c9A7'
const STRANGER = '0x61C3b7E94a0D2f58B6e1A93c7D40F8e2B5a9D306'
const lower = (address: string) => address.toLowerCase() as `0x${string}`

const state = (id: ListState['id'], entries: ListState['entries']): ListState => ({ ...newState(id), entries })
const tokens: ListEntry = {
  url: 'https://tokens.example',
  list: {
    name: 'Example token list',
    version: { major: 1, minor: 0, patch: 0 },
    timestamp: '',
    tokens: [{ chainId: 1, address: lower(USDC), name: 'USD Coin', symbol: 'USDC', decimals: 6 }],
  },
  held: null,
  fetchedAt: 0,
  error: null,
}
const sources: Sources = {
  book: parseBook([
    { address: NICK, name: 'Nick', notes: 'Checked on a call.', addedAt: 5 },
    { address: DRAINER, name: '', addedAt: 6 },
  ]),
  lists: [
    state('uniswap', [{ chainId: 1, address: lower(ROUTER), label: 'UniswapV2Router02' }]),
    state('scamsniffer', [{ chainId: null, address: lower(DRAINER), label: 'scam address' }]),
    {
      ...newOwnState({ url: 'https://lists.example/mine.json', kind: 'allow' }),
      entries: [{ chainId: null, address: lower(ROUTER), label: 'address' }],
    },
  ],
  tokenLists: [tokens],
}

test('knownAs: the account that signs, the book, the trusted lists and the block lists', () => {
  const you = knownAs(sources, 1, YOU, YOU.toLowerCase())
  assert.deepEqual([you.you, you.book, you.trusted, you.blocked], [true, null, [], []])
  assert.equal(isUnknown(you), false)

  const nick = knownAs(sources, 1, YOU, NICK.toLowerCase())
  assert.deepEqual([nick.you, nick.book?.name, nick.book?.notes], [false, 'Nick', 'Checked on a call.'])

  const router = knownAs(sources, 1, YOU, ROUTER)
  assert.deepEqual(
    router.trusted.map((hit) => [hit.list, hit.label]),
    [
      ['Uniswap deployments', 'UniswapV2Router02'],
      ['lists.example/mine.json', 'address'],
    ],
  )
  assert.deepEqual(
    knownAs(sources, 1, YOU, USDC).trusted.map((hit) => [hit.list, hit.label]),
    [['Example token list', 'token']],
  )
  // The book and a block list can both know an address.
  const drainer = knownAs(sources, 1, YOU, DRAINER)
  assert.deepEqual([drainer.book?.name, drainer.blocked.map((hit) => hit.list)], ['', ['ScamSniffer']])

  assert.equal(isUnknown(knownAs(sources, 1, YOU, STRANGER)), true)
  // A list is for a chain. With no chain, only the book counts.
  assert.equal(isUnknown(knownAs(sources, 10, YOU, ROUTER)), false)
  assert.equal(knownAs(sources, 10, YOU, ROUTER).trusted.length, 1)
  assert.equal(isUnknown(knownAs(sources, null, null, ROUTER)), true)
  assert.equal(knownAs(sources, null, null, NICK).book?.name, 'Nick')
  assert.equal(knownAs(sources, null, null, YOU).you, false)
  assert.equal(isUnknown(knownAs(sources, 1, YOU, 'not an address')), true)
})

test('listName, hitText: a list of deployments and a token list name an address', () => {
  const router = knownAs(sources, 1, YOU, ROUTER).trusted
  assert.equal(listName(router), 'UniswapV2Router02')
  assert.deepEqual(router.map(hitText), ['names it “UniswapV2Router02”', 'has it'])
  const usdc = knownAs(sources, 1, YOU, USDC).trusted
  assert.equal(listName(usdc), 'USD Coin (USDC)')
  assert.deepEqual(usdc.map(hitText), ['names it “USD Coin (USDC)”'])
  assert.equal(namingHit(usdc)?.list, 'Example token list')
  assert.equal(
    listNameTitle(usdc[0]),
    'The name that the list “Example token list” gives to this address. Onay did not check it on this machine.',
  )
  // A list with no name for the address, and a block list, name nothing.
  const token: Hit = { list: 'A list', kind: 'allow', label: 'token', link: null }
  assert.equal(nameIn(token), null)
  assert.equal(hitText(token), 'has it as a token')
  assert.equal(listName([token]), null)
  assert.equal(nameIn({ ...token, kind: 'block', name: 'USD Coin (USDC)' }), null)
  // The first list that names the address gives the name.
  assert.equal(
    listName([token, { ...token, name: 'Tether USD (USDT)' }, { ...token, name: 'USDT' }]),
    'Tether USD (USDT)',
  )
  assert.deepEqual(knownAs(sources, 1, YOU, DRAINER).blocked.map(hitText), ['reports it: scam address'])
  assert.equal(hitText({ list: 'A list', kind: 'block', label: '', link: null }), 'has it')
})

test('sameEnds: the same characters at the two ends, and the count that differs', () => {
  assert.deepEqual(sameEnds(NICK, NICK.toLowerCase()), { start: 40, end: 0, differs: 0 })
  const alike = sameEnds(LOOKALIKE, NICK)
  assert.deepEqual([alike.start, alike.end], [4, 6])
  assert.deepEqual(sameEnds(TYPO, NICK), { start: 20, end: 13, differs: 2 })
})

test('lookAlikeOf: the rule of Ambire, a typo, and the nearest address', () => {
  const known: Reference[] = [
    { address: YOU, name: '', you: true },
    { address: NICK, name: 'Nick', you: false },
  ]
  const alike = lookAlikeOf(LOOKALIKE, known)
  assert.deepEqual(
    [alike?.kind, alike?.name, alike?.address, alike?.start, alike?.end],
    ['lookalike', 'Nick', NICK, 4, 6],
  )
  assert.deepEqual([lookAlikeOf(TYPO, known)?.kind, lookAlikeOf(TYPO, known)?.differs], ['typo', 2])
  assert.equal(lookAlikeOf(YOUR_TWIN, known)?.you, true)
  // The address itself, an address that looks like none, and a value that is no address.
  assert.equal(lookAlikeOf(NICK.toLowerCase(), known), null)
  assert.equal(lookAlikeOf(STRANGER, known), null)
  assert.equal(lookAlikeOf('0x1234', known), null)
  assert.equal(lookAlikeOf(LOOKALIKE, [{ address: 'not an address', name: '', you: false }]), null)

  // 2 and 5: enough. 1 and 6, and 3 and 3: not enough.
  const base = `0x${'a'.repeat(40)}`
  const ends = (start: number, end: number) => `0x${'a'.repeat(start)}${'b'.repeat(40 - start - end)}${'a'.repeat(end)}`
  const one: Reference[] = [{ address: base, name: 'Base', you: false }]
  assert.equal(lookAlikeOf(ends(2, 5), one)?.kind, 'lookalike')
  assert.equal(lookAlikeOf(ends(1, 6), one), null)
  assert.equal(lookAlikeOf(ends(3, 3), one), null)
  // 3 other characters are a typo. 4 are not, and the ends are too short.
  assert.equal(lookAlikeOf(ends(20, 17), one)?.kind, 'typo')
  assert.equal(lookAlikeOf(`0xa${'b'.repeat(4)}${'a'.repeat(35)}`, one), null)

  // The nearest reference wins: the fewest other characters.
  const two: Reference[] = [
    { address: ends(4, 4), name: 'Far', you: false },
    { address: base, name: 'Near', you: false },
  ]
  assert.equal(lookAlikeOf(ends(20, 18), two)?.name, 'Near')
})

test('lookAlikeIn, poisoned: only an address that nobody knows is checked', () => {
  assert.equal(lookAlikeIn(sources, 1, YOU, LOOKALIKE)?.name, 'Nick')
  assert.equal(lookAlikeIn(sources, 1, YOU, YOUR_TWIN)?.you, true)
  assert.equal(lookAlikeIn(sources, 1, null, YOUR_TWIN), null)
  assert.equal(lookAlikeIn(sources, 1, YOU, NICK), null)
  assert.equal(lookAlikeIn(sources, 1, YOU, STRANGER), null)
  // A look-alike that a list knows gets the mark of the list.
  const listed: Sources = {
    ...sources,
    lists: [state('scamsniffer', [{ chainId: null, address: lower(LOOKALIKE), label: 'scam address' }])],
  }
  assert.equal(lookAlikeIn(listed, 1, YOU, LOOKALIKE), null)
  assert.deepEqual(
    referencesOf(sources.book, YOU).map((reference) => [reference.name, reference.you]),
    [
      ['', true],
      ['Nick', false],
      ['', false],
    ],
  )

  const found = poisoned(sources, 1, YOU, [STRANGER, LOOKALIKE, NICK, LOOKALIKE.toLowerCase(), TYPO])
  assert.deepEqual(
    found.map((item) => [item.address, item.alike.kind]),
    [
      [LOOKALIKE, 'lookalike'],
      [TYPO, 'typo'],
    ],
  )
})

test('alikeText, alikeLine, partsOf: the words and the parts of the two addresses', () => {
  const alike = lookAlikeIn(sources, 1, YOU, LOOKALIKE)!
  assert.equal(alikeText(alike), 'This address looks like “Nick” from your Address Book, but it is another address.')
  assert.equal(alikeLine(alike), 'Same first 4 and last 6 characters.')
  assert.equal(
    alikeText(lookAlikeIn(sources, 1, YOU, YOUR_TWIN)!, 'The receiver'),
    'The receiver looks like your account, but it is another address.',
  )
  assert.equal(
    alikeText({ address: DRAINER, name: '', you: false }),
    'This address looks like an address of your Address Book, but it is another address.',
  )
  assert.deepEqual(partsOf(LOOKALIKE, NICK, alike), [
    { text: 'b8c2', same: true },
    { text: 'a14f0c3e7d92b6a5d1f48e0c7b39f5', same: false },
    { text: 'a267d5', same: true },
  ])
  const typo = lookAlikeIn(sources, 1, YOU, TYPO)!
  assert.equal(alikeLine(typo), '38 of 40 characters are the same.')
  assert.deepEqual(
    partsOf(TYPO, NICK, typo).map((part) => [part.text.length, part.same]),
    [
      [20, true],
      [1, false],
      [5, true],
      [1, false],
      [13, true],
    ],
  )
})
