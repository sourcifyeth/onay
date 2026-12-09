// The form for a custom RPC: a URL, the headers that the RPC needs, and the chains that it serves.
// The RPCs section uses it with a field for the chains. A chain of the Chains section uses it for
// that chain alone.
import { useState } from 'react'
import { CHAINS, chainOf } from '../chains'
import type { CustomRpc } from '../state'
import { BUTTON, INPUT, LABEL, PLAIN, QUIET } from './parts'

/** a field that finds chains by name or by chain id, and the chains that the user chose */
function ChainPicker({ chosen, onChange }: { chosen: number[]; onChange: (chains: number[]) => void }) {
  const [query, setQuery] = useState('')
  const words = query.trim().toLowerCase()
  // a chain whose name starts with the words comes before one that only holds them
  const found =
    words === ''
      ? []
      : CHAINS.filter(
          (chain) =>
            !chosen.includes(chain.id) &&
            (chain.name.toLowerCase().includes(words) || String(chain.id).startsWith(words)),
        )
          .sort(
            (a, b) => Number(b.name.toLowerCase().startsWith(words)) - Number(a.name.toLowerCase().startsWith(words)),
          )
          .slice(0, 6)
  return (
    <div>
      {chosen.length > 0 && (
        <p className="flex flex-wrap gap-1.5 pb-2">
          {chosen.map((id) => (
            <span
              key={id}
              className="flex items-center gap-1 rounded-full bg-cerulean-blue-100 py-0.5 pr-1 pl-2.5 text-xs font-medium text-cerulean-blue-700"
            >
              {chainOf(id)?.name ?? `chain ${id}`}
              <button
                aria-label="Remove the chain"
                onClick={() => onChange(chosen.filter((other) => other !== id))}
                className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full leading-none hover:bg-cerulean-blue-200"
              >
                ×
              </button>
            </span>
          ))}
        </p>
      )}
      <input
        value={query}
        placeholder="Name or chain id, for example Base or 8453"
        aria-label="Find a chain"
        spellCheck={false}
        onChange={(event) => setQuery(event.target.value)}
        className={INPUT}
      />
      {found.length > 0 && (
        <ul className="mt-1 overflow-hidden rounded-lg border border-gray-200">
          {found.map((chain) => (
            <li key={chain.id}>
              <button
                onClick={() => {
                  onChange([...chosen, chain.id])
                  setQuery('')
                }}
                className="flex w-full cursor-pointer items-baseline gap-2 px-3 py-1.5 text-left text-sm hover:bg-gray-50"
              >
                <span className="text-gray-900">{chain.name}</span>
                <span className="font-mono text-xs text-gray-400">chain id {chain.id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {words !== '' && found.length === 0 && (
        <p className="pt-1 text-xs text-gray-500">No chain of the list has this name or this id.</p>
      )}
    </div>
  )
}

/** the form for a new custom RPC. With `chain`, the RPC is for that chain only and the form asks for no chain. */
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
  const [chains, setChains] = useState<number[]>(chain === undefined ? [] : [chain])
  const valid = /^https?:\/\/\S+$/.test(url.trim()) && chains.length > 0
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
      {chain === undefined && (
        <div>
          <p className={`pb-1 ${LABEL}`}>Chains that this RPC serves</p>
          <ChainPicker chosen={chains} onChange={setChains} />
        </div>
      )}
      <div className="flex gap-3">
        <button
          className={BUTTON}
          disabled={!valid}
          onClick={() =>
            onSave({
              id: `custom-${Date.now()}`,
              url: url.trim(),
              headers: headers.filter((header) => header.name.trim() !== ''),
              chains,
            })
          }
        >
          Test and save
        </button>
        <button className={PLAIN} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}
