// The Chains section of the settings: each chain that Onay can check, and its configuration. The
// list is the one of Sourcify. A closed row says in a few words how Onay reads the chain and which
// explorers have it. An open row is a card with one box for each group of settings: the RPCs of
// the chain as a list, the light client or the lack of a proof, and the explorers.
import { useState, type ReactNode } from 'react'
import { ThirdPartyIcon } from '../../Icons'
import { CheckMark } from '../../cases/marks'
import { CHAINS, HELIOS, labelOf, sourcesOf, type Chain } from '../chains'
import type { AppState, SettingsSection } from '../state'
import { CustomRpcForm } from './CustomRpcForm'
import { Badge, Card, Group, INPUT, LABEL, LINK, PageTitle, QUIET } from './parts'

type Filter = 'all' | 'ready' | 'no-rpc' | 'helios'
type Go = (section: SettingsSection) => void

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

/**
 * The RPCs of a chain as a list, in the order in which Onay uses them. The user picks one. The
 * user can also add a custom RPC for this chain here, with no visit to the RPCs section.
 */
function RpcList({
  chain,
  app,
  onApp,
  choice,
  onChoice,
  go,
}: {
  chain: Chain
  app: AppState
  onApp: (next: AppState) => void
  choice: string | null
  onChoice: (key: string) => void
  go: Go
}) {
  const [adding, setAdding] = useState(false)
  const sources = sourcesOf(chain, app)
  const used = sources.find((source) => source.key === choice) ?? sources[0]
  const providers = [chain.drpc && 'dRPC', chain.quicknode && 'QuickNode'].filter(Boolean).join(' and ')
  // a custom RPC leaves this chain. If it serves no other chain, it leaves the settings.
  const remove = (key: string) =>
    onApp({
      ...app,
      customRpcs: app.customRpcs
        .map((rpc) => (rpc.id === key ? { ...rpc, chains: rpc.chains.filter((id) => id !== chain.id) } : rpc))
        .filter((rpc) => rpc.chains.length > 0),
    })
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
                  checked={source === used}
                  onChange={() => onChoice(source.key)}
                  className="mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#2b50aa]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-gray-900">
                    {source.name}
                    <Badge tone="gray">{source.tag}</Badge>
                    {source === used && <Badge tone="blue">in use</Badge>}
                  </span>
                  <span className="block font-mono text-xs break-all text-gray-500">{source.url}</span>
                </span>
              </label>
              {source.tag === 'custom' && (
                <button className={`mt-2.5 shrink-0 ${QUIET}`} onClick={() => remove(source.key)}>
                  remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <CustomRpcForm
          chain={chain.id}
          onCancel={() => setAdding(false)}
          onSave={(rpc) => {
            onApp({ ...app, customRpcs: [...app.customRpcs, rpc] })
            onChoice(rpc.id)
            setAdding(false)
          }}
        />
      )}
    </Group>
  )
}

/** one explorer of a chain: its name, how Onay asks it, and what the user can do */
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

