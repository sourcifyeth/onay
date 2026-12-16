// The small sections of the settings: Clear Signing, the browser, and the
// app.

import { useEffect, useState, useSyncExternalStore } from 'react'
import { getAddress } from 'ethers'
import {
  attesterStore,
  AUDITORS_URL,
  fetchListed,
  fetchProfile,
  isAddress,
  saveAttesters,
  withAttester,
  type Listed,
  type Profile,
} from '../clear-signing/attesters.ts'
import { ExternalLink } from '../ExternalLink.tsx'
import { browserName } from '../frame/home.ts'
import { setupStore } from '../frame/setupStore.ts'
import { errorText } from '../gates/gate.ts'
import { ThirdPartyIcon } from '../Icons.tsx'
import type { Hex, Snapshot } from '../messages.ts'
import { Spinner } from '../review/parts.tsx'
import { DOWNLOAD_PAGE } from '../update.ts'
import { updateStore } from '../updateCheck.ts'
import { statusOf } from '../updateStore.ts'
import { BUTTON, Card, CheckMark, INPUT, LABEL, LINK, PageTitle, PROBLEM, QUIET, Text } from './parts.tsx'

// The profiles looked up in this session.
const profiles = new Map<Hex, Promise<Profile | null>>()

function useProfile(address: Hex): { profile: Profile | null; error: string | null; loading: boolean } {
  const [state, setState] = useState<{ profile: Profile | null; error: string | null; loading: boolean }>({
    profile: null,
    error: null,
    loading: true,
  })
  useEffect(() => {
    let current = true
    let lookup = profiles.get(address)
    if (!lookup) {
      lookup = fetchProfile(address, fetch)
      profiles.set(address, lookup)
    }
    lookup
      .then((profile) => current && setState({ profile, error: null, loading: false }))
      .catch((error: unknown) => {
        profiles.delete(address)
        if (current) setState({ profile: null, error: errorText(error), loading: false })
      })
    return () => {
      current = false
    }
  }, [address])
  return state
}

// The auditors of the registry, asked once in a session. A row of a
// trusted auditor takes its profile from this answer.
let listing: Promise<Listed[]> | undefined

function askListing(): Promise<Listed[]> {
  listing ??= fetchListed(fetch).then((listed) => {
    for (const { address, profile } of listed) if (profile) profiles.set(address, Promise.resolve(profile))
    return listed
  })
  return listing
}

type ListingState = { step: 'loading' } | { step: 'failed'; error: string } | { step: 'ready'; listed: Listed[] }

function useListing(): { state: ListingState; refresh: () => void } {
  const [state, setState] = useState<ListingState>({ step: 'loading' })
  const [round, setRound] = useState(0)
  useEffect(() => {
    let current = true
    askListing()
      .then((listed) => current && setState({ step: 'ready', listed }))
      .catch((error: unknown) => {
        listing = undefined
        if (current) setState({ step: 'failed', error: errorText(error) })
      })
    return () => {
      current = false
    }
  }, [round])
  const refresh = () => {
    listing = undefined
    setState({ step: 'loading' })
    setRound(round + 1)
  }
  return { state, refresh }
}

const REGISTRY_MARK = (
  <ThirdPartyIcon className="h-3.5 w-3.5 shrink-0" title="From the registry on GitHub, not checked here" />
)

