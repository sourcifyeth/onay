// Two sections of the settings: what the user saved (Address Book), and the allow lists and block
// lists (Lists). The user can add a list of their own, as an allow list or as a block list.
import { useState, type ReactNode } from 'react'
import { Badge, BUTTON, Card, INPUT, LABEL, LINK, PageTitle, PLAIN, QUIET, Source, Text } from './parts'

const DASHED =
  'mt-2 w-full cursor-pointer rounded-xl border border-dashed border-gray-300 px-4 py-2 text-left text-sm text-gray-500 hover:border-cerulean-blue-400 hover:text-cerulean-blue-600'

const TODAY = '8 December 2026'

/** a small form inside a group: its fields, and the buttons that save or close it */
function Form({
  valid,
  save,
  onSave,
  onCancel,
  children,
}: {
  valid: boolean
  save: string
  onSave: () => void
  onCancel: () => void
  children: ReactNode
}) {
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-2xl bg-gray-50 px-4 py-3.5 ring-1 ring-gray-200">
      {children}
      <div className="flex gap-3">
        <button className={BUTTON} disabled={!valid} onClick={onSave}>
          {save}
        </button>
        <button className={PLAIN} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-1 bg-white ${INPUT}`}
      />
    </label>
  )
}

/** a field for many entries, one on each line */
function Lines({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block">
      <span className={LABEL}>{label}</span>
      <textarea
        value={value}
        placeholder={placeholder}
        rows={5}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-1 resize-y bg-white font-mono text-xs leading-5 ${INPUT}`}
      />
    </label>
  )
}

/** the lines of a field that hold text, with no line twice */
const linesOf = (text: string) => [
  ...new Set(
    text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  ),
]

/** what the form understood, and how many lines it did not */
function Count({ good, bad, noun }: { good: number; bad: number; noun: [string, string] }) {
  if (good + bad === 0) return null
  return (
    <p className="text-xs text-gray-500">
      {good} {noun[good === 1 ? 0 : 1]}
      {bad > 0 && (
        <span className="text-light-coral-800">
          {' '}
          · {bad} {bad === 1 ? 'line' : 'lines'} not understood
        </span>
      )}
    </p>
  )
}

/** an address and, after it, the name that the user gives it */
const addressLine = (line: string): Entry | null => {
  const [value, ...name] = line.split(/[\s,;]+/)
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) return null
  return { value, name: name.join(' ') || undefined, added: TODAY }
}

/** the host of a site. A full URL gives its host. */
const siteLine = (line: string): Entry | null => {
  const value = line
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .toLowerCase()
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value) ? { value, added: TODAY } : null
}

interface Entry {
  /** the address, or the host of the site */
  value: string
  name?: string
  added: string
}

