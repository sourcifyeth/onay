// Runs the built content script (dist/walletconnect.js) inside a fake page
// with a fake IndexedDB and a fake clock.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'

import type { SiteMessage } from '../src/messages.ts'

const source = readFileSync(new URL('../dist/walletconnect.js', import.meta.url), 'utf8')

const DATABASE = 'WALLET_CONNECT_V2_INDEXED_DB'
const HISTORY = 'wc@2:core:0.3:history'
const SESSIONS = 'wc@2:client:0.3:session'
const KEYCHAIN = 'wc@2:core:0.3:keychain'

type FakeRequest = { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void }

// A request of IndexedDB. It answers after the caller set its handlers.
function answer(result: () => unknown): FakeRequest {
  const request: FakeRequest = {}
  queueMicrotask(() => {
    try {
      request.result = result()
    } catch (error) {
      request.error = error
      return request.onerror?.()
    }
    request.onsuccess?.()
  })
  return request
}

// The site is the dapp of session "dapp" and the wallet of session "wallet".
const sessions = [
  { topic: 'dapp', controller: 'key-of-wallet', self: { publicKey: 'key-of-site' } },
  { topic: 'wallet', controller: 'key-of-site', self: { publicKey: 'key-of-site' } },
]

function record(id: number, method: string, params: unknown, more: object = {}) {
  return {
    id,
    topic: 'dapp',
    request: { method: 'wc_sessionRequest', params: { request: { method, params }, chainId: 'eip155:11155111' } },
    ...more,
  }
}

// `stores` is the database of the site: a map for each object store.
// Without it, the site has no database.
function page(stores?: Record<string, Map<unknown, unknown>>) {
  const sent: SiteMessage[] = []
  const listeners = new Map<string, (() => void)[]>()
  const timers: { at: number; run: () => void; id: number }[] = []
  const counts = { looks: 0, opened: 0, closed: 0, aborted: 0, read: [] as unknown[] }
  // `listed` is what the browser says about the database, if it differs
  // from the truth. `deaf` is an extension that was reloaded.
  const state = {
    now: 1_000_000,
    visibility: 'visible',
    failReads: false,
    stores,
    listed: undefined as boolean | undefined,
    deaf: false,
    // A look waits for this before it reads.
    hold: Promise.resolve(),
  }
  let nextTimer = 1
  // The question of the status page, and the answer of the script.
  const ask = { listener: (_message: unknown, _sender: unknown, _respond: (answer: unknown) => void) => {} }
  const asked = (message: unknown) => {
    const answers: unknown[] = []
    ask.listener(message, {}, (answer) => void answers.push(structuredClone(answer)))
    return answers
  }

  const indexedDB = {
    databases: async () => {
      counts.looks += 1
      await state.hold
      return (state.listed ?? state.stores !== undefined)
        ? [{ name: DATABASE }, { name: 'other' }]
        : [{ name: 'other' }]
    },
    open(name: string) {
      assert.equal(name, DATABASE)
      counts.opened += 1
      if (!state.stores) {
        // The browser creates the database. The script must stop that.
        const request: FakeRequest & { transaction?: object; onupgradeneeded?: () => void } = {}
        request.transaction = {
          abort: () => {
            counts.aborted += 1
            request.error = new Error('aborted')
            queueMicrotask(() => request.onerror?.())
          },
        }
        queueMicrotask(() => request.onupgradeneeded?.())
        return request
      }
      const database = {
        objectStoreNames: { contains: (store: string) => store in state.stores! },
        transaction(store: string, mode: string) {
          assert.equal(mode, 'readonly')
          const entries = state.stores![store]
          return {
            objectStore: () => ({
              getAllKeys: () => answer(() => [...entries.keys()]),
              get: (key: unknown) =>
                answer(() => {
                  if (state.failReads) throw new Error('no read')
                  counts.read.push(key)
                  return structuredClone(entries.get(key))
                }),
            }),
          }
        },
        close: () => void (counts.closed += 1),
      }
      return answer(() => database)
    },
  }
  const addEventListener = (type: string, listener: () => void) => {
    listeners.set(type, [...(listeners.get(type) ?? []), listener])
  }
  vm.runInNewContext(source, {
    indexedDB,
    window: { addEventListener },
    location: { origin: 'https://dapp.example' },
    document: {
      addEventListener,
      get visibilityState() {
        return state.visibility
      },
    },
    chrome: {
      runtime: {
        onMessage: { addListener: (listener: typeof ask.listener) => void (ask.listener = listener) },
        get id() {
          return state.deaf ? undefined : 'extension'
        },
        sendMessage: (message: SiteMessage) => {
          if (state.deaf) throw new Error('Extension context invalidated.')
          sent.push(structuredClone(message))
          return Promise.resolve()
        },
      },
    },
    Date: { now: () => state.now },
    setTimeout: (run: () => void, ms: number) => {
      timers.push({ at: state.now + ms, run, id: nextTimer })
      return nextTimer++
    },
    clearTimeout: (id: number) => {
      const index = timers.findIndex((timer) => timer.id === id)
      if (index >= 0) timers.splice(index, 1)
    },
  })

  // Lets the reads of a look end.
  const settle = async () => {
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve))
  }
  // Moves the clock, and runs each timer that is due on the way.
  const advance = async (ms: number) => {
    const end = state.now + ms
    for (;;) {
      const next = timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0]
      if (!next) break
      timers.splice(timers.indexOf(next), 1)
      state.now = next.at
      next.run()
      await settle()
    }
    state.now = end
  }
  const fire = async (type: string) => {
    for (const listener of listeners.get(type) ?? []) listener()
    await settle()
  }
  return { sent, counts, state, timers, settle, advance, fire, asked }
}

