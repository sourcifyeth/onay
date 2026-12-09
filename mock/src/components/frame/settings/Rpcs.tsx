// The RPCs section of the settings: the providers that take a key of the user, and the custom
// RPCs that the user describes in full (a URL, headers, and the chains that the RPC serves).
import { useState } from 'react'
import { CheckMark, Spinner } from '../../cases/marks'
import { CHAINS, chainOf, coverage } from '../chains'
import { CustomRpcForm } from './CustomRpcForm'
import { PROVIDERS, type AppState, type CustomRpc, type Provider } from '../state'
import { Badge, BUTTON, Card, INPUT, LABEL, LINK, PageTitle, PLAIN, QUIET, Text } from './parts'

/** the logo of a provider, from the site of the provider */
function Logo({ provider }: { provider: Provider }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}providers/${provider.logo}`}
      alt=""
      className="h-6 w-6 shrink-0 rounded-md object-cover ring-1 ring-black/5"
    />
  )
}

/** what the test of a key does, as the ticks of a provider that passed it */
const CHECKS = ['key accepted', 'right chain', 'gives proofs']

/**
 * One provider. Without a key the row is one line with a button. The button opens the field for
 * the key. "Test and save" tests the key, and a key that fails the test is not saved.
 */
function ProviderRow({
  provider,
  at,
  onSave,
  onRemove,
}: {
  provider: Provider
  /** the place of the provider among the ones with a key; -1 if it has no key */
  at: number
  onSave: () => void
  onRemove: () => void
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [state, setState] = useState<'idle' | 'testing' | 'refused'>('idle')
  const connected = at >= 0
  // the mock refuses a key that starts with "bad", to show a failed test
  const test = () => {
    setState('testing')
    window.setTimeout(() => {
      if (value.trim().startsWith('bad')) return setState('refused')
      setState('idle')
      setValue('')
      setOpen(false)
      onSave()
    }, 1400)
  }
  if (connected) {
    return (
      <li className="py-3">
        <div className="flex flex-wrap items-center gap-x-2">
          <Logo provider={provider} />
          <span className="text-sm font-semibold text-gray-900">{provider.name}</span>
          <CheckMark className="h-3.5 w-3.5 text-green-700" />
          <Badge tone={at === 0 ? 'blue' : 'gray'}>{at === 0 ? 'first choice' : `choice ${at + 1}`}</Badge>
          <button className={`ml-auto ${QUIET}`} onClick={onRemove}>
            remove
          </button>
        </div>
        <p className="pt-1 pl-8 text-xs text-gray-500">
          <span className="font-mono">••••••••a91f</span> · {coverage(provider.id)} of the {CHAINS.length} chains ·
          tested: {CHECKS.join(', ')}
        </p>
      </li>
    )
  }
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <Logo provider={provider} />
          {provider.name}
        </span>
        {!open && (
          <button className={PLAIN} onClick={() => setOpen(true)}>
            Connect
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 rounded-2xl bg-gray-50 px-4 py-3.5 ring-1 ring-gray-200">
          <label className="block">
            <span className={LABEL}>{provider.gives === 'key' ? 'API key' : 'HTTP URL of your endpoint'}</span>
            <input
              value={value}
              type="password"
              placeholder={provider.placeholder}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                setValue(event.target.value)
                setState('idle')
              }}
              onKeyDown={(event) => event.key === 'Enter' && value.trim() && test()}
              className={`mt-1 bg-white ${INPUT}`}
            />
          </label>
          <p className="pt-1.5 text-xs text-gray-500">
            {provider.gives === 'url' && 'The URL holds the name and the token of the endpoint. '}
            Get one from <span className={LINK}>{provider.keysUrl} ↗</span>
          </p>
          {state === 'refused' && (
            <p className="pt-2 text-xs font-medium text-light-coral-800">
              {provider.name} refused the key (HTTP 401). The key is not saved.
            </p>
          )}
          <div className="flex items-center gap-3 pt-3">
            <button className={BUTTON} disabled={!value.trim() || state === 'testing'} onClick={test}>
              Test and save
            </button>
            <button className={PLAIN} onClick={() => setOpen(false)}>
              Cancel
            </button>
            {state === 'testing' && (
              <span className="flex items-center gap-2 text-xs text-gray-600">
                <Spinner /> testing
              </span>
            )}
          </div>
        </div>
      )}
    </li>
  )
}

function CustomRow({ rpc, onRemove }: { rpc: CustomRpc; onRemove: () => void }) {
  return (
    <div className="py-3.5">
      <div className="flex items-baseline justify-between gap-4">
        <p className="min-w-0 font-mono text-[13px] break-all text-gray-900">{rpc.url}</p>
        <button className={`shrink-0 ${QUIET}`} onClick={onRemove}>
          remove
        </button>
      </div>
      {rpc.headers.length > 0 && (
        <p className="pt-1 text-xs text-gray-500">
          headers:{' '}
          {rpc.headers.map((header) => (
            <span key={header.name} className="pr-2 font-mono">
              {header.name}: ••••
            </span>
          ))}
        </p>
      )}
      <p className="flex flex-wrap gap-1.5 pt-1.5">
        {rpc.chains.map((id) => (
          <span key={id} className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
            {chainOf(id)?.name ?? `chain ${id}`}
          </span>
        ))}
      </p>
    </div>
  )
}

export function Rpcs({ app, onApp }: { app: AppState; onApp: (next: AppState) => void }) {
  const [adding, setAdding] = useState(false)
  const none = app.providers.length === 0 && app.customRpcs.length === 0
  return (
    <>
      <PageTitle title="RPCs">
        For each chain, Onay uses the first that exists: a custom RPC, a provider, a free endpoint.
      </PageTitle>

      <Card title="Providers" note={none && <span className="text-xs font-medium text-amber-700">no key yet</span>}>
        <Text>One key gives an endpoint for each chain that the provider has.</Text>
        <ul className="divide-y divide-gray-100 border-y border-gray-100">
          {PROVIDERS.map((provider) => (
            <ProviderRow
              key={provider.id}
              provider={provider}
              at={app.providers.indexOf(provider.id)}
              onSave={() => onApp({ ...app, providers: [...app.providers, provider.id], chain: 'synced' })}
              onRemove={() => onApp({ ...app, providers: app.providers.filter((id) => id !== provider.id) })}
            />
          ))}
        </ul>
        <p className="pt-3 text-xs text-gray-500">Keys stay on this machine.</p>
      </Card>

      <Card title="Custom RPCs">
        <Text>Your own node, or another provider. On its chains it comes before the providers.</Text>
        {app.customRpcs.length > 0 && (
          <div className="divide-y divide-gray-100 border-y border-gray-100">
            {app.customRpcs.map((rpc) => (
              <CustomRow
                key={rpc.id}
                rpc={rpc}
                onRemove={() => onApp({ ...app, customRpcs: app.customRpcs.filter((other) => other.id !== rpc.id) })}
              />
            ))}
          </div>
        )}
        {adding ? (
          <CustomRpcForm
            onCancel={() => setAdding(false)}
            onSave={(rpc) => {
              onApp({ ...app, customRpcs: [...app.customRpcs, rpc] })
              setAdding(false)
            }}
          />
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="mt-2 w-full cursor-pointer rounded-xl border border-dashed border-gray-300 px-4 py-2.5 text-left text-sm text-gray-500 hover:border-cerulean-blue-400 hover:text-cerulean-blue-600"
          >
            + Add a custom RPC
          </button>
        )}
      </Card>
    </>
  )
}
