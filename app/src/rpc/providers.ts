// The RPC providers that take one key of the user and give an endpoint for
// each chain that they have. This module builds the endpoint of a chain from
// the key. It has no browser or Tauri calls, so the tests run it.

import type { CatalogChain } from './catalog.ts'

export type ProviderId = 'drpc' | 'alchemy' | 'infura' | 'quicknode'

export type Provider = {
  id: ProviderId
  name: string
  // The file of the logo, in `public/providers/`.
  logo: string
  // Where the user gets a key.
  keysUrl: string
  // What the user gives: a key, or the base URL and the token of an
  // endpoint, as two fields.
  gives: 'key' | 'endpoint'
  placeholder: string
}

export const PROVIDERS: Provider[] = [
  {
    id: 'drpc',
    name: 'dRPC',
    logo: 'drpc.png',
    keysUrl: 'https://drpc.org/',
    gives: 'key',
    placeholder: 'dRPC API key',
  },
  {
    id: 'alchemy',
    name: 'Alchemy',
    logo: 'alchemy.svg',
    keysUrl: 'https://dashboard.alchemy.com/',
    gives: 'key',
    placeholder: 'Alchemy API key',
  },
  {
    id: 'infura',
    name: 'Infura',
    logo: 'infura.png',
    keysUrl: 'https://developer.metamask.io/',
    gives: 'key',
    placeholder: 'Infura API key',
  },
  {
    id: 'quicknode',
    name: 'QuickNode',
    logo: 'quicknode.png',
    keysUrl: 'https://dashboard.quicknode.com/',
    gives: 'endpoint',
    placeholder: 'https://your-endpoint-name.ethereum-mainnet.quiknode.pro',
  },
]

export const providerOf = (id: ProviderId) => PROVIDERS.find((provider) => provider.id === id) as Provider

export const isProviderId = (value: unknown): value is ProviderId => PROVIDERS.some((provider) => provider.id === value)

// The chain file of Sourcify names the chains of dRPC and of QuickNode. It
// does not name the chains of Alchemy and of Infura. These two tables hold
// the network names whose host exists (DNS, checked on 2026-12-09).
export const ALCHEMY_NETWORKS: Record<number, string> = {
  1: 'eth-mainnet',
  10: 'opt-mainnet',
  56: 'bnb-mainnet',
  100: 'gnosis-mainnet',
  130: 'unichain-mainnet',
  137: 'polygon-mainnet',
  146: 'sonic-mainnet',
  204: 'opbnb-mainnet',
  324: 'zksync-mainnet',
  480: 'worldchain-mainnet',
  1088: 'metis-mainnet',
  1101: 'polygonzkevm-mainnet',
  1868: 'soneium-mainnet',
  5000: 'mantle-mainnet',
  8453: 'base-mainnet',
  42161: 'arb-mainnet',
  42220: 'celo-mainnet',
  43114: 'avax-mainnet',
  57073: 'ink-mainnet',
  59144: 'linea-mainnet',
  80002: 'polygon-amoy',
  80094: 'berachain-mainnet',
  84532: 'base-sepolia',
  421614: 'arb-sepolia',
  534352: 'scroll-mainnet',
  560048: 'eth-hoodi',
  7777777: 'zora-mainnet',
  11155111: 'eth-sepolia',
  11155420: 'opt-sepolia',
}

export const INFURA_NETWORKS: Record<number, string> = {
  1: 'mainnet',
  10: 'optimism-mainnet',
  56: 'bsc-mainnet',
  130: 'unichain-mainnet',
  137: 'polygon-mainnet',
  204: 'opbnb-mainnet',
  324: 'zksync-mainnet',
  5000: 'mantle-mainnet',
  8453: 'base-mainnet',
  42161: 'arbitrum-mainnet',
  42220: 'celo-mainnet',
  43114: 'avalanche-mainnet',
  59141: 'linea-sepolia',
  59144: 'linea-mainnet',
  80002: 'polygon-amoy',
  84532: 'base-sepolia',
  421614: 'arbitrum-sepolia',
  534352: 'scroll-mainnet',
  560048: 'hoodi',
  11155111: 'sepolia',
  11155420: 'optimism-sepolia',
}

