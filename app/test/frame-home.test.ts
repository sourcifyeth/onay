// The home page: the headline, the states, the problems, the steps of the
// setup, and the row of a request.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  browserName,
  homeOf,
  parseDismissed,
  requestItem,
  type ChainState,
  type HomeInput,
  type RequestView,
} from '../src/frame/home.ts'

const chain = (id: number, name: string, health: ChainState['health'], helios = true): ChainState => ({
  id,
  name,
  helios,
  rpcHost: 'rpc.example.org',
  health,
})

const CHROME = '/opt/google/chrome/chrome'

const READY: HomeInput = {
  connections: [{ id: 1, browser: CHROME, code: null }],
  errors: [],
  chains: [
    chain(1, 'Ethereum Mainnet', { state: 'ready' }),
    chain(11155111, 'Sepolia', { state: 'ready' }),
    chain(560048, 'Hoodi', { state: 'ready' }),
  ],
  chainCount: 294,
  ownRpc: true,
  auditors: true,
  explorerKeys: true,
  dismissed: [],
  version: '0.4.0',
  release: 'latest',
  latest: '0.4.0',
}

test('all is well: ready, three good states, no problem and no step', () => {
  const home = homeOf(READY)
  assert.deepEqual(home.head, { tone: 'good', title: 'Onay is ready', text: 'A request opens here in a new tab.' })
  assert.deepEqual(
    home.status.map((status) => [status.id, status.tone, status.state]),
    [
      ['extension', 'good', 'Connected · Chrome'],
      ['chain', 'good', 'Helios proves 3 chains'],
      ['app', 'good', 'Onay 0.4.0 · latest release'],
    ],
  )
  assert.deepEqual(home.issues, [])
  assert.deepEqual(home.steps, [])
  assert.equal(home.pairing, null)
  assert.deepEqual(home.proven, ['Ethereum Mainnet', 'Sepolia', 'Hoodi'])
  assert.equal(home.unproven, 291)
})

test('a first start: no browser, and three steps in their order', () => {
  const home = homeOf({ ...READY, connections: [], ownRpc: false, auditors: false, explorerKeys: false })
  assert.equal(home.head.title, 'No browser is connected')
  assert.equal(home.head.tone, 'bad')
  assert.deepEqual(home.status[0], {
    id: 'extension',
    label: 'Browser extension',
    tone: 'bad',
    state: 'Not connected',
  })
  assert.deepEqual(home.issues, [
    {
      id: 'extension',
      tone: 'bad',
      text: 'No browser extension is connected.',
      action: 'Get it from onay.sh ↗',
      to: { href: 'https://onay.sh/' },
    },
  ])
  assert.deepEqual(
    home.steps.map((step) => [step.id, step.section, step.optional]),
    [
      ['rpc', 'rpcs', false],
      ['auditors', 'clear-signing', false],
      ['explorers', 'sources', true],
    ],
  )
  // A dismissed step is off the list. A done step also.
  const later = homeOf({ ...READY, ownRpc: false, auditors: false, explorerKeys: false, dismissed: ['rpc'] })
  assert.deepEqual(
    later.steps.map((step) => step.id),
    ['auditors', 'explorers'],
  )
})

test('a browser that waits to pair comes first, also next to a connected one', () => {
  const home = homeOf({
    ...READY,
    connections: [
      { id: 1, browser: CHROME, code: null },
      { id: 2, browser: 'Brave Browser (com.brave.Browser, team KL8N8XSYF4)', code: '482917' },
    ],
  })
  assert.equal(home.head.title, 'A browser extension wants to pair')
  assert.deepEqual(home.pairing, { id: 2, browser: 'Brave', code: '482917' })
  assert.equal(home.status[0].state, 'Connected · Chrome')
  const only = homeOf({ ...READY, connections: [{ id: 2, browser: CHROME, code: '482917' }] })
  assert.deepEqual([only.status[0].tone, only.status[0].state], ['wait', 'Waits for you'])
  assert.deepEqual(only.issues, [])
})

