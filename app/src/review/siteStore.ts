// The site lists in memory, the settings of the lists, and the sites that
// the user added. The lists load on the first review of a request from a
// site, and again when they are a day old. They are too large for the local storage of the
// app, so they load again after each start of the app.

import { useEffect, useState, useSyncExternalStore } from 'react'
import { errorText, readCapped } from '../gates/gate.ts'
import {
  checkSite,
  NO_SITE_LISTS,
  parseKnownSites,
  parseSiteListSettings,
  siteKey,
  siteLoadsOf,
  type KnownSite,
  type LoadedList,
  type SiteCheck,
  type SiteListSettings,
  type SiteLoad,
} from './site.ts'

const REFRESH_AFTER = 24 * 60 * 60 * 1000
const MAX_BYTES = 32 * 1024 * 1024
const TIMEOUT = 60_000

async function load({ source, parse, maxBytes }: SiteLoad): Promise<LoadedList> {
  try {
    const response = await fetch(source.url, { signal: AbortSignal.timeout(TIMEOUT) })
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`)
    const body: unknown = JSON.parse(await readCapped(response, maxBytes ?? MAX_BYTES, 'the list'))
    return { source, hosts: parse(body), error: null }
  } catch (error) {
    return { source, hosts: null, error: errorText(error) }
  }
}

const SETTINGS_KEY = 'onay.siteLists'
const settingsListeners = new Set<() => void>()
let settings: SiteListSettings | null = null

function readSettings(): SiteListSettings {
  if (settings === null) {
    try {
      settings = parseSiteListSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null'))
    } catch {
      settings = NO_SITE_LISTS
    }
  }
  return settings
}

// Which lists the app asks.
export const siteListSettingsStore = {
  subscribe(listener: () => void) {
    settingsListeners.add(listener)
    return () => settingsListeners.delete(listener)
  },
  getSnapshot: readSettings,
  set(next: SiteListSettings) {
    settings = parseSiteListSettings(next)
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch {
      // The settings stay in memory for this run of the app.
    }
    for (const listener of settingsListeners) listener()
  },
}

// The loaded lists, by the key of the load.
const loaded = new Map<string, { at: number; list: Promise<LoadedList> }>()

// A list that failed loads again with the next review.
function loadOnce(item: SiteLoad): Promise<LoadedList> {
  const id = item.key
  let entry = loaded.get(id)
  if (!entry || Date.now() - entry.at > REFRESH_AFTER) {
    const mine = { at: Date.now(), list: load(item) }
    entry = mine
    loaded.set(id, mine)
    void mine.list.then((result) => {
      if (loaded.get(id) === mine && result.hosts === null) loaded.delete(id)
    })
  }
  return entry.list
}

// The lists that are on in the settings.
export function siteLists(): Promise<LoadedList[]> {
  return Promise.all(siteLoadsOf(readSettings()).map(loadOnce))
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
  // Adds the hosts that the user does not have yet.
  addMany(hosts: string[]) {
    const fresh = [...new Set(hosts.map(siteKey))].filter((host) => !read().some((site) => site.host === host))
    if (fresh.length > 0) save([...read(), ...fresh.map((host) => ({ host, addedAt: Date.now() }))])
  },
  remove: (host: string) => save(read().filter((site) => site.host !== siteKey(host))),
}

// The check of one site. Null while the lists load.
export function useSite(host: string | null): SiteCheck | null {
  const added = useSyncExternalStore(knownSiteStore.subscribe, knownSiteStore.getSnapshot)
  const lists = useSiteLists(host !== null)
  return host === null || lists === null ? null : checkSite(host, lists, added)
}

// The lists that are on. Null while they load, and when `wanted` is false.
export function useSiteLists(wanted: boolean): LoadedList[] | null {
  const chosen = useSyncExternalStore(siteListSettingsStore.subscribe, siteListSettingsStore.getSnapshot)
  const [lists, setLists] = useState<{ of: SiteListSettings; value: LoadedList[] } | null>(null)
  useEffect(() => {
    if (!wanted) return
    let live = true
    void siteLists().then((value) => live && setLists({ of: chosen, value }))
    return () => {
      live = false
    }
  }, [wanted, chosen])
  return wanted && lists?.of === chosen ? lists.value : null
}
