// Page script for WalletConnect. A site that uses WalletConnect has no
// wallet provider in the page: its own code encrypts each request and
// sends it to a relay server, and the wallet reads it from there. This
// script reports a copy of each signing request that the page sends this
// way. It reads no key and decrypts nothing.
//
// The WalletConnect client turns a request into text with JSON.stringify
// before it encrypts it, and it sends the encrypted text to the relay in
// a frame that names its kind with a tag. So the script watches both: the
// request in the clear, and the frame that proves that the page sent it.
// A request frame without a request in the clear gets the `unreadable`
// report, so that the user knows that Onay missed a request.
//
// The page can see and change everything here. Nothing in this file is a
// security boundary. It is a plain script, not a module: no imports, no
// exports, and no dependencies.
;(() => {
  type PageMessage = import('./messages.ts').PageMessage
  type Method = (this: unknown, ...args: unknown[]) => unknown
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
  // Where the WalletConnect client keeps its sessions.
  const CLIENT_DATABASE = 'WALLET_CONNECT_V2_INDEXED_DB'
  // The client sends a request at once. An older one was not sent.
  const HELD_MS = 10_000
  const MAX_HELD = 20
  const MAX_OPEN = 50

  // Taken now, before a page script can replace them.
  const post = window.postMessage.bind(window)
  const targetOrigin = window.location.origin === 'null' ? '*' : window.location.origin
  const stringify = JSON.stringify
  const parse = JSON.parse
  const now = Date.now

  const held: Held[] = []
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

  // The page made a value into text. A session request is kept until its
  // frame goes out.
  function onText(value: unknown) {
    if (typeof value !== 'object' || value === null) return
    const { method, id, params } = value as { method?: unknown; id?: unknown; params?: unknown }
    if (method !== 'wc_sessionRequest' || typeof id !== 'number') return
    // The client makes the same payload into text more than once.
    if (open.has(id) || held.some((entry) => entry.payload === id)) return
    const { request, chainId: chain } = (params ?? {}) as { request?: unknown; chainId?: unknown }
    const call = (request ?? {}) as { method?: unknown; params?: unknown }
    held.push({ payload: id, method: call.method, params: call.params, chain, at: now() })
    if (held.length > MAX_HELD) held.shift()
  }

  // The page sent a frame with a session request to the relay.
  function onRequestFrame() {
    while (held.length > 0 && now() - held[0].at > HELD_MS) held.shift()
    const sent = held.shift()
    const id = `wc${++count}`
    if (!sent) return tell({ onay: 'unreadable', id })
    if (typeof sent.method !== 'string' || !SIGNING_METHODS.has(sent.method)) return
    let plain: unknown = null
    try {
      // Only plain data can cross to the extension.
      plain = parse(stringify(sent.params ?? null))
    } catch {
      // Report the request without its parameters.
    }
    tell({ onay: 'request', id, method: sent.method, params: plain, chainId: chainId(sent.chain) })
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

  // Replaces JSON.stringify and JSON.parse, only on a page that uses
  // WalletConnect. The page gets the result of the original in each case.
  function watch() {
    if (watching) return
    watching = true
    JSON.stringify = function (this: unknown, ...args: unknown[]) {
      const text = Reflect.apply(stringify, this, args)
      try {
        onText(args[0])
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

  // A frame of the WalletConnect relay protocol is JSON-RPC with a method
  // that starts with "irn_".
  function onFrame(data: unknown) {
    if (typeof data !== 'string' || !data.includes('"irn_')) return
    watch()
    if (!data.includes('"irn_publish"')) return
    const frame = parse(data) as { method?: unknown; params?: { tag?: unknown } | null } | null
    if (frame?.method === 'irn_publish' && frame.params?.tag === SESSION_REQUEST_TAG) onRequestFrame()
  }

  try {
    const sockets = (window as { WebSocket?: { prototype?: { send?: unknown } } }).WebSocket?.prototype
    const send = sockets?.send
    if (sockets && typeof send === 'function') {
      sockets.send = function (this: unknown, ...args: unknown[]) {
        try {
          onFrame(args[0])
        } catch {
          // A failure here must never reach the page.
        }
        return Reflect.apply(send as Method, this, args)
      }
    }
    // A page with a session from an earlier visit can send a request in
    // its first frame. So look for the sessions too.
    const databases = (window as { indexedDB?: { databases?: () => Promise<{ name?: string }[]> } }).indexedDB
    void databases
      ?.databases?.()
      .then((list) => {
        if (list.some((database) => database.name === CLIENT_DATABASE)) watch()
      })
      .catch(() => {})
  } catch {
    // A failure here must never reach the page.
  }
})()
