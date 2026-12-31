// Runs the app webview on the request of a mock case, with the chain as it was at the block of the
// case, and compares what the app shows with what the mock shows:
// `node run.mjs [--adopt] [--out dir] [case id ...]`.
// Both pages must run already: `vite` in `app/` (port 1420) and `vite --port 5199` in `mock/`. The
// Tauri side is a fake (fake-tauri.js), and `world.mjs` answers the chain questions from an archive
// RPC. The keys come from the environment: DRPC_API_KEY, ETHERSCAN_API_KEY. The browser is not a
// package of this repo: PLAYWRIGHT_DIR is a folder with `playwright-core` in its `node_modules`,
// and CHROME_BIN is a Chromium binary. CASES_DIR is another folder of cases, for a look at a request
// that the mock does not hold: only the output of the app has a meaning then.
// With `--adopt`, the values that only a run of the app gives go into `src/data/cases/app/<id>.json`
// (see adopt.mjs). Start the dev server of the app again before such a run: after a hot update, a
// module that the script imports in the page can be a second copy with empty stores.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { adoptFrom } from './adopt.mjs'
import { dumpPage } from './dump.mjs'
import { worldOf } from './world.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const { chromium } = createRequire((process.env.PLAYWRIGHT_DIR ?? process.env.HOME + '/.cache/onay-harness') + '/')(
  'playwright-core',
)
const CHROME =
  process.env.CHROME_BIN ??
  process.env.HOME +
    '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell'
const CASES = process.env.CASES_DIR ?? resolve(here, '../../src/data/cases/real')
const APP = process.env.APP_URL ?? 'http://localhost:1420/'
// the mock runs too: `vite --port 5199` in `mock/`
const MOCK = process.env.MOCK_URL ?? 'http://localhost:5199/swap.html'
const WEB = resolve(here, '.cache/web')
const OVERLAYS = resolve(here, '../../src/data/cases/app')
const CORS = { 'access-control-allow-origin': '*' }
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/**
 * One answer of the outside world, read in Node and kept on disk. The name of the file is a hash of
 * the address, because an address can hold an API key. An answer with a server error is not kept.
 */
async function web(url) {
  mkdirSync(WEB, { recursive: true })
  const file = resolve(WEB, createHash('sha256').update(url).digest('hex').slice(0, 32))
  if (existsSync(file)) {
    const status = Number(readFileSync(`${file}.status`, 'utf8'))
    return { status, body: readFileSync(file) }
  }
  let last = { status: 502, body: Buffer.from('') }
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(90000) })
      last = { status: answer.status, body: Buffer.from(await answer.arrayBuffer()) }
      const limited = last.status === 200 && /rate limit/i.test(last.body.subarray(0, 300).toString())
      if (!limited && (last.status === 200 || last.status === 404)) {
        writeFileSync(file, last.body)
        writeFileSync(`${file}.status`, String(last.status))
        return last
      }
    } catch {
      // the next attempt
    }
    await sleep(1200 * (attempt + 1))
  }
  return last
}

/**
 * The page asks the outside world through Node. The answers that depend on the time are those of
 * the time of the case: the prices, and the history of the account.
 */
async function pinWorld(context, c) {
  const seconds = Math.floor(Date.parse(c.source.time) / 1000)
  await context.route(
    (url) =>
      url.protocol === 'https:' &&
      !/\.(png|svg|ico|jpg|woff2?)$/.test(url.pathname) &&
      !/fonts\.g|icons\.llama/.test(url.host),
    async (route) => {
      const request = route.request()
      if (request.method() !== 'GET') return route.continue()
      let url = request.url()
      if (url.includes('coins.llama.fi/prices/current/')) {
        url = url.replace('/prices/current/', `/prices/historical/${seconds}/`)
      }
      if (/action=txlist/.test(url) && /endblock=/.test(url)) {
        url = url.replace(/endblock=\d+/, `endblock=${c.source.block - 1}`)
        if (process.env.SHOW_WINDOWS)
          console.log('   window', url.replace(/apikey=[^&]+/, 'apikey=…').replace(/^.*address=/, ''))
      }
      const answer = await web(url)
      await route.fulfill({ status: answer.status, headers: CORS, contentType: 'application/json', body: answer.body })
    },
  )
}

const args = process.argv.slice(2)
// --adopt: write the values of the app into the overlay file of each case, before the mock is read
const adoptAt = args.indexOf('--adopt')
const adopt = adoptAt >= 0
if (adopt) args.splice(adoptAt, 1)
const outAt = args.indexOf('--out')
const OUT = resolve(outAt >= 0 ? args.splice(outAt, 2)[1] : resolve(here, '.out'))
const all = readdirSync(CASES)
  .map((file) => JSON.parse(readFileSync(resolve(CASES, file), 'utf8')))
  .sort((a, b) => a.order - b.order)
const cases = args.length ? all.filter((c) => args.includes(c.id)) : all

/** the request of the case, as the extension sends it to the app */
function requestOf(c) {
  const base = {
    connection: 1,
    id: 'case',
    source: 'browser',
    origin: c.site.origin ?? `https://${c.site.host}`,
    receivedAt: 0,
    outcome: null,
    signed: false,
  }
  if (!c.signature) {
    const tx = { from: c.from.address, to: c.request.to, value: c.request.valueHex, data: c.request.calldata }
    return { ...base, method: 'eth_sendTransaction', params: [tx], chainId: c.network.chainId }
  }
  if (c.signature.form === 'typedData') {
    return { ...base, method: c.request.method, params: [c.from.address, c.request.calldata], chainId: null }
  }
  return { ...base, method: 'personal_sign', params: [c.request.calldata, c.from.address], chainId: null }
}

