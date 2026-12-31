// Writes src/rpc/catalogData.ts: the chains that Sourcify supports, with what the app needs for
// each one. The source is the chain file of Sourcify, which its server reads. The native coin comes
// from the chain list of ethereum-lists/chains, and `coins.ts` corrects it with a table that a
// person keeps. The script writes nothing while a coin has a problem that no person checked.
// Run: node tools/chains/pull.mjs
import { writeFile } from 'node:fs/promises'
import { coinFor } from './coins.ts'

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
const coins = new Map((await listed.json()).map((chain) => [chain.chainId, chain]))
const problems = []
const coinOf = (id, name) => {
  const { coin, problem } = coinFor(id, name, coins)
  if (problem) problems.push(problem)
  return coin
}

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
      coin: coinOf(Number(id), chain.sourcifyName),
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
if (problems.length > 0) {
  console.error(`${problems.length} coins need a look. Add each chain to a table in tools/chains/coins.ts:`)
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}
await writeFile(OUT, text)
const none = chains.filter((chain) => chain.coin === null)
console.log(
  `${chains.length} chains, ${none.length} with no coin: ${none.map((chain) => `${chain.id} ${chain.name}`).join(', ')}`,
)
