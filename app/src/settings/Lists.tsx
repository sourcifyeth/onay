// Two sections of the settings: what the user saved (Address Book), and
// the allow lists and block lists (Lists). The user can add a list of
// their own, as an allow list or as a block list.

import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { bookLines, bookStore, freshEntries, MAX_NOTES, newEntry } from '../context/book.ts'
import {
  addressListStore,
  isListUrl,
  MAX_BYTES,
  MAX_ENTRIES,
  sourceFor,
  type ListKind,
  type ListState,
} from '../context/lists.ts'
import { ExternalLink } from '../ExternalLink.tsx'
import {
  ownSiteSource,
  siteLines,
  SITE_SOURCES,
  withOwnSiteLists,
  type LoadedList,
  type SiteListId,
} from '../review/site.ts'
import { knownSiteStore, siteListSettingsStore, useSiteLists } from '../review/siteStore.ts'
import { checksum, dayText } from '../review/words.ts'
import {
  Badge,
  Card,
  Count,
  DASHED,
  Field,
  Form,
  LABEL,
  LINK,
  Lines,
  PageTitle,
  QUIET,
  Source,
  Text,
} from './parts.tsx'
import { agoText } from './words.ts'

// The lines of a field that hold text, with no line twice.
const linesOf = (text: string) => [
  ...new Set(
    text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  ),
]

// One row of what the user saved.
function Row({
  name,
  value,
  notes,
  mono,
  addedAt,
  onEdit,
  onRemove,
}: {
  name?: string
  value: string
  notes?: string
  mono: boolean
  addedAt: number
  onEdit?: () => void
  onRemove: () => void
}) {
  return (
    <li className="flex items-start justify-between gap-3 py-2 first:pt-0">
      <span className="min-w-0 flex-1">
        {name && <span className="block text-sm font-medium text-gray-900">{name}</span>}
        <span
          className={`block break-all ${mono ? 'font-mono text-xs text-gray-500' : 'text-sm font-medium text-gray-900'}`}
        >
          {value}
        </span>
        {notes && <span className="block pt-0.5 text-xs break-words whitespace-pre-wrap text-gray-700">{notes}</span>}
        {addedAt > 0 && <span className="block text-xs text-gray-400">added {dayText(addedAt)}</span>}
      </span>
      {onEdit && (
        <button className={`shrink-0 ${QUIET}`} onClick={onEdit}>
          edit
        </button>
      )}
      <button className={`shrink-0 ${QUIET}`} onClick={onRemove}>
        remove
      </button>
    </li>
  )
}

function Addresses() {
  const book = useSyncExternalStore(bookStore.subscribe, bookStore.getSnapshot)
  const [adding, setAdding] = useState<false | 'one' | 'many'>(false)
  const [address, setAddress] = useState('')
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [text, setText] = useState('')
  // The address of the entry that the form changes. Null: the form adds one.
  const [editing, setEditing] = useState<string | null>(null)
  const close = () => {
    setAdding(false)
    setEditing(null)
    setAddress('')
    setName('')
    setNotes('')
    setText('')
  }
  const one = newEntry(address, name, notes)
  const taken = editing === null && one !== null && freshEntries(book, [one]).length === 0
  const many = bookLines(text)
  const fresh = freshEntries(book, many.entries)
  return (
    <Card title="Addresses" note={<Badge tone="green">saved by you</Badge>}>
      <Text>
        A review says so when a request calls one of these, sends to it, or lets it spend a token. An address counts on
        each chain.
      </Text>
      {book.length === 0 ? (
        <p className="text-sm text-gray-600">No address yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {book.map((entry) => (
            <Row
              key={entry.address}
              name={entry.name}
              value={checksum(entry.address)}
              mono
              notes={entry.notes}
              addedAt={entry.addedAt}
              onEdit={() => {
                setAdding('one')
                setEditing(entry.address)
                setAddress(checksum(entry.address))
                setName(entry.name)
                setNotes(entry.notes)
              }}
              onRemove={() => bookStore.remove(entry.address)}
            />
          ))}
        </ul>
      )}
      {adding === 'many' ? (
        <Form
          valid={fresh.length > 0}
          save={`Save ${fresh.length} ${fresh.length === 1 ? 'address' : 'addresses'}`}
          onCancel={close}
          onSave={() => {
            bookStore.add(fresh)
            close()
          }}
        >
          <Lines
            label="Addresses, one on each line, each with its name"
            value={text}
            placeholder={'0x… My Ledger\n0x… Deniz'}
            onChange={setText}
          />
          <Count good={fresh.length} bad={many.bad} noun={['new address', 'new addresses']} />
        </Form>
      ) : adding === 'one' ? (
        <Form
          valid={one !== null && (one.name !== '' || one.notes !== '') && !taken}
          save="Save"
          onCancel={close}
          onSave={() => {
            if (one) bookStore.save(one)
            close()
          }}
        >
          {editing === null ? (
            <Field label="Address" value={address} placeholder="0x…" onChange={setAddress} />
          ) : (
            <p className="font-mono text-xs break-all text-gray-700">{address}</p>
          )}
          <Field label="Name" value={name} placeholder="for example My Ledger" onChange={setName} />
          <Lines
            label="Notes"
            value={notes}
            placeholder="for example how you checked the address"
            max={MAX_NOTES}
            onChange={setNotes}
          />
          {address.trim() !== '' && one === null && (
            <p className="text-xs text-light-coral-800">An address is 20 bytes in hex, with 0x in front.</p>
          )}
          {taken && <p className="text-xs text-light-coral-800">The book has this address already.</p>}
        </Form>
      ) : (
        <div className="flex gap-2">
          <button className={DASHED} onClick={() => setAdding('one')}>
            + Add an address
          </button>
          <button className={`${DASHED} !w-auto shrink-0`} onClick={() => setAdding('many')}>
            + Add many
          </button>
        </div>
      )}
    </Card>
  )
}

