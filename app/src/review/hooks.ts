// The stores of the app as the sections of the review read them: the
// prices, the token lists, and the facts about an address.

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { ChainConfig } from '../chains.ts'
import { listedOn, tokenListStore } from '../clear-signing/tokenLists.ts'
import { bookName, bookStore } from '../context/book.ts'
import { codeKind } from '../context/chain.ts'
import { addressListStore, hitsFor } from '../context/lists.ts'
import { hasPrices, priceCache, type Prices } from '../context/prices.ts'
import { countSent, windowReader } from '../context/etherscan.ts'
import { contextSettingsStore } from '../context/settings.ts'
import { customSelector, errorsFromSignatures, signatureCache } from '../gates/errors.ts'
import { errorText } from '../gates/gate.ts'
import type { TokenFacts } from '../gates/effects.ts'
import { chainReaderFor, rpcRequest } from '../gates/helios.ts'
import { lookup } from '../gates/sourcify.ts'
import { gatesFor } from '../gates/verification.ts'
import type { Hex } from '../messages.ts'
import { addressReads, blockListsOf, claimedName, type AddressFacts, type AddressReads } from './addresses.ts'
import {
  readInnerCall,
  readSafe,
  readToken,
  type AbiReader,
  type EthCall,
  type InnerCall,
  type SafeFacts,
} from './signatureReads.ts'
import type { TokenSources } from './simulation.ts'

const cachedPrices = priceCache((url, init) => fetch(url, init), Date.now)
const cachedSignatures = signatureCache((url, init) => fetch(url, init))

// The names that the signature database gives for the custom error of a
// revert. Null while it loads, if its switch is off, or if it has no
// answer. Nothing goes to the database while its switch is off.
export function useErrorNames(data: Hex | null, wanted: boolean): string[] | null {
  const { signatures: on } = useSyncExternalStore(contextSettingsStore.subscribe, contextSettingsStore.getSnapshot)
  const selector = wanted && on ? customSelector(data) : null
  const [state, setState] = useState<{ data: Hex; names: string[] } | null>(null)
  useEffect(() => {
    if (!selector || data === null) return
    let live = true
    cachedSignatures(selector).then(
      (signatures) => live && setState({ data, names: errorsFromSignatures(signatures, data) }),
      () => {},
    )
    return () => {
      live = false
    }
  }, [selector, data])
  return selector && state?.data === data ? state.names : null
}

// The prices of some tokens. Null while they load, if the price source
// is off, or if it has no answer. Nothing goes to the price source while
// its switch is off.
// `asking` is true until DefiLlama answered or the request failed, so
// that the page does not say "no price" before it knows.
export function usePrices(chainId: number | null, tokens: Hex[]): { prices: Prices | null; asking: boolean } {
  const { prices: on } = useSyncExternalStore(contextSettingsStore.subscribe, contextSettingsStore.getSnapshot)
  const key = tokens.join(',')
  const [state, setState] = useState<{ key: string; prices: Prices | null } | null>(null)
  const wanted = on && chainId !== null && hasPrices(chainId) && tokens.length > 0
  useEffect(() => {
    if (!wanted || chainId === null) return
    let live = true
    cachedPrices(chainId, key.split(',') as Hex[]).then(
      (prices) => live && setState({ key, prices }),
      () => live && setState({ key, prices: null }),
    )
    return () => {
      live = false
    }
  }, [wanted, chainId, key])
  const answered = state?.key === key
  return { prices: wanted && answered ? state.prices : null, asking: wanted && !answered }
}

// The token lists of the user: which list holds which token on this
// chain, and the names of all lists that have data.
export function useTokenLists(chainId: number): TokenSources & { asked: string[] } {
  const entries = useSyncExternalStore(tokenListStore.subscribe, tokenListStore.getSnapshot)
  return useMemo(
    () => ({
      chainId,
      listed: listedOn(entries, chainId),
      asked: entries.flatMap((entry) => (entry.list ? [entry.list.name] : [])),
    }),
    [entries, chainId],
  )
}

