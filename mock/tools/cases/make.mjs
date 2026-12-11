// Makes the data file of a mock case from one real transaction: `node make.mjs [case id ...]`.
// It reads the transaction and its traces from an RPC, the source code facts from Sourcify,
// Etherscan and Blockscout, the Clear Signing rendering from the real library and the real registry,
// and the prices of that moment from DefiLlama. The result goes to `mock/src/data/cases/real/<id>.json`.
// The keys come from the environment: ETHERSCAN_API_KEY, BLOCKSCOUT_PRO_API_KEY, DRPC_API_KEY.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { definitions } from './definitions.mjs'

// ethers and the Clear Signing library are packages of the app
const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(resolve(here, '../../../app/package.json'))
const {
  Interface,
  JsonRpcProvider,
  Signature,
  TypedDataEncoder,
  formatUnits,
  getAddress,
  hashMessage,
  hexlify,
  keccak256,
  concat,
  getBytes,
  recoverAddress,
  toBeHex,
  toUtf8Bytes,
} = require('ethers')
const clearSigning = require('@ethereum-sourcify/clear-signing')

// `CASES_OUT` gives another folder, to compare a new run with the files that exist
const OUT = process.env.CASES_OUT ?? resolve(here, '../../src/data/cases/real')
const RPC = `https://lb.drpc.org/ethereum/${process.env.DRPC_API_KEY}`
const provider = new JsonRpcProvider(RPC, 1, { staticNetwork: true })
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const lower = (value) => value.toLowerCase()

async function rpc(method, params) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const answer = await fetch(RPC, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    if (answer.status === 429) {
      await sleep(1500)
      continue
    }
    const body = await answer.json()
    if (body.error) throw new Error(`${method}: ${JSON.stringify(body.error).slice(0, 200)}`)
    return body.result
  }
  throw new Error(`${method}: too many requests`)
}
async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(30000) })
      if (answer.status === 404) return null
      if (answer.ok) return await answer.json()
    } catch {
      // try again
    }
    await sleep(1000)
  }
  return null
}
async function etherscan(query) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await sleep(230 + attempt * 800)
    const body = await getJson(
      `https://api.etherscan.io/v2/api?chainid=1&${query}&apikey=${process.env.ETHERSCAN_API_KEY}`,
    )
    // a text in place of a list is an error, such as the rate limit
    if (typeof body?.result === 'string' && /rate limit|timeout/i.test(body.result)) continue
    return body?.result
  }
  return null
}
const blockscout = (path) =>
  getJson(
    `https://api.blockscout.com/1/api/v2/${path}${path.includes('?') ? '&' : '?'}apikey=${process.env.BLOCKSCOUT_PRO_API_KEY}`,
  )

// ---------- numbers and names ----------

/** an amount with a few digits after the point (fewer for a large amount), and no zeros at the end */
function amount(value, decimals) {
  const text = formatUnits(value, decimals)
  const [whole, fraction = ''] = text.split('.')
  const digits = whole === '0' ? 8 : whole.length > 3 ? 2 : whole.length > 1 ? 4 : 6
  const cut = fraction.slice(0, digits).replace(/0+$/, '')
  const grouped = BigInt(whole).toLocaleString('en-US')
  return cut ? `${grouped}.${cut}` : grouped
}
const date = (seconds) =>
  new Date(Number(seconds) * 1000).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

const ERC20 = new Interface([
  'function symbol() view returns (string)',
  'function name() view returns (string)',
  'function decimals() view returns (uint8)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'event Approval(address indexed owner, address indexed spender, uint256 value)',
  'event Deposit(address indexed dst, uint256 wad)',
  'event Withdrawal(address indexed src, uint256 wad)',
])
const ERC721 = new Interface([
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId)',
  'event ApprovalForAll(address indexed owner, address indexed operator, bool approved)',
])
const TOPIC = {
  transfer: ERC20.getEvent('Transfer').topicHash,
  approval: ERC20.getEvent('Approval').topicHash,
  deposit: ERC20.getEvent('Deposit').topicHash,
  withdrawal: ERC20.getEvent('Withdrawal').topicHash,
  approvalForAll: ERC721.getEvent('ApprovalForAll').topicHash,
}
const ICONS = 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum'

/** the name, the symbol and the decimals of a token, as its own code answers at that block */
const tokens = new Map()
async function token(address, block) {
  const key = lower(address)
  if (tokens.has(key)) return tokens.get(key)
  const read = async (name) => {
    try {
      const data = await rpc('eth_call', [{ to: address, data: ERC20.encodeFunctionData(name) }, block])
      if (name === 'decimals') return Number(BigInt(data))
      try {
        return ERC20.decodeFunctionResult(name, data)[0]
      } catch {
        // an old token gives bytes32 in place of a string
        return Buffer.from(data.slice(2), 'hex').toString('utf8').replace(/\0+$/, '')
      }
    } catch {
      return null
    }
  }
  const meta = {
    address: getAddress(address),
    symbol: await read('symbol'),
    name: await read('name'),
    decimals: await read('decimals'),
  }
  tokens.set(key, meta)
  return meta
}

/** the price in US dollars at a moment, from DefiLlama: a claim of that service */
async function prices(addresses, seconds) {
  const coins = ['coingecko:ethereum', ...addresses.map((a) => `ethereum:${a}`)].join(',')
  const body = await getJson(`https://coins.llama.fi/prices/historical/${seconds}/${coins}`)
  const out = new Map()
  for (const [coin, value] of Object.entries(body?.coins ?? {})) out.set(lower(coin.split(':')[1]), value.price)
  return out
}

// ---------- contracts ----------

/** what Sourcify, Etherscan and Blockscout know about the source code of a contract */
const contracts = new Map()
async function contract(address, { full = false } = {}) {
  const key = lower(address)
  const known = contracts.get(key)
  if (known && (known.full || !full)) return known
  const sourcify = await getJson(
    `https://sourcify.dev/server/v2/contract/1/${address}?fields=abi,compilation,proxyResolution,deployment`,
  )
  const info = {
    address: getAddress(address),
    full,
    name: sourcify?.compilation?.name ?? null,
    abi: sourcify?.abi ?? null,
    sourcify: sourcify?.match ? { match: sourcify.match, verifiedAt: sourcify.verifiedAt } : null,
    compilation: sourcify?.compilation ?? null,
    // a proxy: the kind, and each contract whose code it can run (a diamond proxy has many)
    proxyType: sourcify?.proxyResolution?.isProxy ? (sourcify.proxyResolution.proxyType ?? null) : null,
    implementations: sourcify?.proxyResolution?.isProxy ? (sourcify.proxyResolution.implementations ?? []) : [],
    // the implementation that gives the proxy its name in the lists: the first one, or the one that the run uses
    implementation: sourcify?.proxyResolution?.isProxy
      ? (sourcify.proxyResolution.implementations?.[0]?.address ?? null)
      : null,
    etherscan: null,
    blockscout: null,
  }
  // the two explorers: always for the contract of the request, and for another one only if Sourcify does not know it
  if (full || !info.sourcify) {
    const source = (await etherscan(`module=contract&action=getsourcecode&address=${address}`))?.[0]
    if (source && source.ABI && source.ABI !== 'Contract source code not verified') {
      info.etherscan = { name: source.ContractName, compiler: source.CompilerVersion }
      info.name ??= source.ContractName
      if (!info.abi) info.abi = JSON.parse(source.ABI)
      if (!info.implementation && source.Proxy === '1' && source.Implementation) {
        info.implementation = source.Implementation
        info.implementations = [{ address: source.Implementation, name: null }]
      }
    }
  }
  if (full) {
    const scout = await blockscout(`addresses/${address}`)
    info.blockscout = scout
      ? { verified: Boolean(scout.is_verified), scam: Boolean(scout.is_scam), reputation: scout.reputation ?? null }
      : null
  }
  info.verified = Boolean(info.sourcify || info.etherscan)
  contracts.set(key, info)
  return info
}
/** what a proxy is a proxy for: its kind, and each implementation, with a mark for the ones that the run uses */
function proxyOf(info, delegated) {
  if (info.implementations.length === 0) return null
  return {
    type: info.proxyType,
    implementations: info.implementations.map((item) => ({
      address: getAddress(item.address),
      name: item.name ?? contracts.get(lower(item.address))?.name ?? null,
      used: delegated.has(lower(item.address)),
    })),
  }
}