function Sites() {
  const sites = useSyncExternalStore(knownSiteStore.subscribe, knownSiteStore.getSnapshot)
  const [adding, setAdding] = useState<false | 'one' | 'many'>(false)
  const [site, setSite] = useState('')
  const [text, setText] = useState('')
  const close = () => {
    setAdding(false)
    setSite('')
    setText('')
  }
  const isNew = (host: string) => !sites.some((other) => other.host === host)
  const one = siteLines(site).hosts[0] ?? null
  const many = siteLines(text)
  const fresh = many.hosts.filter(isNew)
  return (
    <Card title="Sites" note={<Badge tone="green">saved by you</Badge>}>
      <Text>The first line of a review says so when one of these asks. You can also save a site from a review.</Text>
      {sites.length === 0 ? (
        <p className="text-sm text-gray-600">No site yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {sites.map((item) => (
            <Row
              key={item.host}
              value={item.host}
              mono={false}
              addedAt={item.addedAt}
              onRemove={() => knownSiteStore.remove(item.host)}
            />
          ))}
        </ul>
      )}
      {adding === 'many' ? (
        <Form
          valid={fresh.length > 0}
          save={`Save ${fresh.length} ${fresh.length === 1 ? 'site' : 'sites'}`}
          onCancel={close}
          onSave={() => {
            knownSiteStore.addMany(fresh)
            close()
          }}
        >
          <Lines
            label="Sites, one on each line"
            value={text}
            placeholder={'app.example.org\nvote.example.org'}
            onChange={setText}
          />
          <Count good={fresh.length} bad={many.bad} noun={['new site', 'new sites']} />
        </Form>
      ) : adding === 'one' ? (
        <Form
          valid={one !== null && isNew(one)}
          save="Save"
          onCancel={close}
          onSave={() => {
            if (one) knownSiteStore.addMany([one])
            close()
          }}
        >
          <Field label="Site" value={site} placeholder="app.example.org" onChange={setSite} />
          {site.trim() !== '' && one === null && (
            <p className="text-xs text-light-coral-800">A site is a host name, such as app.example.org.</p>
          )}
          {one !== null && !isNew(one) && <p className="text-xs text-light-coral-800">You saved this site already.</p>}
        </Form>
      ) : (
        <div className="flex gap-2">
          <button className={DASHED} onClick={() => setAdding('one')}>
            + Add a site
          </button>
          <button className={`${DASHED} !w-auto shrink-0`} onClick={() => setAdding('many')}>
            + Add many
          </button>
        </div>
      )}
    </Card>
  )
}

// The Address Book section of the settings: the addresses and the sites
// that the user saved.
export function AddressBook({ onLists }: { onLists: () => void }) {
  return (
    <>
      <PageTitle title="Address Book">
        The addresses and the sites that you know. They stay on this machine. The lists of others are in{' '}
        <button onClick={onLists} className={LINK}>
          Lists
        </button>
        .
      </PageTitle>
      <Addresses />
      <Sites />
    </>
  )
}

