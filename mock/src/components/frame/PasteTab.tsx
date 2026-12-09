// The page behind the "+" of the tab row: the user pastes a request, and Onay checks it as it
// checks the request of a site. The request then takes the place of this page in the tab row.
import { useState } from 'react'
import { Section } from '../review/parts'

const EXAMPLES: { label: string; caseId: string; text: string }[] = [
  {
    label: 'raw transaction',
    caseId: 'usdc-transfer',
    text: '0x02f8b00181d4843b9aca008504a817c80082fde894a0b86991c6218b36c1d19d4a2e9eb0ce3606eb4880b844a9059cbb000000000000000000000000…',
  },
  {
    label: 'transaction as JSON',
    caseId: 'lido-stake',
    text: '{\n  "chainId": 1,\n  "from": "0x…",\n  "to": "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84",\n  "value": "0xde0b6b3a7640000",\n  "data": "0xa1903eab…"\n}',
  },
  {
    label: 'typed data',
    caseId: 'sign-permit',
    text: '{\n  "method": "eth_signTypedData_v4",\n  "params": ["0x…", { "primaryType": "Permit", "domain": { "name": "USD Coin" } }]\n}',
  },
  {
    label: 'Safe transaction',
    caseId: 'safe-exec',
    text: '{\n  "to": "0x…",\n  "value": "0",\n  "data": "0xa9059cbb…",\n  "operation": 0,\n  "nonce": 12\n}',
  },
]

export function PasteTab({ onCheck }: { onCheck: (caseId: string) => void }) {
  const [text, setText] = useState('')
  const [caseId, setCaseId] = useState(EXAMPLES[0].caseId)
  return (
    <div className="mx-auto w-full max-w-4xl">
      <header className="px-6 pb-7 @min-[800px]:px-9">
        <p className="text-xl font-semibold text-gray-900">Check a request yourself</p>
        <p className="pt-1.5 text-sm leading-relaxed text-gray-600">For a request that no site sent.</p>
      </header>
      <Section title="Request">
        <p className="text-sm leading-relaxed text-gray-600">
          A raw transaction, a transaction as JSON, or a JSON-RPC request.
        </p>
        <p className="flex flex-wrap items-center gap-1.5 pt-3 text-xs text-gray-500">
          Examples:
          {EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => {
                setText(example.text)
                setCaseId(example.caseId)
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
        <button
          className="mt-3 cursor-pointer rounded-lg bg-cerulean-blue-500 px-5 py-2 text-sm font-medium text-white hover:bg-cerulean-blue-600 disabled:cursor-default disabled:opacity-40"
          disabled={!text.trim()}
          onClick={() => onCheck(caseId)}
        >
          Check
        </button>
      </Section>
    </div>
  )
}
