// The Chains section of the settings: each chain that Onay can check, and
// its configuration. The list is the one of Sourcify. A closed row says in
// a few words how Onay reads the chain and which explorers have it. An
// open row has one box for each group of settings: the RPCs of the chain
// as a list, the light client or the lack of a proof, and the explorers.

import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { chainHealthStore, retryHelios, rpcSettingsStore, saveRpcSettings } from '../chains.ts'
import { contextSettingsStore } from '../context/settings.ts'
import { ThirdPartyIcon } from '../Icons.tsx'
import { HELIOS_CONSENSUS, isHeliosChain, type CatalogChain } from '../rpc/catalog.ts'
import type { Health } from '../rpc/health.ts'
import { isExplorerField, isRpcUrl, withEdit, withoutCustomRpc, type RpcSettings } from '../rpc/settings.ts'
import {
  consensusOf,
  defaultExplorers,
  knownChains,
  labelOf,
  sourcesOf,
  usedSource,
  type KnownChain,
} from '../rpc/sources.ts'
import type { SettingsSection } from '../frame/tabs.ts'
import { CustomRpcForm } from './CustomRpcForm.tsx'
import {
  Badge,
  BUTTON,
  Card,
  CheckMark,
  DASHED,
  Group,
  INPUT,
  LABEL,
  LINK,
  PageTitle,
  PROBLEM,
  QUIET,
} from './parts.tsx'

type Filter = 'all' | 'ready' | 'no-rpc' | 'helios'
type Go = (section: SettingsSection) => void

const isListed = (chain: KnownChain): chain is CatalogChain => !('added' in chain)

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 16 16"
    className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}
    aria-hidden
  >
    <path
      d="M4 6l4 4 4-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

