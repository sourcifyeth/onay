// The chain as it was at the block of a mock case. The app webview asks its chain questions through
// `chain_request`; this module answers them from an archive RPC, pinned to that block. For a case
// that is a transaction, the state is the one just before the transaction: the values of the
// prestate trace come first, and the block before gives the rest. Each answer is kept on disk.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
// ethers is a package of the app
const { keccak256 } = createRequire(resolve(here, '../../../app/package.json'))('ethers')
const CACHE = resolve(here, '.cache')
const RPC = `https://lb.drpc.org/ethereum/${process.env.DRPC_API_KEY}`
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const hex = (n) => '0x' + n.toString(16)

let asked = 0

async function rpc(method, params) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let answer
    try {
      answer = await fetch(RPC, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(60000),
      })
    } catch {
      await sleep(1000)
      continue
    }
    if (answer.status === 429 || answer.status >= 500) {
      await sleep(1500)
      continue
    }
    const body = await answer.json()
    if (body.error) {
      const error = new Error(String(body.error.message ?? 'error'))
      error.rpc = body.error
      throw error
    }
    asked++
    return body.result
  }
  throw new Error(`${method}: no answer`)
}

/** one answer of the archive RPC, kept in a file of the case */
function cached(store, method, params) {
  const key = createHash('sha256')
    .update(JSON.stringify([method, params]))
    .digest('hex')
    .slice(0, 24)
  if (key in store.answers) return Promise.resolve(store.answers[key])
  return rpc(method, params).then((result) => {
    store.answers[key] = result
    store.dirty = true
    return result
  })
}

const pad32 = (slot) => '0x' + BigInt(slot).toString(16).padStart(64, '0')

/**
 * The world of one case: `request(method, params)` answers like the light client, and `save()` keeps
 * the answers.
 */
export async function worldOf(c) {
  mkdirSync(CACHE, { recursive: true })
  const file = resolve(CACHE, `${c.id}.json`)
  const store = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { answers: {} }
  store.dirty = false
  const head = c.source.block
  const isTransaction = !c.signature
  // a transaction runs on the state before it; a signature case reads the end of its block
  const base = hex(isTransaction ? head - 1 : head)
  const prestate = {}
  if (isTransaction) {
    const trace = await cached(store, 'debug_traceTransaction', [c.source.txHash, { tracer: 'prestateTracer' }])
    for (const [address, account] of Object.entries(trace)) prestate[address.toLowerCase()] = account
  }
  const header = await cached(store, 'eth_getBlockByNumber', [hex(head), false])
  const atHead = (tag) => tag === 'latest' || tag === undefined || BigInt(tag) === BigInt(head)

  async function request(method, params) {
    switch (method) {
      case 'eth_chainId':
        return '0x1'
      case 'eth_blockNumber':
        return hex(head)
      case 'eth_getBlockByNumber': {
        const [tag, full] = params
        if (atHead(tag)) return header
        return cached(store, method, [tag, full])
      }
      case 'eth_getCode': {
        const [address, tag] = params
        const known = atHead(tag) ? prestate[address.toLowerCase()] : undefined
        if (known) return known.code ?? '0x'
        return cached(store, method, [address, atHead(tag) ? base : tag])
      }
      case 'eth_getStorageAt': {
        const [address, slot, tag] = params
        const known = atHead(tag) ? prestate[address.toLowerCase()]?.storage?.[pad32(slot)] : undefined
        if (known !== undefined) return known
        return cached(store, method, [address, slot, atHead(tag) ? base : tag])
      }
      case 'eth_getProof': {
        // the app reads the balance, the nonce and the two hashes only
        const [address, , tag] = params
        const at = atHead(tag) ? base : tag
        const known = atHead(tag) ? prestate[address.toLowerCase()] : undefined
        const [balance, nonce] = known
          ? [known.balance ?? '0x0', hex(known.nonce ?? 0)]
          : await Promise.all([
              cached(store, 'eth_getBalance', [address, at]),
              cached(store, 'eth_getTransactionCount', [address, at]),
            ])
        const code = await request('eth_getCode', [address, tag])
        return {
          address,
          balance,
          nonce,
          codeHash: keccak256(code),
          storageHash: '0x' + '22'.repeat(32),
          accountProof: [],
          storageProof: [],
        }
      }
      case 'eth_getBalance':
      case 'eth_getTransactionCount': {
        const [address, tag] = params
        const known = atHead(tag) ? prestate[address.toLowerCase()] : undefined
        if (known) return method === 'eth_getBalance' ? (known.balance ?? '0x0') : hex(known.nonce ?? 0)
        return cached(store, method, [address, atHead(tag) ? base : tag])
      }
      case 'eth_call': {
        const [call, tag] = params
        return cached(store, method, [call, atHead(tag) ? base : tag])
      }
      default:
        return cached(store, method, params)
    }
  }

  return {
    head,
    header,
    time: Number(BigInt(header.timestamp)) * 1000,
    request,
    save() {
      if (!store.dirty) return
      const { dirty: _, ...kept } = store
      writeFileSync(file, JSON.stringify(kept))
    },
    asked: () => asked,
  }
}
