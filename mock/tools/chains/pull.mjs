// Writes src/data/chains.json: the chains that Sourcify supports, with what the mock of the
// settings needs for each one. The source is the chain file of Sourcify, which its server reads.
// Run: node tools/chains/pull.mjs
import { writeFile } from 'node:fs/promises'

const SOURCE = 'https://raw.githubusercontent.com/sourcifyeth/sourcify-chains/main/sourcify-chains-default.json'
const OUT = new URL('../../src/data/chains.json', import.meta.url)

const urlOf = (rpc) => (typeof rpc === 'string' ? rpc : rpc.url)
// An endpoint that needs a key or a header of Sourcify is of no use to Onay.
const open = (rpc) => typeof rpc === 'string' || !(rpc.apiKeyEnvName || rpc.headers)

const response = await fetch(SOURCE)
if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`)
const chains = Object.entries(await response.json())
  .filter(([, chain]) => chain.supported)
  .map(([id, chain]) => {
    const urls = (chain.rpc ?? []).map(urlOf)
    const drpc = urls.map((url) => /^https:\/\/lb\.drpc\.live\/([^/]+)\//.exec(url)?.[1]).find(Boolean)
    // The part of a QuickNode URL after the name of the endpoint, with a mark for the token.
    const quicknode = urls
      .map((url) => /^https:\/\/\{SUBDOMAIN\}(\.[^/]*quiknode\.pro\/)\{API_KEY\}(\/.*)$/.exec(url))
      .find(Boolean)
    const blockscout = chain.fetchContractCreationTxUsing?.blockscoutApi
    return {
      id: Number(id),
      name: chain.sourcifyName,
      etherscan: chain.etherscanApi?.supported === true,
      blockscout: blockscout?.url ?? null,
      pro: blockscout?.proApi === true,
      drpc: drpc ?? null,
      quicknode: quicknode ? `${quicknode[1]}<token>${quicknode[2]}` : null,
      open: (chain.rpc ?? []).filter(open).map(urlOf)[0] ?? null,
    }
  })
  .sort((a, b) => a.id - b.id)

await writeFile(OUT, `${JSON.stringify(chains)}\n`)
console.log(`${chains.length} chains`)
