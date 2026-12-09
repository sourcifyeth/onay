// The RPCs section of the settings: the providers that take a key of the
// user, and the custom RPCs that the user describes in full. A key or an
// endpoint is saved only after it passed a test.

import { useState, useSyncExternalStore } from 'react'
import { rpcSettingsStore, saveRpcSettings } from '../chains.ts'
import { ExternalLink } from '../ExternalLink.tsx'
import { Spinner } from '../review/parts.tsx'
import { CATALOG, catalogChain } from '../rpc/catalog.ts'
import { checkEndpoint, CHECKS } from '../rpc/check.ts'
import { coverage, endOf, endpointOf, PROVIDERS, readSecret, type Provider } from '../rpc/providers.ts'
import { withoutCustomRpc, withoutProvider, withProvider, type CustomRpc } from '../rpc/settings.ts'
import { knownChain, maskedUrl } from '../rpc/sources.ts'
import { hostOf } from '../url.ts'
import { CustomRpcForm } from './CustomRpcForm.tsx'
import { callEndpoint } from './endpoint.ts'
import {
  Badge,
  BUTTON,
  Card,
  CheckMark,
  DASHED,
  INPUT,
  LABEL,
  LINK,
  PageTitle,
  PLAIN,
  PROBLEM,
  QUIET,
  Text,
} from './parts.tsx'

// The test of a key runs on this chain. Each provider has it.
const TEST_CHAIN = 1

// The logo of a provider, from the site of the provider.
function Logo({ provider }: { provider: Provider }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}providers/${provider.logo}`}
      alt=""
      className="h-6 w-6 shrink-0 rounded-md object-cover ring-1 ring-black/5"
    />
  )
}

// One provider. Without a key the row is one line with a button. The
// button opens the field for the key.
function ProviderRow({ provider }: { provider: Provider }) {
  const settings = useSyncExternalStore(rpcSettingsStore.subscribe, rpcSettingsStore.getSnapshot)
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [state, setState] = useState<{ step: 'idle' | 'testing' } | { step: 'failed'; problem: string }>({
    step: 'idle',
  })
  // The place of the provider among the ones with a key.
  const at = settings.providers.findIndex((saved) => saved.id === provider.id)
  const saved = settings.providers[at]

  const test = async () => {
    const read = readSecret(provider.id, value)
    if (!read.ok) return setState({ step: 'failed', problem: read.problem })
    const chain = catalogChain(TEST_CHAIN)
    const url = chain && endpointOf(provider.id, read.secret, chain)
    if (!url) return setState({ step: 'failed', problem: `Onay has no ${provider.name} endpoint to test the key on.` })
    setState({ step: 'testing' })
    const check = await checkEndpoint({ url, headers: [] }, TEST_CHAIN, callEndpoint)
    if (!check.ok) return setState({ step: 'failed', problem: check.problem })
    saveRpcSettings(withProvider(rpcSettingsStore.getSnapshot(), provider.id, read.secret))
    setState({ step: 'idle' })
    setValue('')
    setOpen(false)
  }

  if (saved) {
    return (
      <li className="py-3">
        <div className="flex flex-wrap items-center gap-x-2">
          <Logo provider={provider} />
          <span className="text-sm font-semibold text-gray-900">{provider.name}</span>
          <CheckMark />
          <Badge tone={at === 0 ? 'blue' : 'gray'}>{at === 0 ? 'first choice' : `choice ${at + 1}`}</Badge>
          <button
            className={`ml-auto ${QUIET}`}
            onClick={() => saveRpcSettings(withoutProvider(settings, provider.id))}
          >
            remove
          </button>
        </div>
        <p className="pt-1 pl-8 text-xs text-gray-500">
          <span className="font-mono">••••••••{endOf(provider.id, saved.secret)}</span> ·{' '}
          {coverage(provider.id, CATALOG)} of the {CATALOG.length} chains · tested before the save: {CHECKS.join(', ')}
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
                setState({ step: 'idle' })
              }}
              onKeyDown={(event) => event.key === 'Enter' && value.trim() && state.step !== 'testing' && void test()}
              className={`mt-1 bg-white ${INPUT}`}
            />
          </label>
          <p className="pt-1.5 text-xs leading-relaxed text-gray-500">
            {provider.gives === 'url' &&
              'The URL holds the name and the token of the endpoint. Onay builds the endpoint of each chain from them, so the endpoint must be a multichain one. Add an endpoint for one chain as a custom RPC. '}
            Get one from{' '}
            <ExternalLink href={provider.keysUrl} className={LINK}>
              {hostOf(provider.keysUrl)} ↗
            </ExternalLink>
          </p>
          {state.step === 'failed' && (
            <p role="alert" className={`pt-2 ${PROBLEM}`}>
              {state.problem} The key is not saved.
            </p>
          )}
          <div className="flex items-center gap-3 pt-3">
            <button className={BUTTON} disabled={!value.trim() || state.step === 'testing'} onClick={() => void test()}>
              Test and save
            </button>
            <button className={PLAIN} onClick={() => setOpen(false)}>
              Cancel
            </button>
            {state.step === 'testing' && (
              <span className="flex items-center gap-2 text-xs text-gray-600">
                <Spinner /> testing on Ethereum Mainnet
              </span>
            )}
          </div>
        </div>
      )}
    </li>
  )
}

function CustomRow({ rpc }: { rpc: CustomRpc }) {
  const settings = useSyncExternalStore(rpcSettingsStore.subscribe, rpcSettingsStore.getSnapshot)
  return (
    <div className="py-3.5">
      <div className="flex items-baseline justify-between gap-4">
        <p className="min-w-0 font-mono text-[13px] break-all text-gray-900">{maskedUrl(rpc.url)}</p>
        <button className={`shrink-0 ${QUIET}`} onClick={() => saveRpcSettings(withoutCustomRpc(settings, rpc.id))}>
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
        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
          {knownChain(rpc.chainId, settings)?.name ?? `chain ${rpc.chainId}`}
        </span>
      </p>
    </div>
  )
}

export function Rpcs() {
  const settings = useSyncExternalStore(rpcSettingsStore.subscribe, rpcSettingsStore.getSnapshot)
  const [adding, setAdding] = useState(false)
  const none = settings.providers.length === 0 && settings.customRpcs.length === 0
  return (
    <>
      <PageTitle title="RPCs">
        For each chain, Onay uses the first that exists: a custom RPC, a provider, a free endpoint.
      </PageTitle>

      <Card title="Providers" note={none && <span className="text-xs font-medium text-amber-700">no key yet</span>}>
        <Text>One key gives an endpoint for each chain that the provider has.</Text>
        <ul className="divide-y divide-gray-100 border-y border-gray-100">
          {PROVIDERS.map((provider) => (
            <ProviderRow key={provider.id} provider={provider} />
          ))}
        </ul>
        <p className="pt-3 text-xs leading-relaxed text-gray-500">
          Keys stay on this machine, in the local storage of the app: a plain file that other programs of your user can
          read.
        </p>
      </Card>

      <Card title="Custom RPCs">
        <Text>Your own node, or another provider. On its chain it comes before the providers.</Text>
        {settings.customRpcs.length > 0 && (
          <div className="divide-y divide-gray-100 border-y border-gray-100">
            {settings.customRpcs.map((rpc) => (
              <CustomRow key={rpc.id} rpc={rpc} />
            ))}
          </div>
        )}
        {adding ? (
          <CustomRpcForm onDone={() => setAdding(false)} />
        ) : (
          <button onClick={() => setAdding(true)} className={DASHED}>
            + Add a custom RPC
          </button>
        )}
      </Card>
    </>
  )
}
