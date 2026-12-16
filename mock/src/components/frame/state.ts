// The state of the frame mock: the tabs of the window, and the state of the app that the mock
// options set by hand (the link to the browser, the chain data, the steps of the setup).
import type { RealCase } from '../../data/cases/types'

/** one signing request, in its own tab */
export interface RequestTab {
  id: string
  caseId: string
  /** the user pasted the request; no site sent it */
  pasted: boolean
  /** the time of day when the request came */
  time: string
  /** what the wallet did with the request; null while the wallet still has it */
  outcome: 'signed' | 'rejected' | null
  /** the slow checks that ended */
  checks: { chain: boolean; source: boolean }
}

export type SettingsSection = 'rpcs' | 'chains' | 'sources' | 'book' | 'lists' | 'clear-signing' | 'browser' | 'app'

/** the tab that the window shows: the home page, the settings, the paste page, or a request */
export type Active =
  | { kind: 'home' }
  | { kind: 'settings'; section: SettingsSection }
  | { kind: 'paste' }
  | { kind: 'request'; id: string }

export type ProviderId = 'drpc' | 'alchemy' | 'infura' | 'quicknode'

/** a provider of RPC endpoints. Onay builds the endpoint of each chain from what the user gives. */
export interface Provider {
  id: ProviderId
  name: string
  /** the file of the logo, in `public/providers/` */
  logo: string
  keysUrl: string
  /** what the user gives: a key, or the base URL and the token of an endpoint, as two fields */
  gives: 'key' | 'endpoint'
  placeholder: string
  /** how Onay gets from that to the endpoint of a chain */
  how: string
}

export const PROVIDERS: Provider[] = [
  {
    id: 'drpc',
    name: 'dRPC',
    logo: 'drpc.png',
    keysUrl: 'drpc.org',
    gives: 'key',
    placeholder: 'dRPC API key',
    how: 'https://lb.drpc.org/<chain>/<key>',
  },
  {
    id: 'alchemy',
    name: 'Alchemy',
    logo: 'alchemy.svg',
    keysUrl: 'dashboard.alchemy.com',
    gives: 'key',
    placeholder: 'Alchemy API key',
    how: 'https://<chain>.g.alchemy.com/v2/<key>',
  },
  {
    id: 'infura',
    name: 'Infura',
    logo: 'infura.png',
    keysUrl: 'developer.metamask.io',
    gives: 'key',
    placeholder: 'Infura API key',
    how: 'https://<chain>.infura.io/v3/<key>',
  },
  {
    id: 'quicknode',
    name: 'QuickNode',
    logo: 'quicknode.png',
    keysUrl: 'dashboard.quicknode.com',
    gives: 'endpoint',
    placeholder: 'https://your-endpoint-name.ethereum-mainnet.quiknode.pro',
    how: 'https://<name>.<chain>.quiknode.pro/<token>/',
  },
]

/** an RPC that the user describes in full: the URL and the headers. `chains` holds the one chain that the endpoint serves. */
export interface CustomRpc {
  id: string
  url: string
  /** the value of a header can be a key, so the page never shows it again */
  headers: { name: string; value: string }[]
  chains: number[]
}

export type SetupStep = 'rpc' | 'auditors' | 'explorers'

/** what the mock options set */
export interface AppState {
  extension: 'connected' | 'pairing' | 'none'
  chain: 'synced' | 'syncing' | 'limited' | 'failed'
  /** the providers that have a key of the user, in the order in which Onay uses them */
  providers: ProviderId[]
  customRpcs: CustomRpc[]
  auditors: boolean
  etherscanKey: boolean
  blockscoutKey: boolean
  update: boolean
  /** the steps of the setup that the user closed without doing them */
  dismissed: SetupStep[]
}

/** the eye shows alarm for a phishing site, and for a contract or a spender on a block list */
export const alarmedBy = (c: RealCase) =>
  c.site.state === 'scam' ||
  c.blockLists.length > 0 ||
  c.allowances.some((allowance) => allowance.blockLists.length > 0) ||
  Boolean(c.signature?.safeTx?.toBlockLists.length)

/** a key of the mock for the page: dots and its end, or all of it with `reveal` */
export const shownKey = (end: string, reveal: boolean) =>
  reveal ? `mock0key1of2the3mock4with5no6use${end}` : `••••••••${end}`
