// The address book: the form lines, the saved copy, the hits, and the
// store with a fake storage.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  BOOK_KEY,
  BOOK_NAME,
  bookHits,
  bookLine,
  bookLines,
  bookName,
  bookText,
  createBookStore,
  freshEntries,
  MAX_BOOK,
  MAX_NAME,
  newEntry,
  parseBook,
  withEntries,
} from '../src/context/book.ts'
import type { Storage } from '../src/context/lists.ts'

const LEDGER = '0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE'
const DENIZ = '0x8a1D2c9E4b7F60a3C5d8E1f2B3a4C5D6e7F8091A'
const lower = (address: string) => address.toLowerCase()

test('newEntry: an address in lower case, and a clean name', () => {
  assert.deepEqual(newEntry(` ${LEDGER} `, '  My\tLedger\n '), { address: lower(LEDGER), name: 'My Ledger' })
  assert.equal(newEntry('0x1234', 'short'), null)
  assert.equal(newEntry('vitalik.eth', 'a name'), null)
  assert.equal(newEntry(LEDGER, 'x'.repeat(200))?.name.length, MAX_NAME)
})

test('bookLine and bookLines: an address, then its name', () => {
  assert.deepEqual(bookLine(`${LEDGER} My Ledger`), { address: lower(LEDGER), name: 'My Ledger' })
  assert.deepEqual(bookLine(`${LEDGER},Deniz`), { address: lower(LEDGER), name: 'Deniz' })
  assert.deepEqual(bookLine(LEDGER), { address: lower(LEDGER), name: '' })
  assert.equal(bookLine(`My Ledger ${LEDGER}`), null)
  const { entries, bad } = bookLines(
    `${LEDGER} My Ledger\n\n  ${DENIZ}\tDeniz\nnot an address\n${lower(LEDGER)} again\n`,
  )
  assert.deepEqual(entries, [
    { address: lower(LEDGER), name: 'My Ledger' },
    { address: lower(DENIZ), name: 'Deniz' },
  ])
  assert.equal(bad, 1)
})

test('withEntries: an address in the book keeps its row', () => {
  const book = withEntries([], [{ address: lower(LEDGER) as `0x${string}`, name: 'My Ledger' }], 5)
  const fresh = bookLines(`${LEDGER} Other name\n${DENIZ} Deniz`).entries
  assert.deepEqual(freshEntries(book, fresh), [{ address: lower(DENIZ), name: 'Deniz' }])
  assert.deepEqual(withEntries(book, fresh, 9), [
    { address: lower(LEDGER), name: 'My Ledger', addedAt: 5 },
    { address: lower(DENIZ), name: 'Deniz', addedAt: 9 },
  ])
})

test('parseBook: drops what is not an entry, and an address counts one time', () => {
  const book = parseBook([
    { address: LEDGER, name: 'My Ledger', addedAt: 5 },
    { address: lower(LEDGER), name: 'Twice', addedAt: 6 },
    { address: DENIZ, name: 'Deniz' },
    { address: '0x12', name: 'short' },
    { address: DENIZ.replace('8a', '8b'), name: 7 },
    null,
    'text',
  ])
  assert.deepEqual(book, [
    { address: lower(LEDGER), name: 'My Ledger', addedAt: 5 },
    { address: lower(DENIZ), name: 'Deniz', addedAt: 0 },
  ])
  assert.deepEqual(parseBook({ address: LEDGER }), [])
  const many = Array.from({ length: MAX_BOOK + 10 }, (_, index) => ({
    address: `0x${index.toString(16).padStart(40, '0')}`,
    name: '',
    addedAt: 1,
  }))
  assert.equal(parseBook(many).length, MAX_BOOK)
})

test('bookHits: the book is an allow list for each chain, with the name as the label', () => {
  const book = parseBook([{ address: LEDGER, name: 'My Ledger', addedAt: 5 }])
  assert.deepEqual(bookHits(book, LEDGER.toUpperCase().replace('0X', '0x')), [
    { list: BOOK_NAME, kind: 'allow', label: 'My Ledger', link: null },
  ])
  assert.deepEqual(bookHits(book, DENIZ), [])
  assert.equal(bookName(book, DENIZ), null)
  assert.equal(bookText('My Ledger'), 'in your Address Book as “My Ledger”')
  assert.equal(bookText(''), 'in your Address Book')
})

test('the store: adds, removes, saves, and works with a storage that throws', () => {
  const saved = new Map<string, string>()
  const storage: Storage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
  }
  const store = createBookStore({ storage: () => storage, now: () => 7 })
  let changes = 0
  store.subscribe(() => (changes += 1))
  store.add(bookLines(`${LEDGER} My Ledger\n${DENIZ} Deniz`).entries)
  store.add(bookLines(`${LEDGER} Again`).entries)
  assert.equal(changes, 1)
  store.remove(DENIZ)
  store.remove(DENIZ)
  assert.equal(changes, 2)
  assert.deepEqual(JSON.parse(saved.get(BOOK_KEY) ?? ''), [{ address: lower(LEDGER), name: 'My Ledger', addedAt: 7 }])
  const reloaded = createBookStore({ storage: () => storage, now: () => 8 })
  assert.equal(reloaded.getSnapshot().length, 1)
  const throwing: Storage = {
    getItem() {
      throw new Error('no storage')
    },
    setItem() {
      throw new Error('no storage')
    },
  }
  const loose = createBookStore({ storage: () => throwing, now: () => 1 })
  loose.add(bookLines(LEDGER).entries)
  assert.equal(loose.getSnapshot().length, 1)
})
