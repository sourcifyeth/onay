// The Data sources section of the settings: the explorers and their keys,
// the token lists, and the other services. Each one gives a claim.

import { useState, useSyncExternalStore } from 'react'
import {
  acceptTokenListUpdate,
  addTokenList,
  DEFAULT_LIST_URL,
  isHttpsUrl,
  refreshTokenList,
  removeTokenList,
  SCHEMA_URL,
  summary,
  tokenListStore,
  versionText,
  type ListEntry,
} from '../clear-signing/tokenLists.ts'
import { PRICE_SOURCE } from '../context/prices.ts'
import {
  BLOCKSCOUT_KEYS_URL,
  contextSettingsStore,
  isBlockscoutKey,
  isEtherscanKey,
  saveContextSettings,
} from '../context/settings.ts'
import { ExternalLink } from '../ExternalLink.tsx'
import { SIGNATURE_SOURCE } from '../gates/errors.ts'
import { ThirdPartyIcon } from '../Icons.tsx'
import { CATALOG } from '../rpc/catalog.ts'
import { BUTTON, Card, INPUT, KeyField, LABEL, LINK, PageTitle, PROBLEM, QUIET, Source, Text } from './parts.tsx'
import { agoText } from './words.ts'

function TokenListRow({ entry }: { entry: ListEntry }) {
  const [now] = useState(() => Date.now())
  const { list, held } = entry
  const counts = list && summary(list)
  return (
    <div className="py-3">
      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
            <ThirdPartyIcon
              className="h-3.5 w-3.5 shrink-0"
              title="A claim of the publisher of the list, not checked here"
            />
            {list ? list.name : <span className="text-gray-500">{entry.error ? 'not fetched yet' : 'fetching…'}</span>}
          </p>
          <p className="pt-0.5 text-xs break-all text-gray-500">
            {list && `version ${versionText(list.version)} · `}
            {counts && `${counts.tokens.toLocaleString('en-US')} tokens on ${counts.chains} chains · `}
            {entry.fetchedAt !== null && `fetched ${agoText(entry.fetchedAt, now)} · `}
            <span className="font-mono">{entry.url}</span>
          </p>
          {entry.error && <p className="text-xs text-amber-700">last fetch failed · {entry.error}</p>}
        </div>
        <span className="flex shrink-0 gap-3">
          <button className={QUIET} onClick={() => void refreshTokenList(entry.url)}>
            refresh
          </button>
          <button className={QUIET} onClick={() => removeTokenList(entry.url)}>
            remove
          </button>
        </span>
      </div>
      {held && (
        <div className="mt-2 flex items-baseline justify-between gap-4 rounded-lg border-l-2 border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span>
            Version {versionText(held.version)} is available. It removes or changes tokens, or goes back in version, so
            it waits for you. The current copy stays in use until you accept it.
          </span>
          <button className={QUIET} onClick={() => acceptTokenListUpdate(entry.url)}>
            accept
          </button>
        </div>
      )}
    </div>
  )
}

function TokenLists() {
  const entries = useSyncExternalStore(tokenListStore.subscribe, tokenListStore.getSnapshot)
  const [draft, setDraft] = useState('')
  const url = draft.trim()
  const taken = entries.some((entry) => entry.url === url)
  const valid = isHttpsUrl(url) && !taken
  const add = () => {
    if (valid && addTokenList(draft)) setDraft('')
  }
  return (
    <Card title="Token lists">
      <Text>
        The review marks a token that a list knows, and a call to a listed token reads as a token transfer when no
        descriptor covers it. A list has the{' '}
        <ExternalLink href={SCHEMA_URL} className={LINK}>
          Uniswap Token Lists format ↗
        </ExternalLink>
      </Text>
      {entries.length === 0 ? (
        <p className="rounded-lg border-l-2 border-amber-400 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
          No token list. No call reads as a token transfer by a list.
        </p>
      ) : (
        <div className="divide-y divide-gray-100 border-y border-gray-100">
          {entries.map((entry) => (
            <TokenListRow key={entry.url} entry={entry} />
          ))}
        </div>
      )}
      <div className="flex items-end gap-3 pt-3">
        <label className="block min-w-0 flex-1">
          <span className={LABEL}>URL of a list</span>
          <input
            value={draft}
            placeholder="https://…"
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && add()}
            className={`mt-1 ${INPUT}`}
          />
        </label>
        <button className={BUTTON} disabled={!valid} onClick={add}>
          Add
        </button>
      </div>
      {taken && <p className={`pt-2 ${PROBLEM}`}>The settings have this list already.</p>}
      {url !== '' && !isHttpsUrl(url) && (
        <p className={`pt-2 ${PROBLEM}`}>A list URL starts with https://. ENS names and IPFS are not supported.</p>
      )}
      {!entries.some((entry) => entry.url === DEFAULT_LIST_URL) && (
        <p className="pt-2 text-xs text-gray-500">
          The Uniswap Labs Default list is removed.{' '}
          <button className={LINK} onClick={() => void addTokenList(DEFAULT_LIST_URL)}>
            Add it again
          </button>
        </p>
      )}
    </Card>
  )
}

