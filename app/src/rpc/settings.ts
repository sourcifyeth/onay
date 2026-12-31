// The RPC settings of the user: the providers with a key, the custom RPCs,
// the edits of a chain, and the chains that the user added. The app saves
// them as one value. This module reads a saved value, and turns the chain
// list of an older version into these settings. It has no browser or Tauri
// calls, so the tests run it.

import { EXPLORER_HOSTS, type ExplorerHosts } from '../context/explorers.ts'
import { catalogChain, FREE_RPCS, HELIOS_CONSENSUS } from './catalog.ts'
import { isProviderId, isSecret, type ProviderId } from './providers.ts'

// A header of each request to a custom RPC. The value can be a key, so the
// page never shows it again.
export type Header = { name: string; value: string }

// An RPC that the user describes in full. It serves one chain: the one
// that the endpoint itself reports.
export type CustomRpc = { id: string; chainId: number; url: string; headers: Header[] }

export type SavedProvider = { id: ProviderId; secret: string }

export const EXPLORER_FIELDS = ['etherscan', 'blockscout', 'blockscoutApi'] as const

// What the user changed for one chain. A field that is not set means the
// built-in setting.
export type ChainEdit = {
  // The key of the RPC source that the user chose. Not set: the first one.
  rpc?: string
  // Helios chains only.
  consensusRpc?: string
  // The block explorers, as https URLs. Empty: no such explorer.
  etherscan?: string
  blockscout?: string
  // Set only if the API of the Blockscout instance is on another host.
  blockscoutApi?: string
}

// A chain that is not in the list of Sourcify.
export type AddedChain = { id: number; name: string }

export type RpcSettings = {
  // In the order in which the app uses them.
  providers: SavedProvider[]
  customRpcs: CustomRpc[]
  edits: Record<number, ChainEdit>
  added: AddedChain[]
}

export const NO_SETTINGS: RpcSettings = { providers: [], customRpcs: [], edits: {}, added: [] }

export const MAX_CUSTOM_RPCS = 200
export const MAX_HEADERS = 8

export function isHttpsUrl(value: string): boolean {
  if (!/^https:\/\/\S+$/.test(value)) return false
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

// An endpoint: an http or https URL. A local node has no https.
export function isRpcUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048 || !/^https?:\/\/\S+$/.test(value)) return false
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

// True for an http URL of another machine. The window can ask an http
// address only on this machine, and a key would travel with no encryption.
// The form of a custom RPC refuses such a URL.
export function isRemoteHttp(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url)
    return protocol === 'http:' && !['localhost', '127.0.0.1'].includes(hostname)
  } catch {
    return false
  }
}

// An explorer field is empty or an https URL.
export const isExplorerField = (value: string) => value === '' || isHttpsUrl(value)

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/

// A header that a request can carry: a name of token characters, and a
// value of one line with no character above U+00FF, which no request takes.
export const isHeader = (value: unknown): value is Header => {
  const header = value as Partial<Header> | null
  return (
    typeof header?.name === 'string' &&
    HEADER_NAME.test(header.name) &&
    typeof header.value === 'string' &&
    header.value.length <= 2048 &&
    [...header.value].every((character) => character >= ' ' && character !== '\u007f' && character <= '\u00ff')
  )
}

const isChainId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null

function parseCustomRpc(value: unknown): CustomRpc | null {
  const rpc = record(value)
  if (!rpc || typeof rpc.id !== 'string' || !/^custom-\d{1,9}$/.test(rpc.id)) return null
  if (!isChainId(rpc.chainId) || !isRpcUrl(rpc.url)) return null
  const headers = Array.isArray(rpc.headers) ? rpc.headers.filter(isHeader).slice(0, MAX_HEADERS) : []
  return {
    id: rpc.id,
    chainId: rpc.chainId,
    url: rpc.url,
    headers: headers.map(({ name, value }) => ({ name, value })),
  }
}

function parseEdit(value: unknown): ChainEdit {
  const saved = record(value) ?? {}
  const edit: ChainEdit = {}
  if (typeof saved.rpc === 'string' && saved.rpc.length <= 40) edit.rpc = saved.rpc
  if (isRpcUrl(saved.consensusRpc)) edit.consensusRpc = saved.consensusRpc
  for (const field of EXPLORER_FIELDS) {
    const text = saved[field]
    if (typeof text === 'string' && text.length <= 2048 && isExplorerField(text)) edit[field] = text
  }
  return edit
}

