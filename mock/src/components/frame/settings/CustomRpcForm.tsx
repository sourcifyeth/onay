// The form for a custom RPC: a URL and the headers that the RPC needs. The user names no chain:
// "Test and save" asks the endpoint which chain it serves. A chain of the Chains section uses the
// form for that chain alone, and the endpoint must then serve that chain.
import { useState } from 'react'
import { Spinner } from '../../cases/marks'
import { CHAINS } from '../chains'
import type { CustomRpc } from '../state'
import { BUTTON, INPUT, LABEL, PLAIN, QUIET } from './parts'

/**
 * The chain that the endpoint serves. The app asks the endpoint (eth_chainId). The mock reads it
 * from the URL: the first chain whose name is in the URL, else Ethereum Mainnet.
 */
const servedBy = (url: string) => {
  const text = url.toLowerCase()
  const found = CHAINS.find((chain) => chain.id !== 1 && text.includes(chain.name.toLowerCase().split(' ')[0]))
  return found?.id ?? 1
}

/** the form for a new custom RPC. With `chain`, the RPC must serve that chain. */
export function CustomRpcForm({
  chain,
  onSave,
  onCancel,
}: {
  chain?: number
  onSave: (rpc: CustomRpc) => void
  onCancel: () => void
}) {
  const [url, setUrl] = useState('')
  const [headers, setHeaders] = useState<CustomRpc['headers']>([])
  const [testing, setTesting] = useState(false)
  const valid = /^https?:\/\/\S+$/.test(url.trim())
  // the mock waits a moment, as the test of the endpoint does
  const test = () => {
    setTesting(true)
    window.setTimeout(
      () =>
        onSave({
          id: `custom-${Date.now()}`,
          url: url.trim(),
          headers: headers.filter((header) => header.name.trim() !== ''),
          chains: [chain ?? servedBy(url)],
        }),
      1200,
    )
  }
  const setHeader = (at: number, part: Partial<CustomRpc['headers'][number]>) =>
    setHeaders(headers.map((header, index) => (index === at ? { ...header, ...part } : header)))
  return (
    <div className="mt-3 flex flex-col gap-4 rounded-2xl bg-gray-50 px-4 py-4 ring-1 ring-gray-200">
      <label className="block">
        <span className={LABEL}>URL</span>
        <input
          value={url}
          placeholder="https://…"
          spellCheck={false}
          onChange={(event) => setUrl(event.target.value)}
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
              onChange={(event) => setHeader(at, { value: event.target.value })}
              className={`bg-white ${INPUT}`}
            />
            <button className={QUIET} onClick={() => setHeaders(headers.filter((_, index) => index !== at))}>
              remove
            </button>
          </div>
        ))}
        <button className={`mt-2 ${QUIET}`} onClick={() => setHeaders([...headers, { name: '', value: '' }])}>
          + add a header
        </button>
      </div>
      <p className="text-xs leading-relaxed text-gray-500">
        {chain === undefined
          ? 'Onay asks the endpoint which chain it serves, so you name no chain. '
          : 'The endpoint must serve this chain. '}
        A chain that Helios proves takes no RPC with headers.
      </p>
      <div className="flex items-center gap-3">
        <button className={BUTTON} disabled={!valid || testing} onClick={test}>
          Test and save
        </button>
        <button className={PLAIN} onClick={onCancel}>
          Cancel
        </button>
        {testing && (
          <span className="flex items-center gap-2 text-xs text-gray-600">
            <Spinner /> testing
          </span>
        )}
      </div>
    </div>
  )
}