/** what the user saved: the rows, and a form for one more */
function Saved({
  title,
  about,
  start,
  named,
  noun,
  placeholder,
  empty,
}: {
  title: string
  /** one line about the card */
  about: string
  start: Entry[]
  /** a row has a name that the user gives */
  named: boolean
  /** what one row is, for the button and the label */
  noun: string
  placeholder: string
  empty: string
}) {
  const [rows, setRows] = useState(start)
  const [adding, setAdding] = useState<false | 'one' | 'many'>(false)
  const [value, setValue] = useState('')
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const close = () => {
    setAdding(false)
    setValue('')
    setName('')
    setText('')
  }
  const lines = linesOf(text)
  const parsed = lines.map(named ? addressLine : siteLine).filter((row) => row !== null)
  // an entry that the user has already keeps its old row
  const fresh = parsed.filter((row) => !rows.some((other) => other.value.toLowerCase() === row.value.toLowerCase()))
  const nouns: [string, string] = named ? ['address', 'addresses'] : ['site', 'sites']
  return (
    <Card title={title} note={<Badge tone="green">saved by you</Badge>}>
      <Text>{about}</Text>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-600">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {rows.map((row) => (
            <li key={row.value} className="flex items-start justify-between gap-3 py-2 first:pt-0">
              <span className="min-w-0">
                {row.name && <span className="block text-sm font-medium text-gray-900">{row.name}</span>}
                <span
                  className={`block break-all ${named ? 'font-mono text-xs text-gray-500' : 'text-sm font-medium text-gray-900'}`}
                >
                  {row.value}
                </span>
                <span className="block text-xs text-gray-400">added {row.added}</span>
              </span>
              <button
                className={`shrink-0 ${QUIET}`}
                onClick={() => setRows(rows.filter((other) => other.value !== row.value))}
              >
                remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {adding === 'many' ? (
        <Form
          valid={fresh.length > 0}
          save={`Save ${fresh.length} ${nouns[fresh.length === 1 ? 0 : 1]}`}
          onCancel={close}
          onSave={() => {
            setRows([...rows, ...fresh])
            close()
          }}
        >
          <Lines
            label={named ? 'Addresses, one on each line, each with its name' : 'Sites, one on each line'}
            value={text}
            placeholder={named ? '0x… My Ledger\n0x… Deniz' : 'app.example.org\nvote.example.org'}
            onChange={setText}
          />
          <Count good={fresh.length} bad={lines.length - parsed.length} noun={nouns} />
        </Form>
      ) : adding ? (
        <Form
          valid={value.trim() !== '' && (!named || name.trim() !== '')}
          save="Save"
          onCancel={close}
          onSave={() => {
            setRows([...rows, { value: value.trim(), name: named ? name.trim() : undefined, added: TODAY }])
            close()
          }}
        >
          <Field label={noun} value={value} placeholder={placeholder} onChange={setValue} />
          {named && <Field label="Name" value={name} placeholder="for example My Ledger" onChange={setName} />}
        </Form>
      ) : (
        <div className="flex gap-2">
          <button className={DASHED} onClick={() => setAdding('one')}>
            + Add {noun === 'Address' ? 'an address' : 'a site'}
          </button>
          <button className={`${DASHED} !w-auto shrink-0`} onClick={() => setAdding('many')}>
            + Add many
          </button>
        </div>
      )}
    </Card>
  )
}

/**
 * What a list must look like. It is the form of the lists of ScamSniffer, which the app reads
 * already: a JSON array of text values.
 */
function Format({ noun }: { noun: 'addresses' | 'hosts' }) {
  return (
    <div className="rounded-xl bg-white px-3.5 py-3 ring-1 ring-gray-200">
      <p className={LABEL}>Format of a list</p>
      <p className="pt-1 text-xs leading-relaxed text-gray-600">
        A JSON file with one array of {noun}.{' '}
        {noun === 'addresses' ? 'An address counts on each chain.' : 'A host has no "https://" and no path.'} At most 4
        MB and 50,000 entries.
      </p>
      <pre className="mt-2 overflow-x-auto rounded-lg bg-gray-50 px-3 py-2 font-mono text-[11px] leading-5 text-gray-800">
        {noun === 'addresses'
          ? '[\n  "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE",\n  "0x8a1D2c9E4b7F60a3C5d8E1f2B3a4C5D6e7F8091A"\n]'
          : '[\n  "app.example.org",\n  "vote.example.org"\n]'}
      </pre>
      <p className="pt-2 text-xs text-gray-500">
        The {noun === 'addresses' ? 'address' : 'domain'} list of ScamSniffer has this form:{' '}
        <span className={LINK}>see the file ↗</span>
      </p>
    </div>
  )
}

interface OwnList {
  url: string
  block: boolean
}