// The saved settings. A part with a bad value is dropped, not the rest.
export function parseRpcSettings(value: unknown): RpcSettings {
  const saved = record(value)
  if (!saved) return NO_SETTINGS
  const providers: SavedProvider[] = []
  for (const item of Array.isArray(saved.providers) ? saved.providers : []) {
    const provider = record(item)
    if (!provider || !isProviderId(provider.id) || !isSecret(provider.id, provider.secret)) continue
    if (providers.some((other) => other.id === provider.id)) continue
    providers.push({ id: provider.id, secret: provider.secret })
  }
  const customRpcs: CustomRpc[] = []
  for (const item of Array.isArray(saved.customRpcs) ? saved.customRpcs.slice(0, MAX_CUSTOM_RPCS) : []) {
    const rpc = parseCustomRpc(item)
    if (rpc && !customRpcs.some((other) => other.id === rpc.id)) customRpcs.push(rpc)
  }
  const edits: Record<number, ChainEdit> = {}
  for (const [key, item] of Object.entries(record(saved.edits) ?? {})) {
    const id = Number(key)
    if (!isChainId(id)) continue
    const edit = parseEdit(item)
    if (Object.keys(edit).length > 0) edits[id] = edit
  }
  const added: AddedChain[] = []
  for (const item of Array.isArray(saved.added) ? saved.added : []) {
    const chain = record(item)
    if (!chain || !isChainId(chain.id) || typeof chain.name !== 'string' || chain.name.trim() === '') continue
    if (catalogChain(chain.id) || added.some((other) => other.id === chain.id)) continue
    added.push({ id: chain.id, name: chain.name.trim().slice(0, 60) })
  }
  return { providers, customRpcs, edits, added }
}

// The id of the next custom RPC.
export function nextRpcId(settings: RpcSettings): string {
  const taken = settings.customRpcs.map((rpc) => Number(rpc.id.slice('custom-'.length)))
  return `custom-${Math.max(0, ...taken) + 1}`
}

// Endpoints that were a default once, by chain id. An older version saved
// the whole chain list, so a saved chain can hold one that the user never
// chose.
const RETIRED_EXECUTION_RPCS: Record<number, string[]> = {
  1: ['https://eth.drpc.org'],
  11155111: ['https://sepolia.gateway.tenderly.co'],
}
const RETIRED_CONSENSUS_RPCS: Record<number, string[]> = {
  11155111: ['https://ethereum-sepolia-beacon-api.publicnode.com'],
}

// The chain list that an older version saved, as settings. An endpoint
// that differs from the default of its time becomes a custom RPC of the
// chain, and a chain that the user added stays.
export function migrateChains(value: unknown): RpcSettings {
  const settings: RpcSettings = { providers: [], customRpcs: [], edits: {}, added: [] }
  for (const item of Array.isArray(value) ? value : []) {
    const chain = record(item)
    if (!chain || !isChainId(chain.id) || typeof chain.name !== 'string' || !isRpcUrl(chain.executionRpc)) continue
    const id = chain.id
    if (settings.customRpcs.some((rpc) => rpc.chainId === id) || settings.edits[id]) continue
    const builtIn = chain.custom !== true
    const defaults = [FREE_RPCS[id], ...(RETIRED_EXECUTION_RPCS[id] ?? [])]
    if (!builtIn || !defaults.includes(chain.executionRpc)) {
      const rpcId = nextRpcId(settings)
      settings.customRpcs.push({ id: rpcId, chainId: id, url: chain.executionRpc, headers: [] })
    }
    if (!catalogChain(id) && chain.name.trim() !== '') {
      settings.added.push({ id, name: chain.name.trim().slice(0, 60) })
    }
    const edit: ChainEdit = {}
    const consensus = [HELIOS_CONSENSUS[id], ...(RETIRED_CONSENSUS_RPCS[id] ?? [])]
    if (id in HELIOS_CONSENSUS && isRpcUrl(chain.consensusRpc) && !consensus.includes(chain.consensusRpc)) {
      edit.consensusRpc = chain.consensusRpc
    }
    const table = EXPLORER_HOSTS[id] as ExplorerHosts | undefined
    for (const field of EXPLORER_FIELDS) {
      const text = chain[field]
      if (typeof text !== 'string' || !isExplorerField(text)) continue
      if (text !== (table?.[field] ?? (field === 'blockscoutApi' ? '' : undefined))) edit[field] = text
    }
    if (Object.keys(edit).length > 0) settings.edits[id] = edit
  }
  return settings
}

