// What the home page says, apart from how it looks: is Onay ready, the
// state of what it depends on, the problems with the way to solve each,
// the open steps of the setup, and the row of each signing request. This
// module has no browser or Tauri calls, so the tests run it.

import type { SigningRequest } from '../messages.ts'
import type { Health } from '../rpc/health.ts'
import { DOWNLOAD_PAGE, type ReleaseStatus } from '../update.ts'
import type { SettingsSection } from './tabs.ts'

export type Tone = 'good' | 'wait' | 'warn' | 'bad'

export type SetupStep = 'rpc' | 'auditors' | 'explorers'

export const SETUP_STEPS: SetupStep[] = ['rpc', 'auditors', 'explorers']

// A chain whose state the home page shows.
export type ChainState = {
  id: number
  name: string
  // True: Helios proves the chain on this machine.
  helios: boolean
  // The host of the RPC that the app reads the chain from.
  rpcHost: string
  // Undefined: the app did not read the chain yet.
  health: Health | undefined
}

export type HomeInput = {
  // The browsers that talk to the app. `code`: the pairing code of a
  // browser that waits for the answer of the user.
  connections: { id: number; browser: string; code: string | null }[]
  // Why the link to the browser did not start, if it did not.
  errors: string[]
  // The Helios chains, and each other chain that has a state.
  chains: ChainState[]
  // The count of all chains that the app knows.
  chainCount: number
  // True: the user gave a key of a provider or an RPC of their own.
  ownRpc: boolean
  auditors: boolean
  // The user gave the key of Etherscan and the key of Blockscout.
  explorerKeys: boolean
  // The steps of the setup that the user closed without doing them.
  dismissed: SetupStep[]
  // The version of the app. Null until the app read it.
  version: string | null
  // What GitHub says about the version. Null until it answered.
  release: ReleaseStatus | null
  latest: string | null
}

// One thing that Onay depends on.
export type Status = { id: 'extension' | 'chain' | 'app'; label: string; tone: Tone; state: string }

// Where an action goes: a section of the settings, or a page in the browser.
export type Target = { section: SettingsSection } | { href: string }

// A problem that the user can solve, with the way to solve it.
export type Issue = {
  id: string
  tone: Tone
  text: string
  action: string | null
  to: Target | null
  // The chain whose Helios client the user can start again.
  retry?: number
}

// A step of the setup that is still open.
export type StepItem = {
  id: SetupStep
  title: string
  text: string
  action: string
  optional: boolean
  section: SettingsSection
}

export type Home = {
  head: { tone: Tone; title: string; text: string }
  status: Status[]
  // The names of the chains that Helios proves.
  proven: string[]
  // The count of the chains with no proof.
  unproven: number
  // The browser that shows a code and waits for the answer of the user.
  pairing: { id: number; browser: string; code: string } | null
  issues: Issue[]
  steps: StepItem[]
}

const BROWSERS: [RegExp, string][] = [
  [/brave/i, 'Brave'],
  [/edge/i, 'Edge'],
  [/vivaldi/i, 'Vivaldi'],
  [/opera/i, 'Opera'],
  [/^arc$/i, 'Arc'],
  [/chromium/i, 'Chromium'],
  [/chrome/i, 'Chrome'],
]

// The name of the browser, from what the app knows about the process on
// the other end: the path of its program, or its name with its bundle.
export function browserName(text: string): string {
  const name = text.includes(' (') ? text.slice(0, text.indexOf(' (')) : (text.split(/[\\/]/).at(-1) ?? '')
  const known = BROWSERS.find(([pattern]) => pattern.test(name))
  return known ? known[1] : name.trim().slice(0, 40) || 'a browser'
}

const MAINNET = 1

const broken = (chain: ChainState) => chain.health?.state === 'failed' || chain.health?.state === 'limited'

