// How the app reads each chain: the RPC sources of a chain in the order in
// which the app uses them, and the chain as the rest of the app sees it.
// This module has no browser or Tauri calls, so the tests run it.

import type { ChainConfig } from '../chainList.ts'
import { ETHERSCAN_API, EXPLORER_HOSTS, type ExplorerHosts } from '../context/explorers.ts'
import { hostOf } from '../url.ts'
import { CATALOG, catalogChain, freeRpcOf, HELIOS_CONSENSUS, isHeliosChain, type CatalogChain } from './catalog.ts'
import { MAX_COMPARED } from './compare.ts'
import { endpointOf, providerOf } from './providers.ts'
import type { AddedChain, Header, RpcSettings } from './settings.ts'

// One way to read a chain.
export type RpcSource = {
  // 'free', the id of a provider, or the id of a custom RPC.
  key: string
  // The provider, or the host of the endpoint.
  name: string
  // Where the RPC comes from, in a few words.
  tag: 'custom' | 'your key' | 'free, no key'
  url: string
  // The URL for the page, with no key in it.
  shown: string
  headers: Header[]
}

// A source in one line.
export const labelOf = (source: RpcSource) => `${source.name} · ${source.tag}`

const DOTS = '••••'

// A part of a path or the name of a query field that is surely no key: a
// version such as "v1", or words of letters with hyphens.
const PLAIN_PART = /^(v\d{1,2}|[A-Za-z]{1,20}(-[A-Za-z]{1,20}){0,3})$/

// A long label of a host with a digit can be a key.
const hostLabel = (label: string) => (label.length >= 16 && /\d/.test(label) ? DOTS : label)

// The URL of a custom RPC for the page. A key can be in the path, in the
// query or in the host, in any form. So dots take the place of each part
// of the path that is not a plain word, and of each value of the query.
export function maskedUrl(url: string): string {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return DOTS
  }
  const part = (text: string) => (text === '' || PLAIN_PART.test(text) ? text : DOTS)
  const host = parsed.hostname.split('.').map(hostLabel).join('.') + (parsed.port ? `:${parsed.port}` : '')
  const path = parsed.pathname.split('/').map(part).join('/')
  const query = [...parsed.searchParams.keys()].map((name) => `${part(name)}=${DOTS}`).join('&')
  const user = parsed.username || parsed.password ? `${DOTS}@` : ''
  return `${parsed.protocol}//${user}${host}${path}${query ? `?${query}` : ''}`
}

// A chain of the list, or one that the user added.
export type KnownChain = CatalogChain | (AddedChain & { added: true })

const isAdded = (chain: KnownChain): chain is AddedChain & { added: true } => 'added' in chain

// Each chain that the app knows: the list of Sourcify, then the chains
// that the user added.
export const knownChains = (settings: RpcSettings): KnownChain[] => [
  ...CATALOG,
  ...settings.added.map((chain) => ({ ...chain, added: true as const })),
]

export const knownChain = (id: number, settings: RpcSettings): KnownChain | undefined => {
  const added = settings.added.find((chain) => chain.id === id)
  return catalogChain(id) ?? (added && { ...added, added: true })
}

// The ways to read a chain, the one that the app uses first. A custom RPC
// of the user for the chain comes before a provider with a key, and a
// provider comes before a free endpoint with no key. Helios cannot send a
// header, so a custom RPC with headers is no source of a Helios chain.
export function sourcesOf(chain: KnownChain, settings: RpcSettings): RpcSource[] {
  const sources: RpcSource[] = []
  for (const rpc of settings.customRpcs) {
    if (rpc.chainId !== chain.id) continue
    if (isHeliosChain(chain.id) && rpc.headers.length > 0) continue
    sources.push({
      key: rpc.id,
      name: hostOf(rpc.url),
      tag: 'custom',
      url: rpc.url,
      shown: maskedUrl(rpc.url),
      headers: rpc.headers,
    })
  }
  if (isAdded(chain)) return sources
  for (const { id, secret } of settings.providers) {
    const url = endpointOf(id, secret, chain)
    const shown = endpointOf(id, secret, chain, true)
    if (url && shown) sources.push({ key: id, name: providerOf(id).name, tag: 'your key', url, shown, headers: [] })
  }
  const free = freeRpcOf(chain)
  if (free) sources.push({ key: 'free', name: hostOf(free), tag: 'free, no key', url: free, shown: free, headers: [] })
  return sources
}

