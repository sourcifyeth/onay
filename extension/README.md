# The Onay extension

A Manifest V3 Chrome extension with no runtime dependencies. It watches the wallet providers on each page, reads the requests that the WalletConnect client of a site keeps in its storage, and sends a copy of every signing request to the Onay app. The wallet gets the request unchanged and at the same time. The extension never holds keys and never changes a request.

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
    client[WalletConnect client]
    storage[(IndexedDB of the site)]
  end
  content[content.ts]
  wc[walletconnect.ts]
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
  client -- keeps --> storage
  wc -. reads .- storage
  wc -- sendMessage --> background
  content -- sendMessage --> background
  background -- requests --> link
  link -. seal / open message .-> channel
  link -. keys .-> store
  popup <-- port --> background
  link -- native messaging --> app
```

| File                         | Runs in                          | Does                                                                                                                                                                                                                    |
| ---------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/inpage.ts`              | the page, before its own scripts | Replaces `request`, `sendAsync`, and `send` on each wallet provider it finds on `window.ethereum` or through EIP-6963. Reports signing requests and how the wallet answered. Passes everything else through untouched.  |
| `src/walletconnect.ts`       | isolated world of the page       | Reads the history of the WalletConnect client from the IndexedDB of the site, read only. Reports the signing requests that the site sent to a wallet through the WalletConnect relay. Replaces no function of the page. |
| `src/content.ts`             | isolated world of the page       | Passes the reports of `inpage.ts` to the service worker. A page script cannot call the extension, so this is the bridge.                                                                                                |
| `src/background.ts`          | service worker                   | Checks each report, adds the origin from the browser, and sends it to the app. Keeps requests that wait for the app. Opens the status window when the user must act.                                                    |
| `src/link.ts`                | service worker                   | The connection to the app: hello exchange, pairing, sealed messages, and the status of the link. No browser calls of its own, so the tests run it with fakes.                                                           |
| `src/channel.ts`             | service worker                   | The encrypted channel: X25519 key agreement, HKDF-SHA-256, AES-256-GCM with counter nonces. Same specification as `app/src-tauri/src/channel.rs`.                                                                       |
| `src/store.ts`               | service worker                   | IndexedDB: the extension's own key pair, which no script can export, and the public key of the paired app.                                                                                                              |
| `src/popup.ts`, `popup.html` | toolbar popup and status window  | Shows the state of the link, the pairing code, and a notice on a site that uses WalletConnect. Retries while the app is not there.                                                                                      |
| `src/sitenotice.ts`          | toolbar popup                    | Asks the tab in front if its site has a WalletConnect session as a dapp. No browser calls of its own.                                                                                                                   |
| `src/messages.ts`            | compile time only                | Every message type between the parts above and between extension and app.                                                                                                                                               |
| `manifest.json`              |                                  | Permissions, content scripts, the `key` that fixes the extension ID.                                                                                                                                                    |

`inpage.ts`, `walletconnect.ts`, and `content.ts` are plain scripts, not modules. The others are ES modules. The page can see and change everything in `inpage.ts`, and it controls the storage that `walletconnect.ts` reads, so nothing there is a security boundary.

## One request, step by step

1. The dapp calls `provider.request({ method: "eth_sendTransaction", ... })`.
2. `inpage.ts` asks the wallet for its chain with `eth_chainId`, then at once calls the wallet's original method with the same arguments. The wallet opens. When the chain answer comes, or after 2 seconds without one, `inpage.ts` posts a copy with the chain ID to the window. For the other signing methods it posts the copy first and does not ask for the chain.
3. `content.ts` forwards the copy to the service worker.
4. `background.ts` checks the method, the size, and the chain ID, sets the origin, and hands the request to `link.ts`. The page can forge the chain ID, so the app shows it as reported, not as verified.
5. `link.ts` seals it with the session key and sends it to the app through the relay. If the app is not there, the request waits and the status window asks the user to start the app.
6. When the wallet answers the dapp, `inpage.ts` reports the outcome the same way.

## A request through WalletConnect

A page that uses WalletConnect has no wallet provider that `inpage.ts` can wrap: its client seals each request and sends it to the wallet through a relay server. But the client keeps a record of each request that waits for its answer, unsealed, in the IndexedDB of the site. `walletconnect.ts` reads these records. It runs in the isolated world, so it replaces no function of the page and the page cannot see it. It opens the database read only and writes nothing.

