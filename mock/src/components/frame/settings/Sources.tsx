// The Data sources section of the settings: the explorers and their keys, the token lists, and
// the other services. Each one gives a claim.
import { ThirdPartyIcon } from '../../Icons'
import { CHAINS } from '../chains'
import type { AppState } from '../state'
import { BUTTON, Card, INPUT, KeyField, LABEL, LINK, PageTitle, QUIET, Source, Text } from './parts'

export function Sources({ app, onApp }: { app: AppState; onApp: (next: AppState) => void }) {
  const pro = CHAINS.filter((chain) => chain.pro).length
  const etherscan = CHAINS.filter((chain) => chain.etherscan).length
  return (
    <>
      <PageTitle title="Data sources">Claims of others. The review names the source next to each value.</PageTitle>
      <Card title="Explorers">
        <Text>They say who deployed a contract and when.</Text>
        <div className="flex flex-col gap-4 border-t border-gray-100 pt-4">
          <div>
            <KeyField
              name="Etherscan API key"
              saved={app.etherscanKey}
              end="7QK2"
              onSave={() => onApp({ ...app, etherscanKey: true })}
              onRemove={() => onApp({ ...app, etherscanKey: false })}
            />
            <p className="pt-1.5 text-xs leading-relaxed text-gray-500">
              For the {etherscan} chains that Etherscan has. Free key: <span className={LINK}>etherscan.io/apis ↗</span>{' '}
              Powered by Etherscan.io APIs.
            </p>
          </div>
          <div>
            <KeyField
              name="Blockscout PRO API key"
              saved={app.blockscoutKey}
              end="c4e1"
              onSave={() => onApp({ ...app, blockscoutKey: true })}
              onRemove={() => onApp({ ...app, blockscoutKey: false })}
            />
            <p className="pt-1.5 text-xs leading-relaxed text-gray-500">
              Optional. One key for {pro} chains, faster than the instance of each chain. Free key:{' '}
              <span className={LINK}>dev.blockscout.com ↗</span>
            </p>
          </div>
        </div>
      </Card>

      <Card title="Token lists">
        <Text>The review marks a token that a list knows.</Text>
        <div className="flex items-baseline justify-between gap-4 border-y border-gray-100 py-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
              <ThirdPartyIcon className="h-3.5 w-3.5 shrink-0" title="A claim of Uniswap Labs, not checked here" />
              Uniswap Labs Default
            </p>
            <p className="pt-0.5 text-xs text-gray-500">
              version 13.45.0 · 1,412 tokens · fetched 3 hours ago ·{' '}
              <span className="font-mono">tokens.uniswap.org</span>
            </p>
          </div>
          <span className="flex shrink-0 gap-3">
            <button className={QUIET}>refresh</button>
            <button className={QUIET}>remove</button>
          </span>
        </div>
        <div className="flex items-end gap-3 pt-3">
          <label className="block min-w-0 flex-1">
            <span className={LABEL}>URL of a list</span>
            <input placeholder="https://…" spellCheck={false} className={`mt-1 ${INPUT}`} />
          </label>
          <button className={BUTTON} disabled>
            Add
          </button>
        </div>
      </Card>

      <Card title="Other services">
        <div className="divide-y divide-gray-100">
          <Source name="GoPlus">A closed service. It sees each address of the request.</Source>
          <Source name="Dollar values from DefiLlama">It sees the tokens that the transaction moves.</Source>
          <Source name="Error names from 4byte.sourcify.dev">
            It sees the 4-byte selector of an error that no verified ABI names.
          </Source>
        </div>
      </Card>
    </>
  )
}
