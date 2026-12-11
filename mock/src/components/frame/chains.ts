// The chains of the frame mock, and which RPC serves each one. The list is the chain file of
// Sourcify (`tools/chains/pull.mjs` writes `data/chains.json`): on these chains Onay can check the
// source code of a contract.
import { PROVIDERS, type AppState, type ProviderId } from './state'

export interface Chain {
  id: number
  name: string
  /** Etherscan has the chain */
  etherscan: boolean
  /** the Blockscout instance of the chain, if any */
  blockscout: string | null
  /** the PRO API gateway of Blockscout has the chain */
  pro: boolean
  /** the name of the chain in a dRPC endpoint */
  drpc: string | null
  /** a QuickNode endpoint of the chain, from the end of the endpoint name on */
  quicknode: string | null
  /** an endpoint that needs no key, if the chain file has one */
  open: string | null
}

const files = import.meta.glob<Chain[]>('../../data/chains.json', { eager: true, import: 'default' })

/** the chains that Helios proves on this machine, with the consensus endpoint of each one */
export const HELIOS: Record<number, string> = {
  1: 'https://ethereum-beacon-api.publicnode.com',
  11155111: 'http://unstable.sepolia.beacon-api.nimbus.team',
  560048: 'https://ethereum-hoodi-beacon-api.publicnode.com',
}

/** the free endpoints that Onay itself starts with */
const OWN: Record<number, string> = {
  1: 'https://eth.blockrazor.xyz',
  11155111: 'https://rpc.sepolia.ethpandaops.io',
  560048: 'https://hoodi.drpc.org',
  42161: 'https://arb1.arbitrum.io/rpc',
}

// The chain file names the chains of dRPC and of QuickNode. For Alchemy and Infura the mock has a
// short list made by hand. The app must take it from the provider.
const ALCHEMY: Record<number, string> = {
  1: 'eth-mainnet',
  10: 'opt-mainnet',
  56: 'bnb-mainnet',
  100: 'gnosis-mainnet',
  137: 'polygon-mainnet',
  324: 'zksync-mainnet',
  8453: 'base-mainnet',
  42161: 'arb-mainnet',
  43114: 'avax-mainnet',
  59144: 'linea-mainnet',
  534352: 'scroll-mainnet',
  560048: 'eth-hoodi',
  11155111: 'eth-sepolia',
}
const INFURA: Record<number, string> = {
  1: 'mainnet',
  10: 'optimism-mainnet',
  56: 'bsc-mainnet',
  137: 'polygon-mainnet',
  324: 'zksync-mainnet',
  8453: 'base-mainnet',
  42161: 'arbitrum-mainnet',
  43114: 'avalanche-mainnet',
  59144: 'linea-mainnet',
  534352: 'scroll-mainnet',
  560048: 'hoodi',
  11155111: 'sepolia',
}

// the chains that Helios proves come first, then the others by chain id
export const CHAINS: Chain[] = Object.values(files)
  .flat()
  .sort((a, b) => Number(b.id in HELIOS) - Number(a.id in HELIOS) || a.id - b.id)

export const chainOf = (id: number) => CHAINS.find((chain) => chain.id === id)

const KEY = '••••'

/** the endpoint of a chain at a provider, with dots in the place of the key; null if the provider does not have the chain */
export function providerUrl(provider: ProviderId, chain: Chain): string | null {
  switch (provider) {
    case 'drpc':
      return chain.drpc && `https://lb.drpc.org/${chain.drpc}/${KEY}`
    case 'quicknode':
      // Mainnet has the form that QuickNode gives for a multichain endpoint
      return (
        chain.quicknode &&
        `https://your-endpoint-name${(chain.id === 1 ? '.ethereum-mainnet.quiknode.pro/<token>/' : chain.quicknode).replace('<token>', KEY)}`
      )
    case 'alchemy':
      return ALCHEMY[chain.id] ? `https://${ALCHEMY[chain.id]}.g.alchemy.com/v2/${KEY}` : null
    case 'infura':
      return INFURA[chain.id] ? `https://${INFURA[chain.id]}.infura.io/v3/${KEY}` : null
  }
}

/** how many chains of the list a provider has */
export const coverage = (provider: ProviderId) => CHAINS.filter((chain) => providerUrl(provider, chain) !== null).length

/** one way to read a chain */
export interface RpcSource {
  key: string
  /** the provider, or the host of the endpoint */
  name: string
  /** where the RPC comes from, in a few words */
  tag: 'your key' | 'custom' | 'free, no key'
  /** the URL, with no key in it */
  url: string
}

/** a source in one line */
export const labelOf = (source: RpcSource) => `${source.name} · ${source.tag}`

const hostOf = (url: string) => url.replace(/^https?:\/\//, '').split('/')[0]

/**
 * The ways to read a chain, the one that Onay uses first. A custom RPC of the user for the chain
 * comes before a provider with a key, and a provider comes before a free endpoint with no key.
 */
export function sourcesOf(chain: Chain, app: AppState): RpcSource[] {
  const sources: RpcSource[] = []
  for (const rpc of app.customRpcs) {
    if (rpc.chains.includes(chain.id)) sources.push({ key: rpc.id, name: hostOf(rpc.url), tag: 'custom', url: rpc.url })
  }
  for (const id of app.providers) {
    const url = providerUrl(id, chain)
    const name = PROVIDERS.find((provider) => provider.id === id)?.name ?? id
    if (url) sources.push({ key: id, name, tag: 'your key', url })
  }
  const free = OWN[chain.id] ?? chain.open
  if (free) sources.push({ key: 'free', name: hostOf(free), tag: 'free, no key', url: free })
  return sources
}

/** the host that answers the chain reads of a chain, for a line of the home page */
export const hostFor = (id: number, app: AppState) => {
  const chain = chainOf(id)
  const first = chain && sourcesOf(chain, app)[0]
  return first ? hostOf(first.url) : 'no RPC'
}
