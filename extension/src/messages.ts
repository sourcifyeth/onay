// Every message the extension sends or receives. Types only: this file
// compiles to nothing.

// ---- Page script to content script to service worker ----

// From inpage.ts and walletconnect.ts, by window.postMessage. The page can
// forge these, so the service worker checks each field. `id` is a counter
// per page and script; a `settled` message names the `request` it belongs
// to. `chainId` is the wallet's answer to eth_chainId, for
// eth_sendTransaction only, or the chain that a WalletConnect request
// names, for each method. `unreadable`
// says that the page sent a WalletConnect request that the script could
// not read.
export type PageMessage =
  | { onay: 'request'; id: string; method: string; params: unknown; chainId: string | null }
  | { onay: 'settled'; id: string; outcome: Outcome }
  | { onay: 'unreadable'; id: string }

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
  | { type: 'settled'; id: string; outcome: Outcome }
  // The user pressed "Open Onay": the app brings its window to the front.
  | { type: 'focus' }

// Inside a sealed frame.
export type ServerMessage = { type: 'paired' } | { type: 'pairing-rejected' }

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
// `unreadable` is the site that sent a WalletConnect request that the
// extension could not read, if one did a short time ago.
export type StatusUpdate = {
  status: LinkStatus
  waiting: number
  pending: { count: number; latest: { origin: string; method: string } | null }
  unreadable: { origin: string } | null
}

export type StatusAction = { type: 'retry' } | { type: 'focus' }
