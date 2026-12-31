// The settings of the context lookups: the Etherscan key and the
// Blockscout PRO API key of the user, the switch of GoPlus, and the switches of the dollar values and of the
// error names of the simulation. Saved in the webview. The pure parts have no
// browser calls, so the tests run them.

export const STORAGE_KEY = 'onay.context'

export type ContextSettings = {
  // Empty: Onay does not ask Etherscan.
  etherscanKey: string
  // Empty: Onay asks the public Blockscout instance of each chain.
  blockscoutKey: string
  goPlus: boolean
  // Dollar values from DefiLlama next to the effects of a transaction.
  prices: boolean
  // Names of custom errors from 4byte.sourcify.dev, when no verified ABI
  // has them.
  signatures: boolean
}

export const DEFAULT_CONTEXT_SETTINGS: ContextSettings = {
  etherscanKey: '',
  blockscoutKey: '',
  goPlus: true,
  prices: true,
  signatures: true,
}

// An Etherscan key is 34 letters and digits. The check is loose, so a
// key of a new format still works, but it keeps other text out of the
// URL of the request.
export const isEtherscanKey = (value: string) => /^[A-Za-z0-9]{0,64}$/.test(value)

// Where the user gets a key of the Blockscout PRO API.
export const BLOCKSCOUT_KEYS_URL = 'https://dev.blockscout.com/'

// A key of the Blockscout PRO API. The check is loose for the same reason.
export const isBlockscoutKey = (value: string) => /^[A-Za-z0-9_-]{0,128}$/.test(value)

// The saved settings. A field with a bad value gets its default.
export function parseContextSettings(value: unknown): ContextSettings {
  const saved = value as Partial<Record<keyof ContextSettings, unknown>> | null
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return DEFAULT_CONTEXT_SETTINGS
  const { etherscanKey, blockscoutKey, goPlus, prices, signatures } = saved
  return {
    etherscanKey:
      typeof etherscanKey === 'string' && isEtherscanKey(etherscanKey.trim())
        ? etherscanKey.trim()
        : DEFAULT_CONTEXT_SETTINGS.etherscanKey,
    blockscoutKey:
      typeof blockscoutKey === 'string' && isBlockscoutKey(blockscoutKey.trim())
        ? blockscoutKey.trim()
        : DEFAULT_CONTEXT_SETTINGS.blockscoutKey,
    goPlus: typeof goPlus === 'boolean' ? goPlus : DEFAULT_CONTEXT_SETTINGS.goPlus,
    prices: typeof prices === 'boolean' ? prices : DEFAULT_CONTEXT_SETTINGS.prices,
    signatures: typeof signatures === 'boolean' ? signatures : DEFAULT_CONTEXT_SETTINGS.signatures,
  }
}

export function loadContextSettings(stored: string | null): ContextSettings {
  try {
    return parseContextSettings(JSON.parse(stored ?? 'null'))
  } catch {
    return DEFAULT_CONTEXT_SETTINGS
  }
}

let settings = load()
const listeners = new Set<() => void>()

export const contextSettingsStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: () => settings,
}

export function saveContextSettings(next: ContextSettings) {
  settings = parseContextSettings(next)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // The change stays until the app closes.
  }
  for (const listener of listeners) listener()
}

function load(): ContextSettings {
  try {
    return loadContextSettings(localStorage.getItem(STORAGE_KEY))
  } catch {
    return DEFAULT_CONTEXT_SETTINGS
  }
}
