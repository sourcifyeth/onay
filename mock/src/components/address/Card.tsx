// The card of an address: what the book and the lists say about it, and the form that saves it in
// the address book. The hover of an address shows this card. The card names the source of each
// fact and has no longer text. Only an address that no list knows gets the offer to save it. An
// address that looks like one of the user gets a warning, and the small link "Add it anyway" in
// place of the open form.
import { useState, type ReactNode } from 'react'
import { copyText } from '../review/parts'
import { Compare } from './Compare'
import { BlockedBadge, BookBadge, LookAlikeBadge, TrustedBadge, UnknownBadge } from './badges'
import {
  MAX_NAME,
  MAX_NOTES,
  POISON_TITLE,
  OWN_LISTS,
  addToList,
  hitText,
  alikeLine,
  alikeText,
  knownAs,
  selfName,
  useWorld,
  lookAlikeIn,
  removeEntry,
  removeFromList,
  saveEntry,
  useBookState,
  type BookEntry,
  type ListHit,
} from './book'

const QUIET =
  'cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-cerulean-blue-600 ring-1 ring-gray-200 hover:bg-gray-50'
const PRIMARY =
  'cursor-pointer rounded-md bg-cerulean-blue-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-cerulean-blue-600 disabled:cursor-default disabled:opacity-40'
const LINK = 'cursor-pointer font-medium text-cerulean-blue-600 hover:underline'
const FIELD =
  'block w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-cerulean-blue-400'