const browser = await chromium.launch({ executablePath: CHROME })
mkdirSync(OUT, { recursive: true })
const fake = readFileSync(resolve(here, 'fake-tauri.js'), 'utf8')

for (const c of cases) {
  const started = Date.now()
  const world = await worldOf(c)
  const request = { ...requestOf(c), receivedAt: world.time }
  const snapshot = {
    socket: '/tmp/onay.sock',
    relay: null,
    manifests: [],
    errors: [],
    connections: [{ id: 1, browser: 'harness', pairingCode: null }],
    requests: [request],
    rejected: [],
  }
  const context = await browser.newContext({ viewport: { width: 960, height: 720 }, deviceScaleFactor: 1.5 })
  await pinWorld(context, c)
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    // the address of a failed load; a long run of letters and digits can be a key
    const from = message
      .location()
      .url.replace(/[A-Za-z0-9_-]{16,}/g, '…')
      .slice(0, 160)
    problems.push(`console: ${message.text().slice(0, 1500)}${from ? ` · ${from}` : ''}`)
  })
  page.on('requestfailed', (failed) => {
    if (!failed.url().startsWith(APP))
      problems.push(`requestfailed: ${failed.url().slice(0, 120)} ${failed.failure()?.errorText}`)
  })
  await page.exposeFunction('__onayHarness', async (command, json) => {
    const input = JSON.parse(json)
    try {
      switch (command) {
        case 'link_state':
          return JSON.stringify({ result: snapshot })
        case 'chain_ready':
          return JSON.stringify({ result: { block: world.head, checkpoint: c.source.blockHash } })
        case 'chain_request':
          return JSON.stringify({ result: (await world.request(input.method, input.params)) ?? null })
        case 'start_chain':
        case 'stop_chain':
        case 'open_url':
        case 'dismiss_request':
          return JSON.stringify({ result: null })
        default:
          return JSON.stringify({ error: `the harness has no command ${command}` })
      }
    } catch (error) {
      return JSON.stringify({ error: String(error?.message ?? error) })
    }
  })
  const tokenList = (url) => ({ url, list: null, held: null, fetchedAt: null, error: null })
  const storage = {
    // the token lists of the user in the mock: the default list of the app, and one large list
    'onay.tokenLists': JSON.stringify([
      tokenList('https://tokens.uniswap.org'),
      tokenList('https://tokens.coingecko.com/ethereum/all.json'),
    ]),
    'onay.context': JSON.stringify({
      etherscanKey: process.env.ETHERSCAN_API_KEY ?? '',
      goPlus: true,
      prices: true,
      signatures: true,
    }),
  }
  await page.addInitScript(`window.__ONAY_CASE__ = ${JSON.stringify({ time: world.time, version: '0.0.0', storage })}`)
  await page.addInitScript(fake)
  await page.goto(APP)
  let settled = true
  // the page is at rest when no check runs: no spinner for a moment
  const atRest = () =>
    !document.querySelector('.animate-spin') && document.querySelector('[data-busy="false"]') !== null
  try {
    for (let calm = 0; calm < 3;) {
      // the slowest case compiles for about four minutes on a small server
      await page.waitForFunction(atRest, null, { timeout: Number(process.env.SETTLE_MS ?? 480000) })
      await page.waitForTimeout(700)
      calm = (await page.evaluate(atRest)) ? calm + 1 : 0
    }
  } catch {
    settled = false
  }
  await page.screenshot({ path: resolve(OUT, `${c.id}.app.png`), fullPage: true })
  const appText = await dumpPage(page, 'body').catch((error) => `dump failed: ${error.message}\n`)
  writeFileSync(resolve(OUT, `${c.id}.app.txt`), appText)
  if (adopt && settled) {
    try {
      const overlay = await adoptFrom(page, request, c)
      mkdirSync(OVERLAYS, { recursive: true })
      writeFileSync(resolve(OVERLAYS, `${c.id}.json`), JSON.stringify(overlay, null, 2) + '\n')
    } catch (error) {
      problems.push(`adopt: ${String(error.message ?? error).slice(0, 400)}`)
    }
  }
  world.save()

  const mock = await context.newPage()
  await mock.goto(`${MOCK}?case=${c.id}`)
  await mock.waitForSelector('main section')
  await mock.waitForTimeout(600)
  await mock
    .locator('[class~="@container"]')
    .first()
    .screenshot({ path: resolve(OUT, `${c.id}.mock.png`) })
  const mockText = await dumpPage(mock, '[class~="@container"]').catch((error) => `dump failed: ${error.message}\n`)
  writeFileSync(resolve(OUT, `${c.id}.mock.txt`), mockText)
  let diff = ''
  try {
    execFileSync('diff', ['-U', '0', resolve(OUT, `${c.id}.mock.txt`), resolve(OUT, `${c.id}.app.txt`)])
  } catch (error) {
    diff = String(error.stdout ?? '')
  }
  writeFileSync(resolve(OUT, `${c.id}.diff`), diff)
  const changed = diff.split('\n').filter((line) => /^[+-][^+-]/.test(line)).length
  console.log(
    `${c.id}: ${settled ? 'settled' : 'NOT settled'} in ${((Date.now() - started) / 1000).toFixed(1)} s · ${problems.length} problems · ${changed} lines differ`,
  )
  for (const problem of problems.slice(0, 8)) console.log(`   ${problem}`)
  await context.close()
}
await browser.close()
