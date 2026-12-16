// The form of one case of the mock. `tools/cases/make.mjs` writes a file for each real transaction,
// into `real/`. Most of it is chain data. The parts that a person chose are named in `handSet`.
// `tools/compare/run.mjs --adopt` writes the values that only a run of the app gives into `app/`,
// and `index.ts` lays them over the case.

import type { CaseKnown } from '../../components/address/book'

/**
 * One value of a call. A struct and a list hold their parts. `count` is the count of the parts of
 * the value: `parts` holds fewer after the cap of the page.
 */
export type ArgNode =
  | { name: string; type: string; value: string }
  | { name: string; type: string; kind: 'struct' | 'list'; count: number; parts: ArgNode[] }

export interface Change {
  sign: '−' | '+'
  amount: string
  symbol: string
  /** the name that the token contract gives; absent for the native coin */
  name?: string | null
  /** the address of the token; absent for the native coin */
  token?: string
  /** the token lists of the user that hold the token; absent for the native coin and for an NFT */
  lists?: string[]
  /** the value in US dollars at the time of the transaction; null if no price is known */
  usd: number | null
  icon: string
  nft?: boolean
}

/** a request to sign data that runs nothing on the chain: typed data (EIP-712) or a plain message */
export interface SignatureRequest {
  form: 'typedData' | 'message'
  /** the typed data as the wallet gets it */
  typedData?: {
    types: Record<string, { name: string; type: string }[]>
    primaryType: string
    domain: Record<string, string | number>
    message: Record<string, unknown>
  }
  /** the message of the typed data as rows: one row for each value, deeper for the parts of a struct or a list */
  rows?: { depth: number; name: string; type: string; value: string }[]
  domainHash?: string
  messageHash?: string
  /** the hash that the account signs: the EIP-712 digest, or the ERC-191 digest of a plain message */
  digest: string
  /** the text of a plain message */
  text?: string
  /** the form that the page knows, if any: it can then say what the signature gives */
  recognised: string | null
  /** for a Sign-In with Ethereum message: the site that it names */
  signIn: { domain: string; sameSite: boolean; sameAccount: boolean } | null
  /**
   * Where the signed data of the case comes from: the transaction that used the signature. `recovered`
   * says that the signature over the rebuilt data gives the account that signed.
   */
  usedBy: { txHash: string; what: string; recovered: boolean } | null
  /** for an order: what leaves and enters the account if someone fills it, and what the other side pays to others */
  order: { changes: Change[]; fees: { amount: string; symbol: string; recipient: string }[]; ends: string } | null
  /** for the transaction of a Safe that an owner signs: the Safe, and the call that the Safe makes */
  safeTx: {
    owners: number
    threshold: number
    to: string
    toName: string | null
    toIsContract: boolean
    toBlockLists: string[]
    value: string
    operation: 'call' | 'delegate call'
    dataBytes: number
    call: { signature: string; args: ArgNode[] } | null
    nonce: string
  } | null
}

export interface Site {
  host: string
  state: 'known' | 'added' | 'unknown' | 'scam'
  icon?: string
  /** the allow lists that hold the site */
  lists: { name: string; what: string }[]
  /** the block lists that report the site */
  blockLists: { name: string; what: string }[]
}

export type ChainSource = 'helios' | 'rpc-agree' | 'rpc-two' | 'rpc-none'

export interface Target {
  isContract: boolean
  address: string
  name: string | null
  verified?: boolean
  /** for a proxy: its kind, and each contract whose code it can run. `used` marks the ones that this transaction runs. */
  proxy?: { type: string | null; implementations: { address: string; name: string | null; used: boolean }[] } | null
  remote?: { name: string; verified: boolean; what?: string; url: string }[]
  source?: [string, string][]
  /** the transactions that the account sent to this contract before; null if the count is not known */
  interactions?: number | null
  providers?: {
    name: string
    answer: string
    state: 'unknown' | 'good' | 'bad'
    /** why the provider warns: the flag, what it means, and the field of the answer */
    reasons?: { text: string; meaning: string; field: string }[]
    sources?: string[]
  }[]
  deployed?: string | null
  deployedBlock?: number | null
  creationTx?: string | null
  balance?: string
  /** the facts about the deployer; a fact is null if no source gave it */
  deployer?: {
    address: string
    isContract: boolean | null
    sent: number | string | null
    first: string | null
    balance: string | null
  } | null
  /** each report of a block list about the deployer, as a sentence */
  deployerBlocks?: string[]
}

