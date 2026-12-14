// Asks the tab in front if its site has a WalletConnect session as a dapp.
// The status page shows a notice then: Onay reads the requests of such a
// site from the storage of the site, and it can miss one. The browser
// calls are parameters, so the tests run it as it is.

import type { SessionAnswer, SessionQuery } from './messages.ts'

// The part of chrome.tabs that the question needs.
export interface Tabs {
  query(filter: { active: true; currentWindow: true }): Promise<{ id?: number }[]>
  sendMessage(tab: number, message: SessionQuery): Promise<unknown>
}

const MAX_ORIGIN_CHARS = 100

// The origin of the site, or null. A tab without the content script, such
// as the status window itself, does not answer.
export async function walletConnectSite(tabs: Tabs): Promise<string | null> {
  try {
    const [tab] = await tabs.query({ active: true, currentWindow: true })
    if (tab?.id === undefined) return null
    const answer = (await tabs.sendMessage(tab.id, { onay: 'walletconnect?' })) as Partial<SessionAnswer> | null
    const origin = answer?.origin
    if (typeof origin !== 'string' || !/^https?:\/\/./.test(origin) || origin.length > MAX_ORIGIN_CHARS) return null
    return origin
  } catch {
    return null
  }
}
