# The Onay extension

A Manifest V3 Chrome extension with no runtime dependencies. It watches the wallet providers on each page, and the WalletConnect client of the page, and sends a copy of every signing request to the Onay app. The wallet gets the request unchanged and at the same time. The extension never holds keys and never changes a request.

## Build and test

```
pnpm build      # dist/: load it unpacked in Chrome
pnpm test       # build, type-check, and run the tests with node --test
pnpm package    # onay-extension.zip for the Chrome Web Store
```

The tests in `test/` run the channel against the shared vectors in `../testdata/`, the link against a fake app, and the built `dist/inpage.js` and `dist/walletconnect.js` inside a fake page.

## The parts

```mermaid
flowchart LR
  subgraph page [Web page]
    dapp[dapp code]
    wallet[wallet provider]
    inpage[inpage.ts]
    wc[walletconnect.ts]
    client[WalletConnect client]
  end
  content[content.ts]
  subgraph sw [Service worker]
    background[background.ts]
    link[link.ts]
    channel[channel.ts]
    store[(store.ts)]
  end
  popup[popup.ts]
  app[Onay app]

  dapp -- request --> wallet
  inpage -. watches .- wallet
  inpage -- postMessage --> content
  dapp -- request --> client
  wc -. watches .- client
  wc -- postMessage --> content
  content -- sendMessage --> background
  background -- requests --> link
  link -. seal / open message .-> channel
  link -. keys .-> store
  popup <-- port --> background
  link -- native messaging --> app
```