const megabytes = MAX_BYTES / (1024 * 1024)

// What a list must look like. It is the form of the lists of ScamSniffer,
// which the app reads already: a JSON array of text values.
function Format({ noun }: { noun: 'addresses' | 'hosts' }) {
  const file = noun === 'addresses' ? 'address.json' : 'domains.json'
  return (
    <div className="rounded-xl bg-white px-3.5 py-3 ring-1 ring-gray-200">
      <p className={LABEL}>Format of a list</p>
      <p className="pt-1 text-xs leading-relaxed text-gray-600">
        A JSON file with one array of {noun}, served over HTTPS.{' '}
        {noun === 'addresses' ? 'An address counts on each chain.' : 'A host has no "https://" and no path.'} At most{' '}
        {megabytes} MB and {MAX_ENTRIES.toLocaleString('en-US')} entries.
      </p>
      <pre className="mt-2 overflow-x-auto rounded-lg bg-gray-50 px-3 py-2 font-mono text-[11px] leading-5 text-gray-800">
        {noun === 'addresses'
          ? '[\n  "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE",\n  "0x8a1D2c9E4b7F60a3C5d8E1f2B3a4C5D6e7F8091A"\n]'
          : '[\n  "app.example.org",\n  "vote.example.org"\n]'}
      </pre>
      <p className="pt-2 text-xs text-gray-500">
        The {noun === 'addresses' ? 'address' : 'domain'} list of ScamSniffer has this form:{' '}
        <ExternalLink
          href={`https://github.com/scamsniffer/scam-database/blob/main/blacklist/${file}`}
          className={LINK}
        >
          see the file ↗
        </ExternalLink>
      </p>
    </div>
  )
}