/** the ABI that decodes a call to a contract: its own one and, for a proxy, the one of its implementation */
async function abiOf(address) {
  const info = await contract(address)
  const parts = [...(info.abi ?? [])]
  if (info.implementation) parts.push(...((await contract(info.implementation)).abi ?? []))
  if (parts.length === 0) return null
  try {
    const callable = parts.filter((item) => item.type === 'function' || item.type === 'event' || item.type === 'error')
    return new Interface(
      callable.filter((item, i) => callable.findIndex((other) => JSON.stringify(other) === JSON.stringify(item)) === i),
    )
  } catch {
    return null
  }
}

/** a value of the ABI as text; a list or a struct becomes one row for each part */
/** the type of a value without the parts of a struct: "tuple", "tuple[]" */
function typeName(type) {
  if (type.baseType === 'array')
    return `${typeName(type.arrayChildren)}[${type.arrayLength < 0 ? '' : type.arrayLength}]`
  return type.baseType === 'tuple' ? 'tuple' : type.type
}

/** a value of the ABI as a node: a struct and a list hold their parts (`argsOf` of the app, with no cap) */
function node(name, type, value) {
  if (type.baseType === 'array') {
    const parts = [...value].map((item, i) => node(`[${i}]`, type.arrayChildren, item))
    return { name, type: typeName(type), kind: 'list', count: parts.length, parts }
  }
  if (type.baseType === 'tuple') {
    const parts = type.components.map((part, i) => node(part.name || String(i), part, value[i]))
    return { name, type: 'tuple', kind: 'struct', count: parts.length, parts }
  }
  return { name, type: type.type, value: typeof value === 'string' ? value : value.toString() }
}

/**
 * how many transactions an account sent to one contract before a block. The list of Etherscan gives
 * at most 1,000 rows for one request, so this reads the history in windows of blocks. The answer is
 * null if the account has too many transactions to read.
 */
async function countEarlier(from, to, blockNumber) {
  let start = 0
  let hits = 0
  for (let page = 0; page < 400; page++) {
    const rows = await etherscan(
      `module=account&action=txlist&address=${from}&startblock=${start}&endblock=${blockNumber - 1}&page=1&offset=1000&sort=asc`,
    )
    if (!Array.isArray(rows)) return page === 0 ? 0 : null
    const full = rows.length === 1000
    const lastBlock = rows.length ? Number(rows.at(-1).blockNumber) : 0
    // the last block of a full window can be cut: the next window reads it again
    const counted = full ? rows.filter((item) => Number(item.blockNumber) < lastBlock) : rows
    hits += counted.filter((item) => lower(item.from) === lower(from) && lower(item.to ?? '') === lower(to)).length
    if (!full) return hits
    if (lastBlock === start) return null
    start = lastBlock
  }
  return null
}

/** the addresses of the ScamSniffer block list, read once */
let blocked = null
async function onBlockList(address) {
  blocked ??= new Set(
    (await getJson('https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/address.json')).map(
      lower,
    ),
  )
  return blocked.has(lower(address))
}

/** the token lists of the user in the mock: the default list of the app, and one large list */
const TOKEN_LISTS = [
  { name: 'Uniswap Labs Default', url: 'https://tokens.uniswap.org' },
  { name: 'CoinGecko', url: 'https://tokens.coingecko.com/ethereum/all.json' },
]
let listed = null
/** the names of the token lists that hold a token on mainnet */
async function tokenListsOf(address) {
  if (!listed) {
    listed = []
    for (const list of TOKEN_LISTS) {
      const body = await getJson(list.url)
      const mainnet = body.tokens.filter((entry) => entry.chainId === 1).map((entry) => lower(entry.address))
      listed.push({ name: list.name, addresses: new Set(mainnet) })
    }
  }
  return listed.filter((list) => list.addresses.has(lower(address))).map((list) => list.name)
}

/** the index of the public Clear Signing registry, read once */
let index = null
const registryIndex = async () => (index ??= await clearSigning.fetchPrebuiltRegistryIndex())

/** the chain data that a descriptor asks for, read at one block */
const dataProvider = (block) => ({
  resolveToken: async (chainId, address) => {
    const meta = await token(address, block)
    return meta.symbol && meta.decimals !== null
      ? { name: meta.name ?? meta.symbol, symbol: meta.symbol, decimals: meta.decimals }
      : null
  },
  resolveChainInfo: async () => ({
    name: 'Ethereum',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  }),
  resolveEnsName: async (address) => {
    const name = await provider.lookupAddress(address).catch(() => null)
    return name ? { name, typeMatch: true } : null
  },
  resolveNftCollectionName: async (chainId, address) => {
    const meta = await token(address, block)
    return meta.name ? { name: meta.name } : null
  },
  resolveBlockTimestamp: async (chainId, height) => {
    const at = await rpc('eth_getBlockByNumber', ['0x' + height.toString(16), false])
    return at ? { timestamp: Number(BigInt(at.timestamp)) } : null
  },
})

/** the fields of a Clear Signing rendering as a flat list; a field of a group carries the name of its group */
function flatFields(model) {
  const flat = []
  for (const field of model.fields ?? []) {
    if (clearSigning.isFieldGroup(field)) {
      for (const inner of field.fields)
        flat.push({
          group: field.label ?? null,
          label: inner.label,
          value: inner.value,
          format: inner.format,
          warning: inner.warning?.message,
        })
    } else {
      const nested = field.embeddedCalldata?.display
      flat.push({ label: field.label, value: field.value, format: field.format, warning: field.warning?.message })
      // a call inside the call: its own fields follow, as one group
      for (const inner of nested?.fields ?? []) {
        if (!clearSigning.isFieldGroup(inner)) {
          flat.push({
            group: typeof nested.intent === 'string' ? nested.intent : field.label,
            label: inner.label,
            value: inner.value,
            format: inner.format,
            warning: inner.warning?.message,
          })
        }
      }
    }
  }
  return flat
}

/**
 * what the page shows about the contract of a request, or about the contract that checks a signature.
 * `balance` is its ETH balance before the run.
 */