export interface StateChange {
  name: string
  address: string
  implementation?: { name: string; address: string }
  values: { label: string; from: string; to: string; delta?: string }[]
  /** `variables`: the variables of the verified source code that the slot holds */
  slots: {
    slot: string
    from: string
    to: string
    variables?: { name: string; type: string; before: string; after: string }[]
  }[]
  moreSlots: number
}

/** the balance changes and the allowances of the account that a call makes run a transaction, such as a Safe */
export interface AccountEffects {
  changes: Change[]
  allowances: {
    amount: string
    spender: string
    token: string
    tokenName: string | null
    tokenAddress: string
    tokenLists: string[]
    icon: string
  }[]
  warnings: EventWarning[]
}

/** an event that names the account, while the balance of the account does not change */
export interface EventWarning {
  title: string
  /** the address of the contract that emitted the event */
  contract: string
  unverified: boolean
}

export interface ClearModel {
  intent: string
  sentence: string | null
  owner: string | null
  /** the name of the token list, if the rendering comes from the bundled token template */
  template: string | null
  contractName: string | null
  fields: { group?: string | null; label: string; value: string; format: string; warning?: string }[]
}

export interface RealCase {
  id: string
  order: number
  title: string
  group: string
  tags: string[]
  purpose: string
  source: {
    chainId: number
    /** the transaction of the case. For a signature: the transaction that used it, or null for a plain message. */
    txHash: string | null
    block: number
    blockHash: string
    time: string
    explorer: string | null
    succeeded: boolean
    fetchedAt: string
  }
  handSet: string[]
  site: Site
  chainData: ChainSource
  /** a trusted auditor attested the descriptor */
  attested: boolean
  /** the trusted lists and the block lists that hold the contract of the request */
  trustedLists: string[]
  /** what the lists of the app say about each address of the case, in lower case */
  known: CaseKnown
  /** the token lists of the user: each token of the case was looked up in these */
  tokenLists: string[]
  blockLists: string[]
  /** the place where the RPCs give different answers, for a case of that kind */
  differ: { where: string; rpc1: string; rpc2: string; rpc3: string; note: string } | null
  network: { name: string; chainId: number }
  /** the native coin of the network, as the chain list inside the app names it */
  coin: { name: string; symbol: string }
  from: { address: string; name: string | null }
  request: { method: string; to: string | null; value: string; valueHex: string; calldata: string; digest: string }
  /** set for a request to sign data. The case then has no simulation: `changes` is empty. */
  signature?: SignatureRequest
  reverted: string | null
  changes: Change[]
  allowances: {
    token: string
    tokenAddress: string
    spender: string
    spenderName: string | null
    /** the block lists that report the spender */
    blockLists: string[]
    amount: string
    tokenName?: string | null
    spenderIsContract?: boolean
    /** for an allowance from a signature: when it ends by itself (null: the form has no end), and until when the signature works */
    expires?: string | null
    deadline?: string
    /** the token lists of the user that hold the token */
    tokenLists?: string[]
    icon?: string
  }[]
  clearSigning: ClearModel | null
  /** `by`: the contract whose ABI decodes the call, if it is not the contract of the request */
  decoded: {
    selector: string
    signature: string
    args: ArgNode[]
    /** how many values the page leaves out after the cap */
    more?: number
    by?: { name: string; address: string } | null
  } | null
  contract: Target | null
  /**
   * The other contracts of the run. `state`: verified on this machine, verified only on a remote
   * source (`by` names it), or not verified.
   */
  others: { name: string; address: string; state: 'verified' | 'remote' | 'unverified'; by: string[] }[]
  /** the host of the RPC that gives the chain data */
  rpc: string
  /** the lines of the logs of the app, if a run of the app gave them */
  logs?: { chain: string[]; simulation: string[]; source?: string[] }
  eventWarnings: EventWarning[]
  /** the account that the call makes run a transaction, with its effects */
  account?: { address: string; name: string | null; effects: AccountEffects | null }
  /** the transaction that the account runs: its Clear Signing view, if a descriptor renders it */
  inner?: {
    account: string
    to: string
    clear: (ClearModel & { attested: boolean; warnings: string[] }) | null
  }
  details: {
    beaconRoot: string | null
    code: { name: string; address: string; bytes: number }[]
    read: { accounts: number; slots: number }
    changes: StateChange[]
    events: { contract: string; address: string; name: string; args: [string, string][] }[]
    moreEvents: number
    calls: {
      depth: number
      type: string
      address: string | null
      name: string
      selector: string
      value?: string
      error?: string
    }[]
    moreCalls: number
  }
}
