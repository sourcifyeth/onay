// The address book: the form lines, the saved copy, the hits, and the
// store with a fake storage.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  BOOK_KEY,
  BOOK_NAME,
  bookEntry,
  bookHits,
  bookLine,
  bookLines,
  bookName,
  createBookStore,
  freshEntries,
  MAX_BOOK,
  MAX_NAME,
  MAX_NOTES,
  newEntry,
  parseBook,
  withEntries,
  withSaved,
} from '../src/context/book.ts'
import type { Storage } from '../src/context/lists.ts'

const LEDGER = '0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE'
const DENIZ = '0x8a1D2c9E4b7F60a3C5d8E1f2B3a4C5D6e7F8091A'
const lower = (address: string) => address.toLowerCase()

test('newEntry: an address in lower case, and a clean name', () => {
  assert.deepEqual(newEntry(` ${LEDGER} `, '  My\tLedger\n '), {
    address: lower(LEDGER),
    name: 'My Ledger',
    notes: '',
  })
  assert.deepEqual(newEntry(LEDGER, 'Deniz', '  Met at Devcon.\n\tCold wallet. \u0007 '), {
    address: lower(LEDGER),
    name: 'Deniz',
    notes: 'Met at Devcon.\n Cold wallet.',
  })
  assert.equal(newEntry(LEDGER, '', 'x'.repeat(MAX_NOTES + 5))?.notes.length, MAX_NOTES)
  assert.equal(newEntry('0x1234', 'short'), null)
  assert.equal(newEntry('vitalik.eth', 'a name'), null)
  assert.equal(newEntry(LEDGER, 'x'.repeat(200))?.name.length, MAX_NAME)
})

test('bookLine and bookLines: an address, then its name', () => {
  assert.deepEqual(bookLine(`${LEDGER} My Ledger`), { address: lower(LEDGER), name: 'My Ledger', notes: '' })
  assert.deepEqual(bookLine(`${LEDGER},Deniz`), { address: lower(LEDGER), name: 'Deniz', notes: '' })
  assert.deepEqual(bookLine(LEDGER), { address: lower(LEDGER), name: '', notes: '' })
  assert.equal(bookLine(`My Ledger ${LEDGER}`), null)
  const { entries, bad } = bookLines(
    `${LEDGER} My Ledger\n\n  ${DENIZ}\tDeniz\nnot an address\n${lower(LEDGER)} again\n`,
  )
  assert.deepEqual(entries, [
    { address: lower(LEDGER), name: 'My Ledger', notes: '' },
    { address: lower(DENIZ), name: 'Deniz', notes: '' },
  ])
  assert.equal(bad, 1)
})

test('withEntries: an address in the book keeps its row', () => {
  const book = withEntries([], [{ address: lower(LEDGER) as `0x${string}`, name: 'My Ledger', notes: '' }], 5)
  const fresh = bookLines(`${LEDGER} Other name\n${DENIZ} Deniz`).entries
  assert.deepEqual(freshEntries(book, fresh), [{ address: lower(DENIZ), name: 'Deniz', notes: '' }])
  assert.deepEqual(withEntries(book, fresh, 9), [
    { address: lower(LEDGER), name: 'My Ledger', notes: '', addedAt: 5 },
    { address: lower(DENIZ), name: 'Deniz', notes: '', addedAt: 9 },
  ])
})

test('withSaved: a new address goes to the end, and a known address gets the new name and notes', () => {
  const book = parseBook([
    { address: LEDGER, name: 'My Ledger', addedAt: 5 },
    { address: DENIZ, name: 'Deniz', notes: 'Old notes', addedAt: 6 },
  ])
  const changed = withSaved(book, newEntry(LEDGER, 'Cold wallet', 'In the safe.')!, 9)
  assert.deepEqual(changed[0], { address: lower(LEDGER), name: 'Cold wallet', notes: 'In the safe.', addedAt: 5 })
  assert.equal(changed[1], book[1])
  const other = '0x' + '12'.repeat(20)
  assert.deepEqual(withSaved(book, newEntry(other, 'New', '')!, 9)[2], {
    address: other,
    name: 'New',
    notes: '',
    addedAt: 9,
  })
  assert.deepEqual(bookEntry(changed, LEDGER.toUpperCase().replace('0X', '0x'))?.notes, 'In the safe.')
  assert.equal(bookEntry(changed, other), null)
})

test('parseBook: drops what is not an entry, and an address counts one time', () => {
  const book = parseBook([
    { address: LEDGER, name: 'My Ledger', addedAt: 5 },
    { address: lower(LEDGER), name: 'Twice', addedAt: 6 },
    { address: DENIZ, name: 'Deniz', notes: ' Met at Devcon. ' },
    { address: '0x12', name: 'short' },
    { address: DENIZ.replace('8a', '8b'), name: 7 },
    null,
    'text',
  ])
  assert.deepEqual(book, [
    { address: lower(LEDGER), name: 'My Ledger', notes: '', addedAt: 5 },
    { address: lower(DENIZ), name: 'Deniz', notes: 'Met at Devcon.', addedAt: 0 },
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
  assert.deepEqual(JSON.parse(saved.get(BOOK_KEY) ?? ''), [
    { address: lower(LEDGER), name: 'My Ledger', notes: '', addedAt: 7 },
  ])
  store.save(newEntry(LEDGER, 'Cold wallet', 'In the safe.')!)
  store.save(newEntry(DENIZ, 'Deniz')!)
  assert.equal(changes, 4)
  assert.deepEqual(
    store.getSnapshot().map((entry) => [entry.name, entry.notes]),
    [
      ['Cold wallet', 'In the safe.'],
      ['Deniz', ''],
    ],
  )
  store.remove(DENIZ)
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