const reads = new Map<string, Promise<AddressReads>>()

// The facts about addresses that the request does not call. An address
// is absent while its facts load.
export function useAddressFacts(
  chain: ChainConfig | null,
  block: number | null,
  addresses: string[],
  // The network of the request. The app can have no chain for it.
  chainId: number | null = chain?.id ?? null,
): Record<string, AddressFacts> {
  const lists = useSyncExternalStore(addressListStore.subscribe, addressListStore.getSnapshot)
  const saved = useSyncExternalStore(bookStore.subscribe, bookStore.getSnapshot)
  const key = addresses.map((address) => address.toLowerCase()).join(',')
  const [known, setKnown] = useState<Record<string, AddressReads>>({})
  useEffect(() => {
    if (!chain || block === null || key === '') return
    let live = true
    const access = {
      read: chainReaderFor(chain, block),
      fallback: (method: string, params: unknown[]) => rpcRequest(chain, method, params),
      proof: chain.mode === 'helios',
    }
    for (const address of key.split(',') as Hex[]) {
      const id = `${chain.id}:${address}:${block}`
      let run = reads.get(id)
      if (!run) {
        run = addressReads(address, {
          kind: async (target) => (await codeKind(access, target, block)).value,
          name: async (target) => {
            const found = await lookup(chain.id, target, fetch, () => {})
            return found && claimedName(found)
          },
        })
        reads.set(id, run)
      }
      void run.then((value) => live && setKnown((old) => ({ ...old, [address]: value })))
    }
    return () => {
      live = false
    }
  }, [chain, block, key])
  // The lists can load after the reads, so the hits are asked here.
  return useMemo(() => {
    const facts: Record<string, AddressFacts> = {}
    if (key === '' || chainId === null) return facts
    for (const address of key.split(',') as Hex[]) {
      const read = known[address]
      const blockLists = blockListsOf(hitsFor(lists, chainId, address))
      const book = bookName(saved, address)
      // A hit on a block list or in the address book does not wait for the chain.
      if (read) facts[address] = { ...read, blockLists, book }
      else if (blockLists.length > 0 || book !== null) facts[address] = { kind: null, name: null, blockLists, book }
    }
    return facts
  }, [known, lists, saved, chainId, key])
}

export type Interactions =
  // No Etherscan key in the settings, so nothing was asked.
  | { state: 'off' }
  | { state: 'running' }
  // Null: the account has too many transactions to count.
  | { state: 'known'; count: number | null }
  | { state: 'failed'; reason: string }

const counts = new Map<string, Promise<number | null>>()