// A database with a session, and with the given records in the history.
function database(records: unknown[] = []) {
  const store = new Map<unknown, unknown>([
    [HISTORY, records],
    [SESSIONS, structuredClone(sessions)],
    [KEYCHAIN, { dapp: 'secret key' }],
  ])
  return { stores: { keyvaluestorage: store }, store }
}

const ids = (sent: SiteMessage[]) => [...sent].map((message) => message.id)

const typedData = ['0xabc', '{"domain":{}}']

test('a new signing request is reported once, after a click', async () => {
  const { stores, store } = database()
  const { sent, settle, advance, fire } = page(stores)
  await settle()

  await fire('pointerdown')
  store.set(HISTORY, [record(1700000000000001, 'eth_signTypedData_v4', typedData)])
  await advance(300)
  assert.deepEqual(sent, [
    {
      onay: 'request',
      id: 'wc1700000000000001',
      method: 'eth_signTypedData_v4',
      params: typedData,
      chainId: '0xaa36a7',
      site: true,
    },
  ])

  await advance(30_000)
  assert.equal(sent.length, 1)
})

test('with a session, a request without a click is found by the slow timer', async () => {
  const { stores, store } = database()
  const { sent, settle, advance } = page(stores)
  await settle()

  store.set(HISTORY, [record(7, 'personal_sign', ['0x68656c6c6f', '0xabc'])])
  await advance(4_999)
  assert.equal(sent.length, 0)
  await advance(1)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].id, 'wc7')
})

test('the records from before the page loaded get no report', async () => {
  const { stores, store } = database([record(1, 'personal_sign', ['0x00', '0xabc'])])
  const { sent, settle, advance } = page(stores)
  await settle()
  await advance(10_000)
  assert.deepEqual(sent, [])

  store.set(HISTORY, [record(1, 'personal_sign', ['0x00', '0xabc']), record(2, 'personal_sign', ['0x01', '0xabc'])])
  await advance(5_000)
  assert.deepEqual(ids(sent), ['wc2'])
})

test('the answer that stays in the record is the outcome', async () => {
  for (const [response, outcome] of [
    [{ result: '0xsigned' }, 'fulfilled'],
    [{ error: { code: 5000, message: 'User rejected' } }, 'rejected'],
  ] as const) {
    const { stores, store } = database()
    const { sent, settle, advance } = page(stores)
    await settle()

    store.set(HISTORY, [record(3, 'personal_sign', ['0x00', '0xabc'])])
    await advance(5_000)
    store.set(HISTORY, [record(3, 'personal_sign', ['0x00', '0xabc'], { response })])
    await advance(5_000)
    await advance(20_000)
    assert.deepEqual(sent.slice(1), [{ onay: 'settled', id: 'wc3', outcome, site: true }])
  }
})