// The auditors that the registry holds, each with a button that adds it
// to the trusted ones.
function RegistryAuditors({ attesters }: { attesters: Hex[] }) {
  const { state, refresh } = useListing()
  return (
    <div className="mt-4 rounded-2xl bg-gray-50 px-4 py-3.5 ring-1 ring-gray-200">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-sm font-medium text-gray-900">Auditors in the registry</p>
        <button className={QUIET} disabled={state.step === 'loading'} onClick={refresh}>
          refresh
        </button>
      </div>
      <p className="flex items-start gap-1.5 pt-1 text-xs leading-relaxed text-gray-500">
        <span className="pt-0.5">{REGISTRY_MARK}</span>
        <span>
          The names are a claim of the registry on GitHub. Onay does not check who holds an address. See the{' '}
          <ExternalLink href={AUDITORS_URL} className={LINK}>
            directory of the registry ↗
          </ExternalLink>
        </span>
      </p>
      {state.step === 'loading' && (
        <p className="flex items-center gap-2 pt-3 text-xs text-gray-500">
          <Spinner /> Asking the registry
        </p>
      )}
      {state.step === 'failed' && <p className={`pt-3 ${PROBLEM}`}>The registry did not answer: {state.error}</p>}
      {state.step === 'ready' && state.listed.length === 0 && (
        <p className="pt-3 text-xs text-gray-500">The registry holds no auditor.</p>
      )}
      {state.step === 'ready' && state.listed.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-200 border-t border-gray-200">
          {state.listed.map(({ address, profile }) => (
            <li key={address} className="flex items-center justify-between gap-4 py-2.5">
              <div className="min-w-0">
                <p className="text-sm break-words text-gray-900">
                  {profile ? (
                    <>
                      {profile.name}
                      {profile.organization && <span className="text-gray-500"> · {profile.organization}</span>}
                    </>
                  ) : (
                    <span className="text-amber-700">no profile in the registry</span>
                  )}
                </p>
                <p className="font-mono text-xs break-all text-gray-600">{getAddress(address)}</p>
              </div>
              {attesters.includes(address) ? (
                <span className="flex shrink-0 items-center gap-1 text-xs text-gray-500">
                  <CheckMark /> trusted
                </span>
              ) : (
                <button className={`shrink-0 ${BUTTON}`} onClick={() => saveAttesters([...attesters, address])}>
                  Trust
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AuditorRow({ address, onRemove }: { address: Hex; onRemove: () => void }) {
  const { profile, error, loading } = useProfile(address)
  let about
  if (loading) about = <span className="text-gray-400">looking up the profile…</span>
  else if (error) about = <span className="text-amber-700">profile not read · {error}</span>
  else if (profile) {
    about = (
      <span className="inline-flex items-center gap-1.5 text-gray-700">
        {REGISTRY_MARK}
        <span>
          {profile.name}
          {profile.organization && <span className="text-gray-500"> · {profile.organization}</span>}
          <span className="text-gray-400"> · as the registry says</span>
        </span>
      </span>
    )
  } else about = <span className="text-amber-700">no profile in the registry</span>
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="font-mono text-[13px] break-all text-gray-800">{getAddress(address)}</p>
        <p className="pt-0.5 text-xs">{about}</p>
      </div>
      <button className={`shrink-0 ${QUIET}`} onClick={onRemove}>
        remove
      </button>
    </div>
  )
}

export function ClearSigning() {
  const attesters = useSyncExternalStore(attesterStore.subscribe, attesterStore.getSnapshot)
  const [draft, setDraft] = useState('')
  const trimmed = draft.trim()
  const taken = isAddress(trimmed) && attesters.includes(trimmed.toLowerCase() as Hex)
  const next = withAttester(attesters, draft)
  const add = () => {
    if (!next) return
    saveAttesters(next)
    setDraft('')
  }
  return (
    <>
      <PageTitle title="Clear Signing">
        An ERC-7730 descriptor explains a transaction in plain words. Anyone can send one to the registry.
      </PageTitle>
      <Card title="Trusted auditors">
        <Text>
          Onay counts a descriptor as reviewed only after an auditor that you trust attested it (ERC-8176). Each auditor
          signs with an Ethereum address.
        </Text>
        {attesters.length === 0 ? (
          <p className="rounded-lg border-l-2 border-amber-400 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
            No auditor is trusted: each descriptor shows as a preview with a warning.
          </p>
        ) : (
          <div className="divide-y divide-gray-100 border-y border-gray-100">
            {attesters.map((address) => (
              <AuditorRow
                key={address}
                address={address}
                onRemove={() => saveAttesters(attesters.filter((other) => other !== address))}
              />
            ))}
          </div>
        )}
        <RegistryAuditors attesters={attesters} />
        <div className="flex items-end gap-3 pt-4">
          <label className="block min-w-0 flex-1">
            <span className={LABEL}>Or give the address of an auditor</span>
            <input
              value={draft}
              placeholder="0x…"
              spellCheck={false}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && add()}
              className={`mt-1 ${INPUT}`}
            />
          </label>
          <button className={BUTTON} disabled={!next} onClick={add}>
            Add
          </button>
        </div>
        {taken && <p className={`pt-2 ${PROBLEM}`}>This address is in the list already.</p>}
        {trimmed !== '' && !isAddress(trimmed) && (
          <p className={`pt-2 ${PROBLEM}`}>An address is 20 bytes in hex, with 0x in front.</p>
        )}
      </Card>
    </>
  )
}

export function Browser({ snapshot, errors }: { snapshot: Snapshot | null; errors: string[] }) {
  const [details, setDetails] = useState(false)
  const connections = snapshot?.connections ?? []
  return (
    <>
      <PageTitle title="Browser" />
      <Card title="Browser extension">
        <Text>The extension gives each request of a site to this app. It cannot sign.</Text>
        <div className="border-y border-gray-100 py-3">
          {errors.map((error) => (
            <p key={error} className={`pb-2 ${PROBLEM}`}>
              {error}
            </p>
          ))}
          {connections.length === 0 ? (
            <p className="text-sm text-gray-600">
              No browser is connected. Get the extension from{' '}
              <ExternalLink href={DOWNLOAD_PAGE} className={LINK}>
                onay.sh ↗
              </ExternalLink>
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {connections.map((connection) => (
                <li key={connection.id} className="flex flex-wrap items-center gap-x-3 text-sm text-gray-900">
                  {connection.pairingCode === null ? <CheckMark /> : <Spinner />}
                  <span className="font-medium">{browserName(connection.browser)}</span>
                  <span className="text-gray-600">
                    {connection.pairingCode === null
                      ? 'paired · connected'
                      : 'waits for pairing. The code is on the home page.'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button className={`mt-3 ${QUIET}`} onClick={() => setDetails(!details)} aria-expanded={details}>
          {details ? 'hide the details of the link' : 'show the details of the link'}
        </button>
        {details &&
          (snapshot ? (
            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 pt-3 font-mono text-xs break-all text-gray-800">
              <dt className="text-gray-500">socket</dt>
              <dd>{snapshot.socket}</dd>
              <dt className="text-gray-500">relay</dt>
              <dd>{snapshot.relay ?? 'not found'}</dd>
              <dt className="text-gray-500">host manifests</dt>
              <dd>
                {snapshot.manifests.length === 0 && 'no supported browser found'}
                {snapshot.manifests.map((manifest) => (
                  <div key={manifest.path}>
                    {manifest.path} {manifest.error ? `(failed: ${manifest.error})` : '(written)'}
                  </div>
                ))}
              </dd>
              <dt className="text-gray-500">connections</dt>
              <dd>
                {connections.length === 0 && 'none'}
                {connections.map((connection) => (
                  <div key={connection.id}>
                    {connection.browser} ({connection.pairingCode ? 'waits for pairing' : 'paired'})
                  </div>
                ))}
              </dd>
              {snapshot.rejected.length > 0 && (
                <>
                  <dt className="text-gray-500">refused</dt>
                  <dd>
                    {snapshot.rejected.map((reason, at) => (
                      <div key={at}>{reason}</div>
                    ))}
                  </dd>
                </>
              )}
            </dl>
          ) : (
            <p className="pt-3 text-xs text-gray-500">The link did not answer yet.</p>
          ))}
      </Card>
    </>
  )
}

export function AppSection() {
  const update = useSyncExternalStore(updateStore.subscribe, updateStore.getSnapshot)
  const dismissed = useSyncExternalStore(setupStore.subscribe, setupStore.getSnapshot)
  const status = statusOf(update)
  return (
    <>
      <PageTitle title="App" />
      <Card
        title={
          <>
            Onay <span className="font-mono">{update.current ?? '…'}</span>
          </>
        }
        note={
          <button className={QUIET} disabled={update.checking} onClick={() => void updateStore.checkNow()}>
            {update.checking ? 'checking…' : 'check now'}
          </button>
        }
      >
        {status === null || update.checkedAt === null ? (
          <p className="text-sm text-gray-600">
            {update.error === null ? 'Asking GitHub for the latest release…' : `The check failed: ${update.error}`}
          </p>
        ) : (
          <>
            {status === 'newer' ? (
              <p className="text-sm text-amber-800">
                GitHub lists a newer release: <span className="font-mono">{update.latest}</span>. Get it from{' '}
                <ExternalLink href={DOWNLOAD_PAGE} className={LINK}>
                  onay.sh ↗
                </ExternalLink>
              </p>
            ) : (
              <p className="text-sm text-gray-600">
                {status === 'latest' && 'This is the latest release, according to GitHub.'}
                {status === 'ahead' && (
                  <>
                    This build is above the latest release on GitHub, <span className="font-mono">{update.latest}</span>
                    .
                  </>
                )}
                {status === 'none' && 'GitHub lists no app release yet.'}
              </p>
            )}
            <p className="pt-1 font-mono text-xs text-gray-400">
              checked {new Date(update.checkedAt).toLocaleString()}
              {update.error && <span className="text-light-coral-700"> · last check failed: {update.error}</span>}
            </p>
          </>
        )}
      </Card>
      {dismissed.length > 0 && (
        <Card title="Setup">
          <p className="text-sm text-gray-600">
            You closed {dismissed.length} {dismissed.length === 1 ? 'step' : 'steps'} of the setup on the home page.{' '}
            <button className={LINK} onClick={() => setupStore.restore()}>
              Show {dismissed.length === 1 ? 'it' : 'them'} again
            </button>
          </p>
        </Card>
      )}
    </>
  )
}