| File                         | Runs in                          | Does                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/inpage.ts`              | the page, before its own scripts | Replaces `request`, `sendAsync`, and `send` on each wallet provider it finds on `window.ethereum` or through EIP-6963. Reports signing requests and how the wallet answered. Passes everything else through untouched.                                                                                         |
| `src/walletconnect.ts`       | the page, before its own scripts | Watches the WalletConnect client of the page, only on a site that has the storage of one. Reports the signing requests that the page sends to a wallet through the WalletConnect relay, and how the wallet answered. Reports a request that it cannot read, so that the user knows that Onay did not check it. |
| `src/content.ts`             | isolated world of the page       | Passes the reports of `inpage.ts` and `walletconnect.ts` to the service worker. A page script cannot call the extension, so this is the bridge.                                                                                                                                                                |
| `src/background.ts`          | service worker                   | Checks each report, adds the origin from the browser, and sends it to the app. Keeps requests that wait for the app. Opens the status window when the user must act.                                                                                                                                           |
| `src/unreadable.ts`          | service worker                   | Keeps the newest report of a request that Onay could not read, for two minutes.                                                                                                                                                                                                                                |
| `src/link.ts`                | service worker                   | The connection to the app: hello exchange, pairing, sealed messages, and the status of the link. No browser calls of its own, so the tests run it with fakes.                                                                                                                                                  |
| `src/channel.ts`             | service worker                   | The encrypted channel: X25519 key agreement, HKDF-SHA-256, AES-256-GCM with counter nonces. Same specification as `app/src-tauri/src/channel.rs`.                                                                                                                                                              |
| `src/store.ts`               | service worker                   | IndexedDB: the extension's own key pair, which no script can export, and the public key of the paired app.                                                                                                                                                                                                     |
| `src/popup.ts`, `popup.html` | toolbar popup and status window  | Shows the state of the link, the pairing code, and the notice of a request that Onay could not read. Retries while the app is not there.                                                                                                                                                                       |
| `src/messages.ts`            | compile time only                | Every message type between the parts above and between extension and app.                                                                                                                                                                                                                                      |
| `manifest.json`              |                                  | Permissions, content scripts, the `key` that fixes the extension ID.                                                                                                                                                                                                                                           |

`inpage.ts`, `walletconnect.ts`, and `content.ts` are plain scripts, not modules. The others are ES modules. The page can see and change everything in `inpage.ts` and `walletconnect.ts`, so nothing there is a security boundary.

## One request, step by step

1. The dapp calls `provider.request({ method: "eth_sendTransaction", ... })`.
2. `inpage.ts` asks the wallet for its chain with `eth_chainId`, then at once calls the wallet's original method with the same arguments. The wallet opens. When the chain answer comes, or after 2 seconds without one, `inpage.ts` posts a copy with the chain ID to the window. For the other signing methods it posts the copy first and does not ask for the chain.
3. `content.ts` forwards the copy to the service worker.
4. `background.ts` checks the method, the size, and the chain ID, sets the origin, and hands the request to `link.ts`. The page can forge the chain ID, so the app shows it as reported, not as verified.
5. `link.ts` seals it with the session key and sends it to the app through the relay. If the app is not there, the request waits and the status window asks the user to start the app.
6. When the wallet answers the dapp, `inpage.ts` reports the outcome the same way.

## A request through WalletConnect

A page that uses WalletConnect has no wallet provider that `inpage.ts` can wrap: its client seals each request and sends it to the wallet through a relay server. `walletconnect.ts` reads the request before the client seals it.

1. `walletconnect.ts` looks for the storage of a WalletConnect client on the site: the IndexedDB database `WALLET_CONNECT_V2_INDEXED_DB`, or keys in localStorage that start with `wc@2:`. It looks when the page starts, and 1 and 5 seconds after an action of the user (a click or a key), because a client often starts with the click on a connect button. To read the storage changes nothing that the page can see.
2. When the storage is there, it replaces `JSON.stringify` and `JSON.parse` on the page. Both call the original first and return its result unchanged. A site without this storage keeps every function of the browser as it is. The script never touches the WebSocket.
3. The client turns each request into text with `JSON.stringify` before it seals it. `walletconnect.ts` keeps a copy of every `wc_sessionRequest` that it sees, parsed from that text, so the copy is what the client seals.
4. The client sends the sealed request to the relay in an `irn_publish` frame with the tag 1108, and it turns this frame into text with `JSON.stringify` too. So the script sees the frame there, with its tag in the clear. A client from version 2.19 also puts the ID of the request into the frame, as `correlationId`. `walletconnect.ts` then takes the kept request with this ID. For an older client it takes the oldest kept request that is at most 10 seconds old. If the method is a signing method, it posts the same copy to the window that `inpage.ts` posts, with the chain of the WalletConnect session.
5. If a frame with the tag 1108 leaves and no kept request belongs to it, the client built the request where `walletconnect.ts` cannot see it, for example with its own copy of `JSON.stringify`. It then posts an `unreadable` report. `background.ts` opens the status window, and the window tells the user that Onay did not check this request and to paste the transaction into the app.
6. The client sends a frame again if the relay does not confirm it. The second frame has the ID of the first, and `walletconnect.ts` counts it once.
7. The client reads the answer of the wallet with `JSON.parse`. `walletconnect.ts` matches it to the request by its ID and reports the outcome.

The page of a wallet, such as a Safe that sites connect to, also turns the requests that it receives into text. With the ID in the frame, they never match a frame and are dropped after 5 minutes.

The limits: a request that a page signs with a hardware wallet over WebHID or WebUSB never passes here. A client that runs in a worker gives no report and no notice. A client older than version 2.19 has no ID in its frames: two requests in the same instant can swap, a request that the page received can take the place of one that it sends, and a frame that leaves more than 10 seconds late gives the `unreadable` notice. A request that the wallet never answers gets no outcome. A page that sends a request before any action of the user, on its first visit, is not watched yet. A site that has the storage of a client gets the two `JSON` functions replaced also when the user signs with another wallet there, and a script of the page can see that they are replaced. All of this depends on internals of the WalletConnect client: the name of its storage, the tag, the `correlationId`, and the calls to `JSON`.

## The link to the app

1. On start, `link.ts` connects to the native messaging host `dev.sourcify.onay`. Chrome starts the relay, and the relay connects to the app.
2. Both sides send a hello in the clear: public key and a random salt. Both derive the session keys.
3. If the app does not know this extension, both sides show a six-digit pairing code. The user compares them and approves in the app. The extension then keeps the app's public key next to its own key pair in its IndexedDB, as key objects that no script can export. Removing the extension deletes both.
4. From then on every message is sealed. A lost, repeated, or reordered message ends the connection.

## Fonts

The fonts in `fonts/` are the unmodified IBM Plex files from [IBM's repository](https://github.com/IBM/plex) at commit `763c36ef9117`, under the SIL Open Font License 1.1 (`fonts/LICENSE.txt`). Their SHA-256 checksums:

```
33faf307fa6031fb4062276d7320a6d632de890cbb347576fd80cfa01077bc25  IBMPlexMono-Medium.woff2
ba204497f16b6d334cee9d1e963a831b73e3a56e1d6300a8489d18df7214b350  IBMPlexMono-Regular.woff2
5660f8a658f8bb50dbc005232f885eadffd2bc1c235c4f6fbb63469d1f9cde6d  IBMPlexSans-Medium.woff2
ba711a3085ff9f27440b6b9c4550cfc47c97bf36591d5da958b975bb3add8c1a  IBMPlexSans-Regular.woff2
f78048030eab62e860efa39a0df79e2e5581bf122eb95b9bc42c0b8a4988d205  IBMPlexSans-SemiBold.woff2
```
