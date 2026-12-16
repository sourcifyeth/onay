// The check of the site that asks: is its host on a public list of known
// sites, on a block list of phishing sites, or among the sites that the
// user added. The lists are public files. The app loads each one whole
// and looks up the host on this machine, so no list learns which site
// the user visits. The user can turn a list off, and can add lists: a
// URL of a JSON file with one array of hosts, as an allow list or as a
// block list. This module has no browser or Tauri calls, so the tests
// run it as it is.

import { isListUrl, ownId, ownListName, type ListKind, type OwnId } from '../context/lists.ts'

export type SiteListId = 'defillama' | 'safe' | 'metamask' | 'scamsniffer'

export type SiteSource = {
  // A list that the user added has the id of its URL.
  id: SiteListId | OwnId
  // The name of the publisher, as the page shows it.
  name: string
  url: string
  // What the allow part and the block part of the list are, in words.
  allow: string | null
  block: string | null
}

export const SITE_SOURCES: SiteSource[] = [
  {
    id: 'defillama',
    name: 'DefiLlama',
    url: 'https://api.llama.fi/protocols',
    allow: 'list of protocols',
    block: null,
  },
  {
    id: 'safe',
    name: 'Safe',
    url: 'https://safe-config.safe.global/api/v1/safe-apps/?chainId=1',
    allow: 'list of Safe Apps',
    block: null,
  },
  {
    id: 'metamask',
    name: 'MetaMask',
    url: 'https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/config.json',
    allow: 'allow list of sites',
    block: 'block list of sites',
  },
  {
    id: 'scamsniffer',
    name: 'ScamSniffer',
    url: 'https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/domains.json',
    allow: null,
    block: 'block list of sites',
  },
]

// The hosts of one list. An allowed host can carry the icon that the
// list gives for it.
export type SiteHosts = { allow: Map<string, string | null>; block: Set<string> }

// The lists hold hosts with an underscore, and with a hyphen at the end
// of a label. A browser opens such a host.
const HOST = /^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/

// A host in lower case, without "www." and without a port. Null if the
// text is not a host name with a dot.
export function cleanHost(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 253) return null
  const host = value
    .trim()
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/:\d+$/, '')
    .replace(/\.$/, '')
  return HOST.test(host) ? host : null
}

// The host of a URL of a list. With `rootOnly`, a URL with a path gives
// null: such a URL is often a page on a shared site, as a profile on a
// social network, and its host is not the site of the entry.
function hostOfUrl(value: unknown, rootOnly: boolean): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  if (rootOnly && url.pathname !== '/' && url.pathname !== '') return null
  return cleanHost(url.hostname)
}

// The icon of an entry, only from a host that the app loads images from.
export const ICON_HOSTS = ['icons.llamao.fi', 'icons.llama.fi', 'safe-transaction-assets.safe.global']

function iconOf(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 300) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && ICON_HOSTS.includes(url.hostname) ? url.href : null
  } catch {
    return null
  }
}

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    : []

// The list of protocols of DefiLlama: the site of each protocol.
export function parseDefiLlama(body: unknown): SiteHosts {
  const allow = new Map<string, string | null>()
  for (const protocol of records(body)) {
    const host = hostOfUrl(protocol.url, true)
    if (host && !allow.has(host)) allow.set(host, iconOf(protocol.logo))
  }
  if (allow.size === 0) throw new Error('a list with no site that reads')
  return { allow, block: new Set() }
}

// The list of Safe Apps: the site of each app.
export function parseSafeApps(body: unknown): SiteHosts {
  const allow = new Map<string, string | null>()
  for (const app of records(body)) {
    const host = hostOfUrl(app.url, false)
    if (host && !allow.has(host)) allow.set(host, iconOf(app.iconUrl))
  }
  if (allow.size === 0) throw new Error('a list with no site that reads')
  return { allow, block: new Set() }
}

const hostSet = (value: unknown): Set<string> => {
  const hosts = new Set<string>()
  if (!Array.isArray(value)) return hosts
  for (const item of value) {
    const host = cleanHost(item)
    if (host) hosts.add(host)
  }
  return hosts
}

