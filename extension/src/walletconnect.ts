// Content script for WalletConnect. A site that uses WalletConnect has no
// wallet provider in the page: its own code encrypts each request and
// sends it to a relay server, and the wallet reads it from there. So
// inpage.ts sees nothing.
//
// The WalletConnect client keeps each request that it sends in the
// IndexedDB of the site, in the clear, until the wallet answers. This
// script reads these records and reports the signing requests to the
// service worker, as content.ts does for inpage.ts. IndexedDB has no
// change event, so the script looks after an action of the user, and
// then on a timer while the site has a session.
//
// It runs in the isolated world. It replaces no function of the page, it
// writes nothing, and it does not read the keys of the session. It is a
// plain script, not a module: no imports, no exports.
;(() => {
  type PageMessage = import('./messages.ts').PageMessage
  type Stored = { records: unknown[]; sessions: unknown[] }
  // A record of the history of the client, as far as the script reads it.
  type StoredRecord = {
    id?: unknown
    topic?: unknown
    request?: { method?: unknown; params?: { request?: { method?: unknown; params?: unknown }; chainId?: unknown } }
    response?: unknown
  }
  type StoredSession = { topic?: unknown; controller?: unknown; self?: { publicKey?: unknown } }

  // Must match the lists in inpage.ts, background.ts and app/src/paste.ts.
  const SIGNING_METHODS = new Set([
    'eth_sendTransaction',
    'eth_signTransaction',
    'wallet_sendCalls',
    'eth_signTypedData',
    'eth_signTypedData_v3',
    'eth_signTypedData_v4',
    'personal_sign',
    'eth_sign',
  ])
  // The names that @walletconnect/keyvaluestorage and the client use. A
  // site can put its own prefix into the keys.
  const DATABASE = 'WALLET_CONNECT_V2_INDEXED_DB'
  const STORE = 'keyvaluestorage'
  const HISTORY = /^wc@2:core:.*history$/
  const SESSIONS = /^wc@2:client:.*session$/
  // The first look after an action of the user, and how long the script
  // then looks often.
  const FIRST_MS = 300
  const ACTION_MS = 5_000
  // Between two looks: after an action, and with a session only.
  const FAST_MS = 1_000
  const SLOW_MS = 5_000

  // The records of the last look, and the reported ones that have no
  // answer yet: the ID of the record, and the ID of the report.
  let seen = new Set<number>()
  const open = new Map<number, string>()
  // The records of the first look are from before. They get no report.
  let first = true
  // True if the site has a session in which it is the site, not the wallet.
  let active = false
  let fastUntil = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let looking = false

  function done<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('the read failed'))
    })
  }

  // The client stores a list as it is, or as JSON text.
  function listOf(value: unknown): unknown[] {
    try {
      const list: unknown = typeof value === 'string' ? JSON.parse(value) : value
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }

  // The history and the sessions of the client. Null if the site has no
  // database of a client.
  async function read(): Promise<Stored | null> {
    // To open a database that is not there creates it. So look first.
    const databases = await indexedDB.databases()
    if (!databases.some((database) => database.name === DATABASE)) return null
    const opening = indexedDB.open(DATABASE)
    // The database went away after the look. Do not create it.
    opening.onupgradeneeded = () => opening.transaction?.abort()
    const database = await done(opening)
    try {
      if (!database.objectStoreNames.contains(STORE)) return null
      const store = database.transaction(STORE, 'readonly').objectStore(STORE)
      const stored: Stored = { records: [], sessions: [] }
      const reads: Promise<void>[] = []
      for (const key of await done(store.getAllKeys())) {
        if (typeof key !== 'string') continue
        const into = HISTORY.test(key) ? stored.records : SESSIONS.test(key) ? stored.sessions : null
        if (into) reads.push(done(store.get(key)).then((value) => void into.push(...listOf(value))))
      }
      await Promise.all(reads)
      return stored
    } finally {
      // An open database blocks an upgrade by the client.
      database.close()
    }
  }

  // The chain of a request is a CAIP-2 name such as "eip155:1". The
  // report has it as the hex string that a wallet gives.
  function chainId(chain: unknown): string | null {
    const id = typeof chain === 'string' ? /^eip155:([0-9]{1,15})$/.exec(chain) : null
    return id ? `0x${Number(id[1]).toString(16)}` : null
  }

  // What changed since the last look: a new signing request that the site
  // sent, and the answer to a reported one if the record still has it.
  function changes(stored: Stored | null): PageMessage[] {
    const messages: PageMessage[] = []
    // The wallet is the controller of a session. The page of a wallet
    // keeps the requests that it received in the same history.
    const topics = new Set<unknown>()
    for (const session of (stored?.sessions ?? []) as (StoredSession | null)[]) {
      if (typeof session?.topic !== 'string' || typeof session.controller !== 'string') continue
      if (session.controller !== session.self?.publicKey) topics.add(session.topic)
    }
    active = topics.size > 0
    const present = new Set<number>()
    for (const record of (stored?.records ?? []) as (StoredRecord | null)[]) {
      if (typeof record?.id !== 'number' || record.request?.method !== 'wc_sessionRequest') continue
      present.add(record.id)
      // A record is new one time only, also if its session shows later.
      if (!seen.has(record.id) && !first && topics.has(record.topic)) {
        const call = record.request.params?.request
        if (typeof call?.method === 'string' && SIGNING_METHODS.has(call.method)) {
          const id = `wc${record.id}`
          open.set(record.id, id)
          messages.push({
            onay: 'request',
            id,
            method: call.method,
            params: call.params ?? null,
            chainId: chainId(record.request.params?.chainId),
            site: true,
          })
        }
      }
      const id = open.get(record.id)
      const answer = record.response as { error?: unknown } | null | undefined
      if (id === undefined || answer === undefined || answer === null) continue
      open.delete(record.id)
      messages.push({ onay: 'settled', id, outcome: answer.error === undefined ? 'fulfilled' : 'rejected', site: true })
    }
    // The client deletes a record after the answer, in most cases before
    // a look can read the answer. Then the outcome is not known.
    for (const record of open.keys()) {
      if (!present.has(record)) open.delete(record)
    }
    seen = present
    first = false
    return messages
  }

  function tell(message: PageMessage) {
    try {
      // The service worker checks the content.
      chrome.runtime.sendMessage(message).catch(() => {})
    } catch {
      // The extension was reloaded. This page needs a reload too.
    }
  }

  async function look() {
    timer = undefined
    if (looking) return
    looking = true
    try {
      for (const message of changes(await read())) tell(message)
    } catch {
      // A read that failed says nothing. The next look tries again.
    } finally {
      looking = false
    }
    plan()
  }

  // Sets the next look, if the script has a reason for one.
  function plan() {
    if (timer !== undefined) return
    if (Date.now() < fastUntil) timer = setTimeout(look, FAST_MS)
    else if (active && document.visibilityState === 'visible') timer = setTimeout(look, SLOW_MS)
  }

  // A request follows a click or a key in most cases.
  function onAction() {
    const recent = Date.now() < fastUntil
    fastUntil = Date.now() + ACTION_MS
    if (recent) return plan()
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(look, FIRST_MS)
  }

  window.addEventListener('pointerdown', onAction, { capture: true, passive: true })
  window.addEventListener('keydown', onAction, { capture: true, passive: true })
  document.addEventListener('visibilitychange', plan)
  void look()
})()