async function targetOf(to, from, blockNumber, delegated, balance) {
  const info = contracts.get(lower(to))
  if (!info) {
    // the request goes to an account with no code
    return { isContract: false, address: to, name: await provider.lookupAddress(to).catch(() => null) }
  } else {
    const created = (await etherscan(`module=contract&action=getcontractcreation&contractaddresses=${to}`))?.[0]
    const deployer = created ? getAddress(created.contractCreator) : null
    const earlier = await countEarlier(from, to, blockNumber)
    const goplus = (await getJson(`https://api.gopluslabs.io/api/v1/address_security/${to}?chain_id=1`))?.result
    const flags = goplus
      ? Object.entries(goplus)
          .filter(([key, value]) => value === '1' && key !== 'contract_address')
          .map(([key]) => key.replaceAll('_', ' '))
      : null
    const firstOfDeployer = deployer
      ? (
          await etherscan(
            `module=account&action=txlist&address=${deployer}&startblock=0&endblock=99999999&page=1&offset=1&sort=asc`,
          )
        )?.[0]
      : null
    const compilation = info.compilation
    return {
      isContract: true,
      address: to,
      name: info.name,
      verified: info.verified,
      proxy: proxyOf(info, delegated),
      remote: [
        {
          name: 'Blockscout',
          verified: Boolean(info.blockscout?.verified),
          url: `https://eth.blockscout.com/address/${to}?tab=contract`,
        },
        { name: 'Etherscan', verified: Boolean(info.etherscan), url: `https://etherscan.io/address/${to}#code` },
        {
          name: 'Sourcify',
          verified: Boolean(info.sourcify),
          what: info.sourcify
            ? `${info.sourcify.match.replace('_', ' ')}, since ${date(Date.parse(info.sourcify.verifiedAt) / 1000)}`
            : undefined,
          url: `https://repo.sourcify.dev/1/${to}`,
        },
      ],
      source: compilation
        ? [
            ['Contract', compilation.fullyQualifiedName ?? compilation.name],
            ['Language', compilation.language],
            ['Compiler', `${compilation.compiler} ${compilation.compilerVersion}`],
            [
              'Optimizer',
              compilation.compilerSettings?.optimizer?.enabled
                ? `on, ${compilation.compilerSettings.optimizer.runs} runs`
                : 'off',
            ],
            ['EVM version', compilation.compilerSettings?.evmVersion ?? 'default'],
          ]
        : info.etherscan
          ? [
              ['Contract', info.etherscan.name],
              ['Compiler', info.etherscan.compiler],
            ]
          : [],
      interactions: earlier,
      providers: [
        {
          name: 'Blockscout',
          answer: info.blockscout
            ? info.blockscout.scam
              ? 'marked as a scam'
              : info.blockscout.reputation === 'ok'
                ? 'no flags'
                : `reputation: ${info.blockscout.reputation}`
            : 'unknown · no answer in time',
          state: info.blockscout ? (info.blockscout.scam ? 'bad' : 'good') : 'unknown',
        },
        {
          name: 'GoPlus',
          answer: flags ? (flags.length ? flags.join(' · ') : 'no flags') : 'unknown · no answer in time',
          state: flags ? (flags.length ? 'bad' : 'good') : 'unknown',
        },
      ],
      deployed: created ? date(created.timestamp) : null,
      deployedBlock: created ? Number(created.blockNumber) : null,
      creationTx: created?.txHash ?? null,
      balance: `${amount(BigInt(balance), 18)} ETH`,
      deployer: deployer
        ? {
            address: deployer,
            isContract: (await rpc('eth_getCode', [deployer, 'latest'])) !== '0x',
            sent: Number(BigInt(await rpc('eth_getTransactionCount', [deployer, 'latest']))),
            first: firstOfDeployer ? date(firstOfDeployer.timeStamp) : null,
            balance: `${amount(BigInt(await rpc('eth_getBalance', [deployer, 'latest'])), 18)} ETH`,
          }
        : null,
    }
  }
}

// ---------- a signature request ----------

const ERC2612 = new Interface([
  'function permit(address owner,address spender,uint256 value,uint256 deadline,uint8 v,bytes32 r,bytes32 s)',
  'function nonces(address) view returns (uint256)',
  'function DOMAIN_SEPARATOR() view returns (bytes32)',
  'function version() view returns (string)',
])
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3'
const PERMIT2_ABI = new Interface([
  'function permit(address owner,((address token,uint160 amount,uint48 expiration,uint48 nonce) details,address spender,uint256 sigDeadline) permitSingle,bytes signature)',
])
const SEAPORT = new Interface([
  'function fulfillBasicOrder_efficient_6GL6yc((address considerationToken,uint256 considerationIdentifier,uint256 considerationAmount,address offerer,address zone,address offerToken,uint256 offerIdentifier,uint256 offerAmount,uint8 basicOrderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 offererConduitKey,bytes32 fulfillerConduitKey,uint256 totalOriginalAdditionalRecipients,(uint256 amount,address recipient)[] additionalRecipients,bytes signature) parameters) payable returns (bool)',
  'function getCounter(address) view returns (uint256)',
  'event OrderFulfilled(bytes32 orderHash,address indexed offerer,address indexed zone,address recipient,(uint8 itemType,address token,uint256 identifier,uint256 amount)[] offer,(uint8 itemType,address token,uint256 identifier,uint256 amount,address recipient)[] consideration)',
])
const SAFE = new Interface([
  'function execTransaction(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,bytes signatures) payable returns (bool)',
  'function nonce() view returns (uint256)',
  'function getOwners() view returns (address[])',
  'function getThreshold() view returns (uint256)',
])
const MAX_UINT160 = 2n ** 160n - 1n
const field = (name, type) => ({ name, type })

/** the first call of a run with this selector, and to this contract if one is given */
function findCall(call, selector, to) {
  if (call.input?.startsWith(selector) && (!to || lower(call.to ?? '') === lower(to)) && !call.error) return call
  for (const child of call.calls ?? []) {
    const found = findCall(child, selector, to)
    if (found) return found
  }
  return null
}

/**
 * The three kinds of signature that a transaction shows again. Each one gives the account that
 * signed, the typed data, the signature, and the words for where the data comes from.
 */