test('a record that goes away is closed, with no outcome', async () => {
  const { stores, store } = database()
  const { sent, settle, advance } = page(stores)
  await settle()

  store.set(HISTORY, [record(4, 'personal_sign', ['0x00', '0xabc'])])
  await advance(5_000)
  store.set(HISTORY, [])
  await advance(20_000)
  assert.deepEqual(sent.slice(1), [{ onay: 'closed', id: 'wc4', site: true }])
})

test('a record that goes away and comes back is not reported again', async () => {
  const { stores, store } = database()
  const { sent, settle, advance } = page(stores)
  await settle()

  const records = [record(21, 'personal_sign', ['0x00', '0xabc'])]
  store.set(HISTORY, records)
  await advance(5_000)
  store.set(HISTORY, [])
  await advance(5_000)
  store.set(HISTORY, records)
  await advance(20_000)
  assert.deepEqual(
    sent.filter((message) => message.onay === 'request').map((message) => message.id),
    ['wc21'],
  )
})

test('a request from before a reload can still get its outcome', async () => {
  const { stores, store } = database([record(22, 'personal_sign', ['0x00', '0xabc'])])
  const { sent, settle, advance } = page(stores)
  await settle()
  assert.deepEqual(sent, [])

  store.set(HISTORY, [record(22, 'personal_sign', ['0x00', '0xabc'], { response: { result: '0xsigned' } })])
  await advance(5_000)
  assert.deepEqual(sent, [{ onay: 'settled', id: 'wc22', outcome: 'fulfilled', site: true }])
})

test('a request right after the first session is found without a click', async () => {
  const { stores, store } = database()
  store.set(SESSIONS, [])
  const { sent, settle, advance } = page(stores)
  await settle()

  await advance(20_000)
  store.set(SESSIONS, structuredClone(sessions))
  store.set(HISTORY, [record(23, 'personal_sign', ['0x00', '0xabc'])])
  await advance(5_000)
  assert.deepEqual(ids(sent), ['wc23'])
})

test('a request that the site received as a wallet is not reported', async () => {
  const { stores, store } = database()
  const { sent, settle, advance } = page(stores)
  await settle()

  store.set(HISTORY, [
    { ...record(5, 'eth_sendTransaction', [{ to: '0xabc' }]), topic: 'wallet' },
    { ...record(6, 'eth_sendTransaction', [{ to: '0xabc' }]), topic: 'unknown' },
  ])
  await advance(10_000)
  assert.deepEqual(sent, [])
})

test('an old record is not reported when its session shows later', async () => {
  const { stores, store } = database([record(20, 'personal_sign', ['0x00', '0xabc'])])
  store.set(SESSIONS, [])
  const { sent, settle, advance, fire } = page(stores)
  await settle()

  store.set(SESSIONS, structuredClone(sessions))
  await fire('pointerdown')
  await advance(10_000)
  assert.deepEqual(sent, [])
})

test('only a signing method of a session request is reported', async () => {
  const { stores, store } = database()
  const { sent, settle, advance } = page(stores)
  await settle()

  store.set(HISTORY, [
    record(8, 'wallet_switchEthereumChain', [{ chainId: '0x1' }]),
    record(9, 'eth_accounts', []),
    { id: 10, topic: 'dapp', request: { method: 'wc_sessionUpdate', params: {} } },
    { id: 'x', topic: 'dapp' },
    null,
    'text',
    record(11, 'eth_sendTransaction', [{ to: '0xabc' }]),
  ])
  await advance(5_000)
  assert.deepEqual(ids(sent), ['wc11'])
})

test('the values can be JSON text, and the keys can have a prefix', async () => {
  const store = new Map<unknown, unknown>([
    ['wc@2:core:0.3:app:history', '[]'],
    ['wc@2:client:0.3:app:session', JSON.stringify(sessions)],
  ])
  const { sent, settle, advance } = page({ keyvaluestorage: store })
  await settle()

  store.set('wc@2:core:0.3:app:history', JSON.stringify([record(12, 'personal_sign', ['0x00', '0xabc'])]))
  await advance(5_000)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].onay === 'request' && sent[0].chainId, '0xaa36a7')
})

