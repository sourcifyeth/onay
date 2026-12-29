// Every message the extension sends or receives. Types only: this file
// compiles to nothing.

// ---- Page script to content script to service worker ----

// From inpage.ts, by window.postMessage, and from walletconnect.ts. The
// page can forge these, so the service worker checks each field. `id` is a
// counter per page; a `settled` message names the `request` it belongs to.
// `chainId` is the wallet's answer to eth_chainId, for eth_sendTransaction
// only. With `site`, the message is from walletconnect.ts: `id` is the ID
// of a WalletConnect request, `chainId` is the chain that it names, and
// each document of the site reports the same request with the same ID.
export type PageMessage =
  | { onay: 'request'; id: string; method: string; params: unknown; chainId: string | null; site?: true }
  | { onay: 'settled'; id: string; outcome: Outcome; site?: true }

// From walletconnect.ts. `closed`: the request is gone from the storage
// of the client, and the outcome is not known.
export type SiteMessage = PageMessage | { onay: 'closed'; id: string; site: true }

// How the wallet answered the page.
export type Outcome = 'fulfilled' | 'rejected'

// ---- Service worker to app, through the relay ----
// Mirrors `ClientFrame`, `ServerFrame`, `ClientMessage`, and
// `ServerMessage` in app/src-tauri/src/link.rs.

// In the clear.
export type ClientFrame =
  | { type: 'hello'; version: number; publicKey: string; salt: string }
  | { type: 'sealed'; data: string }

// In the clear. The relay sends the error form when the app is not running.
export type ServerFrame =
  | { type: 'hello'; version: number; publicKey: string; salt: string; paired: boolean }
  | { type: 'sealed'; data: string }
  | { type: 'error'; message: string }

// Inside a sealed frame. `id` is the page counter with the browser's ID of
// the document in front, so requests of different tabs never collide.
// `chainId` is set only for eth_sendTransaction. The page reports it, so
// it is not verified.
export type ClientMessage =
  | { type: 'request'; id: string; origin: string; method: string; params: unknown; chainId: number | null }
  // `closed`: the request is gone and the answer is not known. An app
  // that takes version 2 of the messages knows it.
  | { type: 'settled'; id: string; outcome: Outcome | 'closed' }
  // The user pressed "Open Onay": the app brings its window to the front.
  | { type: 'focus' }

// Inside a sealed frame.
export type ServerMessage = { type: 'paired' } | { type: 'pairing-rejected' }

// ---- Status page (popup.ts) to walletconnect.ts ----

// By chrome.tabs.sendMessage, to each frame of the tab in front. Only a
// frame whose site has a WalletConnect session as a dapp answers.
export type SessionQuery = { onay: 'walletconnect?' }
export type SessionAnswer = { origin: string }

// ---- Service worker to status page (popup.ts) ----

export type LinkStatus =
  | { state: 'idle' }
  | { state: 'connecting' }
  | { state: 'pairing'; code: string }
  | { state: 'ready' }
  | { state: 'unavailable'; reason: 'not-installed' | 'not-running' | 'refused'; message: string }

// `waiting` is the number of signing requests that the app did not get yet.
// `pending` are the requests the wallet did not answer yet: how many, and the
// newest one.
export type StatusUpdate = {
  status: LinkStatus
  waiting: number
  pending: { count: number; latest: { origin: string; method: string } | null }
}

export type StatusAction = { type: 'retry' } | { type: 'focus' }