// How many transactions the account sent to an address before this
// request. A claim of Etherscan.
export function useInteractions(
  chainId: number | null,
  from: string | null,
  to: string | null,
  block: number | null,
): Interactions {
  const { etherscanKey: key } = useSyncExternalStore(contextSettingsStore.subscribe, contextSettingsStore.getSnapshot)
  const id = chainId !== null && from && to && block !== null && key !== '' ? `${chainId}:${from}:${to}:${block}` : null
  const [state, setState] = useState<{ id: string; value: Interactions } | null>(null)
  useEffect(() => {
    if (id === null || chainId === null || !from || !to || block === null) return
    let live = true
    let run = counts.get(id)
    if (!run) {
      const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
      const read = windowReader(chainId, from as Hex, key, (url, init) => fetch(url, init), wait)
      run = countSent(from as Hex, to as Hex, block, read)
      counts.set(id, run)
      // A failed count runs again for the next review.
      run.catch(() => counts.delete(id))
    }
    run.then(
      (count) => live && setState({ id, value: { state: 'known', count } }),
      (error) => live && setState({ id, value: { state: 'failed', reason: errorText(error) } }),
    )
    return () => {
      live = false
    }
    // The key is part of the id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  if (id === null) return key === '' ? { state: 'off' } : { state: 'running' }
  return state?.id === id ? state.value : { state: 'running' }
}

export type Loaded<T> = { state: 'running' } | { state: 'known'; value: T } | { state: 'failed'; reason: string }

const loads = new Map<string, Promise<unknown>>()

// The result of a read, kept by its key for the session. Null for a
// null key: nothing to read.
function useLoaded<T>(key: string | null, run: () => Promise<T>): Loaded<T> | null {
  const [state, setState] = useState<{ key: string; value: Loaded<T> } | null>(null)
  useEffect(() => {
    if (key === null) return
    let live = true
    let load = loads.get(key) as Promise<T> | undefined
    if (!load) {
      load = run()
      loads.set(key, load)
      // A failed read runs again for the next review.
      load.catch(() => loads.delete(key))
    }
    load.then(
      (value) => live && setState({ key, value: { state: 'known', value } }),
      (error) => live && setState({ key, value: { state: 'failed', reason: errorText(error) } }),
    )
    return () => {
      live = false
    }
    // The key names everything that the read takes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  if (key === null) return null
  return state?.key === key ? state.value : { state: 'running' }
}

const tag = (block: number) => `0x${block.toString(16)}`

function ethCall(chain: ChainConfig, block: number): EthCall {
  const read = chainReaderFor(chain, block)
  return async (to, data) => {
    const result = await read('eth_call', [{ to, data }, tag(block)])
    if (typeof result !== 'string' || !/^0x[0-9a-fA-F]*$/.test(result)) throw new Error('eth_call gave no data')
    return result as Hex
  }
}

// The name, the symbol and the decimals of some tokens, as their own
// code answers at the block of the review.
export function useTokens(
  chain: ChainConfig | null,
  block: number | null,
  tokens: Hex[],
): Loaded<Record<Hex, TokenFacts>> | null {
  const list = tokens.join(',')
  const key = chain && block !== null && list !== '' ? `${chain.id}:${block}:tokens:${list}` : null
  return useLoaded(key, async () => {
    const call = ethCall(chain as ChainConfig, block as number)
    const facts = await Promise.all(tokens.map((token) => readToken(call, token)))
    return Object.fromEntries(tokens.map((token, index) => [token, facts[index]])) as Record<Hex, TokenFacts>
  })
}

// The owners and the threshold of a Safe, as its own code answers.
export function useSafe(chain: ChainConfig | null, block: number | null, safe: Hex | null): Loaded<SafeFacts> | null {
  const key = chain && block !== null && safe ? `${chain.id}:${block}:safe:${safe}` : null
  return useLoaded(key, () => readSafe(ethCall(chain as ChainConfig, block as number), safe as Hex))
}

// The verified ABI of a contract, from the same gates as a review: the
// code from the chain, then the source code compiled on this machine.
function abiReader(chain: ChainConfig, block: number): AbiReader {
  const gates = gatesFor(chain, block)
  const quiet = () => {}
  return async (address) => {
    const { code } = await gates.helios.run({ address, block }, quiet)
    if (code === '0x') return null
    const verified = await gates
      .sourcify(quiet)
      .run({ address, code }, quiet)
      .catch(() => null)
    return (
      verified && { abi: verified.abi, implementations: verified.claim.implementations.map((item) => item.address) }
    )
  }
}

// The call that a Safe transaction makes, decoded with a verified ABI.
// The value is null if no verified ABI decodes it.
export function useInnerCall(
  chain: ChainConfig | null,
  block: number | null,
  to: Hex | null,
  data: Hex,
): Loaded<InnerCall | null> | null {
  const key = chain && block !== null && to && data !== '0x' ? `${chain.id}:${block}:call:${to}:${data}` : null
  return useLoaded(key, () => readInnerCall(abiReader(chain as ChainConfig, block as number), to as Hex, data))
}
