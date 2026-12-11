// Writes src/rpc/catalogData.ts: the chains that Sourcify supports, with what the app needs for
// each one. The source is the chain file of Sourcify, which its server reads. The symbol of the
// native coin comes from the chain list of ethereum-lists/chains.
// Run: node tools/chains/pull.mjs
import { writeFile } from 'node:fs/promises'

const SOURCE = 'https://raw.githubusercontent.com/sourcifyeth/sourcify-chains/main/sourcify-chains-default.json'
const COINS = 'https://chainid.network/chains.json'
const OUT = new URL('../../src/rpc/catalogData.ts', import.meta.url)

const urlOf = (rpc) => (typeof rpc === 'string' ? rpc : rpc.url)
// An endpoint that needs a key or a header of Sourcify is of no use to the app.
const open = (rpc) => typeof rpc === 'string' || !(rpc.apiKeyEnvName || rpc.headers)
// Only an https URL with no placeholder goes into the app.
const plain = (url) => typeof url === 'string' && /^https:\/\/[^\s{}<>"'`\\]+$/.test(url)
const slug = (value) => (typeof value === 'string' && /^[a-z0-9-]+$/.test(value) ? value : null)

const listed = await fetch(COINS)
if (!listed.ok) throw new Error(`${COINS} answered ${listed.status}`)
// The app counts the native coin with 18 decimals, so a coin with another count gets no symbol.
const coins = new Map(
  (await listed.json())
    .filter(({ nativeCurrency: coin }) => coin?.decimals === 18 && /^[A-Za-z0-9.$]{1,12}$/.test(coin.symbol))
    .map((chain) => [chain.chainId, chain.nativeCurrency.symbol]),
)

const response = await fetch(SOURCE)
if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`)
const chains = Object.entries(await response.json())
  .filter(([id, chain]) => chain.supported && /^[1-9]\d*$/.test(id) && typeof chain.sourcifyName === 'string')
  .map(([id, chain]) => {
    const urls = (chain.rpc ?? []).map(urlOf)
    const drpc = urls.map((url) => /^https:\/\/lb\.drpc\.live\/([^/]+)\//.exec(url)?.[1]).find(Boolean)
    // The part of a QuickNode URL after the name of the endpoint, with a mark for the token.
    const quicknode = urls
      .map((url) => /^https:\/\/\{SUBDOMAIN\}(\.[a-z0-9.-]*quiknode\.pro\/)\{API_KEY\}(\/[A-Za-z0-9/_-]*)$/.exec(url))
      .find(Boolean)
    const blockscout = chain.fetchContractCreationTxUsing?.blockscoutApi
    return {
      id: Number(id),
      name: chain.sourcifyName.slice(0, 60),
      coin: coins.get(Number(id)) ?? null,
      etherscan: chain.etherscanApi?.supported === true,
      blockscout: plain(blockscout?.url) ? blockscout.url.replace(/\/+$/, '') : null,
      pro: blockscout?.proApi === true,
      drpc: slug(drpc),
      quicknode: quicknode ? `${quicknode[1]}<token>${quicknode[2]}` : null,
      open: (chain.rpc ?? []).filter(open).map(urlOf).filter(plain)[0] ?? null,
    }
  })
  .sort((a, b) => a.id - b.id)

const text = `// Written by tools/chains/pull.mjs from the chain file of Sourcify. Do not edit.
import type { CatalogChain } from './catalog.ts'

export const CATALOG_DATA: CatalogChain[] = ${JSON.stringify(chains, null, 1)}
`
await writeFile(OUT, text)
console.log(`${chains.length} chains`)
