// The address book: the addresses that the user named. It stays on this
// machine. An address counts on each chain. A review says so when the
// request names one of them. The storage comes in as a parameter, so a
// test gives a fake.

import type { Hex } from '../messages.ts'
import type { Hit, Storage } from './lists.ts'

export type BookEntry = {
  // In lower case.
  address: Hex
  // Empty: the user gave no name.
  name: string
  // When the user added it, in milliseconds since 1970.
  addedAt: number
}

// An address and its name, before it is in the book.
export type NewEntry = Pick<BookEntry, 'address' | 'name'>

export const BOOK_NAME = 'Your Address Book'
export const BOOK_KEY = 'onay.book'
export const MAX_BOOK = 2000
export const MAX_NAME = 60

const isAddress = (value: unknown): value is string => typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value)

// A name on one line, with no control character.
const cleanName = (value: string) =>
  [...value]
    .map((character) => (character < ' ' || character === '\u007f' ? ' ' : character))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME)

export function newEntry(address: string, name: string): NewEntry | null {
  const value = address.trim()
  return isAddress(value) ? { address: value.toLowerCase() as Hex, name: cleanName(name) } : null
}

// One line of the form for many addresses: the address, then its name.
export function bookLine(line: string): NewEntry | null {
  const [address, ...name] = line.trim().split(/[\s,;]+/)
  return newEntry(address, name.join(' '))
}

// The lines of the form: the addresses that it understood, each one
// time, and the number of lines that it did not understand.
export function bookLines(text: string): { entries: NewEntry[]; bad: number } {
  const entries: NewEntry[] = []
  let bad = 0
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    const entry = bookLine(line)
    if (!entry) bad += 1
    else if (!entries.some((other) => other.address === entry.address)) entries.push(entry)
  }
  return { entries, bad }
}

// The entries that are not in the book yet.
export const freshEntries = (book: BookEntry[], entries: NewEntry[]): NewEntry[] =>
  entries.filter((entry) => !book.some((other) => other.address === entry.address))

// The book with the new entries at its end. An address that the book has
// already keeps its row.
export function withEntries(book: BookEntry[], entries: NewEntry[], now: number): BookEntry[] {
  const fresh = freshEntries(book, entries).map((entry) => ({ ...entry, addedAt: now }))
  return [...book, ...fresh].slice(0, MAX_BOOK)
}

// The saved book. A bad entry is dropped, and an address counts one time.
export function parseBook(value: unknown): BookEntry[] {
  const book: BookEntry[] = []
  for (const item of Array.isArray(value) ? value.slice(0, MAX_BOOK) : []) {
    const record = item as Partial<Record<keyof BookEntry, unknown>> | null
    if (!isAddress(record?.address) || typeof record.name !== 'string') continue
    const address = record.address.toLowerCase() as Hex
    if (book.some((other) => other.address === address)) continue
    const addedAt = typeof record.addedAt === 'number' && Number.isFinite(record.addedAt) ? record.addedAt : 0
    book.push({ address, name: cleanName(record.name), addedAt })
  }
  return book
}

// The name of the address in the book. Null: the book does not have it.
export function bookName(book: BookEntry[], address: string): string | null {
  const key = address.toLowerCase()
  return book.find((entry) => entry.address === key)?.name ?? null
}

// The book as a list that knows the address.
export function bookHits(book: BookEntry[], address: string): Hit[] {
  const name = bookName(book, address)
  return name === null ? [] : [{ list: BOOK_NAME, kind: 'allow', label: name, link: null }]
}

// How the page writes an address of the book.
export const bookText = (name: string) => (name === '' ? 'in your Address Book' : `in your Address Book as “${name}”`)

export type BookStore = {
  subscribe(listener: () => void): () => void
  getSnapshot(): BookEntry[]
  add(entries: NewEntry[]): void
  remove(address: string): void
}

export function createBookStore(io: { storage(): Storage; now(): number }): BookStore {
  const listeners = new Set<() => void>()
  let book: BookEntry[] | null = null
  const read = () => {
    if (book === null) {
      try {
        book = parseBook(JSON.parse(io.storage().getItem(BOOK_KEY) ?? '[]'))
      } catch {
        book = []
      }
    }
    return book
  }
  const save = (next: BookEntry[]) => {
    book = next
    try {
      io.storage().setItem(BOOK_KEY, JSON.stringify(next))
    } catch {
      // The book stays in memory for this run of the app.
    }
    for (const listener of listeners) listener()
  }
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: read,
    add(entries) {
      const next = withEntries(read(), entries, io.now())
      if (next.length !== read().length) save(next)
    },
    remove(address) {
      const key = address.toLowerCase()
      if (read().some((entry) => entry.address === key)) save(read().filter((entry) => entry.address !== key))
    },
  }
}

export const bookStore = createBookStore({ storage: () => localStorage, now: () => Date.now() })