/** the configuration of one chain, one box for each group */
function Config({
  chain,
  app,
  onApp,
  choice,
  onChoice,
  go,
}: {
  chain: Chain
  app: AppState
  onApp: (next: AppState) => void
  choice: string | null
  onChoice: (key: string) => void
  go: Go
}) {
  const addKey = (
    <button className={LINK} onClick={() => go('sources')}>
      Add a key
    </button>
  )
  return (
    <div className="flex flex-col gap-3 pb-4">
      <RpcList chain={chain} app={app} onApp={onApp} choice={choice} onChoice={onChoice} go={go} />

      {chain.id in HELIOS ? (
        <Group
          title="Helios light client"
          note={
            <span className="flex items-center gap-1.5 text-xs font-medium text-green-700">
              <CheckMark className="h-3.5 w-3.5 text-green-700" />
              proves each answer of the RPC
            </span>
          }
        >
          <label className="block">
            <span className={LABEL}>Consensus endpoint</span>
            <input className={`mt-1 ${INPUT}`} defaultValue={HELIOS[chain.id]} spellCheck={false} />
          </label>
          <p className="pt-2 text-xs text-gray-500">
            Helios uses the RPC above. That RPC must give proofs (<span className="font-mono">eth_getProof</span>).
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
              !chain.etherscan ? (
                'does not have this chain'
              ) : app.etherscanKey ? (
                'with your key'
              ) : (
                <>needs a key · {addKey}</>
              )
            }
          />
          <Explorer
            name="Blockscout"
            state={
              !chain.blockscout ? (
                'no instance known'
              ) : chain.pro && app.blockscoutKey ? (
                'PRO API, with your key'
              ) : chain.pro ? (
                <>instance, no key · {addKey}</>
              ) : (
                'instance, no key'
              )
            }
          >
            <label className="block pt-2">
              <span className={LABEL}>Instance</span>
              <input
                className={`mt-1 ${INPUT}`}
                defaultValue={chain.blockscout ?? ''}
                placeholder="none"
                spellCheck={false}
              />
            </label>
          </Explorer>
        </ul>
      </Group>
    </div>
  )
}

function ChainRow({ chain, app, onApp, go }: { chain: Chain; app: AppState; onApp: (next: AppState) => void; go: Go }) {
  const [open, setOpen] = useState(false)
  // the RPC that the user chose for this chain, if any
  const [choice, setChoice] = useState<string | null>(null)
  const sources = sourcesOf(chain, app)
  const used = sources.find((source) => source.key === choice) ?? sources[0]
  return (
    // an open chain is a card of its own, apart from the rows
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
            {chain.id in HELIOS && <Badge tone="green">Helios</Badge>}
            {!used && <Badge tone="amber">needs an RPC</Badge>}
          </span>
          {used && !open && <span className="block truncate pt-0.5 text-xs text-gray-500">{labelOf(used)}</span>}
        </span>
        <span className="flex items-center gap-1.5">
          {!open && chain.etherscan && <Badge tone="gray">Etherscan</Badge>}
          {!open && chain.blockscout && <Badge tone="gray">{chain.pro ? 'Blockscout PRO' : 'Blockscout'}</Badge>}
          <Chevron open={open} />
        </span>
      </button>
      {open && <Config chain={chain} app={app} onApp={onApp} choice={choice} onChoice={setChoice} go={go} />}
    </li>
  )
}

export function Chains({ app, onApp, onSection }: { app: AppState; onApp: (next: AppState) => void; onSection: Go }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const ready = CHAINS.filter((chain) => sourcesOf(chain, app).length > 0)
  const counts: Record<Filter, number> = {
    all: CHAINS.length,
    ready: ready.length,
    'no-rpc': CHAINS.length - ready.length,
    helios: Object.keys(HELIOS).length,
  }
  const words = query.trim().toLowerCase()
  const shown = CHAINS.filter((chain) => {
    if (words !== '' && !chain.name.toLowerCase().includes(words) && !String(chain.id).startsWith(words)) return false
    if (filter === 'ready') return ready.includes(chain)
    if (filter === 'no-rpc') return !ready.includes(chain)
    if (filter === 'helios') return chain.id in HELIOS
    return true
  })
  const filters: [Filter, string][] = [
    ['all', 'All'],
    ['ready', 'With an RPC'],
    ['no-rpc', 'Needs an RPC'],
    ['helios', 'Proven by Helios'],
  ]
  return (
    <>
      <PageTitle title="Chains">
        <span className="inline-flex items-center gap-1.5">
          <ThirdPartyIcon className="h-3.5 w-3.5 shrink-0" title="The list of Sourcify, not checked here" />
          {CHAINS.length} chains from the list of Sourcify · {ready.length} have an RPC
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
              <ChainRow key={chain.id} chain={chain} app={app} onApp={onApp} go={onSection} />
            ))}
          </ul>
        )}
        <button className="mt-3 w-full cursor-pointer rounded-xl border border-dashed border-gray-300 px-4 py-2.5 text-left text-sm text-gray-500 hover:border-cerulean-blue-400 hover:text-cerulean-blue-600">
          + Add a chain that is not in the list
        </button>
      </Card>
    </>
  )
}
