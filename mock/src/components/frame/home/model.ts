// What the home page says, apart from how it looks: is Onay ready, the state of what it depends
// on, the open steps of the setup, and the signing requests that have a tab.
import { caseOf } from '../../../data/cases'
import type { Site } from '../../../data/cases/types'
import { CHAINS, HELIOS, hostFor } from '../chains'
import { alarmedBy, type Active, type AppState, type RequestTab, type SettingsSection, type SetupStep } from '../state'

export type Tone = 'good' | 'wait' | 'warn' | 'bad'

export interface HomeProps {
  app: AppState
  tabs: RequestTab[]
  onApp: (next: AppState) => void
  onSelect: (next: Active) => void
  /** opens the review of an example request, as a pasted request */
  onExample: (caseId: string) => void
}

/** one thing that Onay depends on */
export interface Status {
  id: 'extension' | 'chain' | 'app'
  label: string
  tone: Tone
  state: string
}

/** a problem that the user can solve, with the way to solve it */
export interface Issue {
  id: 'extension' | 'rpc' | 'update'
  tone: Tone
  text: string
  action: string
  /** absent for a link that leaves the app */
  run?: () => void
  /** starts the Helios client of the chain again */
  retry?: () => void
}

/** a step of the setup that is still open */
export interface StepItem {
  id: SetupStep
  title: string
  text: string
  action: string
  optional: boolean
  run: () => void
  dismiss: () => void
}

export interface RequestItem {
  id: string
  site: Site
  pasted: boolean
  /** the host of the site, or "You" */
  who: string
  what: string
  /** the state in one or two words */
  state: 'signed' | 'rejected' | 'checking' | 'checked' | 'at the wallet'
  running: boolean
  alarmed: boolean
  /** the wallet answered */
  over: boolean
  time: string
  open: () => void
}

export interface Home {
  head: { tone: Tone; title: string; text: string }
  status: Status[]
  /** the names of the chains that Helios proves */
  proven: string[]
  /** the count of the chains with no proof */
  unproven: number
  /** the extension shows a code and waits for the answer of the user */
  pairing: boolean
  issues: Issue[]
  steps: StepItem[]
  /** the newest request first */
  requests: RequestItem[]
  pair: (approve: boolean) => void
  go: (section: SettingsSection) => void
  paste: () => void
  /** the example requests: one click opens the review of one */
  examples: { label: string; run: () => void }[]
}

function headOf(app: AppState): Home['head'] {
  if (app.extension === 'pairing') {
    return {
      tone: 'wait',
      title: 'A browser extension wants to pair',
      text: 'Compare the code with the code in the extension.',
    }
  }
  if (app.extension === 'none') {
    return {
      tone: 'bad',
      title: 'No browser is connected',
      text: 'Onay sees no request of a site. You can still paste one.',
    }
  }
  if (app.chain === 'limited') {
    return { tone: 'bad', title: 'Onay cannot read Ethereum Mainnet', text: 'The RPC refuses requests.' }
  }
  if (app.chain === 'failed') {
    return { tone: 'bad', title: 'Onay cannot read Ethereum Mainnet', text: 'Helios did not start.' }
  }
  if (app.chain === 'syncing') {
    return { tone: 'wait', title: 'Onay is starting', text: 'Helios is syncing with the chain.' }
  }
  return { tone: 'good', title: 'Onay is ready', text: 'A request opens here in a new tab.' }
}

const STEPS: Record<SetupStep, Pick<StepItem, 'title' | 'text' | 'action' | 'optional'> & { at: SettingsSection }> = {
  rpc: {
    title: 'Connect an RPC provider',
    text: 'The free endpoints can refuse a review, and most chains have none.',
    action: 'Connect a provider',
    optional: false,
    at: 'rpcs',
  },
  auditors: {
    title: 'Choose auditors for Clear Signing',
    text: 'Without one, each descriptor shows as a preview with a warning.',
    action: 'Choose auditors',
    optional: false,
    at: 'clear-signing',
  },
  explorers: {
    title: 'Add Etherscan and Blockscout keys',
    text: 'They say who deployed a contract. Etherscan answers only with a key.',
    action: 'Add the keys',
    optional: true,
    at: 'sources',
  },
}

/** the example requests of the app, each as the case of the mock that is nearest to it */
const EXAMPLES = [
  { label: 'swap ETH for USDC · ParaSwap', caseId: '1inch-swap' },
  { label: 'ERC-20 transfer · USDC', caseId: 'usdc-transfer' },
  { label: 'permit · EIP-712 signature', caseId: 'sign-permit' },
  { label: 'Aave · deposit ETH', caseId: 'aave-supply' },
  { label: 'Uniswap · Universal Router swap', caseId: 'universal-router' },
  { label: 'Sign-In with Ethereum · personal_sign', caseId: 'sign-message' },
]

