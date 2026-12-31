// The cases of the mock: one file for each real transaction, in the order of the definitions.
// A case has two files. `real/<id>.json` comes from the generator (`tools/cases/make.mjs`).
// `app/<id>.json` holds the values of one run of the app on the same request
// (`tools/compare/run.mjs --adopt`): the result of its simulation, its logs, and the answers of
// the lists and the explorers. The values of the app replace the ones of the generator.
import type { RealCase, Site, Target } from './types'

/** a case as the generator writes it */
type Generated = Omit<RealCase, 'site' | 'others' | 'rpc' | 'coin' | 'eventWarnings' | 'known'> & {
  site: Omit<Site, 'blockLists'> & { blockList?: string }
  others: { name: string; address: string; verified: boolean }[]
}

/** the values of one run of the app */
interface FromApp {
  rpc: string | null
  coin?: RealCase['coin']
  logs: { chain: string[]; simulation: string[]; source?: string[] }
  site?: Site
  changes?: RealCase['changes']
  /** the amount of each allowance, in the order of the allowances of the case */
  allowanceAmounts?: string[]
  eventWarnings?: RealCase['eventWarnings']
  account?: RealCase['account']
  decoded?: RealCase['decoded']
  inner?: RealCase['inner']
  trustedLists?: string[]
  blockLists?: string[]
  contract?: Partial<Target>
  others?: RealCase['others']
  known?: RealCase['known']
  details: Partial<RealCase['details']>
}

/** the coin at the start of a label: "ETH holdings". A network with no known coin has a plain word. */
export const coinLabel = (coin: RealCase['coin']) => (coin.symbol === 'native coin' ? 'Coin' : coin.symbol)

const generated = import.meta.glob<Generated>('./real/*.json', { eager: true, import: 'default' })
const fromApp = import.meta.glob<FromApp>('./app/*.json', { eager: true, import: 'default' })

function merge(base: Generated, app: FromApp | undefined): RealCase {
  const template = base.clearSigning?.template
  const amounts = app?.allowanceAmounts
  return {
    ...base,
    rpc: app?.rpc ?? 'eth.blockrazor.xyz',
    coin: app?.coin ?? { name: 'Ether', symbol: 'ETH' },
    logs: app?.logs,
    site: app?.site ?? {
      ...base.site,
      blockLists: base.site.blockList ? [{ name: base.site.blockList, what: 'block list of sites' }] : [],
    },
    changes: app?.changes ?? base.changes,
    allowances:
      amounts?.length === base.allowances.length
        ? base.allowances.map((allowance, at) => ({ ...allowance, amount: amounts[at] }))
        : base.allowances,
    eventWarnings: app?.eventWarnings ?? [],
    account: app?.account,
    decoded: app?.decoded !== undefined ? app.decoded : base.decoded,
    inner: app?.inner,
    trustedLists: app?.trustedLists ?? [
      ...base.trustedLists,
      ...(base.clearSigning && !template ? ['Clear Signing registry'] : []),
      ...(template ? [`${template} token list`] : []),
    ],
    blockLists: app?.blockLists ?? base.blockLists,
    contract: base.contract && app?.contract ? { ...base.contract, ...app.contract } : base.contract,
    others:
      app?.others ??
      base.others.map(({ name, address, verified }) => ({
        name,
        address,
        state: verified ? 'verified' : 'unverified',
        by: [],
      })),
    known: app?.known ?? {},
    details: { ...base.details, ...app?.details },
  }
}

const idOf = (path: string) => path.replace(/^.*\//, '').replace(/\.json$/, '')
const overlays = new Map(Object.entries(fromApp).map(([path, value]) => [idOf(path), value]))

export const CASES: RealCase[] = Object.values(generated)
  .map((base) => merge(base, overlays.get(base.id)))
  .sort((a, b) => a.order - b.order)

/** the groups of the cases, in the order of their first case */
export const GROUPS: string[] = [...new Set(CASES.map((item) => item.group))]

export const caseOf = (id: string | null): RealCase => CASES.find((item) => item.id === id) ?? CASES[0]