function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      className={`shrink-0 ${QUIET}`}
      onClick={async () => {
        await copyText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

/** the head line of a part of the card: a badge and what the app knows */
function Head({ badge, tone = 'text-gray-900', children }: { badge?: ReactNode; tone?: string; children: ReactNode }) {
  return (
    <p className={`flex items-center gap-1.5 text-sm font-semibold ${tone}`}>
      {badge}
      {children}
    </p>
  )
}

/** what one list says. The name of the list is the mark of whose claim it is. */
function ListLine({ hit, onRemove }: { hit: ListHit; onRemove?: () => void }) {
  const says = hitText(hit)
  return (
    <li className="py-0.5 text-[13px] leading-snug text-gray-700">
      <span className="font-medium text-gray-900">{hit.list}</span>
      {says && ` ${says}`}
      {hit.own && (
        <>
          {' · '}
          <button className="cursor-pointer text-xs text-cerulean-blue-600 hover:underline" onClick={onRemove}>
            remove
          </button>
        </>
      )}
    </li>
  )
}

function Form({
  entry,
  you,
  onSave,
  onCancel,
}: {
  entry: BookEntry | null
  you: boolean
  onSave: (name: string, notes: string) => void
  onCancel?: () => void
}) {
  const [name, setName] = useState(entry?.name ?? '')
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const empty = name.trim() === '' && notes.trim() === ''
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!empty) onSave(name, notes)
      }}
    >
      <label className="block">
        <span className="block pb-1 text-xs font-medium text-gray-600">Name</span>
        <input
          value={name}
          maxLength={MAX_NAME}
          onChange={(event) => setName(event.target.value)}
          placeholder={you ? 'Main wallet' : 'Whose address is it?'}
          className={FIELD}
        />
      </label>
      <label className="block">
        <span className="flex items-baseline justify-between pb-1 text-xs font-medium text-gray-600">
          Notes
          <span className={`font-normal ${notes.length >= MAX_NOTES ? 'text-light-coral-800' : 'text-gray-400'}`}>
            {notes.length} / {MAX_NOTES}
          </span>
        </span>
        <textarea
          value={notes}
          rows={2}
          maxLength={MAX_NOTES}
          onChange={(event) => setNotes(event.target.value)}
          className={`${FIELD} resize-y leading-snug`}
        />
      </label>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={empty} className={PRIMARY}>
          {entry ? 'Save' : 'Add to Address Book'}
        </button>
        {onCancel && (
          <button type="button" className={QUIET} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

export function AddressCard({
  address,
  lists = false,
  code,
  codeNote,
  onDone,
}: {
  address: string
  /** the name of the contract in its source code, and whose claim it is */
  code?: string | null
  codeNote?: string
  /** the card of an address that is not known also offers the lists of the user */
  lists?: boolean
  /** the card changed the book: the form is gone, so the focus is gone too */
  onDone?: () => void
}) {
  const state = useBookState()
  const world = useWorld()
  const { you, book, trusted, blocked } = knownAs(state, address, world)
  const unknown = !you && !book && trusted.length === 0 && blocked.length === 0
  const alike = lookAlikeIn(state, address, world)
  // Null: the user did not open or close the form. An unknown address then shows it at once,
  // but not an address that looks like one of the user.
  const [asked, setAsked] = useState<boolean | null>(null)
  const form = asked ?? (unknown && !alike)
  const done = () => {
    setAsked(false)
    onDone?.()
  }
  const ownId = (name: string) => OWN_LISTS.find((list) => list.name === name)!.id

  return (
    <div className="flex flex-col gap-2.5 text-left font-sans text-sm leading-relaxed font-normal whitespace-normal text-gray-600">
      {blocked.length > 0 && (
        <div className="rounded-lg bg-light-coral-100/50 px-3 py-2 ring-1 ring-light-coral-300">
          <Head badge={<BlockedBadge />} tone="text-light-coral-800">
            On {blocked.length === 1 ? 'a block list' : `${blocked.length} block lists`}
          </Head>
          <ul className="pt-1">
            {blocked.map((hit) => (
              <ListLine key={hit.list} hit={hit} onRemove={() => removeFromList(ownId(hit.list), address)} />
            ))}
          </ul>
        </div>
      )}

      {alike && (
        <div className="flex flex-col gap-2 rounded-lg bg-light-coral-100/50 px-2.5 py-2.5 ring-1 ring-light-coral-300">
          <Head badge={<LookAlikeBadge />} tone="text-light-coral-800">
            {POISON_TITLE}
          </Head>
          <p className="text-[13px] leading-snug break-words text-gray-800">{alikeText(alike)}</p>
          <Compare address={address} alike={alike} action={<Copy text={address} />} size="text-[10px]" />
          <p className="text-xs leading-snug text-gray-600">{alikeLine(alike)}</p>
          {!form && (
            <p className="text-xs">
              <button className={LINK} onClick={() => setAsked(true)}>
                Add it anyway
              </button>
            </p>
          )}
        </div>
      )}

      {you && <Head>Your account</Head>}
      {unknown && !alike && <Head badge={<UnknownBadge />}>Not in your Address Book or your lists</Head>}
      {unknown && selfName(address) && (
        <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[13px] leading-snug text-gray-800 ring-1 ring-amber-300">
          The contract calls itself <b className="font-semibold">“{selfName(address)}”</b>. That is its own claim: any
          contract can give any name.
        </p>
      )}

      {!alike && (
        <div className="flex items-start gap-2">
          <span className="min-w-0 flex-1 rounded-lg bg-gray-50 px-2.5 py-1.5 font-mono text-xs leading-relaxed break-all text-gray-900 ring-1 ring-gray-200">
            {address}
          </span>
          <Copy text={address} />
        </div>
      )}

      {book && !form && (
        <div>
          <Head badge={<BookBadge />}>
            <span className="min-w-0 break-words">{book.name || 'In your Address Book'}</span>
          </Head>
          {book.notes && (
            <p className="pt-1 text-[13px] leading-snug break-words whitespace-pre-wrap text-gray-800">{book.notes}</p>
          )}
          <p className="flex flex-wrap items-baseline gap-x-3 pt-1.5 text-xs text-gray-500">
            <span className="mr-auto">Your Address Book · {book.added}</span>
            <button className={LINK} onClick={() => setAsked(true)}>
              Edit
            </button>
            <button
              className={LINK}
              onClick={() => {
                removeEntry(address)
                done()
              }}
            >
              Remove
            </button>
          </p>
        </div>
      )}

      {trusted.length > 0 && (
        <div>
          <Head badge={<TrustedBadge />}>
            On {trusted.length === 1 ? 'a trusted list' : `${trusted.length} trusted lists`}
          </Head>
          <ul className="pt-1">
            {trusted.map((hit) => (
              <ListLine key={hit.list} hit={hit} onRemove={() => removeFromList(ownId(hit.list), address)} />
            ))}
          </ul>
        </div>
      )}

      {code && (
        <div>
          <p className="text-xs text-gray-500">Name in the source code</p>
          <p className="text-[13px] leading-snug font-medium break-words text-gray-900">{code}</p>
          {codeNote && <p className="pt-0.5 text-xs leading-snug text-gray-500">{codeNote}</p>}
        </div>
      )}

      {form && (
        <div>
          {(book || you) && (
            <p className="flex items-center gap-1.5 pb-2 text-sm font-semibold text-gray-900">
              <BookBadge />
              {book ? 'Edit the entry' : 'Name this account'}
            </p>
          )}
          <Form
            key={address}
            entry={book}
            you={you}
            onSave={(name, notes) => {
              saveEntry(address, name, notes)
              done()
            }}
            onCancel={book || !unknown || alike ? done : undefined}
          />
        </div>
      )}

      {/* An address that a list knows gets no offer. The account of the user can get a name. */}
      {you && !book && !form && (
        <div>
          <button className={PRIMARY} onClick={() => setAsked(true)}>
            Name this account
          </button>
        </div>
      )}

      {lists && unknown && !alike && (
        <div className="border-t border-gray-100 pt-2.5">
          <p className="pb-1.5 text-xs font-medium text-gray-600">Or add it to one of your lists</p>
          <div className="flex flex-wrap gap-1.5">
            {OWN_LISTS.map((list) => (
              <button
                key={list.id}
                className={`flex items-center gap-1.5 ${QUIET}`}
                onClick={() => {
                  addToList(list.id, address)
                  onDone?.()
                }}
              >
                {list.kind === 'allow' ? <TrustedBadge size="h-3 w-3" /> : <BlockedBadge size="h-3 w-3" />}
                {list.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
