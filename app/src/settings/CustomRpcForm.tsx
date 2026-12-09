// The form for a custom RPC: a URL and the headers that the RPC needs.
// "Test and save" asks the endpoint which chain it serves, so the user
// names no chain. A chain that is not in the chain list gets a name. An
// endpoint that fails the test is not saved.

import { useState } from 'react'
import { rpcSettingsStore, saveRpcSettings } from '../chains.ts'
import { Spinner } from '../review/parts.tsx'
import { isHeliosChain } from '../rpc/catalog.ts'
import { checkEndpoint, type Endpoint } from '../rpc/check.ts'
import { isHeader, isRemoteHttp, isRpcUrl, MAX_HEADERS, withCustomRpc, withEdit, type Header } from '../rpc/settings.ts'
import { knownChain } from '../rpc/sources.ts'
import { callEndpoint } from './endpoint.ts'
import { BUTTON, INPUT, LABEL, PLAIN, PROBLEM, QUIET } from './parts.tsx'

type State =
  | { step: 'idle' }
  | { step: 'testing' }
  | { step: 'failed'; problem: string }
  // The endpoint passed the test, and its chain is not in the list.
  | { step: 'name'; chainId: number; endpoint: Endpoint }

// With `chain`, the RPC must serve that chain, and the chain uses it from
// then on.
export function CustomRpcForm({ chain, onDone }: { chain?: number; onDone: () => void }) {
  const [url, setUrl] = useState('')
  const [headers, setHeaders] = useState<Header[]>([])
  const [name, setName] = useState('')
  const [state, setState] = useState<State>({ step: 'idle' })
  const endpoint = { url: url.trim(), headers: headers.filter((header) => header.name.trim() !== '') }
  const badHeader = endpoint.headers.find((header): boolean => !isHeader(header))
  const remoteHttp = isRemoteHttp(endpoint.url)
  const valid = isRpcUrl(endpoint.url) && !remoteHttp && !badHeader
  const testing = state.step === 'testing'
  const edit = () => setState({ step: 'idle' })
  const setHeader = (at: number, part: Partial<Header>) => {
    setHeaders(headers.map((header, index) => (index === at ? { ...header, ...part } : header)))
    edit()
  }

  // `tested` is the endpoint that passed the test. The settings are the
  // ones of this moment: another form can save during the test.
  const save = (chainId: number, chainName: string | null, tested: Endpoint) => {
    const next = withCustomRpc(rpcSettingsStore.getSnapshot(), { chainId, ...tested }, chainName)
    if (!next) return setState({ step: 'failed', problem: 'The settings have no room for one more custom RPC.' })
    // An RPC that the user adds at a chain is the choice of that chain.
    saveRpcSettings(chain === undefined ? next.settings : withEdit(next.settings, chain, { rpc: next.id }))
    onDone()
  }

  const test = async () => {
    const tested = endpoint
    setState({ step: 'testing' })
    const check = await checkEndpoint(tested, chain ?? null, callEndpoint)
    if (!check.ok) return setState({ step: 'failed', problem: check.problem })
    if (isHeliosChain(check.chainId) && tested.headers.length > 0) {
      return setState({
        step: 'failed',
        problem: `Helios proves chain ${check.chainId}, and Helios cannot send a header. Give an endpoint that needs none.`,
      })
    }
    if (knownChain(check.chainId, rpcSettingsStore.getSnapshot())) save(check.chainId, null, tested)
    else setState({ step: 'name', chainId: check.chainId, endpoint: tested })
  }

  return (
    <div className="mt-3 flex flex-col gap-4 rounded-2xl bg-gray-50 px-4 py-4 ring-1 ring-gray-200">
      <label className="block">
        <span className={LABEL}>URL</span>
        <input
          value={url}
          placeholder="https://…"
          spellCheck={false}
          autoComplete="off"
          disabled={testing}
          onChange={(event) => {
            setUrl(event.target.value)
            edit()
          }}
          className={`mt-1 bg-white ${INPUT}`}
        />
      </label>
      <div>
        <p className={LABEL}>Headers</p>
        {headers.map((header, at) => (
          <div key={at} className="flex items-center gap-2 pt-2">
            <input
              value={header.name}
              placeholder="name, for example x-api-key"
              aria-label="Name of the header"
              spellCheck={false}
              disabled={testing}
              onChange={(event) => setHeader(at, { name: event.target.value })}
              className={`w-2/5 bg-white ${INPUT}`}
            />
            <input
              value={header.value}
              type="password"
              placeholder="value"
              aria-label="Value of the header"
              autoComplete="off"
              spellCheck={false}
              disabled={testing}
              onChange={(event) => setHeader(at, { value: event.target.value })}
              className={`bg-white ${INPUT}`}
            />
            <button
              className={QUIET}
              disabled={testing}
              onClick={() => {
                setHeaders(headers.filter((_, index) => index !== at))
                edit()
              }}
            >
              remove
            </button>
          </div>
        ))}
        {headers.length < MAX_HEADERS && (
          <button className={`mt-2 ${QUIET}`} onClick={() => setHeaders([...headers, { name: '', value: '' }])}>
            + add a header
          </button>
        )}
        {remoteHttp && (
          <p className={`pt-1.5 ${PROBLEM}`}>
            An http address works only on this machine (localhost or 127.0.0.1). Give an https URL.
          </p>
        )}
        {badHeader && (
          <p className={`pt-1.5 ${PROBLEM}`}>
            The header "{badHeader.name}" has a name or a value that a request cannot carry.
          </p>
        )}
      </div>
      <p className="text-xs leading-relaxed text-gray-500">
        {chain === undefined
          ? 'Onay asks the endpoint which chain it serves, so you name no chain. '
          : `The endpoint must serve chain ${chain}. `}
        The URL and the headers stay on this machine. A chain that Helios proves takes no RPC with headers.
      </p>
      {state.step === 'name' && (
        <label className="block">
          <span className={LABEL}>
            The endpoint serves chain {state.chainId}, which is not in the chain list. Name of the chain
          </span>
          <input
            value={name}
            placeholder={`Chain ${state.chainId}`}
            spellCheck={false}
            onChange={(event) => setName(event.target.value)}
            className={`mt-1 bg-white ${INPUT}`}
          />
          <span className="block pt-1.5 text-xs text-gray-500">
            Sourcify does not have this chain, so Onay cannot check the source code of its contracts.
          </span>
        </label>
      )}
      {state.step === 'failed' && (
        <p role="alert" className={PROBLEM}>
          {state.problem} The RPC is not saved.
        </p>
      )}
      <div className="flex items-center gap-3">
        {state.step === 'name' ? (
          <button className={BUTTON} onClick={() => save(state.chainId, name, state.endpoint)}>
            Add the chain and save
          </button>
        ) : (
          <button className={BUTTON} disabled={!valid || testing} onClick={() => void test()}>
            Test and save
          </button>
        )}
        <button className={PLAIN} onClick={onDone}>
          Cancel
        </button>
        {state.step === 'testing' && (
          <span className="flex items-center gap-2 text-xs text-gray-600">
            <Spinner /> testing
          </span>
        )}
      </div>
    </div>
  )
}