1. The client (`@walletconnect/core` with `@walletconnect/keyvaluestorage`) uses the database `WALLET_CONNECT_V2_INDEXED_DB` with the object store `keyvaluestorage`. The key `wc@2:core:0.3:history` holds the records and the key `wc@2:client:0.3:session` holds the sessions. A site can put its own prefix into these keys, so the script matches `wc@2:core:…history` and `wc@2:client:…session`. It reads these keys only. The same store holds the keys of the sessions, and the script never reads them.
2. To open a database that is not there creates it. So the script first asks the browser for the list of the databases of the site, and opens this one only if it is in the list. It closes the database after each look, because an open database blocks an upgrade by the client.
3. A record is `{ id, topic, request: { method: "wc_sessionRequest", params: { request: { method, params }, chainId } } }`. The script takes the records of a session in which the site is not the wallet: the wallet is the `controller` of a session, so the site is the dapp when the `controller` is not its own public key. The page of a wallet, such as a Safe that sites connect to, keeps the requests that it receives in the same history, and these get no report.
4. IndexedDB has no change event, so the script looks on a schedule. It looks when the page starts. After an action of the user (a click or a key) it looks after 300 milliseconds and then each second, for 5 seconds, or for 60 seconds when the site has a session as a dapp: a second request, such as the swap after an approval, can follow when the first transaction is in a block. After that it looks every 5 seconds while the site has the database. Without a session as a dapp, this timer runs in a visible tab only, and the script looks 300 milliseconds after a hidden tab shows again. With such a session it runs in a hidden tab too, because a dapp can send a request while the user is in the wallet. A site without the database gets no timer. After 3 failed reads in a row the timer stops until the next action, because in some frames each read fails. After a reload of the extension the script stops, because it can report nothing until the page is reloaded.
5. The records of the first look are from before the page loaded and get no report. A record that is new in a later look, with a signing method, is reported with `chrome.runtime.sendMessage` in the same form that `inpage.ts` uses: the ID is `wc` and the ID of the WalletConnect request, the chain is the chain of the record, and `site` is true.
6. Each tab and each frame of a site reads the same database, so each reports the same request. `background.ts` counts a report with `site` once for the origin, not once for the document (`reportKey` in `inbox.ts`). It takes such a report only from a web origin and only with an ID of this form. The key is a part of the ID that the app gets, and the app has a limit for the ID, so a report from an origin of more than 100 characters is dropped.
7. When the wallet answers, the client writes the answer into the record and deletes the record at once. A look can read the answer only when the record stays, which happens when the page was reloaded while the request waited. Then the script reports the outcome. In the normal case the record is gone at the next look. The script then reports `closed`, because it cannot know the outcome: the wallet answered, or the request ended. `background.ts` takes the request off the list of requests that wait for the wallet, so the badge and the status window do not stay, and sends the outcome `closed` to the app. The app then says that the request is closed and that the wallet shows if it signed. The first of an outcome and a `closed` report counts.

8. The status page tells the user that Onay can miss a request on such a site. When it opens from the toolbar, `sitenotice.ts` asks each frame of the tab in front with `chrome.tabs.sendMessage`, and `walletconnect.ts` answers with the origin only in a frame whose site has a session as a dapp. The page then shows a notice: Onay reads the requests of this site from its storage, and if the wallet asks for a signature and the app shows no review, the user must not confirm, and can paste the transaction into the app. Nothing is kept in the service worker for this.

The limits: a request that a page signs with a hardware wallet over WebHID or WebUSB never passes here. For most requests through WalletConnect the app cannot say if the wallet signed, only that the request is closed. A request that a page sends without an action of the user reaches the app up to 5 seconds late, or later in a hidden tab, where the browser slows the timers. A site that had no database when the page started is looked at again only after an action of the user. A request that the wallet answers before the next look is missed. A site that gives its client another storage (the `storage` option of the client) is not covered, and Onay does not say so. All of this depends on internals of the WalletConnect client: the names of the database, the object store and the keys, and the form of a record. The page controls its storage, so a page can write a record there that it never sends, or send a request that it does not store. The same is true for a wallet provider in the page: the user compares the values in the wallet with the values in the app.

## The link to the app

1. On start, `link.ts` connects to the native messaging host `dev.sourcify.onay`. Chrome starts the relay, and the relay connects to the app.
2. Both sides send a hello in the clear: public key and a random salt. Both derive the session keys. The hello of the extension names the version of its messages, which is 2 since the outcome `closed`. The app answers with the same version. An app that knows version 1 only refuses the connection, and the status window then says to get the new app. An app of today takes an extension of version 1 too.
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