// The settings of the app: the saved ones, else the chain list of an older
// version, else none.
export function loadRpcSettings(stored: string | null, oldChains: string | null): RpcSettings {
  const read = (text: string | null): unknown => {
    try {
      return JSON.parse(text ?? 'null')
    } catch {
      return null
    }
  }
  if (stored !== null) return parseRpcSettings(read(stored))
  return oldChains === null ? NO_SETTINGS : migrateChains(read(oldChains))
}

// The settings with the key of a provider. A provider that has a key
// already gets the new one and keeps its place.
export function withProvider(settings: RpcSettings, id: ProviderId, secret: string): RpcSettings {
  const has = settings.providers.some((provider) => provider.id === id)
  const providers = has
    ? settings.providers.map((provider) => (provider.id === id ? { id, secret } : provider))
    : [...settings.providers, { id, secret }]
  return { ...settings, providers }
}

// The edits with no choice of the RPC source `key`.
function withoutChoice(edits: Record<number, ChainEdit>, key: string): Record<number, ChainEdit> {
  const next: Record<number, ChainEdit> = {}
  for (const [id, edit] of Object.entries(edits)) {
    const { rpc, ...rest } = edit
    const kept = rpc === key ? rest : edit
    if (Object.keys(kept).length > 0) next[Number(id)] = kept
  }
  return next
}

export function withoutProvider(settings: RpcSettings, id: ProviderId): RpcSettings {
  return {
    ...settings,
    providers: settings.providers.filter((provider) => provider.id !== id),
    edits: withoutChoice(settings.edits, id),
  }
}

// The settings with one more custom RPC, and the id of it. `name` is the
// name of a chain that is not in the chain list. Null: no room for more.
export function withCustomRpc(
  settings: RpcSettings,
  rpc: Omit<CustomRpc, 'id'>,
  name: string | null,
): { settings: RpcSettings; id: string } | null {
  if (settings.customRpcs.length >= MAX_CUSTOM_RPCS) return null
  const id = nextRpcId(settings)
  const known = catalogChain(rpc.chainId) !== undefined || settings.added.some((chain) => chain.id === rpc.chainId)
  const added = known
    ? settings.added
    : [...settings.added, { id: rpc.chainId, name: (name ?? '').trim().slice(0, 60) || `Chain ${rpc.chainId}` }]
  return { settings: { ...settings, customRpcs: [...settings.customRpcs, { ...rpc, id }], added }, id }
}

// The settings with no such custom RPC. A chain that the user added goes
// with its last RPC: the app has no other way to read it.
export function withoutCustomRpc(settings: RpcSettings, id: string): RpcSettings {
  const customRpcs = settings.customRpcs.filter((rpc) => rpc.id !== id)
  const added = settings.added.filter((chain) => customRpcs.some((rpc) => rpc.chainId === chain.id))
  const edits = withoutChoice(settings.edits, id)
  for (const chain of settings.added) if (!added.includes(chain)) delete edits[chain.id]
  return { ...settings, customRpcs, added, edits }
}

// The settings with a change for one chain. A field with the value
// `undefined` goes back to the built-in setting.
export function withEdit(settings: RpcSettings, chainId: number, change: ChainEdit): RpcSettings {
  const edit: ChainEdit = { ...settings.edits[chainId], ...change }
  for (const field of Object.keys(edit) as (keyof ChainEdit)[]) if (edit[field] === undefined) delete edit[field]
  const edits = { ...settings.edits }
  if (Object.keys(edit).length > 0) edits[chainId] = edit
  else delete edits[chainId]
  return { ...settings, edits }
}