// A key goes into the URL of each request. Only these characters are
// allowed, so that no other text gets into the URL.
const KEY = /^[A-Za-z0-9_-]{8,128}$/
const QUICKNODE_TOKEN = /^[A-Za-z0-9]{8,128}$/
// The base URL of a QuickNode endpoint, as its dashboard shows it: the
// name of the endpoint and the network. The dashboard shows the token
// apart. An older form of the URL has the token as its path.
const QUICKNODE_URL =
  /^https:\/\/([a-z0-9-]{3,80})(?:\.[a-z0-9-]{1,40})?\.quiknode\.pro(?:\/([A-Za-z0-9]{8,128})(?:\/[A-Za-z0-9/_-]*)?)?\/?$/
const QUICKNODE_SECRET = /^([a-z0-9-]{3,80}):([A-Za-z0-9]{8,128})$/
// The endpoint of Ethereum Mainnet, as QuickNode gives it for a
// multichain endpoint (its API, checked on 2026-12-11). The chain file of
// Sourcify has the older form with no network, which answers too.
const QUICKNODE_MAINNET = '.ethereum-mainnet.quiknode.pro/<token>/'

export type SecretRead = { ok: true; secret: string } | { ok: false; problem: string }

// What the user typed, as the secret that the app saves. For QuickNode
// `text` is the base URL and `token` is the auth token, and the secret is
// the name of the endpoint and its token. A URL with the token as its
// path needs no token field.
export function readSecret(id: ProviderId, text: string, token = ''): SecretRead {
  const value = text.trim()
  if (id === 'quicknode') {
    const match = QUICKNODE_URL.exec(value)
    if (!match) {
      return {
        ok: false,
        problem: 'This is not the base URL of a QuickNode endpoint. It has the form https://name.network.quiknode.pro',
      }
    }
    const given = token.trim() || match[2] || ''
    if (given === '') return { ok: false, problem: 'Give the auth token of the endpoint.' }
    if (!QUICKNODE_TOKEN.test(given)) return { ok: false, problem: 'An auth token has 8 to 128 letters and digits.' }
    return { ok: true, secret: `${match[1]}:${given}` }
  }
  if (!KEY.test(value)) return { ok: false, problem: 'A key has 8 to 128 letters, digits, "-" and "_".' }
  return { ok: true, secret: value }
}

// True for a secret in the form that `readSecret` gives.
export const isSecret = (id: ProviderId, secret: unknown): secret is string =>
  typeof secret === 'string' && (id === 'quicknode' ? QUICKNODE_SECRET.test(secret) : KEY.test(secret))

const DOTS = '••••'

// The endpoint of a chain at a provider. Null if the provider does not
// have the chain. With `mask`, dots take the place of the key or of the
// token. The name of a QuickNode endpoint is no secret: it gives no access.
export function endpointOf(id: ProviderId, secret: string, chain: CatalogChain, mask = false): string | null {
  const key = mask ? DOTS : secret
  switch (id) {
    case 'drpc':
      return chain.drpc ? `https://lb.drpc.live/${chain.drpc}/${key}` : null
    case 'alchemy':
      return ALCHEMY_NETWORKS[chain.id] ? `https://${ALCHEMY_NETWORKS[chain.id]}.g.alchemy.com/v2/${key}` : null
    case 'infura':
      return INFURA_NETWORKS[chain.id] ? `https://${INFURA_NETWORKS[chain.id]}.infura.io/v3/${key}` : null
    case 'quicknode': {
      if (!chain.quicknode) return null
      const match = QUICKNODE_SECRET.exec(secret)
      if (!match) return null
      const shape = chain.id === 1 ? QUICKNODE_MAINNET : chain.quicknode
      return `https://${match[1]}${shape.replace('<token>', mask ? DOTS : match[2])}`
    }
  }
}

// A key for the page: dots and its last four characters, or all of it
// with `reveal`. The page hides a key until the user asks for it.
export const shownKey = (key: string, reveal: boolean) => (reveal ? key : `${DOTS}${DOTS}${key.slice(-4)}`)

// The saved secret of a provider for its row. For QuickNode it is the URL
// of the endpoint, as the dashboard of QuickNode shows it.
export function shownSecret(id: ProviderId, secret: string, reveal: boolean): string {
  if (id !== 'quicknode') return shownKey(secret, reveal)
  const match = QUICKNODE_SECRET.exec(secret)
  if (!match) return DOTS
  return `https://${match[1]}${QUICKNODE_MAINNET.replace('<token>', shownKey(match[2], reveal))}`
}

// The chains of the list that a provider has.
export const coverage = (id: ProviderId, chains: CatalogChain[]): number =>
  chains.filter((chain) => (id === 'quicknode' ? chain.quicknode !== null : endpointOf(id, '', chain, true) !== null))
    .length
