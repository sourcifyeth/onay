// A fetch that the Rust side runs, for a site that sends no CORS header:
// the webview cannot read the answers of such a site. `web_get` in
// src-tauri/src/web.rs allows the same sites. This module takes the
// Tauri call as a parameter, so the tests run it as it is.

import type { Fetch } from '../gates/gate.ts'
import type { WebAnswer, WebGetArgs } from '../messages.ts'

export type WebGet = (args: WebGetArgs) => Promise<WebAnswer>

// The sites that the Rust side asks. ALLOWED in src-tauri/src/web.rs
// holds the same list.
export const NATIVE_SITES = ['https://api.blockscout.com/']

// A response with these statuses has no body.
const NO_BODY = [204, 205, 304]

// The request is a GET with no header of the caller. The signal of the
// caller ends the wait, not the request of the Rust side.
export function nativeFetch(webGet: WebGet): Fetch {
  return async (url, init) => {
    if (!NATIVE_SITES.some((site) => url.startsWith(site))) throw new Error('the app does not ask this site')
    const signal = init?.signal
    signal?.throwIfAborted()
    const answer = await new Promise<WebAnswer>((resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
      // A command of Tauri rejects with a text.
      webGet({ url }).then(resolve, (error: unknown) =>
        reject(error instanceof Error ? error : new Error(String(error))),
      )
    })
    const { status, body } = answer
    if (!Number.isInteger(status) || status < 200 || status > 599) throw new Error(`HTTP ${String(status)}`)
    return new Response(NO_BODY.includes(status) ? null : body, { status })
  }
}