const REBUILD = {
  /** an ERC-2612 permit: some call of the run is `permit` on the token */
  async erc2612(tx, trace, before) {
    const inner = findCall(trace, '0xd505accf')
    if (!inner) throw new Error('the run has no call of permit on a token')
    const a = ERC2612.decodeFunctionData('permit', inner.input)
    const tokenAddress = getAddress(inner.to)
    const read = async (name, args = []) =>
      ERC2612.decodeFunctionResult(
        name,
        await rpc('eth_call', [{ to: tokenAddress, data: ERC2612.encodeFunctionData(name, args) }, before]),
      )[0]
    const meta = await token(tokenAddress, before)
    const separator = await read('DOMAIN_SEPARATOR')
    const version = await read('version').catch(() => null)
    const base = { chainId: 1, verifyingContract: tokenAddress }
    // the domain is not readable as one value: the form whose hash is the separator of the token is the right one
    const domain = [
      ...(version !== null ? [{ name: meta.name, version, ...base }] : []),
      { name: meta.name, version: '1', ...base },
      { name: meta.name, version: '2', ...base },
      { name: meta.name, ...base },
    ].find((candidate) => TypedDataEncoder.hashDomain(candidate) === separator)
    if (!domain) throw new Error('no domain form gives the separator of the token')
    const nonce = await read('nonces', [a.owner])
    return {
      account: getAddress(a.owner),
      recognised: 'ERC-2612 permit',
      domain,
      primaryType: 'Permit',
      types: {
        Permit: [
          field('owner', 'address'),
          field('spender', 'address'),
          field('value', 'uint256'),
          field('nonce', 'uint256'),
          field('deadline', 'uint256'),
        ],
      },
      message: {
        owner: getAddress(a.owner),
        spender: getAddress(a.spender),
        value: a.value.toString(),
        nonce: nonce.toString(),
        deadline: a.deadline.toString(),
      },
      signature: Signature.from({ v: Number(a.v), r: a.r, s: a.s }),
    }
  },

  /** a Permit2 permit for one token: some call of the run is `permit` on Permit2 */
  async permit2(tx, trace) {
    const inner = findCall(trace, '0x2b67b570', PERMIT2)
    if (!inner) throw new Error('the run has no call of permit on Permit2')
    const [owner, permit, signature] = PERMIT2_ABI.decodeFunctionData('permit', inner.input)
    return {
      account: getAddress(owner),
      recognised: 'Permit2 permit',
      domain: { name: 'Permit2', chainId: 1, verifyingContract: PERMIT2 },
      primaryType: 'PermitSingle',
      types: {
        PermitSingle: [field('details', 'PermitDetails'), field('spender', 'address'), field('sigDeadline', 'uint256')],
        PermitDetails: [
          field('token', 'address'),
          field('amount', 'uint160'),
          field('expiration', 'uint48'),
          field('nonce', 'uint48'),
        ],
      },
      message: {
        details: {
          token: getAddress(permit.details.token),
          amount: permit.details.amount.toString(),
          expiration: permit.details.expiration.toString(),
          nonce: permit.details.nonce.toString(),
        },
        spender: getAddress(permit.spender),
        sigDeadline: permit.sigDeadline.toString(),
      },
      signature: Signature.from(signature),
    }
  },

  /**
   * The transaction of a Safe that an owner signed as typed data: `execTransaction` carries each part of it
   * but the nonce, and one signature of 65 bytes for each owner. The proof here: the signer is an owner.
   */
  async safeTx(tx, trace, before) {
    const a = SAFE.decodeFunctionData('execTransaction', tx.input)
    const safe = getAddress(tx.to)
    const read = async (name) =>
      SAFE.decodeFunctionResult(
        name,
        await rpc('eth_call', [{ to: safe, data: SAFE.encodeFunctionData(name, []) }, before]),
      )[0]
    const owners = (await read('getOwners')).map(lower)
    const domain = { chainId: 1, verifyingContract: safe }
    const types = {
      SafeTx: [
        field('to', 'address'),
        field('value', 'uint256'),
        field('data', 'bytes'),
        field('operation', 'uint8'),
        field('safeTxGas', 'uint256'),
        field('baseGas', 'uint256'),
        field('gasPrice', 'uint256'),
        field('gasToken', 'address'),
        field('refundReceiver', 'address'),
        field('nonce', 'uint256'),
      ],
    }
    const message = {
      to: getAddress(a.to),
      value: a.value.toString(),
      data: a.data,
      operation: Number(a.operation),
      safeTxGas: a.safeTxGas.toString(),
      baseGas: a.baseGas.toString(),
      gasPrice: a.gasPrice.toString(),
      gasToken: getAddress(a.gasToken),
      refundReceiver: getAddress(a.refundReceiver),
      nonce: (await read('nonce')).toString(),
    }
    const digest = TypedDataEncoder.hash(domain, types, message)
    // a signature of typed data has v 27 or 28. The other forms are an approved hash and a message signature.
    for (const part of a.signatures.slice(2).match(/.{130}/g) ?? []) {
      const v = parseInt(part.slice(128), 16)
      if (v !== 27 && v !== 28) continue
      const signature = Signature.from('0x' + part)
      const signer = recoverAddress(digest, signature)
      if (!owners.includes(lower(signer))) continue
      return {
        account: getAddress(signer),
        recognised: 'Safe transaction',
        domain,
        primaryType: 'SafeTx',
        types,
        message,
        signature,
        safe: { owners: owners.length, threshold: Number(await read('getThreshold')) },
      }
    }
    throw new Error('no typed data signature of the transaction gives an owner of the Safe')
  },

  /** a Seaport order that someone filled as a basic order: the transaction carries each part of it but the counter */
  async seaport(tx, trace, before, receipt) {
    const p = SEAPORT.parseTransaction({ data: tx.input, value: tx.value }).args[0]
    const seaport = getAddress(tx.to)
    const route = Number(p.basicOrderType) >> 2
    const counter = SEAPORT.decodeFunctionResult(
      'getCounter',
      await rpc('eth_call', [{ to: seaport, data: SEAPORT.encodeFunctionData('getCounter', [p.offerer]) }, before]),
    )[0]
    // the routes of a basic order: the kind of item that the offerer gives, and the kind that pays the offerer
    const offerType = [2, 3, 2, 3, 1, 1][route]
    const paidType = [0, 0, 1, 1, 2, 3][route]
    const extraType = route >= 4 ? 1 : paidType
    const extraToken = route >= 4 ? p.offerToken : p.considerationToken
    const message = {
      offerer: getAddress(p.offerer),
      zone: getAddress(p.zone),
      offer: [
        {
          itemType: offerType,
          token: getAddress(p.offerToken),
          identifierOrCriteria: p.offerIdentifier.toString(),
          startAmount: p.offerAmount.toString(),
          endAmount: p.offerAmount.toString(),
        },
      ],
      consideration: [
        {
          itemType: paidType,
          token: getAddress(p.considerationToken),
          identifierOrCriteria: p.considerationIdentifier.toString(),
          startAmount: p.considerationAmount.toString(),
          endAmount: p.considerationAmount.toString(),
          recipient: getAddress(p.offerer),
        },
        ...p.additionalRecipients.slice(0, Number(p.totalOriginalAdditionalRecipients)).map((extra) => ({
          itemType: extraType,
          token: getAddress(extraToken),
          identifierOrCriteria: '0',
          startAmount: extra.amount.toString(),
          endAmount: extra.amount.toString(),
          recipient: getAddress(extra.recipient),
        })),
      ],
      orderType: Number(p.basicOrderType) & 3,
      startTime: p.startTime.toString(),
      endTime: p.endTime.toString(),
      zoneHash: p.zoneHash,
      salt: p.salt.toString(),
      conduitKey: p.offererConduitKey,
      counter: counter.toString(),
    }
    const types = {
      OrderComponents: [
        field('offerer', 'address'),
        field('zone', 'address'),
        field('offer', 'OfferItem[]'),
        field('consideration', 'ConsiderationItem[]'),
        field('orderType', 'uint8'),
        field('startTime', 'uint256'),
        field('endTime', 'uint256'),
        field('zoneHash', 'bytes32'),
        field('salt', 'uint256'),
        field('conduitKey', 'bytes32'),
        field('counter', 'uint256'),
      ],
      OfferItem: [
        field('itemType', 'uint8'),
        field('token', 'address'),
        field('identifierOrCriteria', 'uint256'),
        field('startAmount', 'uint256'),
        field('endAmount', 'uint256'),
      ],
      ConsiderationItem: [
        field('itemType', 'uint8'),
        field('token', 'address'),
        field('identifierOrCriteria', 'uint256'),
        field('startAmount', 'uint256'),
        field('endAmount', 'uint256'),
        field('recipient', 'address'),
      ],
    }
    // a second proof: the hash of the rebuilt order is the one that Seaport logged
    const topic = SEAPORT.getEvent('OrderFulfilled').topicHash
    const logged = receipt.logs.find((entry) => entry.topics[0] === topic)
    const orderHash = logged ? SEAPORT.parseLog(logged).args.orderHash : null
    if (orderHash !== TypedDataEncoder.from(types).hash(message))
      throw new Error('the hash of the rebuilt order is not the one that Seaport logged')
    return {
      account: getAddress(p.offerer),
      recognised: 'Seaport order',
      domain: { name: 'Seaport', version: '1.6', chainId: 1, verifyingContract: seaport },
      primaryType: 'OrderComponents',
      types,
      message,
      signature: Signature.from(p.signature),
    }
  },
}

/** the typed data as rows for the page: one row for each value, deeper for the parts of a struct or a list */
function typedRows(types, type, value, name, depth, out) {
  const list = type.match(/^(.*)\[\d*\]$/)
  if (list) {
    out.push({ depth, name, type, value: `${value.length} ${value.length === 1 ? 'item' : 'items'}` })
    value.forEach((item, i) => typedRows(types, list[1], item, `${name}[${i}]`, depth + 1, out))
  } else if (types[type]) {
    if (name !== null) out.push({ depth, name, type, value: '' })
    for (const part of types[type])
      typedRows(types, part.type, value[part.name], part.name, name === null ? depth : depth + 1, out)
  } else {
    out.push({ depth, name, type, value: String(value) })
  }
  return out
}