test('a site that is wallet and dapp at once, with the keys that app.safe.global uses', async () => {
  // Safe keeps what it does as a wallet under a prefix, in the same store.
  const walletHistory = 'wc@2:core:0.3:SAFE_v2__wc_dapp_:history'
  const store = new Map<unknown, unknown>([
    [HISTORY, []],
    [SESSIONS, [sessions[0]]],
    [walletHistory, []],
    ['wc@2:client:0.3:SAFE_v2__wc_dapp_:session', [sessions[1]]],
  ])
  const { sent, settle, advance } = page({ keyvaluestorage: store })
  await settle()

  store.set(walletHistory, [{ ...record(40, 'eth_sendTransaction', [{ to: '0xabc' }]), topic: 'wallet' }])
  store.set(HISTORY, [record(41, 'eth_sendTransaction', [{ to: '0xdef' }])])
  await advance(5_000)
  assert.deepEqual(ids(sent), ['wc41'])
})

test('a chain that is not an EVM chain gives no chain ID', async () => {
  const { stores, store } = database()
  const { sent, settle, advance } = page(stores)
  await settle()

  const other = record(13, 'personal_sign', ['0x00', '0xabc'])
  other.request.params.chainId = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'
  store.set(HISTORY, [other])
  await advance(5_000)
  assert.equal(sent[0].onay === 'request' && sent[0].chainId, null)
})

test('the script reads the history and the sessions only, and closes the database', async () => {
  const { stores } = database()
  const { counts, settle, advance } = page(stores)
  await settle()
  await advance(5_000)

  assert.equal(counts.opened, 2)
  assert.equal(counts.closed, 2)
  assert.deepEqual(new Set(counts.read), new Set([HISTORY, SESSIONS]))
})

test('a database that the browser lists but that is gone is not created', async () => {
  const { sent, counts, state, settle, advance, fire } = page()
  state.listed = true
  await settle()
  await fire('pointerdown')
  await advance(300)
  assert.equal(counts.opened, 2)
  assert.equal(counts.aborted, 2)
  assert.deepEqual(sent, [])
})

test('a site without the database is not opened, and has no timer', async () => {
  const { sent, counts, timers, settle, advance, fire } = page()
  await settle()
  assert.equal(timers.length, 0)

  await fire('keydown')
  await advance(60_000)
  assert.equal(counts.opened, 0)
  assert.equal(timers.length, 0)
  assert.deepEqual(sent, [])
})

test('a database without the object store, or without a session, gives nothing', async () => {
  const empty = page({ other: new Map() })
  await empty.settle()
  await empty.advance(10_000)
  assert.equal(empty.counts.closed, empty.counts.opened)
  assert.equal(empty.timers.length, 0)

  // The site is a wallet only. It has no session as a dapp.
  const store = new Map<unknown, unknown>([
    [HISTORY, [{ ...record(14, 'personal_sign', []), topic: 'wallet' }]],
    [SESSIONS, [sessions[1]]],
  ])
  const wallet = page({ keyvaluestorage: store })
  await wallet.settle()
  await wallet.advance(20_000)
  assert.deepEqual(wallet.sent, [])
})

test('with a session, a hidden tab still looks: a second request while the user is in the wallet', async () => {
  const { stores, store } = database()
  const { sent, state, settle, advance, fire } = page(stores)
  await settle()

  // The approval, after a click. Then the user goes to the wallet.
  await fire('pointerdown')
  store.set(HISTORY, [record(30, 'eth_sendTransaction', [{ to: '0xtoken' }])])
  await advance(300)
  state.visibility = 'hidden'
  await fire('visibilitychange')
  // Minutes later the dapp sends the swap, with no click. The wallet
  // answers both before the user comes back.
  await advance(180_000)
  store.set(HISTORY, [record(31, 'eth_sendTransaction', [{ to: '0xrouter' }])])
  await advance(5_000)
  store.set(HISTORY, [])
  await advance(5_000)
  assert.deepEqual(
    sent.filter((message) => message.onay === 'request').map((message) => message.id),
    ['wc30', 'wc31'],
  )
})

test('without a session, a hidden tab does not look, and looks soon after it shows', async () => {
  const { stores, store } = database()
  store.set(SESSIONS, [])
  const { sent, state, timers, settle, advance, fire } = page(stores)
  await settle()

  state.visibility = 'hidden'
  await advance(5_000)
  assert.equal(timers.length, 0)

  store.set(SESSIONS, structuredClone(sessions))
  store.set(HISTORY, [record(15, 'personal_sign', ['0x00', '0xabc'])])
  state.visibility = 'visible'
  await fire('visibilitychange')
  await advance(300)
  assert.equal(sent.length, 1)
})