// The configuration of MetaMask's phishing detection: an allow list and
// a block list of hosts.
export function parseMetaMask(body: unknown): SiteHosts {
  const config = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const block = hostSet(config.blacklist)
  if (block.size === 0) throw new Error('a list with no site that reads')
  return { allow: new Map([...hostSet(config.whitelist)].map((host) => [host, null])), block }
}

// The block list of ScamSniffer: an array of hosts.
export function parseScamSniffer(body: unknown): SiteHosts {
  const block = hostSet(body)
  if (block.size === 0) throw new Error('a list with no site that reads')
  return { allow: new Map(), block }
}

export const SITE_PARSERS: Record<SiteListId, (body: unknown) => SiteHosts> = {
  defillama: parseDefiLlama,
  safe: parseSafeApps,
  metamask: parseMetaMask,
  scamsniffer: parseScamSniffer,
}

// A list of sites that the user added.
export type OwnSiteList = { url: string; kind: ListKind; enabled: boolean }

// The built-in lists that are off, and the lists of the user.
export type SiteListSettings = { off: SiteListId[]; own: OwnSiteList[] }

export const NO_SITE_LISTS: SiteListSettings = { off: [], own: [] }
export const MAX_OWN_SITE_LISTS = 30
// The caps of a list of the user. A built-in list can be larger.
export const MAX_OWN_SITES = 50_000
export const MAX_OWN_BYTES = 4 * 1024 * 1024

const isSiteListId = (value: unknown): value is SiteListId => SITE_SOURCES.some((source) => source.id === value)

export function parseSiteListSettings(value: unknown): SiteListSettings {
  const saved = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  const off = Array.isArray(saved.off) ? [...new Set(saved.off.filter(isSiteListId))] : []
  const own: OwnSiteList[] = []
  for (const item of Array.isArray(saved.own) ? saved.own : []) {
    const list = item as Partial<Record<keyof OwnSiteList, unknown>> | null
    if (!isListUrl(list?.url) || (list.kind !== 'allow' && list.kind !== 'block')) continue
    if (own.length >= MAX_OWN_SITE_LISTS || own.some((other) => other.url === list.url)) continue
    own.push({ url: list.url, kind: list.kind, enabled: list.enabled !== false })
  }
  return { off, own }
}

// The settings with the new lists of the user. A URL that the settings
// have already, or one over the cap, is left out.
export function withOwnSiteLists(settings: SiteListSettings, urls: string[], kind: ListKind): SiteListSettings {
  const own = [...settings.own]
  for (const url of urls) {
    if (!isListUrl(url) || own.length >= MAX_OWN_SITE_LISTS || own.some((other) => other.url === url)) continue
    own.push({ url, kind, enabled: true })
  }
  return { ...settings, own }
}

export const ownSiteSource = ({ url, kind }: OwnSiteList): SiteSource => ({
  id: ownId(url),
  name: ownListName(url),
  url,
  allow: kind === 'allow' ? 'an allow list of sites that you added' : null,
  block: kind === 'block' ? 'a block list of sites that you added' : null,
})

// A list of the user: an array of hosts. The form is the one of the
// domain file of ScamSniffer.
export function parseOwnSites(body: unknown, kind: ListKind): SiteHosts {
  if (!Array.isArray(body)) throw new Error('the file is not an array')
  if (body.length > MAX_OWN_SITES) throw new Error(`more than ${MAX_OWN_SITES.toLocaleString('en-US')} entries`)
  const hosts = hostSet(body)
  if (hosts.size === 0) throw new Error('a list with no site that reads')
  return kind === 'block'
    ? { allow: new Map(), block: hosts }
    : { allow: new Map([...hosts].map((host) => [host, null])), block: new Set() }
}

// The lists that the app asks: the built-in ones that are on, then the
// ones of the user that are on. Each has its parser and its size cap.
// `key` names the loaded copy: the same URL as another kind is another list.
export type SiteLoad = {
  key: string
  source: SiteSource
  parse(body: unknown): SiteHosts
  maxBytes: number | null
}