export function homeOf({ app, tabs, onApp, onSelect, onExample }: HomeProps): Home {
  const go = (section: SettingsSection) => onSelect({ kind: 'settings', section })
  const own = app.providers.length > 0

  const status: Status[] = [
    {
      id: 'extension',
      label: 'Browser extension',
      ...(app.extension === 'connected'
        ? { tone: 'good', state: 'Connected · Chrome' }
        : app.extension === 'pairing'
          ? { tone: 'wait', state: 'Waits for you' }
          : { tone: 'bad', state: 'Not connected' }),
    },
    {
      id: 'chain',
      label: 'Chain data',
      ...(app.chain === 'limited' || app.chain === 'failed'
        ? { tone: 'bad', state: 'Not available on Mainnet' }
        : app.chain === 'syncing'
          ? { tone: 'wait', state: 'Helios is syncing' }
          : { tone: 'good', state: 'Helios proves 3 chains' }),
    },
    {
      id: 'app',
      label: 'App',
      ...(app.update
        ? { tone: 'warn', state: 'Onay 0.4.0 · 0.5.0 is out' }
        : { tone: 'good', state: 'Onay 0.4.0 · latest release' }),
    },
  ]

  const issues: Issue[] = []
  if (app.extension === 'none') {
    issues.push({
      id: 'extension',
      tone: 'bad',
      text: 'No browser extension is connected.',
      action: 'Get it from onay.sh ↗',
    })
  }
  if (app.chain === 'limited') {
    issues.push({
      id: 'rpc',
      tone: 'bad',
      text: `${hostFor(1, app)} refuses requests (rate limit).`,
      action: own ? 'Choose another RPC' : 'Connect an RPC provider',
      run: () => go('rpcs'),
    })
  }
  if (app.chain === 'failed') {
    issues.push({
      id: 'rpc',
      tone: 'bad',
      text: `Helios does not run on Ethereum Mainnet. ${hostFor(1, app)} gave no answer. Check your internet connection. Onay tries again by itself.`,
      retry: () => onApp({ ...app, chain: 'synced' }),
      action: 'Open the chains',
      run: () => go('chains'),
    })
  }
  if (app.update) {
    issues.push({ id: 'update', tone: 'warn', text: 'Onay 0.5.0 is out.', action: 'Get it from onay.sh ↗' })
  }

  const done: Record<SetupStep, boolean> = {
    rpc: own || app.customRpcs.length > 0,
    auditors: app.auditors,
    explorers: app.etherscanKey && app.blockscoutKey,
  }
  const steps: StepItem[] = (Object.keys(STEPS) as SetupStep[])
    .filter((id) => !done[id] && !app.dismissed.includes(id))
    .map((id) => ({
      id,
      ...STEPS[id],
      run: () => go(STEPS[id].at),
      dismiss: () => onApp({ ...app, dismissed: [...app.dismissed, id] }),
    }))

  const requests: RequestItem[] = tabs.toReversed().map((tab) => {
    const c = caseOf(tab.caseId)
    const running = !tab.checks.chain || !tab.checks.source
    const kind = c.signature ? 'message' : 'transaction'
    return {
      id: tab.id,
      site: c.site,
      pasted: tab.pasted,
      who: tab.pasted ? 'You' : c.site.host,
      what: `${tab.pasted ? 'pasted a' : 'asks you to sign a'} ${kind}`,
      state: tab.outcome ?? (running ? 'checking' : tab.pasted ? 'checked' : 'at the wallet'),
      running: running && !tab.outcome,
      alarmed: alarmedBy(c),
      over: tab.outcome !== null,
      time: tab.time,
      open: () => onSelect({ kind: 'request', id: tab.id }),
    }
  })

  return {
    head: headOf(app),
    status,
    proven: ['Ethereum Mainnet', 'Sepolia', 'Hoodi'],
    unproven: CHAINS.filter((chain) => !(chain.id in HELIOS)).length,
    pairing: app.extension === 'pairing',
    issues,
    steps,
    requests,
    pair: (approve) => onApp({ ...app, extension: approve ? 'connected' : 'none' }),
    go,
    paste: () => onSelect({ kind: 'paste' }),
    examples: EXAMPLES.map(({ label, caseId }) => ({ label, run: () => onExample(caseId) })),
  }
}