// The reason of a failure as a sentence. A host name keeps its form.
const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`)

function headOf(input: HomeInput, pairing: Home['pairing']): Home['head'] {
  if (pairing) {
    return {
      tone: 'wait',
      title: 'A browser extension wants to pair',
      text: 'Compare the code with the code in the extension.',
    }
  }
  if (input.connections.length === 0) {
    return {
      tone: 'bad',
      title: 'No browser is connected',
      text: 'Onay sees no request of a site. You can still paste one.',
    }
  }
  const mainnet = input.chains.find((chain) => chain.id === MAINNET)
  if (mainnet?.health?.state === 'limited') {
    return { tone: 'bad', title: `Onay cannot read ${mainnet.name}`, text: 'The RPC refuses requests.' }
  }
  if (mainnet?.health?.state === 'failed') {
    return { tone: 'bad', title: `Onay cannot read ${mainnet.name}`, text: 'Helios did not start.' }
  }
  if (mainnet?.health?.state === 'syncing') {
    return { tone: 'wait', title: 'Onay is starting', text: 'Helios is syncing with the chain.' }
  }
  return { tone: 'good', title: 'Onay is ready', text: 'A request opens here in a new tab.' }
}

function chainStatus(chains: ChainState[]): Pick<Status, 'tone' | 'state'> {
  const helios = chains.filter((chain) => chain.helios)
  const mainnet = chains.find((chain) => chain.id === MAINNET)
  if (mainnet && broken(mainnet)) return { tone: 'bad', state: `Not available on ${mainnet.name}` }
  if (helios.some((chain) => chain.health?.state === 'syncing')) return { tone: 'wait', state: 'Helios is syncing' }
  const ready = helios.filter((chain) => chain.health?.state === 'ready').length
  if (helios.length === 0) return { tone: 'warn', state: 'No chain with proof' }
  const noun = helios.length === 1 ? 'chain' : 'chains'
  if (ready === helios.length) return { tone: 'good', state: `Helios proves ${ready} ${noun}` }
  return { tone: 'warn', state: `Helios proves ${ready} of ${helios.length} ${noun}` }
}

function appStatus({ version, release, latest }: HomeInput): Pick<Status, 'tone' | 'state'> {
  if (version === null) return { tone: 'wait', state: 'Onay' }
  if (release === 'newer' && latest) return { tone: 'warn', state: `Onay ${version} · ${latest} is out` }
  if (release === 'latest') return { tone: 'good', state: `Onay ${version} · latest release` }
  return { tone: 'good', state: `Onay ${version}` }
}

const STEPS: Record<SetupStep, Omit<StepItem, 'id'>> = {
  rpc: {
    title: 'Connect an RPC provider',
    text: 'The free endpoints can refuse a review, and most chains have none.',
    action: 'Connect a provider',
    optional: false,
    section: 'rpcs',
  },
  auditors: {
    title: 'Choose auditors for Clear Signing',
    text: 'Without one, each descriptor shows as a preview with a warning.',
    action: 'Choose auditors',
    optional: false,
    section: 'clear-signing',
  },
  explorers: {
    title: 'Add Etherscan and Blockscout keys',
    text: 'They say who deployed a contract. Etherscan answers only with a key.',
    action: 'Add the keys',
    optional: true,
    section: 'sources',
  },
}

export function parseDismissed(value: unknown): SetupStep[] {
  return Array.isArray(value) ? SETUP_STEPS.filter((step) => value.includes(step)) : []
}

export function homeOf(input: HomeInput): Home {
  const waiting = input.connections.find((connection) => connection.code !== null)
  const pairing = waiting ? { id: waiting.id, browser: browserName(waiting.browser), code: waiting.code ?? '' } : null
  const connected = input.connections.find((connection) => connection.code === null)

  const status: Status[] = [
    {
      id: 'extension',
      label: 'Browser extension',
      ...(connected
        ? { tone: 'good', state: `Connected · ${browserName(connected.browser)}` }
        : pairing
          ? { tone: 'wait', state: 'Waits for you' }
          : { tone: 'bad', state: 'Not connected' }),
    },
    { id: 'chain', label: 'Chain data', ...chainStatus(input.chains) },
    { id: 'app', label: 'App', ...appStatus(input) },
  ]

  const issues: Issue[] = input.errors.map((error, at) => ({
    id: `link-${at}`,
    tone: 'bad',
    text: error,
    action: null,
    to: null,
  }))
  if (input.connections.length === 0) {
    issues.push({
      id: 'extension',
      tone: 'bad',
      text: 'No browser extension is connected.',
      action: 'Get it from onay.sh ↗',
      to: { href: DOWNLOAD_PAGE },
    })
  }
  for (const chain of input.chains) {
    const tone: Tone = chain.id === MAINNET ? 'bad' : 'warn'
    if (chain.health?.state === 'limited') {
      issues.push({
        id: `chain-${chain.id}`,
        tone,
        text: `${chain.rpcHost} refuses requests for ${chain.name} (rate limit).`,
        action: input.ownRpc ? 'Choose another RPC' : 'Connect an RPC provider',
        to: { section: input.ownRpc ? 'chains' : 'rpcs' },
      })
    } else if (chain.health?.state === 'failed') {
      issues.push({
        id: `chain-${chain.id}`,
        tone,
        text: `Helios does not run on ${chain.name}. ${sentence(chain.health.reason)} Onay tries again by itself.`,
        action: 'Open the chains',
        to: { section: 'chains' },
        retry: chain.id,
      })
    }
  }
  if (input.release === 'newer' && input.latest) {
    issues.push({
      id: 'update',
      tone: 'warn',
      text: `Onay ${input.latest} is out.`,
      action: 'Get it from onay.sh ↗',
      to: { href: DOWNLOAD_PAGE },
    })
  }

  const done: Record<SetupStep, boolean> = {
    rpc: input.ownRpc,
    auditors: input.auditors,
    explorers: input.explorerKeys,
  }
  const steps = SETUP_STEPS.filter((id) => !done[id] && !input.dismissed.includes(id)).map((id) => ({
    id,
    ...STEPS[id],
  }))

  const proven = input.chains.filter((chain) => chain.helios && chain.health?.state !== 'failed')
  return {
    head: headOf(input, pairing),
    status,
    proven: proven.map((chain) => chain.name),
    unproven: Math.max(0, input.chainCount - proven.length),
    pairing,
    issues,
    steps,
  }
}

// What the frame knows about one request.
export type RequestView = {
  // The host of the site that asks. Null: the request has no site.
  host: string | null
  pasted: boolean
  // What the request asks to sign, such as "a transaction".
  what: string
  outcome: SigningRequest['outcome']
  // True while the checks of the request run.
  running: boolean
  // True: a block list reports the site, a contract or a spender.
  alarmed: boolean
}

export type RequestState = 'signed' | 'rejected' | 'closed' | 'checking' | 'checked' | 'at the wallet'

// The row of a request on the home page, and its tab.
export type RequestItem = {
  // The host of the site, or "You".
  who: string
  what: string
  // The name of the tab.
  tab: string
  state: RequestState
  // The state as a sentence, for the hover of the tab.
  sentence: string
  running: boolean
  alarmed: boolean
  // True: the wallet answered, or the request is closed.
  over: boolean
}

export function requestItem(view: RequestView): RequestItem {
  const over = view.outcome !== null
  const state: RequestState =
    view.outcome === 'fulfilled'
      ? 'signed'
      : view.outcome === 'rejected'
        ? 'rejected'
        : view.outcome === 'closed'
          ? 'closed'
          : view.running
            ? 'checking'
            : view.pasted
              ? 'checked'
              : 'at the wallet'
  const sentence = {
    signed: 'The wallet signed.',
    rejected: 'The wallet did not sign.',
    // Onay cannot see the answer to a request through WalletConnect.
    closed: 'This request is closed. Check in your wallet if it signed.',
    checking: 'Checks are running.',
    checked: 'The checks ended.',
    'at the wallet': 'The wallet has the same request now.',
  }[state]
  return {
    who: view.pasted ? 'You' : (view.host ?? 'A page with no address'),
    what: `${view.pasted ? 'pasted' : 'asks you to sign'} ${view.what}`,
    tab: view.pasted ? 'Pasted request' : (view.host ?? 'No address'),
    state,
    sentence,
    running: view.running && !over,
    alarmed: view.alarmed,
    over,
  }
}
