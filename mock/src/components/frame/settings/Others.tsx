// The small sections of the settings: Clear Signing, the browser, and the app.
import { useState } from 'react'
import { ThirdPartyIcon } from '../../Icons'
import { CheckMark, Spinner } from '../../cases/marks'
import type { AppState } from '../state'
import { BUTTON, Card, INPUT, LABEL, LINK, PageTitle, QUIET, Text } from './parts'

// the one auditor that the registry holds on 2026-12-11
const REGISTRY_AUDITORS = [
  { address: '0x3846c3A30E62075Fa916216b35EF04B8F53931f6', name: 'Patrick Collins', organization: 'Cyfrin' },
]

const REGISTRY_MARK = (
  <ThirdPartyIcon className="h-3.5 w-3.5 shrink-0" title="From the registry on GitHub, not checked here" />
)

export function ClearSigning({ app, onApp }: { app: AppState; onApp: (next: AppState) => void }) {
  const [draft, setDraft] = useState('')
  const [auditor] = REGISTRY_AUDITORS
  return (
    <>
      <PageTitle title="Clear Signing" />
      <Card title="Trusted auditors">
        <Text>
          Onay counts a descriptor as reviewed only after an auditor that you trust attested it (ERC-8176). Each auditor
          signs with an Ethereum address.
        </Text>
        {app.auditors ? (
          <div className="flex items-baseline justify-between gap-4 border-y border-gray-100 py-3">
            <div className="min-w-0">
              <p className="font-mono text-[13px] break-all text-gray-800">{auditor.address}</p>
              <p className="flex items-center gap-1.5 pt-0.5 text-xs text-gray-700">
                {REGISTRY_MARK}
                {auditor.name} <span className="text-gray-500">· {auditor.organization}</span>
                <span className="text-gray-400">· as the registry says</span>
              </p>
            </div>
            <button className={QUIET} onClick={() => onApp({ ...app, auditors: false })}>
              remove
            </button>
          </div>
        ) : (
          <p className="rounded-lg border-l-2 border-amber-400 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
            No auditor is trusted: each descriptor shows as a preview.
          </p>
        )}

        <div className="mt-4 rounded-2xl bg-gray-50 px-4 py-3.5 ring-1 ring-gray-200">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-sm font-medium text-gray-900">Auditors in the registry</p>
            <button className={QUIET}>refresh</button>
          </div>
          <p className="flex items-start gap-1.5 pt-1 text-xs leading-relaxed text-gray-500">
            <span className="pt-0.5">{REGISTRY_MARK}</span>
            <span>
              The names are a claim of the registry on GitHub. Onay does not check who holds an address. See the{' '}
              <span className={LINK}>directory of the registry ↗</span>
            </span>
          </p>
          <ul className="mt-2 divide-y divide-gray-200 border-t border-gray-200">
            {REGISTRY_AUDITORS.map((listed) => (
              <li key={listed.address} className="flex items-center justify-between gap-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm text-gray-900">
                    {listed.name} <span className="text-gray-500">· {listed.organization}</span>
                  </p>
                  <p className="font-mono text-xs break-all text-gray-600">{listed.address}</p>
                </div>
                {app.auditors ? (
                  <span className="flex shrink-0 items-center gap-1 text-xs text-gray-500">
                    <CheckMark className="h-3.5 w-3.5 text-green-700" /> trusted
                  </span>
                ) : (
                  <button className={`shrink-0 ${BUTTON}`} onClick={() => onApp({ ...app, auditors: true })}>
                    Trust
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-end gap-3 pt-4">
          <label className="block min-w-0 flex-1">
            <span className={LABEL}>Or give the address of an auditor</span>
            <input
              value={draft}
              placeholder="0x…"
              spellCheck={false}
              onChange={(event) => setDraft(event.target.value)}
              className={`mt-1 ${INPUT}`}
            />
          </label>
          <button
            className={BUTTON}
            disabled={!draft.trim()}
            onClick={() => {
              setDraft('')
              onApp({ ...app, auditors: true })
            }}
          >
            Add
          </button>
        </div>
      </Card>
    </>
  )
}

export function Browser({ app, onApp }: { app: AppState; onApp: (next: AppState) => void }) {
  const [details, setDetails] = useState(false)
  return (
    <>
      <PageTitle title="Browser" />
      <Card title="Browser extension">
        <Text>The extension gives each request of a site to this app. It cannot sign.</Text>
        <div className="border-y border-gray-100 py-3">
          {app.extension === 'connected' && (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-gray-900">
              <CheckMark className="h-3.5 w-3.5 text-green-700" />
              <span className="font-medium">Chrome</span>
              <span className="text-gray-600">paired · connected</span>
            </p>
          )}
          {app.extension === 'pairing' && (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-gray-900">
              <Spinner />
              <span className="font-medium">Chrome</span>
              <span className="text-gray-600">waits for pairing. The code is on the home page.</span>
            </p>
          )}
          {app.extension === 'none' && (
            <p className="text-sm text-gray-600">
              No browser is connected. Get the extension from <span className={LINK}>onay.sh ↗</span>
              <button className={`ml-3 ${QUIET}`} onClick={() => onApp({ ...app, extension: 'pairing' })}>
                (mock: an extension asks to pair)
              </button>
            </p>
          )}
        </div>
        <button className={`mt-3 ${QUIET}`} onClick={() => setDetails(!details)} aria-expanded={details}>
          {details ? 'hide the details of the link' : 'show the details of the link'}
        </button>
        {details && (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 pt-3 font-mono text-xs break-all text-gray-800">
            <dt className="text-gray-500">socket</dt>
            <dd>/Users/you/Library/Application Support/sh.onay.app/onay.sock</dd>
            <dt className="text-gray-500">relay</dt>
            <dd>/Applications/Onay.app/Contents/MacOS/onay-relay</dd>
            <dt className="text-gray-500">host manifests</dt>
            <dd>~/Library/Application Support/Google/Chrome/NativeMessagingHosts/sh.onay.relay.json (written)</dd>
            <dt className="text-gray-500">connections</dt>
            <dd>
              {app.extension === 'none'
                ? 'none'
                : `Chrome (${app.extension === 'pairing' ? 'waits for pairing' : 'paired'})`}
            </dd>
          </dl>
        )}
      </Card>
    </>
  )
}

export function AppSection({ app }: { app: AppState }) {
  return (
    <>
      <PageTitle title="App" />
      <Card title="Onay 0.4.0" note={<button className={QUIET}>check now</button>}>
        {app.update ? (
          <p className="text-sm text-amber-800">
            GitHub lists a newer release: <span className="font-mono">0.5.0</span>. Get it from{' '}
            <span className={LINK}>onay.sh ↗</span>
          </p>
        ) : (
          <p className="text-sm text-gray-600">This is the latest release, according to GitHub.</p>
        )}
        <p className="pt-1 font-mono text-xs text-gray-400">checked 7 December 2026, 14:02</p>
      </Card>
    </>
  )
}