test('after an action the script looks each second: for a minute with a session', async () => {
  const { stores } = database()
  const { counts, settle, advance, fire } = page(stores)
  await settle()
  assert.equal(counts.opened, 1)

  await fire('pointerdown')
  await advance(300)
  assert.equal(counts.opened, 2)
  // More actions in this time do not add looks.
  await fire('keydown')
  await fire('keydown')
  await advance(3_000)
  assert.equal(counts.opened, 5)
  // The two keys were at 300 ms. The fast time ends 60 seconds later.
  await advance(57_000)
  assert.equal(counts.opened, 62)
  await advance(10_000)
  assert.equal(counts.opened, 64)
})

test('after an action the script looks each second: for 5 seconds without a session', async () => {
  const { stores, store } = database()
  store.set(SESSIONS, [])
  const { counts, settle, advance, fire } = page(stores)
  await settle()

  await fire('pointerdown')
  await advance(5_300)
  assert.equal(counts.opened, 7)
  await advance(10_000)
  assert.equal(counts.opened, 9)
})

test('a frame where each read fails stops its timer, until the next action', async () => {
  const { stores } = database()
  const { counts, state, timers, settle, advance, fire } = page(stores)
  state.failReads = true
  await settle()
  await advance(600_000)
  assert.equal(counts.opened, 3)
  assert.equal(timers.length, 0)

  await fire('pointerdown')
  await advance(300)
  assert.equal(counts.opened, 4)
})

test('a read that fails is tried again by the timer, and the first good read reports nothing old', async () => {
  const { stores, store } = database([record(16, 'personal_sign', ['0x00', '0xabc'])])
  const { sent, state, settle, advance, counts } = page(stores)
  state.failReads = true
  await settle()
  assert.equal(counts.closed, counts.opened)

  state.failReads = false
  await advance(5_000)
  assert.deepEqual(sent, [])

  store.set(HISTORY, [record(16, 'personal_sign', ['0x00', '0xabc']), record(17, 'personal_sign', ['0x01', '0xabc'])])
  await advance(5_000)
  assert.deepEqual(ids(sent), ['wc17'])
})

test('a look does not start while another look reads', async () => {
  const { stores } = database()
  const { counts, state, settle, advance, fire } = page(stores)
  await settle()
  assert.equal(counts.looks, 1)

  let release = () => {}
  state.hold = new Promise((resolve) => (release = resolve))
  await advance(5_000)
  assert.equal(counts.looks, 2)
  await fire('pointerdown')
  await advance(300)
  assert.equal(counts.looks, 2)

  release()
  await settle()
  await advance(1_000)
  assert.equal(counts.looks, 3)
})

test('after a reload of the extension the script stops, also with nothing to report', async () => {
  const { stores } = database()
  const { counts, state, timers, settle, advance, fire } = page(stores)
  await settle()
  assert.equal(timers.length, 1)

  state.deaf = true
  await advance(5_000)
  await fire('pointerdown')
  await advance(60_000)
  assert.equal(counts.looks, 1)
  assert.equal(timers.length, 0)
})

test('the status page gets an answer only from a site with a session as a dapp', async () => {
  const { stores, store } = database()
  const dapp = page(stores)
  await dapp.settle()
  assert.deepEqual(dapp.asked({ onay: 'walletconnect?' }), [{ origin: 'https://dapp.example' }])
  assert.deepEqual(dapp.asked({ onay: 'other' }), [])
  assert.deepEqual(dapp.asked(null), [])

  // The session ends.
  store.set(SESSIONS, [])
  await dapp.advance(5_000)
  assert.deepEqual(dapp.asked({ onay: 'walletconnect?' }), [])

  const wallet = page({ keyvaluestorage: new Map<unknown, unknown>([[SESSIONS, [sessions[1]]]]) })
  await wallet.settle()
  assert.deepEqual(wallet.asked({ onay: 'walletconnect?' }), [])

  const none = page()
  await none.settle()
  assert.deepEqual(none.asked({ onay: 'walletconnect?' }), [])
})