export function siteLoadsOf(settings: SiteListSettings): SiteLoad[] {
  return [
    ...SITE_SOURCES.filter((source) => !settings.off.includes(source.id as SiteListId)).map((source) => ({
      key: source.id,
      source,
      parse: SITE_PARSERS[source.id as SiteListId],
      maxBytes: null,
    })),
    ...settings.own
      .filter((list) => list.enabled)
      .map((list) => ({
        key: `${list.kind} ${list.url}`,
        source: ownSiteSource(list),
        parse: (body: unknown) => parseOwnSites(body, list.kind),
        maxBytes: MAX_OWN_BYTES,
      })),
  ]
}

// The host of a line of the form: a full URL gives its host.
export function siteLine(line: string): string | null {
  const value = line
    .trim()
    .replace(/^https?:\/\//i, '')
    .split(/[/?#]/)[0]
  return cleanHost(value)
}

// The lines of the form: the hosts that it understood, each one time,
// and the number of lines that it did not understand.
export function siteLines(text: string): { hosts: string[]; bad: number } {
  const hosts: string[] = []
  let bad = 0
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    const host = siteLine(line)
    if (!host) bad += 1
    else if (!hosts.includes(host)) hosts.push(host)
  }
  return { hosts, bad }
}

// The host and its parent domains, down to two labels: a list that holds
// "lido.fi" knows "stake.lido.fi" too.
export function domainsOf(host: string): string[] {
  const labels = host.split('.')
  const domains: string[] = []
  for (let at = 0; at <= labels.length - 2; at++) domains.push(labels.slice(at).join('.'))
  return domains
}

// The form in which the app keeps and compares a site: its clean host.
// A host with no dot, such as "localhost:3000", stays as it is.
export const siteKey = (host: string): string => cleanHost(host) ?? host.trim().toLowerCase()

// A site that the user added by hand, by its key. The time is in
// milliseconds.
export type KnownSite = { host: string; addedAt: number }

export function parseKnownSites(value: unknown): KnownSite[] {
  if (!Array.isArray(value)) return []
  const sites: KnownSite[] = []
  for (const item of value) {
    const record = item as { host?: unknown; addedAt?: unknown } | null
    const host = typeof record?.host === 'string' && record.host.length <= 253 ? siteKey(record.host) : ''
    if (host !== '' && typeof record?.addedAt === 'number' && Number.isFinite(record.addedAt)) {
      sites.push({ host, addedAt: record.addedAt })
    }
  }
  return sites
}

// A list that the app loaded, or why it has none.
export type LoadedList = { source: SiteSource; hosts: SiteHosts | null; error: string | null }

export type SiteCheck = {
  host: string
  // 'scam': a block list reports the host. 'known': a public list holds
  // it. 'added': the user added it. 'unknown': none of these.
  state: 'known' | 'added' | 'unknown' | 'scam'
  icon: string | null
  // The public lists that hold the site.
  lists: { name: string; what: string }[]
  // The block lists that report the site.
  blockLists: { name: string; what: string }[]
  // When the user added the site. Null if the user did not.
  addedAt: number | null
  // The lists that gave no answer, with the reason.
  missing: { name: string; reason: string }[]
}

// A hit on a block list wins over each allow list. A site that the user
// added shows as added only if no public list holds it.
export function checkSite(host: string, lists: LoadedList[], added: KnownSite[]): SiteCheck {
  // A list holds a host without a port.
  const key = siteKey(host)
  const domains = domainsOf(key)
  const allowed: { name: string; what: string }[] = []
  const blocked: { name: string; what: string }[] = []
  let icon: string | null = null
  for (const { source, hosts } of lists) {
    if (!hosts) continue
    const hit = domains.find((domain) => hosts.allow.has(domain))
    if (hit !== undefined && source.allow) {
      allowed.push({ name: source.name, what: source.allow })
      icon ??= hosts.allow.get(hit) ?? null
    }
    if (source.block && domains.some((domain) => hosts.block.has(domain))) {
      blocked.push({ name: source.name, what: source.block })
    }
  }
  const mine = added.find((site) => site.host === key) ?? null
  return {
    host,
    state: blocked.length > 0 ? 'scam' : allowed.length > 0 ? 'known' : mine ? 'added' : 'unknown',
    icon: blocked.length > 0 ? null : icon,
    lists: allowed,
    blockLists: blocked,
    addedAt: mine?.addedAt ?? null,
    missing: lists.flatMap(({ source, error }) => (error === null ? [] : [{ name: source.name, reason: error }])),
  }
}
