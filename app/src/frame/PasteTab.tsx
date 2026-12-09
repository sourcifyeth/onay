// The page behind the "+" of the tab row: the user pastes a request, and
// Onay checks it as it checks the request of a site. The request then
// takes the place of this page in the tab row.

import { invoke } from '@tauri-apps/api/core'
import { useState } from 'react'
import { EXAMPLES } from '../examples.ts'
import { errorText } from '../gates/gate.ts'
import type { AddRequestArgs } from '../messages.ts'
import { needsSafeFields, readPaste } from '../paste.ts'
import { Section } from '../review/parts.tsx'

const INPUT =
  'rounded-lg border border-gray-300 bg-gray-50 px-3 py-1.5 font-mono text-xs placeholder:text-gray-400 focus:border-cerulean-blue-400 focus:outline-none'

export function PasteTab() {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [safe, setSafe] = useState({ chainId: '', address: '' })
  const asksSafe = needsSafeFields(text)

  const submit = async () => {
    try {
      await invoke('add_request', readPaste(text, asksSafe ? safe : undefined) satisfies AddRequestArgs)
      setError(null)
      setText('')
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <header className="px-6 pb-7 @min-[800px]:px-9">
        <p className="text-xl font-semibold text-gray-900">Check a request yourself</p>
        <p className="pt-1.5 text-sm leading-relaxed text-gray-600">For a request that no site sent.</p>
      </header>
      <Section title="Request">
        <p className="text-sm leading-relaxed text-gray-600">
          A raw transaction (RLP-encoded, signed or unsigned, as <code>cast mktx</code> gives it), a transaction as
          JSON, or a JSON-RPC request. Typed data goes in a JSON-RPC request, with the account that signs it. A
          transaction that the Safe app copies as JSON works too.
        </p>
        <p className="flex flex-wrap items-center gap-1.5 pt-3 text-xs text-gray-500">
          Examples:
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => {
                setText(example.text)
                setError(null)
              }}
              className="cursor-pointer rounded-full border border-gray-300 px-2.5 py-0.5 text-gray-700 hover:border-cerulean-blue-400 hover:text-cerulean-blue-600"
            >
              {example.label}
            </button>
          ))}
        </p>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="0x02f8… or { … }"
          aria-label="The request"
          spellCheck={false}
          rows={8}
          className="mt-3 w-full resize-y rounded-xl border border-gray-300 bg-gray-50 p-3 font-mono text-xs placeholder:text-gray-400 focus:border-cerulean-blue-400 focus:outline-none"
        />
        {asksSafe && (
          <div className="mt-3 rounded-xl bg-gray-50 px-4 py-3 ring-1 ring-gray-200">
            <p className="text-sm text-gray-600">
              This is a transaction of a Safe. It names no chain and no Safe, so give both. Onay then checks the call
              that the Safe makes.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <input
                value={safe.chainId}
                onChange={(event) => setSafe({ ...safe, chainId: event.target.value })}
                placeholder="chain ID, such as 1"
                aria-label="Chain ID"
                inputMode="numeric"
                spellCheck={false}
                className={`w-40 bg-white ${INPUT}`}
              />
              <input
                value={safe.address}
                onChange={(event) => setSafe({ ...safe, address: event.target.value })}
                placeholder="0x… address of the Safe"
                aria-label="Address of the Safe"
                spellCheck={false}
                className={`min-w-0 flex-1 bg-white ${INPUT}`}
              />
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="pt-2 text-sm text-light-coral-800">
            {error}
          </p>
        )}
        <button
          className="mt-3 cursor-pointer rounded-lg bg-cerulean-blue-500 px-5 py-2 text-sm font-medium text-white hover:bg-cerulean-blue-600 disabled:cursor-default disabled:opacity-40"
          disabled={!text.trim()}
          onClick={submit}
        >
          Check
        </button>
      </Section>
    </div>
  )
}