// The RPCs of a chain as a list, in the order in which Onay uses them.
// The user picks one, and can add a custom RPC for this chain here.
function RpcList({ chain, settings, go }: { chain: KnownChain; settings: RpcSettings; go: Go }) {
  const [adding, setAdding] = useState(false)
  const sources = sourcesOf(chain, settings)
  const used = usedSource(chain, settings)
  const providers = isListed(chain)
    ? [chain.drpc && 'dRPC', chain.quicknode && 'QuickNode'].filter(Boolean).join(' and ')
    : ''
  return (
    <Group
      title="RPC"
      note={
        !adding && (
          <button className={`text-xs ${LINK}`} onClick={() => setAdding(true)}>
            + Add a custom RPC
          </button>
        )
      }
    >
      {sources.length === 0 ? (
        <p className="text-sm text-gray-700">
          None.{' '}
          {providers && (
            <>
              {providers} {providers.includes(' and ') ? 'have' : 'has'} this chain:{' '}
              <button className={LINK} onClick={() => go('rpcs')}>
                connect a provider
              </button>
            </>
          )}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {sources.map((source) => (
            <li key={source.key} className="flex items-start gap-3">
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-2">
                <input
                  type="radio"
                  name={`rpc-${chain.id}`}
                  checked={source.key === used?.key}
                  onChange={() => saveRpcSettings(withEdit(settings, chain.id, { rpc: source.key }))}
                  className="mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#2b50aa]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-gray-900">
                    {source.name}
                    <Badge tone="gray">{source.tag}</Badge>
                    {source.key === used?.key && <Badge tone="blue">in use</Badge>}
                  </span>
                  <span className="block font-mono text-xs break-all text-gray-500">{source.shown}</span>
                  {source.headers.length > 0 && (
                    <span className="block font-mono text-xs text-gray-400">
                      headers: {source.headers.map((header) => `${header.name}: ••••`).join(', ')}
                    </span>
                  )}
                </span>
              </label>
              {source.tag === 'custom' && (
                <button
                  className={`mt-2.5 shrink-0 ${QUIET}`}
                  onClick={() => saveRpcSettings(withoutCustomRpc(settings, source.key))}
                >
                  remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && <CustomRpcForm chain={chain.id} onDone={() => setAdding(false)} />}
    </Group>
  )
}

// A field for a URL of a chain. The button saves it, and "reset" gives
// the built-in value back.
function UrlField({
  label,
  value,
  builtIn,
  placeholder,
  check,
  problem,
  onSave,
}: {
  label: string
  value: string
  // The value before the user changed it.
  builtIn: string
  placeholder: string
  check: (value: string) => boolean
  problem: string
  // Undefined: back to the built-in value.
  onSave: (value: string | undefined) => void
}) {
  const [draft, setDraft] = useState(value)
  const text = draft.trim()
  const dirty = text !== value
  const valid = check(text)
  return (
    <div>
      <label className="block">
        <span className={LABEL}>{label}</span>
        <span className="mt-1 flex items-center gap-2">
          <input
            value={draft}
            placeholder={placeholder}
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) =>
              event.key === 'Enter' && dirty && valid && onSave(text === builtIn ? undefined : text)
            }
            className={INPUT}
          />
          {dirty && (
            <button
              className={`shrink-0 ${BUTTON}`}
              disabled={!valid}
              onClick={() => onSave(text === builtIn ? undefined : text)}
            >
              Save
            </button>
          )}
          {!dirty && value !== builtIn && (
            <button
              className={`shrink-0 ${QUIET}`}
              onClick={() => {
                setDraft(builtIn)
                onSave(undefined)
              }}
            >
              reset
            </button>
          )}
        </span>
      </label>
      {dirty && !valid && <p className={`pt-1.5 ${PROBLEM}`}>{problem}</p>}
    </div>
  )
}

function HeliosState({ health }: { health: Health | undefined }) {
  if (health?.state === 'ready') {
    return (
      <span className="flex items-center gap-1.5 text-xs font-medium text-green-700">
        <CheckMark />
        in sync · proves each answer of the RPC
      </span>
    )
  }
  if (health?.state === 'failed') return <span className={PROBLEM}>does not run</span>
  if (health?.state === 'limited') return <span className={PROBLEM}>the RPC refuses requests</span>
  return <span className="text-xs font-medium text-cerulean-blue-600">syncing</span>
}

// One explorer of a chain: its name, how Onay asks it, and what the user
// can do.
function Explorer({ name, state, children }: { name: string; state: ReactNode; children?: ReactNode }) {
  return (
    <li className="py-2 first:pt-0 last:pb-0">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-medium text-gray-900">{name}</span>
        <span className="text-gray-600">{state}</span>
      </p>
      {children}
    </li>
  )
}

// The configuration of one chain, one box for each group.
function Config({ chain, settings, go }: { chain: KnownChain; settings: RpcSettings; go: Go }) {
  const health = useSyncExternalStore(chainHealthStore.subscribe, chainHealthStore.getSnapshot)[chain.id]
  const keys = useSyncExternalStore(contextSettingsStore.subscribe, contextSettingsStore.getSnapshot)
  const edit = settings.edits[chain.id] ?? {}
  const defaults = defaultExplorers(chain)
  const blockscout = edit.blockscout ?? defaults.blockscout
  const own = edit.blockscout !== undefined
  const listed = isListed(chain) ? chain : null
  const addKey = (
    <button className={LINK} onClick={() => go('sources')}>
      Add a key
    </button>
  )
  return (
    <div className="flex flex-col gap-3 pb-4">
      <RpcList chain={chain} settings={settings} go={go} />

      {isHeliosChain(chain.id) ? (
        <Group title="Helios light client" note={<HeliosState health={health} />}>
          {health?.state === 'failed' && (
            <p className={`pb-2 ${PROBLEM}`}>
              {health.reason}{' '}
              <button className={LINK} onClick={() => retryHelios(chain.id)}>
                Try again now
              </button>
            </p>
          )}
          <UrlField
            // A reset gives the field its new value.
            key={consensusOf(chain.id, settings)}
            label="Consensus endpoint"
            value={consensusOf(chain.id, settings)}
            builtIn={HELIOS_CONSENSUS[chain.id]}
            placeholder="https://…"
            check={isRpcUrl}
            problem="A consensus endpoint is an http or https URL."
            onSave={(consensusRpc) => saveRpcSettings(withEdit(settings, chain.id, { consensusRpc }))}
          />
          <p className="pt-2 text-xs text-gray-500">
            Helios uses the RPC above. That RPC must give proofs (<span className="font-mono">eth_getProof</span>), and
            it can have no header.
          </p>
        </Group>
      ) : (
        <Group title="Proof" note={<Badge tone="amber">none</Badge>}>
          <p className="text-sm text-gray-700">Helios does not have this chain. Onay believes the RPC.</p>
        </Group>
      )}

      <Group title="Explorers">
        <ul className="divide-y divide-gray-100">
          <Explorer
            name="Etherscan"
            state={
              !listed?.etherscan ? (
                'does not have this chain'
              ) : keys.etherscanKey !== '' ? (
                'with your key'
              ) : (
                <>needs a key · {addKey}</>
              )
            }
          />
          <Explorer
            name="Blockscout"
            state={
              blockscout === '' ? (
                own ? (
                  'off'
                ) : (
                  'no instance known'
                )
              ) : own ? (
                'your instance, no key'
              ) : listed?.pro && keys.blockscoutKey !== '' ? (
                'PRO API, with your key'
              ) : listed?.pro ? (
                <>instance, no key · {addKey}</>
              ) : (
                'instance, no key'
              )
            }
          >
            <div className="pt-2">
              <UrlField
                key={blockscout}
                label="Instance"
                value={blockscout}
                builtIn={defaults.blockscout}
                placeholder="none"
                check={isExplorerField}
                problem="An instance is an https URL. Leave the field empty for no Blockscout."
                onSave={(value) => saveRpcSettings(withEdit(settings, chain.id, { blockscout: value }))}
              />
            </div>
          </Explorer>
        </ul>
      </Group>
    </div>
  )
}

function ChainRow({ chain, settings, go }: { chain: KnownChain; settings: RpcSettings; go: Go }) {
  const [open, setOpen] = useState(false)
  const used = usedSource(chain, settings)
  const listed = isListed(chain) ? chain : null
  return (
    // An open chain is a card of its own, apart from the rows.
    <li className={open ? 'my-3 rounded-2xl bg-[#f1f4f9] px-4 ring-1 ring-gray-200' : ''}>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-3 text-left"
      >
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-x-2">
            <span className={`font-semibold text-gray-900 ${open ? 'text-base' : 'text-sm'}`}>{chain.name}</span>
            <span className="font-mono text-xs text-gray-400">{chain.id}</span>
            {isHeliosChain(chain.id) && <Badge tone="green">Helios</Badge>}
            {!listed && <Badge tone="gray">added by you</Badge>}
            {!used && <Badge tone="amber">needs an RPC</Badge>}
          </span>
          {used && !open && <span className="block truncate pt-0.5 text-xs text-gray-500">{labelOf(used)}</span>}
        </span>
        <span className="flex items-center gap-1.5">
          {!open && listed?.etherscan && <Badge tone="gray">Etherscan</Badge>}
          {!open && listed?.blockscout && <Badge tone="gray">{listed.pro ? 'Blockscout PRO' : 'Blockscout'}</Badge>}
          <Chevron open={open} />
        </span>
      </button>
      {open && <Config chain={chain} settings={settings} go={go} />}
    </li>
  )
}

export function Chains({ onSection }: { onSection: Go }) {
  const settings = useSyncExternalStore(rpcSettingsStore.subscribe, rpcSettingsStore.getSnapshot)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)
  const chains = knownChains(settings)
  const ready = new Set(chains.filter((chain) => usedSource(chain, settings) !== null).map((chain) => chain.id))
  const counts: Record<Filter, number> = {
    all: chains.length,
    ready: ready.size,
    'no-rpc': chains.length - ready.size,
    helios: chains.filter((chain) => isHeliosChain(chain.id)).length,
  }
  const words = query.trim().toLowerCase()
  const shown = chains.filter((chain) => {
    if (words !== '' && !chain.name.toLowerCase().includes(words) && !String(chain.id).startsWith(words)) return false
    if (filter === 'ready') return ready.has(chain.id)
    if (filter === 'no-rpc') return !ready.has(chain.id)
    if (filter === 'helios') return isHeliosChain(chain.id)
    return true
  })
  const filters: [Filter, string][] = [
    ['all', 'All'],
    ['ready', 'With an RPC'],
    ['no-rpc', 'Needs an RPC'],
    ['helios', 'Proven by Helios'],
  ]
  const listed = chains.filter(isListed).length
  return (
    <>
      <PageTitle title="Chains">
        <span className="inline-flex items-center gap-1.5">
          <ThirdPartyIcon className="h-3.5 w-3.5 shrink-0" title="The list of Sourcify, not checked here" />
          {listed} chains from the list of Sourcify · {ready.size} have an RPC
        </span>
      </PageTitle>
      <Card>
        <input
          value={query}
          placeholder="Find a chain by name or chain id"
          aria-label="Find a chain"
          spellCheck={false}
          onChange={(event) => setQuery(event.target.value)}
          className={INPUT}
        />
        <p className="flex flex-wrap gap-1.5 pt-2.5 pb-2">
          {filters.map(([value, label]) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
                filter === value
                  ? 'border-cerulean-blue-400 bg-cerulean-blue-100 text-cerulean-blue-700'
                  : 'border-gray-300 text-gray-600 hover:border-gray-400'
              }`}
            >
              {label} <span className="font-normal opacity-70">{counts[value]}</span>
            </button>
          ))}
        </p>
        {shown.length === 0 ? (
          <p className="py-4 text-sm text-gray-500">No chain of the list matches.</p>
        ) : (
          <ul className="divide-y divide-gray-100 border-y border-gray-100">
            {shown.map((chain) => (
              <ChainRow key={chain.id} chain={chain} settings={settings} go={onSection} />
            ))}
          </ul>
        )}
        {adding ? (
          <>
            <p className="pt-4 text-sm leading-relaxed text-gray-600">
              A chain that is not in the list needs an RPC. Give the RPC: Onay asks it for the chain id, and then asks
              you for a name.
            </p>
            <CustomRpcForm onDone={() => setAdding(false)} />
          </>
        ) : (
          <button className={`mt-3 ${DASHED}`} onClick={() => setAdding(true)}>
            + Add a chain that is not in the list
          </button>
        )}
      </Card>
    </>
  )
}