// The form for lists of the user: the URLs, one on each line, and the kind.
function AddLists({
  noun,
  has,
  onAdd,
}: {
  noun: 'addresses' | 'hosts'
  // True: the settings have a list with this URL already.
  has: (url: string) => boolean
  onAdd: (urls: string[], kind: ListKind) => void
}) {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [kind, setKind] = useState<ListKind>('allow')
  const close = () => {
    setAdding(false)
    setText('')
    setKind('allow')
  }
  if (!adding) {
    return (
      <button className={DASHED} onClick={() => setAdding(true)}>
        + Add lists
      </button>
    )
  }
  const lines = linesOf(text)
  const urls = lines.filter(isListUrl)
  const fresh = urls.filter((url) => !has(url))
  return (
    <Form
      valid={fresh.length > 0}
      save={fresh.length > 1 ? `Add ${fresh.length} lists` : 'Add the list'}
      onCancel={close}
      onSave={() => {
        onAdd(fresh, kind)
        close()
      }}
    >
      <Lines
        label="URLs of the lists, one on each line"
        value={text}
        placeholder={'https://…\nhttps://…'}
        onChange={setText}
      />
      <Count good={fresh.length} bad={lines.length - urls.length} noun={['new list', 'new lists']} />
      <div>
        <p className={LABEL}>Kind</p>
        <div className="flex gap-1.5 pt-1">
          {(['allow', 'block'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setKind(value)}
              aria-pressed={kind === value}
              className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-medium ${
                kind === value
                  ? value === 'block'
                    ? 'border-light-coral-400 bg-light-coral-100 text-light-coral-800'
                    : 'border-green-600 bg-green-50 text-green-700'
                  : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'
              }`}
            >
              {value === 'block' ? 'Block list' : 'Allow list'}
            </button>
          ))}
        </div>
      </div>
      <Format noun={noun} />
    </Form>
  )
}

function AddressListRow({ state }: { state: ListState }) {
  const [now] = useState(() => Date.now())
  const source = sourceFor(state)
  const own = state.own !== undefined
  return (
    <Source
      name={source.name}
      claim={own ? 'the publisher of the list' : source.name}
      tag={{ text: `${own ? 'your ' : ''}${source.kind} list`, block: source.kind === 'block' }}
      on={state.enabled}
      onChange={(on) => addressListStore.setEnabled(state.id, on)}
      actions={
        <>
          <button className={QUIET} onClick={() => void addressListStore.refresh(state.id)}>
            refresh
          </button>
          {own && (
            <button className={QUIET} onClick={() => addressListStore.removeOwn(state.id)}>
              remove
            </button>
          )}
        </>
      }
    >
      <p>
        {state.fetchedAt !== null
          ? `${state.entries.length.toLocaleString('en-US')} addresses · fetched ${agoText(state.fetchedAt, now)}`
          : 'not fetched yet'}
        {!own && (
          <>
            {` · license ${source.license} · `}
            <ExternalLink href={source.repository} className={LINK}>
              repository ↗
            </ExternalLink>
          </>
        )}
      </p>
      {own && <p className="font-mono break-all">{state.own?.url}</p>}
      {source.note && <p>{source.note}</p>}
      {state.error && <p className="text-amber-700">last fetch failed · {state.error}</p>}
    </Source>
  )
}

// What the app loaded of a site list, in a few words.
function siteListText(list: LoadedList | undefined, on: boolean): ReactNode {
  if (!on) return 'off'
  if (!list) return 'loading'
  if (list.hosts === null) return <span className="text-amber-700">not loaded · {list.error}</span>
  const count = list.hosts.allow.size + list.hosts.block.size
  return `${count.toLocaleString('en-US')} sites · in memory, loaded again after each start of the app`
}

function SiteLists() {
  const settings = useSyncExternalStore(siteListSettingsStore.subscribe, siteListSettingsStore.getSnapshot)
  const loaded = useSiteLists(true)
  const listOf = (id: string) => loaded?.find((list) => list.source.id === id)
  const setOff = (id: SiteListId, on: boolean) =>
    siteListSettingsStore.set({
      ...settings,
      off: on ? settings.off.filter((other) => other !== id) : [...settings.off, id],
    })
  return (
    <Card title="Site lists">
      <Text>The first line of a review says which of these know the site that asks.</Text>
      <div className="divide-y divide-gray-100">
        {SITE_SOURCES.map((source) => {
          const on = !settings.off.includes(source.id as SiteListId)
          const what = [source.allow, source.block].filter(Boolean).join(' and ')
          return (
            <Source
              key={source.id}
              name={source.name}
              tag={{ text: what, block: source.allow === null }}
              on={on}
              onChange={(next) => setOff(source.id as SiteListId, next)}
            >
              {siteListText(listOf(source.id), on)}
            </Source>
          )
        })}
        {settings.own.map((list) => (
          <Source
            key={list.url}
            name={ownSiteSource(list).name}
            claim="the publisher of the list"
            tag={{ text: `your ${list.kind} list`, block: list.kind === 'block' }}
            on={list.enabled}
            onChange={(enabled) =>
              siteListSettingsStore.set({
                ...settings,
                own: settings.own.map((other) => (other.url === list.url ? { ...other, enabled } : other)),
              })
            }
            actions={
              <button
                className={QUIET}
                onClick={() =>
                  siteListSettingsStore.set({
                    ...settings,
                    own: settings.own.filter((other) => other.url !== list.url),
                  })
                }
              >
                remove
              </button>
            }
          >
            <p>{siteListText(listOf(`own:${list.url}`), list.enabled)}</p>
            <p className="font-mono break-all">{list.url}</p>
          </Source>
        ))}
      </div>
      <AddLists
        noun="hosts"
        has={(url) => settings.own.some((list) => list.url === url)}
        onAdd={(urls, kind) => siteListSettingsStore.set(withOwnSiteLists(settings, urls, kind))}
      />
    </Card>
  )
}

// The Lists section of the settings: the allow lists and the block lists,
// of others and of the user.
export function Lists() {
  const states = useSyncExternalStore(addressListStore.subscribe, addressListStore.getSnapshot)
  return (
    <>
      <PageTitle title="Lists">Allow lists and block lists. Each one is the claim of its publisher.</PageTitle>
      <Card title="Address lists">
        <Text>
          A review says which of these know each address of the request. Onay fetches each list once a day and keeps the
          last good copy.
        </Text>
        <div className="divide-y divide-gray-100">
          {states.map((state) => (
            <AddressListRow key={state.id} state={state} />
          ))}
        </div>
        <AddLists
          noun="addresses"
          has={(url) => states.some((state) => state.own?.url === url)}
          onAdd={(urls, kind) => addressListStore.addOwn(urls, kind)}
        />
      </Card>
      <SiteLists />
    </>
  )
}
