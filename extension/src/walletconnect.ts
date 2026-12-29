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
// then on a timer while the site has the database.
//
// It runs in the isolated world. It replaces no function of the page, it
// writes nothing, and it does not read the keys of the session. It is a
// plain script, not a module: no imports, no exports.
;(() => {
  type SiteMessage = import('./messages.ts').SiteMessage
  type SessionQuery = import('./messages.ts').SessionQuery
  type SessionAnswer = import('./messages.ts').SessionAnswer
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
  // then looks often. With a session as a dapp it is longer: a second
  // request can follow when the first transaction is in a block.
  const FIRST_MS = 300
  const ACTION_MS = 5_000
  const SESSION_ACTION_MS = 60_000
  // After this number of failed reads in a row, the timer stops.
  const MAX_FAILURES = 3
  // Between two looks: after an action, and with the database only.
  const FAST_MS = 1_000
  const SLOW_MS = 5_000

  const MAX_SEEN = 2_000

  // The records that the script knows, and the ones that have no answer
  // yet: the ID of the record, and the ID of the report.
  const seen = new Set<number>()
  const open = new Map<number, string>()
  // The records of the first look are from before. They get no report.
  let first = true
  // True if the site has the database of a client.
  let active = false
  // True if the site has a session in which it is the dapp.
  let dapp = false
  let failures = 0
  // True after the extension was reloaded. This script can report nothing.
  let stopped = false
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
  function changes(stored: Stored | null): SiteMessage[] {
    const messages: SiteMessage[] = []
    // The wallet is the controller of a session. The page of a wallet
    // keeps the requests that it received in the same history.
    const topics = new Set<unknown>()
    for (const session of (stored?.sessions ?? []) as (StoredSession | null)[]) {
      if (typeof session?.topic !== 'string' || typeof session.controller !== 'string') continue
      if (session.controller !== session.self?.publicKey) topics.add(session.topic)
    }
    active = stored !== null
    dapp = topics.size > 0
    const present = new Set<number>()
    for (const record of (stored?.records ?? []) as (StoredRecord | null)[]) {
      if (typeof record?.id !== 'number' || record.request?.method !== 'wc_sessionRequest') continue
      present.add(record.id)
      const known = seen.has(record.id)
      seen.add(record.id)
      const call = record.request.params?.request
      const answer = record.response as { error?: unknown } | null | undefined
      // A record is new one time only, also if its session shows later.
      if (!known && topics.has(record.topic) && typeof call?.method === 'string' && SIGNING_METHODS.has(call.method)) {
        const id = `wc${record.id}`
        if (!first) {
          const chain = chainId(record.request.params?.chainId)
          messages.push({
            onay: 'request',
            id,
            method: call.method,
            params: call.params ?? null,
            chainId: chain,
            site: true,
          })
          open.set(record.id, id)
        } else if (answer === undefined || answer === null) {
          // Another document can have reported this request before a
          // reload. The service worker knows if that is so.
          open.set(record.id, id)
        }
      }
      const id = open.get(record.id)
      if (id === undefined || answer === undefined || answer === null) continue
      open.delete(record.id)
      messages.push({ onay: 'settled', id, outcome: answer.error === undefined ? 'fulfilled' : 'rejected', site: true })
    }
    // The client deletes a record after the answer, in most cases before
    // a look can read the answer. Then the outcome is not known.
    for (const [record, id] of open) {
      if (present.has(record)) continue
      open.delete(record)
      messages.push({ onay: 'closed', id, site: true })
    }
    // Two tabs can write the history in turns, so a record can go away
    // and come back. Forget only what is gone, and only when full.
    for (const record of seen) {
      if (seen.size <= MAX_SEEN) break
      if (!present.has(record)) seen.delete(record)
    }
    first = false
    return messages
  }

  function tell(message: SiteMessage) {
    try {
      // The service worker checks the content.
      chrome.runtime.sendMessage(message).catch(() => {})
    } catch {
      // The extension was reloaded. This page needs a reload too.
      stopped = true
    }
  }

  async function look() {
    timer = undefined
    if (looking) return
    // The extension was reloaded. This script can report nothing.
    if (chrome.runtime?.id === undefined) return void (stopped = true)
    looking = true
    try {
      for (const message of changes(await read())) tell(message)
      failures = 0
    } catch {
      // A read that failed says nothing. The timer tries again, but not
      // forever: in some frames each read fails.
      failures += 1
      active = failures < MAX_FAILURES
    } finally {
      looking = false
    }
    plan()
  }

  // Sets the next look, if the script has a reason for one.
  function plan() {
    if (timer !== undefined || stopped) return
    if (Date.now() < fastUntil) timer = setTimeout(look, FAST_MS)
    // A dapp can send a request while the user is in the wallet, so a
    // session keeps the timer in a hidden tab.
    else if (active && (dapp || document.visibilityState === 'visible')) timer = setTimeout(look, SLOW_MS)
  }

  // A request follows a click or a key in most cases.
  function onAction() {
    if (stopped) return
    const recent = Date.now() < fastUntil
    fastUntil = Date.now() + (dapp ? SESSION_ACTION_MS : ACTION_MS)
    if (recent) return plan()
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(look, FIRST_MS)
  }

  window.addEventListener('pointerdown', onAction, { capture: true, passive: true })
  window.addEventListener('keydown', onAction, { capture: true, passive: true })
  // Without a session the slow timer does not run in a hidden tab. Look
  // soon after it shows.
  document.addEventListener('visibilitychange', () => {
    if (stopped || !active || timer !== undefined || document.visibilityState !== 'visible') return
    timer = setTimeout(look, FIRST_MS)
  })
  // The status page asks if this site has a session as a dapp. Only a
  // frame that has one answers.
  chrome.runtime.onMessage.addListener((message: Partial<SessionQuery> | null, _sender, respond) => {
    if (message?.onay !== 'walletconnect?' || !dapp) return
    respond({ origin: location.origin } satisfies SessionAnswer)
  })
  void look()
})()