// The source that the app uses for a chain: the one that the user chose,
// else the first. Null if the chain has no RPC.
export function usedSource(chain: KnownChain, settings: RpcSettings): RpcSource | null {
  const sources = sourcesOf(chain, settings)
  const choice = settings.edits[chain.id]?.rpc
  return sources.find((source) => source.key === choice) ?? sources[0] ?? null
}

// The sources whose answers the app compares for a chain: the one that
// the app uses, then the next ones in their order, each on another host.
// Two endpoints on one host are one party, so the second says nothing new.
export function comparedSources(chain: KnownChain, settings: RpcSettings): RpcSource[] {
  const used = usedSource(chain, settings)
  if (!used) return []
  const compared = [used]
  for (const source of sourcesOf(chain, settings)) {
    if (compared.length === MAX_COMPARED) break
    if (compared.every((other) => hostOf(other.url) !== hostOf(source.url))) compared.push(source)
  }
  return compared
}

// Etherscan answers for the chain through its one API, but the app does
// not know the site of the chain. A row with this host gets no link.
export const ETHERSCAN_NO_SITE = new URL(ETHERSCAN_API).origin

// The explorers of a chain before the user changes them.
export function defaultExplorers(chain: KnownChain): { etherscan: string; blockscout: string; blockscoutApi: string } {
  const table = EXPLORER_HOSTS[chain.id] as ExplorerHosts | undefined
  const listed = isAdded(chain) ? null : chain
  return {
    etherscan: table?.etherscan ?? (listed?.etherscan ? ETHERSCAN_NO_SITE : ''),
    blockscout: table?.blockscout ?? listed?.blockscout ?? '',
    blockscoutApi: table?.blockscoutApi ?? '',
  }
}

// The consensus endpoint of a Helios chain: the one of the user, else the
// built-in one.
export const consensusOf = (id: number, settings: RpcSettings): string =>
  settings.edits[id]?.consensusRpc ?? HELIOS_CONSENSUS[id]

// One chain as the rest of the app reads it.
export function chainConfigOf(chain: KnownChain, settings: RpcSettings): ChainConfig {
  const source = usedSource(chain, settings)
  const edit = settings.edits[chain.id] ?? {}
  const defaults = defaultExplorers(chain)
  const helios = isHeliosChain(chain.id)
  const config: ChainConfig = {
    id: chain.id,
    name: chain.name,
    mode: helios ? 'helios' : 'rpc',
    executionRpc: source?.url ?? '',
    etherscan: edit.etherscan ?? defaults.etherscan,
    blockscout: edit.blockscout ?? defaults.blockscout,
  }
  if (source && source.headers.length > 0) config.headers = source.headers
  // Helios proves each answer, so it has no use for a second RPC.
  if (!helios) {
    const more = comparedSources(chain, settings).slice(1)
    if (more.length > 0) {
      config.more = more.map(({ url, headers }) => (headers.length > 0 ? { url, headers } : { url }))
    }
  }
  if (helios) config.consensusRpc = consensusOf(chain.id, settings)
  if (isAdded(chain)) config.custom = true
  // An instance of the user is not behind the PRO API of Blockscout.
  else if (chain.pro && edit.blockscout === undefined && !edit.blockscoutApi) config.blockscoutPro = true
  // The API of an instance can be on another host. `explorersOf` knows the
  // host of a built-in instance.
  if (edit.blockscoutApi) config.blockscoutApi = edit.blockscoutApi
  return config
}

export const chainsOf = (settings: RpcSettings): ChainConfig[] =>
  knownChains(settings).map((chain) => chainConfigOf(chain, settings))
