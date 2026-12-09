// The small sections of the settings: Clear Signing, the browser, and the app.
import { useState } from 'react'
import { ThirdPartyIcon } from '../../Icons'
import { CheckMark, Spinner } from '../../cases/marks'
import type { AppState } from '../state'
import { BUTTON, Card, INPUT, LABEL, LINK, PageTitle, QUIET, Text } from './parts'

export function ClearSigning({ app, onApp }: { app: AppState; onApp: (next: AppState) => void }) {
  const [draft, setDraft] = useState('')
  return (
    <>
      <PageTitle title="Clear Signing" />
      <Card title="Trusted auditors">
        <Text>
          Onay counts a descriptor as reviewed only after an auditor that you trust attested it. Find auditors in the{' '}
          <span className={LINK}>directory of the registry ↗</span>
        </Text>
        {app.auditors ? (
          <div className="flex items-baseline justify-between gap-4 border-y border-gray-100 py-3">
            <div className="min-w-0">
              <p className="font-mono text-[13px] break-all text-gray-800">
                0x2a1b8d5c7e9f4a6b3c0d1e2f3a4b5c6d7e8f9a0b
              </p>
              <p className="flex items-center gap-1.5 pt-0.5 text-xs text-gray-700">
                <ThirdPartyIcon
                  className="h-3.5 w-3.5 shrink-0"
                  title="From the registry on GitHub, not checked here"
                />
                Cyfrin · <span className="text-gray-400">as the registry says</span>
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
        <div className="flex items-end gap-3 pt-3">
          <label className="block min-w-0 flex-1">
            <span className={LABEL}>Address of the auditor</span>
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