export function Sources() {
  const settings = useSyncExternalStore(contextSettingsStore.subscribe, contextSettingsStore.getSnapshot)
  const pro = CATALOG.filter((chain) => chain.pro).length
  const etherscan = CATALOG.filter((chain) => chain.etherscan).length
  return (
    <>
      <PageTitle title="Data sources">Claims of others. The review names the source next to each value.</PageTitle>
      <Card title="Explorers">
        <Text>They say who deployed a contract and when. Each lookup tells the explorer which contract you check.</Text>
        <div className="flex flex-col gap-4 border-t border-gray-100 pt-4">
          <div>
            <KeyField
              id="etherscan-key"
              name="Etherscan API key"
              saved={settings.etherscanKey}
              check={(key) => (isEtherscanKey(key) ? null : 'An Etherscan key has only letters and digits.')}
              onSave={(etherscanKey) => saveContextSettings({ ...settings, etherscanKey })}
            />
            <p className="pt-1.5 text-xs leading-relaxed text-gray-500">
              For the {etherscan} chains that Etherscan has. Free key:{' '}
              <ExternalLink href="https://etherscan.io/apis" className={LINK}>
                etherscan.io/apis ↗
              </ExternalLink>{' '}
              Powered by Etherscan.io APIs.
            </p>
          </div>
          <div>
            <KeyField
              name="Blockscout PRO API key"
              saved={settings.blockscoutKey}
              check={(key) => (isBlockscoutKey(key) ? null : 'A Blockscout key has only letters, digits, "-" and "_".')}
              onSave={(blockscoutKey) => saveContextSettings({ ...settings, blockscoutKey })}
            />
            <p className="pt-1.5 text-xs leading-relaxed text-gray-500">
              Optional. One key for {pro} chains. Without it, Onay asks the Blockscout instance of each chain, with no
              key. Free key:{' '}
              <ExternalLink href={BLOCKSCOUT_KEYS_URL} className={LINK}>
                dev.blockscout.com ↗
              </ExternalLink>
            </p>
          </div>
        </div>
        <p className="pt-4 text-xs leading-relaxed text-gray-500">
          Keys stay on this machine, in the local storage of the app: a plain file that other programs of your user can
          read. A free key is fine there.
        </p>
      </Card>

      <TokenLists />

      <Card title="Other services">
        <div className="divide-y divide-gray-100">
          <Source
            id="goplus"
            name="GoPlus"
            on={settings.goPlus}
            onChange={(goPlus) => saveContextSettings({ ...settings, goPlus })}
          >
            A closed service with no key. It sees each address of the request.
          </Source>
          <Source
            name={`Dollar values from ${PRICE_SOURCE}`}
            claim={PRICE_SOURCE}
            on={settings.prices}
            onChange={(prices) => saveContextSettings({ ...settings, prices })}
          >
            It sees the native coin and the tokens that the transaction moves. Test networks get no prices.
          </Source>
          <Source
            name={`Error names from ${SIGNATURE_SOURCE}`}
            claim={SIGNATURE_SOURCE}
            on={settings.signatures}
            onChange={(signatures) => saveContextSettings({ ...settings, signatures })}
          >
            It sees the 4-byte selector of an error that no verified ABI names. Anyone can add a name there.
          </Source>
        </div>
      </Card>
    </>
  )
}
