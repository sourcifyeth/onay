// The site lists in memory, and the sites that the user added. The lists
// load on the first review of a request from a site, and again when
// they are a day old. They are too large for the local storage of the
// app, so they load again after each start of the app.

import { useEffect, useState, useSyncExternalStore } from 'react'
import { errorText, readCapped } from '../gates/gate.ts'
import {
  checkSite,
  parseKnownSites,
  SITE_PARSERS,
  SITE_SOURCES,
  siteKey,
  type KnownSite,
  type LoadedList,
  type SiteCheck,
  type SiteSource,
} from './site.ts'

const REFRESH_AFTER = 24 * 60 * 60 * 1000
const MAX_BYTES = 32 * 1024 * 1024
const TIMEOUT = 60_000

async function load(source: SiteSource): Promise<LoadedList> {
  try {
    const response = await fetch(source.url, { signal: AbortSignal.timeout(TIMEOUT) })
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`)
    const body: unknown = JSON.parse(await readCapped(response, MAX_BYTES, 'the list'))
    return { source, hosts: SITE_PARSERS[source.id](body), error: null }
  } catch (error) {
    return { source, hosts: null, error: errorText(error) }
  }
}

let loaded: { at: number; lists: Promise<LoadedList[]> } | null = null

// A list that failed loads again with the next review.
export function siteLists(): Promise<LoadedList[]> {
  if (!loaded || Date.now() - loaded.at > REFRESH_AFTER) {
    const lists = Promise.all(SITE_SOURCES.map(load))
    const mine = { at: Date.now(), lists }
    loaded = mine
    void lists.then((result) => {
      if (loaded === mine && result.some((list) => list.hosts === null)) loaded = null
    })
  }
  return loaded.lists
}

const STORAGE_KEY = 'onay.knownSites'
const listeners = new Set<() => void>()
let known: KnownSite[] | null = null

function read(): KnownSite[] {
  if (known === null) {
    try {
      known = parseKnownSites(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'))
    } catch {
      known = []
    }
  }
  return known
}

function save(next: KnownSite[]) {
  known = next
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  for (const listener of listeners) listener()
}

export const knownSiteStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: read,
  add: (host: string) =>
    save([...read().filter((site) => site.host !== siteKey(host)), { host: siteKey(host), addedAt: Date.now() }]),
  remove: (host: string) => save(read().filter((site) => site.host !== siteKey(host))),
}

// The check of one site. Null while the lists load.
export function useSite(host: string | null): SiteCheck | null {
  const added = useSyncExternalStore(knownSiteStore.subscribe, knownSiteStore.getSnapshot)
  const [lists, setLists] = useState<LoadedList[] | null>(null)
  useEffect(() => {
    if (host === null) return
    let live = true
    void siteLists().then((result) => live && setLists(result))
    return () => {
      live = false
    }
  }, [host])
  return host === null || lists === null ? null : checkSite(host, lists, added)
}