test('the chain data: syncing, a rate limit on Mainnet, and a problem on another chain', () => {
  const syncing = homeOf({ ...READY, chains: [chain(1, 'Ethereum Mainnet', { state: 'syncing' })] })
  assert.equal(syncing.head.title, 'Onay is starting')
  assert.deepEqual([syncing.status[1].tone, syncing.status[1].state], ['wait', 'Helios is syncing'])

  const limited = { state: 'limited', reason: 'HTTP 429' } as const
  const refused = homeOf({ ...READY, ownRpc: false, chains: [chain(1, 'Ethereum Mainnet', limited)] })
  assert.deepEqual(refused.head, {
    tone: 'bad',
    title: 'Onay cannot read Ethereum Mainnet',
    text: 'The RPC refuses requests.',
  })
  assert.deepEqual([refused.status[1].tone, refused.status[1].state], ['bad', 'Not available on Ethereum Mainnet'])
  assert.deepEqual(refused.issues, [
    {
      id: 'chain-1',
      tone: 'bad',
      text: 'rpc.example.org refuses requests for Ethereum Mainnet (rate limit).',
      action: 'Connect an RPC provider',
      to: { section: 'rpcs' },
    },
  ])
  assert.deepEqual(homeOf({ ...READY, chains: [chain(1, 'Ethereum Mainnet', limited)] }).issues[0].to, {
    section: 'chains',
  })

  // A problem on a test chain does not change the headline.
  const hoodi = homeOf({
    ...READY,
    chains: [
      chain(1, 'Ethereum Mainnet', { state: 'ready' }),
      chain(560048, 'Hoodi', { state: 'failed', reason: 'beacon.example.org gave no answer' }),
      chain(8453, 'Base', limited, false),
    ],
  })
  assert.equal(hoodi.head.title, 'Onay is ready')
  assert.deepEqual([hoodi.status[1].tone, hoodi.status[1].state], ['warn', 'Helios proves 1 of 2 chains'])
  assert.deepEqual(
    hoodi.issues.map((issue) => [issue.id, issue.tone, issue.text]),
    [
      [
        'chain-560048',
        'warn',
        'Helios does not run on Hoodi. beacon.example.org gave no answer. Onay tries again by itself.',
      ],
      ['chain-8453', 'warn', 'rpc.example.org refuses requests for Base (rate limit).'],
    ],
  )
  // The user can start the client of Hoodi again. A rate limit has no such button.
  assert.deepEqual(
    hoodi.issues.map((issue) => issue.retry),
    [560048, undefined],
  )
  // Helios failed on Hoodi, so the page does not name it as proven.
  assert.deepEqual(hoodi.proven, ['Ethereum Mainnet'])
})

test('the app: a newer release is a problem, and an error of the link shows as it is', () => {
  const newer = homeOf({ ...READY, release: 'newer', latest: '0.5.0', errors: ['The link did not start.'] })
  assert.deepEqual([newer.status[2].tone, newer.status[2].state], ['warn', 'Onay 0.4.0 · 0.5.0 is out'])
  assert.deepEqual(
    newer.issues.map((issue) => [issue.id, issue.text, issue.action]),
    [
      ['link-0', 'The link did not start.', null],
      ['update', 'Onay 0.5.0 is out.', 'Get it from onay.sh ↗'],
    ],
  )
  assert.equal(homeOf({ ...READY, release: null, latest: null }).status[2].state, 'Onay 0.4.0')
  assert.equal(homeOf({ ...READY, release: 'ahead' }).status[2].state, 'Onay 0.4.0')
  assert.deepEqual(homeOf({ ...READY, version: null }).status[2], {
    id: 'app',
    label: 'App',
    tone: 'wait',
    state: 'Onay',
  })
})

test('browserName: from the path of the program, or from its name with its bundle', () => {
  assert.equal(browserName('/opt/google/chrome/chrome'), 'Chrome')
  assert.equal(browserName('/usr/lib/chromium/chromium'), 'Chromium')
  assert.equal(browserName('Google Chrome (com.google.Chrome, team EQHXZ8M8AV)'), 'Chrome')
  assert.equal(browserName('C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'), 'Edge')
  assert.equal(browserName('/usr/bin/some-browser'), 'some-browser')
  assert.equal(browserName(''), 'a browser')
  assert.equal(browserName('harness'), 'harness')
})

test('parseDismissed: the known steps only', () => {
  assert.deepEqual(parseDismissed(['explorers', 'rpc', 'other', 5]), ['rpc', 'explorers'])
  assert.deepEqual(parseDismissed('rpc'), [])
})

test('requestItem: who asks, the name of the tab, and the state', () => {
  const view: RequestView = {
    host: 'app.uniswap.org',
    pasted: false,
    what: 'a transaction',
    outcome: null,
    running: true,
    alarmed: false,
  }
  assert.deepEqual(requestItem(view), {
    who: 'app.uniswap.org',
    what: 'asks you to sign a transaction',
    tab: 'app.uniswap.org',
    state: 'checking',
    sentence: 'Checks are running.',
    running: true,
    alarmed: false,
    over: false,
  })
  assert.equal(requestItem({ ...view, running: false }).state, 'at the wallet')
  const signed = requestItem({ ...view, outcome: 'fulfilled' })
  assert.deepEqual(
    [signed.state, signed.over, signed.running, signed.sentence],
    ['signed', true, false, 'The wallet signed.'],
  )
  assert.equal(requestItem({ ...view, outcome: 'rejected', running: false }).state, 'rejected')
  const closed = requestItem({ ...view, outcome: 'closed' })
  assert.deepEqual(
    [closed.state, closed.over, closed.running, closed.sentence],
    ['closed', true, false, 'This request is closed. Check in your wallet if it signed.'],
  )
  const pasted = requestItem({ ...view, host: null, pasted: true, what: 'a message', running: false })
  assert.deepEqual(
    [pasted.who, pasted.what, pasted.tab, pasted.state],
    ['You', 'pasted a message', 'Pasted request', 'checked'],
  )
  const hidden = requestItem({ ...view, host: null })
  assert.deepEqual([hidden.who, hidden.tab], ['A page with no address', 'No address'])
})