/** the day and the time of a moment in seconds, or null for a moment with no end */
const moment = (seconds) =>
  BigInt(seconds) >= 253402300799n
    ? null
    : new Date(Number(seconds) * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'

/** one side of an order as a change of the account: an asset of the order with its amount */
async function orderItem(sign, item, block, price) {
  const kind = Number(item.itemType)
  if (kind === 0) {
    const usd = price.get('ethereum')
    return {
      sign,
      amount: amount(BigInt(item.startAmount), 18),
      symbol: 'ETH',
      usd: usd ? Number(((Number(BigInt(item.startAmount)) / 1e18) * usd).toFixed(2)) : null,
      icon: `${ICONS}/info/logo.png`,
    }
  }
  const meta = await token(item.token, block)
  if (kind === 1) {
    const usd = price.get(lower(item.token))
    return {
      sign,
      amount: amount(BigInt(item.startAmount), meta.decimals ?? 0),
      symbol: meta.symbol ?? 'unknown token',
      name: meta.name,
      token: meta.address,
      lists: await tokenListsOf(meta.address),
      usd:
        usd && meta.decimals !== null
          ? Number(((Number(BigInt(item.startAmount)) / 10 ** meta.decimals) * usd).toFixed(2))
          : null,
      icon: `${ICONS}/assets/${meta.address}/logo.png`,
    }
  }
  return {
    sign,
    amount: `#${item.identifierOrCriteria}`,
    symbol: meta.symbol ?? meta.name ?? 'NFT',
    name: meta.name,
    token: meta.address,
    usd: null,
    icon: '',
    nft: true,
  }
}

/** a case that is a signature request: typed data that a transaction used later, or a plain message */
async function makeSignatureCase(def) {
  const log = (text) => console.log(`  ${def.id}: ${text}`)
  const plain = def.signature.kind === 'message'
  let built = null
  let blockNumber
  if (plain) {
    blockNumber = def.signature.block
  } else {
    const tx = await rpc('eth_getTransactionByHash', [def.txHash])
    if (!tx) throw new Error('no such transaction')
    const receipt = await rpc('eth_getTransactionReceipt', [def.txHash])
    const trace = await rpc('debug_traceTransaction', [def.txHash, { tracer: 'callTracer' }])
    // the moment of the signature is not on the chain: the page reads the block before the transaction that used it
    blockNumber = Number(BigInt(tx.blockNumber)) - 1
    built = await REBUILD[def.signature.kind](tx, trace, '0x' + blockNumber.toString(16), receipt)
  }
  const blockHex = '0x' + blockNumber.toString(16)
  const block = await rpc('eth_getBlockByNumber', [blockHex, false])
  const seconds = Number(BigInt(block.timestamp))
  const from = plain ? getAddress(def.signature.account) : built.account
  log(`block ${blockNumber}, ${new Date(seconds * 1000).toISOString()}`)

  let signature
  let clear = null
  let target = null
  const allowances = []
  const code = []
  let raw
  if (plain) {
    const text = def.signature.text
    // a Sign-In with Ethereum message names the site in its first line
    const signIn = text.match(/^(\S+) wants you to sign in with your Ethereum account:\n(0x[0-9a-fA-F]{40})\n/)
    raw = hexlify(toUtf8Bytes(text))
    signature = {
      form: 'message',
      text,
      digest: hashMessage(text),
      recognised: signIn ? 'Sign-In with Ethereum' : null,
      signIn: signIn
        ? { domain: signIn[1], sameSite: signIn[1] === def.site.host, sameAccount: lower(signIn[2]) === lower(from) }
        : null,
      usedBy: null,
      order: null,
      safeTx: null,
    }
  } else {
    const { domain, types, primaryType, message } = built
    const digest = TypedDataEncoder.hash(domain, types, message)
    const signer = recoverAddress(digest, built.signature)
    // the proof of the rebuild: the signature over the rebuilt data gives the account that signed
    if (lower(signer) !== lower(from)) throw new Error(`the rebuilt data gives the signer ${signer}, not ${from}`)
    log(`${built.recognised}: the signature gives the signer ${signer}`)
    const domainTypes = [
      ['name', 'string'],
      ['version', 'string'],
      ['chainId', 'uint256'],
      ['verifyingContract', 'address'],
    ]
      .filter(([name]) => domain[name] !== undefined)
      .map(([name, type]) => field(name, type))
    const typedData = { types: { EIP712Domain: domainTypes, ...types }, primaryType, domain, message }
    raw = JSON.stringify(typedData)
    const verifying = getAddress(domain.verifyingContract)
    await contract(verifying, { full: true })
    const info = contracts.get(lower(verifying))
    for (const item of info.implementations) if (!item.name) await contract(item.address)
    target = await targetOf(verifying, from, blockNumber, new Set(), await rpc('eth_getBalance', [verifying, blockHex]))
    code.push({
      name: info.name ?? 'Unknown contract',
      address: verifying,
      bytes: ((await rpc('eth_getCode', [verifying, blockHex])).length - 2) / 2,
    })

    // ----- Clear Signing: the real library with the real registry -----
    const model = await clearSigning
      .formatTypedData(
        { types: typedData.types, primaryType, domain, message, account: from },
        {
          descriptorResolverOptions: { type: 'github', index: await registryIndex() },
          externalDataProvider: dataProvider(blockHex),
        },
      )
      .catch((error) => ({ failure: String(error.message ?? error) }))
    if (model.intent && !model.rawCalldataFallback) {
      clear = {
        intent: typeof model.intent === 'string' ? model.intent : Object.values(model.intent)[0],
        sentence: model.interpolatedIntent ?? null,
        owner: model.metadata?.owner ?? null,
        template: null,
        contractName: model.metadata?.contractName ?? null,
        fields: flatFields(model),
      }
    }
    log(
      clear
        ? `Clear Signing: "${clear.intent}", ${clear.fields.length} fields`
        : `Clear Signing: none${model.failure ? ` (${model.failure.slice(0, 120)})` : ''}${
            model.warnings?.length
              ? ` · ${model.warnings
                  .map((warning) => warning.code ?? warning.message)
                  .join(', ')
                  .slice(0, 160)}`
              : ''
          }`,
    )

    // ----- what the signature gives, for the forms that the page knows -----
    let order = null
    const permit =
      built.recognised === 'ERC-2612 permit'
        ? {
            token: verifying,
            spender: message.spender,
            value: BigInt(message.value),
            expires: null,
            deadline: message.deadline,
          }
        : built.recognised === 'Permit2 permit'
          ? {
              token: message.details.token,
              spender: message.spender,
              value: BigInt(message.details.amount),
              expires: message.details.expiration,
              deadline: message.sigDeadline,
            }
          : null
    if (permit) {
      const meta = await token(permit.token, blockHex)
      const spenderInfo =
        (await rpc('eth_getCode', [permit.spender, blockHex])) !== '0x' ? await contract(permit.spender) : null
      // a proxy has the name of its implementation, as in the call tree of a transaction
      const spenderCode = spenderInfo?.implementation ? await contract(spenderInfo.implementation) : null
      // a second contract that the page names: the token of a Permit2 permit
      if (lower(permit.token) !== lower(verifying))
        code.push({
          name: meta.name ?? 'Unknown contract',
          address: meta.address,
          bytes: ((await rpc('eth_getCode', [meta.address, blockHex])).length - 2) / 2,
        })
      allowances.push({
        token: meta.symbol ?? 'unknown token',
        tokenName: meta.name,
        tokenAddress: meta.address,
        tokenLists: await tokenListsOf(meta.address),
        icon: `${ICONS}/assets/${meta.address}/logo.png`,
        spender: getAddress(permit.spender),
        spenderName: spenderCode?.name ? `${spenderCode.name} (proxy)` : (spenderInfo?.name ?? null),
        spenderIsContract: spenderInfo !== null,
        blockLists: (await onBlockList(permit.spender)) ? ['ScamSniffer'] : [],
        amount:
          permit.value >= 2n ** 200n || permit.value === MAX_UINT160
            ? 'unlimited'
            : amount(permit.value, meta.decimals ?? 0),
        // when the allowance ends by itself, and until when someone can use the signature
        expires: permit.expires === null ? null : (moment(permit.expires) ?? 'never'),
        deadline: moment(permit.deadline) ?? 'never',
      })
    }
    if (built.recognised === 'Seaport order') {
      const erc20 = [...message.offer, ...message.consideration].filter((item) => Number(item.itemType) === 1)
      const price = await prices(
        erc20.map((item) => item.token),
        seconds,
      )
      const mine = message.consideration.filter((item) => lower(item.recipient) === lower(from))
      const fees = message.consideration.filter((item) => lower(item.recipient) !== lower(from))
      order = {
        changes: [
          ...(await Promise.all(message.offer.map((item) => orderItem('−', item, blockHex, price)))),
          ...(await Promise.all(mine.map((item) => orderItem('+', item, blockHex, price)))),
        ],
        // what the one who fills the order pays to others
        fees: await Promise.all(
          fees.map(async (item) => {
            const change = await orderItem('+', item, blockHex, price)
            return { amount: change.amount, symbol: change.symbol, recipient: item.recipient }
          }),
        ),
        ends: moment(message.endTime) ?? 'never',
      }
    }
    let safeTx = null
    if (built.recognised === 'Safe transaction') {
      const inner = (await rpc('eth_getCode', [message.to, blockHex])) !== '0x' ? await contract(message.to) : null
      const abi = inner ? await abiOf(message.to) : null
      let call = null
      if (abi && message.data.length >= 10) {
        try {
          const parsed = abi.parseTransaction({ data: message.data })
          const args = parsed.fragment.inputs.map((input, i) => node(input.name || `arg${i}`, input, parsed.args[i]))
          call = {
            signature: parsed.fragment
              .format('full')
              .replace(/^function /, '')
              .replace(/ (payable|nonpayable|view|pure).*$/, ''),
            args,
          }
        } catch {
          call = null
        }
      }
      safeTx = {
        ...built.safe,
        to: message.to,
        toName: inner?.name ?? null,
        toIsContract: inner !== null,
        toBlockLists: (await onBlockList(message.to)) ? ['ScamSniffer'] : [],
        value: `${amount(BigInt(message.value), 18)} ETH`,
        // a delegate call runs the code of the other contract with the funds and the data of the Safe
        operation: message.operation === 1 ? 'delegate call' : 'call',
        dataBytes: (message.data.length - 2) / 2,
        call,
        nonce: message.nonce,
      }
    }
    signature = {
      form: 'typedData',
      typedData,
      rows: typedRows(types, primaryType, message, null, 0, []),
      domainHash: TypedDataEncoder.hashDomain(domain),
      messageHash: TypedDataEncoder.from(types).hash(message),
      digest,
      recognised: built.recognised,
      signIn: null,
      // where the signed data comes from, and the proof that it is the data that the account signed
      usedBy: { txHash: def.txHash, what: def.signature.usedBy, recovered: true },
      order,
      safeTx,
    }
  }

  return {
    id: def.id,
    order: definitions.indexOf(def),
    title: def.title,
    group: def.group,
    tags: def.tags ?? [],
    purpose: def.purpose,
    source: {
      chainId: 1,
      // for typed data: the transaction that used the signature. A plain message has none.
      txHash: def.txHash ?? null,
      block: blockNumber,
      blockHash: block.hash,
      time: new Date(seconds * 1000).toISOString(),
      explorer: def.txHash ? `https://etherscan.io/tx/${def.txHash}` : null,
      succeeded: true,
      fetchedAt: new Date().toISOString(),
    },
    handSet: def.handSet ?? [
      'the site and its lists',
      'the state of the chain data check',
      'the moment of the signature (the page reads the block before the transaction that used it)',
    ],
    site: def.site,
    chainData: def.chainData ?? 'helios',
    attested: def.attested ?? false,
    trustedLists: def.trustedLists ?? [],
    tokenLists: TOKEN_LISTS.map((list) => list.name),
    blockLists: [
      ...new Set([
        ...(def.blockLists ?? []),
        ...(target && (await onBlockList(target.address)) ? ['ScamSniffer'] : []),
      ]),
    ],
    differ: def.differ ?? null,
    network: { name: 'Ethereum Mainnet', chainId: 1 },
    from: { address: from, name: await provider.lookupAddress(from).catch(() => null) },
    request: {
      method: plain ? 'personal_sign' : 'eth_signTypedData_v4',
      to: null,
      value: '0 ETH',
      valueHex: '0x0',
      // the typed data as JSON, or the bytes of the message
      calldata: raw,
      digest: signature.digest,
    },
    signature,
    reverted: null,
    changes: [],
    allowances,
    clearSigning: clear,
    decoded: null,
    contract: target,
    others: [],
    details: {
      beaconRoot: block.parentBeaconBlockRoot ?? null,
      code,
      read: { accounts: code.length + 1, slots: 0 },
      changes: [],
      events: [],
      moreEvents: 0,
      calls: [],
      moreCalls: 0,
    },
  }
}

// ---------- the case ----------

async function makeCase(def) {
  const log = (text) => console.log(`  ${def.id}: ${text}`)
  const tx = await rpc('eth_getTransactionByHash', [def.txHash])
  if (!tx) throw new Error('no such transaction')
  const receipt = await rpc('eth_getTransactionReceipt', [def.txHash])
  const block = await rpc('eth_getBlockByNumber', [tx.blockNumber, false])
  const blockNumber = Number(BigInt(tx.blockNumber))
  const seconds = Number(BigInt(block.timestamp))
  const from = getAddress(tx.from)
  const to = tx.to ? getAddress(tx.to) : null
  const you = lower(from)
  const calldata = tx.input
  log(`block ${blockNumber}, ${new Date(seconds * 1000).toISOString()}, ${calldata.length / 2 - 1} bytes of calldata`)

  // the run itself: the calls with their events, and the state before and after
  const trace = await rpc('debug_traceTransaction', [
    def.txHash,
    { tracer: 'callTracer', tracerConfig: { withLog: true } },
  ])
  const diff = await rpc('debug_traceTransaction', [
    def.txHash,
    { tracer: 'prestateTracer', tracerConfig: { diffMode: true } },
  ])
  const before = await rpc('debug_traceTransaction', [def.txHash, { tracer: 'prestateTracer' }])

  const calls = []
  const logs = []
  let ethIn = 0n
  const walk = (call, depth) => {
    calls.push({
      depth,
      type: lower(call.type),
      address: call.to ? getAddress(call.to) : null,
      selector: call.input.slice(0, 10),
      value: BigInt(call.value ?? '0x0'),
      error: call.error,
    })
    if (depth > 0 && call.to && lower(call.to) === you && call.type === 'CALL' && !call.error)
      ethIn += BigInt(call.value ?? '0x0')
    for (const entry of call.logs ?? []) logs.push(entry)
    for (const child of call.calls ?? []) walk(child, depth + 1)
  }
  walk(trace, 0)
  logs.sort((a, b) => (a.index ?? a.position ?? 0) - (b.index ?? b.position ?? 0))

  // each contract that the run touched
  const touched = [
    ...new Set(calls.map((call) => call.address).filter((address) => address && before[lower(address)]?.code)),
  ]
  for (const address of touched) await contract(address, { full: to !== null && lower(address) === lower(to) })
  // the code that the run reached through a delegate call
  const delegated = new Set(
    calls.filter((call) => call.type === 'delegatecall' && call.address).map((call) => lower(call.address)),
  )
  for (const address of touched) {
    const info = contracts.get(lower(address))
    const used = info.implementations.find((item) => delegated.has(lower(item.address)))
    if (used) info.implementation = used.address
  }
  const nameOf = (address) => {
    if (lower(address) === you) return 'you'
    const info = contracts.get(lower(address))
    const inner = info?.implementation ? contracts.get(lower(info.implementation))?.name : null
    return inner ? `${inner} (proxy)` : (info?.name ?? null)
  }
  log(`${calls.length} calls, ${logs.length} events, ${touched.length} contracts`)

  // ----- the balance changes of the account, from the events and from the ether that moved -----
  const deltas = new Map()
  const nfts = []
  const add = (address, value) => deltas.set(lower(address), (deltas.get(lower(address)) ?? 0n) + value)
  const allowed = new Map()
  for (const entry of logs) {
    const [topic0, a, b] = entry.topics
    const party = (topic) => (topic ? lower('0x' + topic.slice(26)) : null)
    if (topic0 === TOPIC.transfer && entry.topics.length === 3) {
      const value = BigInt(entry.data)
      if (party(a) === you) add(entry.address, -value)
      if (party(b) === you) add(entry.address, value)
    } else if (topic0 === TOPIC.transfer && entry.topics.length === 4) {
      if (party(a) === you) nfts.push({ sign: '−', address: entry.address, id: BigInt(entry.topics[3]) })
      if (party(b) === you) nfts.push({ sign: '+', address: entry.address, id: BigInt(entry.topics[3]) })
    } else if (topic0 === TOPIC.deposit && entry.topics.length === 2 && party(a) === you) {
      add(entry.address, BigInt(entry.data))
    } else if (topic0 === TOPIC.withdrawal && entry.topics.length === 2 && party(a) === you) {
      add(entry.address, -BigInt(entry.data))
    } else if (topic0 === TOPIC.approval && entry.topics.length === 3 && party(a) === you) {
      allowed.set(`${lower(entry.address)} ${party(b)}`, {
        token: entry.address,
        spender: party(b),
        value: BigInt(entry.data),
      })
    } else if (topic0 === TOPIC.approvalForAll && party(a) === you) {
      allowed.set(`${lower(entry.address)} ${party(b)}`, {
        token: entry.address,
        spender: party(b),
        all: BigInt(entry.data) !== 0n,
      })
    }
  }
  const ethDelta = ethIn - BigInt(tx.value)
  const moved = [...deltas.entries()].filter(([, value]) => value !== 0n)
  const price = await prices(
    moved.map(([address]) => address),
    seconds,
  )
  const changes = []
  if (ethDelta !== 0n) {
    const usd = price.get('ethereum')
    changes.push({
      sign: ethDelta < 0n ? '−' : '+',
      amount: amount(ethDelta < 0n ? -ethDelta : ethDelta, 18),
      symbol: 'ETH',
      usd: usd ? Number(((Number(ethDelta < 0n ? -ethDelta : ethDelta) / 1e18) * usd).toFixed(2)) : null,
      icon: `${ICONS}/info/logo.png`,
    })
  }
  for (const [address, value] of moved) {
    const meta = await token(address, tx.blockNumber)
    const size = value < 0n ? -value : value
    const usd = price.get(address)
    changes.push({
      sign: value < 0n ? '−' : '+',
      amount: amount(size, meta.decimals ?? 0),
      symbol: meta.symbol ?? 'unknown token',
      name: meta.name,
      token: meta.address,
      lists: await tokenListsOf(meta.address),
      usd: usd && meta.decimals !== null ? Number(((Number(size) / 10 ** meta.decimals) * usd).toFixed(2)) : null,
      icon: `${ICONS}/assets/${meta.address}/logo.png`,
    })
  }
  for (const nft of nfts) {
    const meta = await token(nft.address, tx.blockNumber)
    changes.push({
      sign: nft.sign,
      amount: `#${nft.id}`,
      symbol: meta.symbol ?? meta.name ?? 'NFT',
      name: meta.name,
      token: meta.address,
      usd: null,
      icon: '',
      nft: true,
    })
  }
  const allowances = []
  for (const entry of allowed.values()) {
    const meta = await token(entry.token, tx.blockNumber)
    if (!contracts.has(entry.spender) && before[entry.spender]?.code) await contract(entry.spender)
    const spenderInfo = await contract(entry.spender)
    const unlimited = entry.value !== undefined && entry.value >= 2n ** 200n
    allowances.push({
      token: meta.symbol ?? 'unknown token',
      tokenName: meta.name,
      tokenAddress: meta.address,
      tokenLists: await tokenListsOf(meta.address),
      icon: `${ICONS}/assets/${meta.address}/logo.png`,
      spender: getAddress(entry.spender),
      spenderName: spenderInfo.name,
      // the block lists that report the spender
      blockLists: (await onBlockList(entry.spender)) ? ['ScamSniffer'] : [],
      amount:
        entry.all !== undefined
          ? entry.all
            ? 'all'
            : 'none'
          : unlimited
            ? 'unlimited'
            : amount(entry.value, meta.decimals ?? 0),
    })
  }

  // ----- Clear Signing: the real library with the real registry -----
  let clear = null
  if (to) {
    const model = await clearSigning
      .format(
        { chainId: 1, to, from, data: calldata, value: BigInt(tx.value) },
        {
          descriptorResolverOptions: {
            type: 'github',
            index: await registryIndex(),
            // a token of one of the token lists of the user renders with the bundled ERC-20 template
            trustedTokens: def.tokenList ? { 1: { [to]: 'erc20' } } : undefined,
          },
          externalDataProvider: dataProvider(tx.blockNumber),
        },
      )
      .catch((error) => ({ failure: String(error.message ?? error) }))
    const flat = flatFields(model)
    if (model.intent && !model.rawCalldataFallback) {
      clear = {
        intent: typeof model.intent === 'string' ? model.intent : Object.values(model.intent)[0],
        sentence: model.interpolatedIntent ?? null,
        owner: model.metadata?.owner ?? null,
        // where the rendering comes from: a descriptor of the registry, or the token template with the name of the list
        template: model.metadata?.owner ? null : (def.tokenList ?? null),
        contractName: model.metadata?.contractName ?? null,
        fields: flat,
      }
    }
    log(
      clear
        ? `Clear Signing: "${clear.intent}", ${clear.fields.length} fields`
        : `Clear Signing: none${model.failure ? ` (${model.failure.slice(0, 80)})` : ''}`,
    )
  }

  // ----- the ABI decoding -----
  let decoded = null
  const abi = to ? await abiOf(to) : null
  if (abi && calldata.length >= 10) {
    try {
      const parsed = abi.parseTransaction({ data: calldata, value: tx.value })
      const args = parsed.fragment.inputs.map((input, i) => node(input.name || `arg${i}`, input, parsed.args[i]))
      decoded = {
        selector: parsed.selector,
        signature: parsed.fragment
          .format('full')
          .replace(/^function /, '')
          .replace(/ (payable|nonpayable|view|pure).*$/, ''),
        args,
      }
    } catch {
      decoded = null
    }
  }

  // ----- the events and the calls, with names -----
  const interfaces = new Map()
  const events = []
  for (const entry of logs.slice(0, 40)) {
    const key = lower(entry.address)
    if (!interfaces.has(key)) interfaces.set(key, await abiOf(entry.address))
    let parsed = null
    for (const candidate of [interfaces.get(key), entry.topics.length === 4 ? ERC721 : ERC20, ERC721]) {
      try {
        parsed = candidate?.parseLog({ topics: entry.topics, data: entry.data }) ?? null
      } catch {
        parsed = null
      }
      if (parsed) break
    }
    const show = (value) =>
      typeof value === 'string' && value.length === 42 && lower(value) === you ? 'you' : value.toString()
    events.push({
      contract: nameOf(entry.address) ?? 'Unknown contract',
      address: getAddress(entry.address),
      name: parsed ? parsed.name : 'no ABI',
      args: parsed
        ? parsed.fragment.inputs.map((input, i) => [input.name || `arg${i}`, show(parsed.args[i])])
        : [
            ['topic0', entry.topics[0]],
            ['data', entry.data.slice(0, 138)],
          ],
    })
  }
  const callRows = calls.slice(0, 60).map((call) => ({
    depth: call.depth,
    type: call.type,
    address: call.address,
    name: call.address
      ? (nameOf(call.address) ?? (before[lower(call.address)]?.code ? 'Unknown contract' : 'account'))
      : 'new contract',
    selector: call.selector === '0x' ? '' : call.selector,
    value: call.value > 0n ? `${amount(call.value, 18)} ETH` : undefined,
    error: call.error,
  }))

  // ----- the state that the run read and changed -----
  const stateChanges = []
  const fee = BigInt(receipt.gasUsed) * BigInt(receipt.effectiveGasPrice)
  for (const address of new Set([...Object.keys(diff.pre), ...Object.keys(diff.post)])) {
    const pre = diff.pre[address] ?? {}
    const post = diff.post[address] ?? {}
    // the fee of the transaction goes to the block builder: it is not an effect of the request
    if (address === lower(block.miner)) continue
    const values = []
    const balanceAfter = post.balance === undefined ? undefined : BigInt(post.balance) + (address === you ? fee : 0n)
    if (balanceAfter !== undefined && BigInt(pre.balance ?? '0x0') !== balanceAfter) {
      const a = BigInt(pre.balance ?? '0x0')
      const b = balanceAfter
      values.push({
        label: 'ETH balance',
        from: amount(a, 18),
        to: amount(b, 18),
        delta: `${b > a ? '+' : '−'} ${amount(b > a ? b - a : a - b, 18)} ETH`,
      })
    }
    if (post.nonce !== undefined && pre.nonce !== post.nonce)
      values.push({ label: 'nonce', from: String(pre.nonce ?? 0), to: String(post.nonce) })
    const slots = []
    for (const slot of new Set([...Object.keys(pre.storage ?? {}), ...Object.keys(post.storage ?? {})])) {
      const a = pre.storage?.[slot] ?? '0x' + '0'.repeat(64)
      const b = post.storage?.[slot] ?? '0x' + '0'.repeat(64)
      if (a !== b) slots.push({ slot, from: a, to: b })
    }
    if (values.length || slots.length) {
      const info = contracts.get(address)
      stateChanges.push({
        name: nameOf(address) ?? (before[address]?.code ? 'Unknown contract' : 'account'),
        address: getAddress(address),
        implementation: info?.implementation
          ? {
              name: contracts.get(lower(info.implementation))?.name ?? 'implementation',
              address: getAddress(info.implementation),
            }
          : undefined,
        values,
        slots: slots.slice(0, 10),
        moreSlots: Math.max(0, slots.length - 10),
      })
    }
  }
  const code = touched.map((address) => ({
    name: nameOf(address) ?? 'Unknown contract',
    address,
    bytes: (before[lower(address)].code.length - 2) / 2,
  }))
  const read = {
    accounts: Object.keys(before).length,
    slots: Object.values(before).reduce((sum, account) => sum + Object.keys(account.storage ?? {}).length, 0),
  }

  // ----- the contract of the request -----
  const target = to ? await targetOf(to, from, blockNumber, delegated, before[lower(to)]?.balance ?? '0x0') : null
  const others = touched
    .filter((address) => !to || lower(address) !== lower(to))
    .map((address) => {
      const info = contracts.get(lower(address))
      return {
        name: nameOf(address) ?? 'Unknown contract',
        address,
        verified: info.verified,
        compiler: info.compilation?.compilerVersion ?? info.etherscan?.compiler ?? null,
      }
    })

  const bytes = getBytes(calldata)
  return {
    id: def.id,
    order: definitions.indexOf(def),
    title: def.title,
    group: def.group,
    tags: def.tags ?? [],
    purpose: def.purpose,
    // where the data comes from, to find it again
    source: {
      chainId: 1,
      txHash: def.txHash,
      block: blockNumber,
      blockHash: block.hash,
      time: new Date(seconds * 1000).toISOString(),
      explorer: `https://etherscan.io/tx/${def.txHash}`,
      succeeded: receipt.status === '0x1',
      fetchedAt: new Date().toISOString(),
    },
    // the parts that are not on the chain, and that a person chose for this case
    handSet: def.handSet ?? ['the site and its lists', 'the state of the chain data check'],
    site: def.site,
    chainData: def.chainData ?? 'helios',
    attested: def.attested ?? false,
    trustedLists: def.trustedLists ?? [],
    // the token lists that the lookup of each token used
    tokenLists: TOKEN_LISTS.map((list) => list.name),
    blockLists: [...new Set([...(def.blockLists ?? []), ...(to && (await onBlockList(to)) ? ['ScamSniffer'] : [])])],
    differ: def.differ ?? null,
    network: { name: 'Ethereum Mainnet', chainId: 1 },
    from: { address: from, name: await provider.lookupAddress(from).catch(() => null) },
    request: {
      method: 'eth_sendTransaction',
      to,
      value: `${amount(BigInt(tx.value), 18)} ETH`,
      valueHex: tx.value,
      calldata,
      digest: keccak256(concat([toBeHex(bytes.length, 32), bytes])),
    },
    reverted: receipt.status !== '0x1' ? (trace.error ?? 'reverted') : null,
    changes,
    allowances,
    clearSigning: clear,
    decoded,
    contract: target,
    others,
    details: {
      beaconRoot: block.parentBeaconBlockRoot ?? null,
      code,
      read,
      changes: stateChanges,
      events,
      moreEvents: Math.max(0, logs.length - 40),
      calls: callRows,
      moreCalls: Math.max(0, calls.length - 60),
    },
  }
}

/** the parts of a case that a person chose: they come from the definitions, not from the chain */
function handParts(def, clear) {
  const fields =
    def.signature?.kind === 'message'
      ? 'message'
      : clear
        ? `${clear.fields.length} ${clear.fields.length === 1 ? 'field' : 'fields'}`
        : 'no descriptor'
  return {
    id: def.id,
    order: definitions.indexOf(def),
    title: def.title,
    group: def.group,
    tags: [fields, ...(def.tags ?? [])],
    purpose: def.purpose,
    handSet: def.handSet ?? [
      'the site and its lists',
      'the state of the chain data check',
      // the page of a signature reads the block before the transaction that used the signature
      ...(def.signature ? ['the moment of the signature'] : []),
    ],
    site: def.site,
    chainData: def.chainData ?? 'helios',
    attested: def.attested ?? false,
    trustedLists: def.trustedLists ?? [],
    differ: def.differ ?? null,
  }
}

mkdirSync(OUT, { recursive: true })
// `--meta` writes only the hand-set parts again, with no new read from the chain
const metaOnly = process.argv.includes('--meta')
// `--proxy` only reads again what the contract of the request is a proxy for
const proxyOnly = process.argv.includes('--proxy')
// `--tokens` only looks up again the tokens of the case in the token lists
const tokensOnly = process.argv.includes('--tokens')
// `--interactions` only counts again how often the account used the contract before
const interactionsOnly = process.argv.includes('--interactions')
const wanted = process.argv.slice(2).filter((argument) => !argument.startsWith('--'))
for (const def of definitions) {
  if (wanted.length && !wanted.includes(def.id)) continue
  console.log(def.id)
  const file = resolve(OUT, `${def.id}.json`)
  if (proxyOnly) {
    if (!existsSync(file)) continue
    const old = JSON.parse(readFileSync(file, 'utf8'))
    if (old.contract?.isContract) {
      const info = await contract(old.contract.address)
      // a name that Sourcify did not give comes from the facts of the implementation itself
      for (const item of info.implementations) if (!item.name) await contract(item.address)
      const delegated = new Set(
        old.details.calls
          .filter((call) => call.type === 'delegatecall' && call.address)
          .map((call) => lower(call.address)),
      )
      old.contract.proxy = proxyOf(info, delegated)
      delete old.contract.implementation
      console.log(
        `  ${def.id}: ${old.contract.proxy ? `${old.contract.proxy.type}, ${old.contract.proxy.implementations.length} implementations` : 'not a proxy'}`,
      )
      writeFileSync(file, JSON.stringify(old, null, 2) + '\n')
    }
    continue
  }
  if (tokensOnly) {
    if (!existsSync(file)) continue
    const old = JSON.parse(readFileSync(file, 'utf8'))
    const block = '0x' + old.source.block.toString(16)
    old.tokenLists = TOKEN_LISTS.map((list) => list.name)
    for (const change of old.changes) {
      if (!change.token) continue
      change.name = (await token(change.token, block)).name
      if (!change.nft) change.lists = await tokenListsOf(change.token)
    }
    for (const allowance of old.allowances) {
      allowance.tokenName = (await token(allowance.tokenAddress, block)).name
      allowance.tokenLists = await tokenListsOf(allowance.tokenAddress)
      allowance.icon = `${ICONS}/assets/${allowance.tokenAddress}/logo.png`
    }
    const seen = [...old.changes.filter((change) => change.token && !change.nft), ...old.allowances]
    console.log(
      `  ${seen.map((item) => `${item.symbol ?? item.token}: ${(item.lists ?? item.tokenLists).join(' + ') || 'on no list'}`).join(' | ') || 'no token'}`,
    )
    writeFileSync(file, JSON.stringify(old, null, 2) + '\n')
    continue
  }
  if (interactionsOnly) {
    if (!existsSync(file)) continue
    const old = JSON.parse(readFileSync(file, 'utf8'))
    if (old.contract?.isContract) {
      old.contract.interactions = await countEarlier(old.from.address, old.contract.address, old.source.block)
      console.log(`  ${def.id}: ${old.contract.interactions}`)
      writeFileSync(file, JSON.stringify(old, null, 2) + '\n')
    }
    continue
  }
  if (metaOnly) {
    if (!existsSync(file)) continue
    const old = JSON.parse(readFileSync(file, 'utf8'))
    writeFileSync(file, JSON.stringify({ ...old, ...handParts(def, old.clearSigning) }, null, 2) + '\n')
    continue
  }
  try {
    const made = def.signature ? await makeSignatureCase(def) : await makeCase(def)
    const result = { ...made, ...handParts(def, made.clearSigning) }
    writeFileSync(resolve(OUT, `${def.id}.json`), JSON.stringify(result, null, 2) + '\n')
  } catch (error) {
    console.log(`  ${def.id}: FAILED: ${error.message}`)
  }
}
