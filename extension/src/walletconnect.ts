// Page script for WalletConnect. A site that uses WalletConnect has no
// wallet provider in the page: its own code encrypts each request and
// sends it to a relay server, and the wallet reads it from there. This
// script reports a copy of each signing request that the page sends this
// way. It reads no key and decrypts nothing.
//
// The WalletConnect client turns a request into text with JSON.stringify
// before it encrypts it. It sends the encrypted text to the relay in a
// frame that names its kind with a tag, and it turns this frame into text
// with JSON.stringify too. So the script watches both there: the request
// in the clear, and the frame that proves that the page sent it. It does
// not touch the WebSocket of the page. On a site without the storage of a
// WalletConnect client it replaces nothing.
// A client from version 2.19 also puts the ID of the request into the
// frame, and the script matches the two by this ID. For an older client
// it matches them by their order. A request frame without a request in
// the clear gets the `unreadable` report, so that the user knows that
// Onay missed a request.
//
// The page can see and change everything here. Nothing in this file is a
// security boundary. It is a plain script, not a module: no imports, no
// exports, and no dependencies.
;(() => {
  type PageMessage = import('./messages.ts').PageMessage
  // A session request that the page made into text and did not send yet.
  type Held = { payload: number; method: unknown; params: unknown; chain: unknown; at: number }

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
  // The tag of a frame with a session request, from the WalletConnect
  // specification of the Sign API.
  const SESSION_REQUEST_TAG = 1108
  // Where the WalletConnect client keeps its sessions: a database, or
  // keys in localStorage for a client with other settings.
  const CLIENT_DATABASE = 'WALLET_CONNECT_V2_INDEXED_DB'
  const CLIENT_KEY = 'wc@2:'
  // When to look for the storage after an action of the user.
  const CHECK_AFTER_MS = [1_000, 5_000]
  // A client that puts no request ID into its frames sends a request at
  // once. An older held request was not sent.
  const HELD_MS = 10_000
  // A request expires after 5 minutes. The page of a wallet also makes
  // the requests that it receives into text, and it never sends them.
  const HELD_WITH_ID_MS = 5 * 60_000
  const MAX_HELD = 20
  const MAX_OPEN = 50
  const MAX_FRAMES = 50

  // Taken now, before a page script can replace them.
  const post = window.postMessage.bind(window)
  const targetOrigin = window.location.origin === 'null' ? '*' : window.location.origin
  const stringify = JSON.stringify
  const parse = JSON.parse
  const now = Date.now
  const later = (run: () => void, delay: number) => void setTimeout(run, delay)

  const held: Held[] = []
  // The IDs of the last request frames. The client sends a frame again
  // if the relay does not confirm it.
  const frames: string[] = []
  // The reported requests that the wallet did not answer yet: the ID of
  // the WalletConnect payload, and the ID of the report.
  const open = new Map<number, string>()
  let count = 0
  let watching = false

  function tell(message: PageMessage) {
    try {
      post(message, targetOrigin)
    } catch {
      // A failure here must never reach the page.
    }
  }

  // The chain of a request is a CAIP-2 name such as "eip155:1". The
  // report has it as the hex string that a wallet gives.
  function chainId(chain: unknown): string | null {
    const id = typeof chain === 'string' ? /^eip155:([0-9]{1,15})$/.exec(chain) : null
    return id ? `0x${Number(id[1]).toString(16)}` : null
  }

  // The page made a value into text. A frame for the relay with a session
  // request means that the page sends one. A session request is kept
  // until its frame goes out. The kept copy comes from the text, which is
  // what the client encrypts.
  function onText(value: unknown, text: unknown) {
    if (typeof value !== 'object' || value === null || typeof text !== 'string') return
    const {
      method,
      id,
      params: frame,
    } = value as {
      method?: unknown
      id?: unknown
      params?: { tag?: unknown; correlationId?: unknown } | null
    }
    if (method === 'irn_publish') {
      if (frame?.tag === SESSION_REQUEST_TAG) onRequestFrame(id, frame.correlationId)
      return
    }
    if (method !== 'wc_sessionRequest' || typeof id !== 'number') return
    // The client makes the same payload into text more than once.
    if (open.has(id) || held.some((entry) => entry.payload === id)) return
    const { params } = parse(text) as { params?: { request?: unknown; chainId?: unknown } | null }
    const call = (params?.request ?? {}) as { method?: unknown; params?: unknown }
    held.push({ payload: id, method: call.method, params: call.params ?? null, chain: params?.chainId, at: now() })
    if (held.length > MAX_HELD) held.shift()
  }

  // The held request of a frame. With the ID of the request in the frame,
  // it is the request with this ID. Without it, it is the oldest request
  // that is not too old.
  function take(correlation: unknown): Held | undefined {
    if (typeof correlation === 'number') {
      const at = held.findIndex((entry) => entry.payload === correlation && now() - entry.at <= HELD_WITH_ID_MS)
      return at === -1 ? undefined : held.splice(at, 1)[0]
    }
    while (held.length > 0 && now() - held[0].at > HELD_MS) held.shift()
    return held.shift()
  }

  // The page sent a frame with a session request to the relay.
  function onRequestFrame(frame: unknown, correlation: unknown) {
    const key = typeof frame === 'string' || typeof frame === 'number' ? String(frame) : null
    if (key !== null) {
      if (frames.includes(key)) return
      frames.push(key)
      if (frames.length > MAX_FRAMES) frames.shift()
    }
    // The frame of a request that has its report.
    if (typeof correlation === 'number' && open.has(correlation)) return
    const sent = take(correlation)
    if (!sent) return tell({ onay: 'unreadable', id: `wc${++count}` })
    if (typeof sent.method !== 'string' || !SIGNING_METHODS.has(sent.method)) return
    const id = `wc${++count}`
    tell({ onay: 'request', id, method: sent.method, params: sent.params, chainId: chainId(sent.chain) })
    open.set(sent.payload, id)
    if (open.size > MAX_OPEN) open.delete(open.keys().next().value!)
  }

  // The page read a value from text. The answer of the wallet has the ID
  // of its request, and a result or an error.
  function onValue(value: unknown) {
    if (typeof value !== 'object' || value === null) return
    const answer = value as { id?: unknown; result?: unknown; error?: unknown }
    if (typeof answer.id !== 'number' || (answer.result === undefined && answer.error === undefined)) return
    const id = open.get(answer.id)
    if (id === undefined) return
    open.delete(answer.id)
    tell({ onay: 'settled', id, outcome: answer.error === undefined ? 'fulfilled' : 'rejected' })
  }

  // Replaces JSON.stringify and JSON.parse, only on a site that has the
  // storage of a WalletConnect client. The page gets the result of the original in each case.
  function watch() {
    if (watching) return
    watching = true
    JSON.stringify = function (this: unknown, ...args: unknown[]) {
      const text = Reflect.apply(stringify, this, args)
      try {
        onText(args[0], text)
      } catch {
        // A failure here must never reach the page.
      }
      return text
    } as typeof JSON.stringify
    JSON.parse = function (this: unknown, ...args: unknown[]) {
      const value = Reflect.apply(parse, this, args)
      try {
        if (open.size > 0) onValue(value)
      } catch {
        // A failure here must never reach the page.
      }
      return value
    } as typeof JSON.parse
  }

  // True if the site has the storage of a WalletConnect client. To read
  // it changes nothing that the page can see.
  async function hasClient(): Promise<boolean> {
    try {
      const storage = (window as { localStorage?: Storage }).localStorage
      for (let at = 0; storage && at < storage.length; at++) {
        if (storage.key(at)?.startsWith(CLIENT_KEY)) return true
      }
    } catch {
      // A page without storage.
    }
    try {
      const list = await (window as { indexedDB?: IDBFactory }).indexedDB?.databases?.()
      return list?.some((database) => database.name === CLIENT_DATABASE) ?? false
    } catch {
      return false
    }
  }

  let checks = 0
  function check() {
    checks--
    if (watching) return
    void hasClient().then((found) => {
      if (found) watch()
    })
  }

  // The client makes its storage when the page starts it, which can be
  // the click on a connect button. So look after each action of the user,
  // until the storage is there.
  function onAction() {
    if (watching || checks > 0) return
    checks = CHECK_AFTER_MS.length
    for (const delay of CHECK_AFTER_MS) later(check, delay)
  }

  try {
    checks = 1
    check()
    const listen = (window as { addEventListener?: Window['addEventListener'] }).addEventListener?.bind(window)
    listen?.('pointerdown', onAction, { capture: true, passive: true })
    listen?.('keydown', onAction, { capture: true, passive: true })
  } catch {
    // A failure here must never reach the page.
  }
})()