/** the public lists of one kind, and the lists that the user added */
function ListCard({
  title,
  about,
  noun,
  children,
}: {
  title: string
  /** one line about the card */
  about: string
  noun: 'addresses' | 'hosts'
  children: ReactNode
}) {
  const [lists, setLists] = useState<OwnList[]>([])
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [block, setBlock] = useState(false)
  const close = () => {
    setAdding(false)
    setText('')
    setBlock(false)
  }
  const lines = linesOf(text)
  const urls = lines.filter((line) => /^https:\/\/\S+$/.test(line))
  const fresh = urls.filter((url) => !lists.some((list) => list.url === url))
  return (
    <Card title={title}>
      <Text>{about}</Text>
      <div className="divide-y divide-gray-100">
        {children}
        {lists.map((list) => (
          <Source
            key={list.url}
            name={list.url.replace(/^https?:\/\//, '')}
            tag={{ text: list.block ? 'block list' : 'allow list', block: list.block }}
            onRemove={() => setLists(lists.filter((other) => other.url !== list.url))}
          >
            your list · not fetched yet
          </Source>
        ))}
      </div>
      {adding ? (
        <Form
          valid={fresh.length > 0}
          save={fresh.length > 1 ? `Add ${fresh.length} lists` : 'Add the list'}
          onCancel={close}
          onSave={() => {
            setLists([...lists, ...fresh.map((url) => ({ url, block }))])
            close()
          }}
        >
          <Lines
            label="URLs of the lists, one on each line"
            value={text}
            placeholder={'https://…\nhttps://…'}
            onChange={setText}
          />
          <Count good={fresh.length} bad={lines.length - urls.length} noun={['list', 'lists']} />
          <div>
            <p className={LABEL}>Kind</p>
            <div className="flex gap-1.5 pt-1">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  onClick={() => setBlock(value)}
                  aria-pressed={block === value}
                  className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-medium ${
                    block === value
                      ? value
                        ? 'border-light-coral-400 bg-light-coral-100 text-light-coral-800'
                        : 'border-green-600 bg-green-50 text-green-700'
                      : 'border-gray-300 bg-white text-gray-600 hover:border-gray-400'
                  }`}
                >
                  {value ? 'Block list' : 'Allow list'}
                </button>
              ))}
            </div>
          </div>
          <Format noun={noun} />
        </Form>
      ) : (
        <button className={DASHED} onClick={() => setAdding(true)}>
          + Add lists
        </button>
      )}
    </Card>
  )
}

/** the Address Book section of the settings: the addresses and the sites that the user saved */
export function AddressBook({ onLists }: { onLists: () => void }) {
  return (
    <>
      <PageTitle title="Address Book">
        The addresses and the sites that you know. They stay on this machine. The lists of others are in{' '}
        <button onClick={onLists} className={`cursor-pointer ${LINK}`}>
          Lists
        </button>
        .
      </PageTitle>
      <Saved
        title="Addresses"
        about="A review says so when a request names one of these."
        named
        noun="Address"
        placeholder="0x…"
        empty="No address yet. You can also save an address from a review."
        start={[
          { value: '0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE', name: 'My Ledger', added: '14 November 2026' },
          { value: '0x8a1D2c9E4b7F60a3C5d8E1f2B3a4C5D6e7F8091A', name: 'Deniz', added: '1 December 2026' },
        ]}
      />
      <Saved
        title="Sites"
        about="The first line of a review says so when one of these asks."
        named={false}
        noun="Site"
        placeholder="app.example.org"
        empty="No site yet. You can also save a site from the first line of a review."
        start={[{ value: 'vote.mydao.example', added: '1 December 2026' }]}
      />
    </>
  )
}

/** the Lists section of the settings: the allow lists and the block lists, of others and of the user */
export function Lists() {
  return (
    <>
      <PageTitle title="Lists">Allow lists and block lists. Each one is the claim of its publisher.</PageTitle>
      <ListCard
        title="Address lists"
        about="A review says which of these know each address of the request."
        noun="addresses"
      >
        <Source name="Safe deployments" tag={{ text: 'allow list' }}>
          214 addresses · fetched 3 hours ago
        </Source>
        <Source name="Uniswap deployments" tag={{ text: 'allow list' }}>
          96 addresses · fetched 3 hours ago
        </Source>
        <Source name="PQ1 token list" tag={{ text: 'allow list' }}>
          1,208 addresses · fetched 3 hours ago
        </Source>
        <Source name="OFAC sanctions" tag={{ text: 'block list', block: true }}>
          149 addresses · fetched 3 hours ago
        </Source>
        <Source name="ScamSniffer" tag={{ text: 'block list', block: true }}>
          2,431 addresses · fetched 3 hours ago
        </Source>
      </ListCard>
      <ListCard
        title="Site lists"
        about="The first line of a review says which of these know the site that asks."
        noun="hosts"
      >
        <Source name="DefiLlama" tag={{ text: 'list of protocols' }}>
          fetched 3 hours ago
        </Source>
        <Source name="Safe" tag={{ text: 'list of Safe Apps' }}>
          fetched 3 hours ago
        </Source>
        <Source name="MetaMask" tag={{ text: 'allow and block list of sites' }}>
          fetched 3 hours ago
        </Source>
        <Source name="ScamSniffer" tag={{ text: 'block list of sites', block: true }}>
          fetched 3 hours ago
        </Source>
      </ListCard>
    </>
  )
}
