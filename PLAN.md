# Onay: local signing companion

A second, independent check on every transaction before you sign. Data may be downloaded from anywhere, but every security-relevant fact is verified locally, on your machine, or shown as missing.

This is a living document: it is edited in place, and superseded content is removed, not appended. The interactive version with the UX demo lives as an HTML artifact; this file is the plan of record in the repo.

## What it is

Ethereum is built around verification, but transaction signing still depends on blind trust: an RPC endpoint for chain state, an explorer for the ABI (Application Binary Interface), the dapp for what the action means. Independent verification is possible and cheap; the problem is usability. Onay turns it into a second check that runs on every signing request.

Onay is a local desktop app with a thin browser extension that sits between the dapp and the wallet. It is view only: it holds no keys and does not replace the wallet. Chain state is proof-verified through an embedded [Helios](https://github.com/a16z/helios) light client (or an RPC endpoint you choose to trust). Source code claims from Sourcify are never believed: sources are recompiled locally and compared byte-for-byte against the on-chain bytecode. What you are about to sign is rendered human-readable with the ERC-7730 clear-signing standard. After you confirm, the ERC-8213 digest lets you check that the wallet received exactly the bytes you reviewed.

## Where we start

A fully working prototype already exists (the `project-independence` repo, from when the project was called Independence): a Tauri desktop app that was vibecoded to explore the idea end to end. It is the reference implementation. It defines the target feature set (Helios light client, local Sourcify verification gate, proxy and diamond resolution, ERC-7730 Clear Signing, local EVM simulation, Ledger signing, post-mining verification, activity history, address book), but none of its code is trusted as-is: every feature re-enters the product through a from-zero rewrite in which each line is reviewed.

## How we rebuild

The rewrite proceeds in versions. Each version adds a small, reviewed set of features, taking inspiration from the target but never copying it blindly. The distribution model is app-first, following the password-manager pattern: you download the app, and the app guides you to install its thin browser-extension companion. Downloads live at [onay.sh](https://onay.sh), a static page that Cloudflare Pages rebuilds on each release. The app asks GitHub for its releases at start and once a day. When a newer release is out, the app shows a note that points to onay.sh. The app never downloads or installs a release itself. Heavy logic lives in the app; the extension stays tiny, near dependency-free, and rarely updated.

## Version 0 — the transaction verifier

A companion next to your wallet. When any dapp asks you to sign, the extension copies the request to the app, which verifies everything locally and shows you what you are really about to do. The wallet gets the same request at the same time.

```mermaid
flowchart LR
  subgraph browser [Browser]
    dapp["dapp<br/>eth_sendTransaction"]
    ext["extension<br/>copies the request"]
    wallet["wallet<br/>signs as usual"]
  end
  subgraph app [Onay app]
    helios["Helios<br/>verified chain state"]
    sim["local EVM<br/>call-tree trace"]
    sourcify["lib-sourcify<br/>recompile + compare"]
    cs["Clear Signing<br/>readable intent"]
    review["you review<br/>then decide in the wallet"]
  end
  dapp --> ext
  ext -- unchanged --> wallet
  ext -- copy --> helios
  helios --> sim --> sourcify --> cs --> review
```

The verifier is view only: it never signs and never holds a request back. The wallet receives the original request unchanged and at the same time, and you decide there after you looked at the app.

### Feature set

- **Interception.** A thin extension wraps the page's EIP-1193 provider (the standard wallet-injection interface) and copies `eth_sendTransaction` and signing requests to the app. The call to the wallet is not delayed and not changed. If the app is not running, the extension asks you to open it, then forwards.
- **Beyond the extension.** The app also accepts requests that never touched a browser: transaction data pasted by hand (a raw transaction, or a transaction or a JSON-RPC request as JSON; an EIP-712 payload goes in a JSON-RPC request, with the account that signs it).
- **Simulation and effects preview.** The transaction is executed locally (ethereumjs EVM) against verified chain state. The run gives the call tree, so the review shows every contract the transaction actually touches, not just the entry point. A call that makes a smart account run a transaction of its own, the `execTransaction` of a Safe, also gives the effects for that account, because the signer pays only the fee. It also gives the effects for the sender: what the sender sends and receives (ETH, ERC-20 tokens, NFTs) and what the transaction allows others to spend (allowances and approvals), with the network fee as its own row. A contract that the transaction creates has its own row with the new address. Each amount is the change of a balance as the token answers it on the state before and after the run, not the amount that an event claims; the state diff and the events only say which contracts to ask. If the events of a token add up to a change while the balance does not change, the card shows a warning. If more contracts could hold an asset than the limit lets the app ask, the card says that the list is incomplete. An advanced view shows the raw state diff (plain variables by name from the storage layout of the local compile, other slots raw), the events (decoded with the verified ABI), and the call tree. Dollar values come from DefiLlama, a claim of a third party with a switch in the settings. Signatures (Permit, Seaport orders, a transaction of a Safe) are not simulated in this version: the card says that the holder of a signature can use it on chain later.
- **Local verification gate.** The app fetches the sources of every contract in the call tree from Sourcify, recompiles them locally, and compares the results against the on-chain bytecode. Sourcify's claim is never trusted; we reproduce it. A contract that the request names must pass. A contract whose code runs as a named contract, the implementation of a proxy or a facet of a diamond, must pass too. A contract that only the call tree reaches may have no sources on Sourcify: that does not block the request, but the review flags it, because what that contract does cannot be checked.
- **Clear Signing.** The verified ABI (Application Binary Interface) plus ERC-7730 descriptors render the request as human-readable intent. A descriptor from the registry counts as reviewed only after an auditor the user trusts attested it (ERC-8176); the user picks the auditors, and none is trusted by default. A descriptor that none attested shows as a preview with a warning. A call to a token on one of the user's token lists (Uniswap Token Lists format, the Uniswap Labs Default list from the start) renders with the bundled ERC-20 template; the list is a claim of its publisher and shows as such. Without a descriptor, the calldata shows as the verified ABI decodes it, and that view opens first. For the `execTransaction` of a Safe, the step also renders the inner transaction as a call of its own with the Safe as the sender: with a descriptor or the token template of its target, under a warning that the description is for a transaction of the Safe and not of the account that signs. The ABI-Decoded view shows the outer call only. The step does not describe an inner transaction that is a delegatecall, because a descriptor describes a call to its contract, not its code run as the Safe; it shows a warning instead.
- **Address profile.** Next to the checks, the review shows what is known about each address the request names: for a contract, who deployed it and when, its transactions, its ETH (ether) and token holdings, and the deployer's own history with its nonce (the number of transactions it sent); for an account, its nonce, its first transaction and its holdings; for every address, also an account without code, the allow lists and block lists that know it (Safe deployments, Uniswap deployments, the PQ1 token list, the sanctions list of OFAC (Office of Foreign Assets Control), ScamSniffer, the ERC-7730 registry, the user's token lists, the lists that the user added, the address book of the user) and the flags of GoPlus, a closed security service that the user can turn off. The verification card shows what Etherscan and Blockscout claim about the source code. A value read from the chain through Helios with a proof gets the green local mark; every other value is a claim and shows the yellow third-party mark and the name of its source in a tooltip on the value, and in the log. A block-list hit shows a loud notice, and a young contract or one with few transactions a warning next to the value, but neither changes the result of the checks: the gates stay Helios and Sourcify.
- **Review next to the wallet.** The app shows its result while the wallet shows its own confirmation. You approve or reject in the wallet, as always.
- **Digest cross-check ([ERC-8213](https://github.com/ethereum/ERCs/pull/1639)).** The app shows what to compare with the confirmation screen of the wallet, field by field: network, recipient, value, calldata, and signer. The data is represented by its ERC-8213 digest, with the exact terminology the standard mandates: the Calldata Digest of each call (`keccak256(uint256(len(calldata)) || calldata)`, chain-independent by design), the EIP-712 Digest with its Domain Hash and Message Hash for typed-data signatures, and the ERC-191 Digest for personal_sign messages. For typed data, the app also shows the fields of the message that the signature covers, as a table with the type of each field and as JSON, because most wallets show no digest and show the message in one of these two forms. A wallet that shows an ERC-8213 digest (Keycard Shell, and Trezor Safe 5 and Safe 7 for the Calldata Digest) shows the same value before signing; comparing the two proves the wallet received exactly the bytes you reviewed, even if the dapp or browser was compromised in between. The digest covers only the data, so the other fields are compared too. This closes the last gap in the flow: the app verifies what you review, the comparison verifies what you sign.

### Chain support: every chain, two modes

The design is chain-generic from day one: any EVM chain can be added with a chain id and an RPC endpoint. Source verification is always local and trustless on every chain; only the way chain state is fetched differs.

- **Helios mode (automatic).** Where Helios supports the chain, state is verified by the light client. Today: Ethereum mainnet and testnets, and the OP Stack family (OP Mainnet, Base, Worldchain, Zora, Unichain). The app runs Helios on Ethereum Mainnet, Sepolia and Hoodi. Requires an execution RPC that answers `eth_getProof` for recent blocks, not only for its newest one, because Helios asks at its own head.
- **RPC mode (any other chain).** State comes straight from RPC endpoints, with no proof. If the chain has more than one RPC source, the app sends each read of a review to up to three of them, each on another host, and compares the answers (see the review page section). That is no proof, but a wrong answer of one RPC shows. Running your own node makes this fully secure. RPC mode shows a permanent notice: **only use RPC endpoints you fully trust.**

The app starts with the chains that Sourcify supports, because the source check needs Sourcify: `app/tools/chains/pull.mjs` reads the chain file of Sourcify and writes the list into the app, 294 chains today. The list is a claim of Sourcify. The user adds any other chain with an RPC endpoint. For each chain the app uses the first RPC that exists, in this order:

1. **A custom RPC.** A URL and optional headers, for an own node or another provider. It serves one chain, and the app asks the endpoint which one.
2. **A provider with a key of the user.** dRPC, Alchemy, Infura or QuickNode. One key gives an endpoint for each chain that the provider has. QuickNode has no such key: the user gives the base URL and the auth token of a multichain endpoint in two fields, as the QuickNode dashboard shows them, and the app builds the endpoint of each chain from the name in the base URL and the token. The settings show the saved endpoint as its Mainnet URL, with the name in the clear and the token hidden.
3. **A free endpoint with no key.** The app has one for 107 of the 294 chains. A free endpoint can refuse a review for its rate limit. dRPC, the provider with the most chains, has 184 of them.

The user can choose another RPC of a chain in the settings. The app tests a key or an endpoint before it saves it: the endpoint must answer, must serve the right chain, and must give proofs (`eth_getProof`) for a block some blocks behind its head. Helios sends no header, so a custom RPC with headers cannot serve a Helios chain. The app does not switch to the next RPC by itself after a refusal: the home page says that the chain is limited, and the user decides.

Per-chain trust details (which mechanism Helios uses, what RPC mode trusts) stay available in an info view for users who want them, without cluttering the main flow.

### Extension ↔ app transport: native messaging

The same architecture password managers converged on. The browser spawns a small relay binary (shipped and registered by the app) and talks to it over stdin/stdout via the Native Messaging API; the relay forwards to the running app over a Unix socket. No network socket is ever opened, so no other website, browser, or local process gets a surface to probe.

- **Browser-enforced allowlist.** The host manifest names exactly which extension IDs may connect, and the extension can only address this one host.
- **Encrypted pairing (KeePassXC model).** Extension and app each hold a long-term X25519 key. For each connection both sides derive new AES-256-GCM keys with HKDF from the key agreement and two random salts, and a counter nonce makes a lost, repeated, or reordered message fail. The first connection requires explicit approval in the app, with a code that both sides show. The primitives come from the browser's WebCrypto instead of a NaCl box, so the extension needs no crypto dependency and its private key cannot be exported.
- **Peer verification (1Password model).** Before it accepts a connection, the app asks the kernel who is on the other end. The peer must be our relay, and the relay's parent must be an approved browser. On Linux that browser must look installed by a package manager: the binary and its directories belong to root. On macOS the browser must have a valid code signature from an approved vendor: the bundle identifier of the app and the Team ID of the vendor's Developer ID certificate. In a Linux package, the relay is setgid to its own group, which hardens it against tampering by other programs of the same user. The check keeps out stray programs, but not a program of the same user: such a program can start the relay and then replace itself with a real browser. Against it, the boundary is the pairing approval in the app.
- **Rust reference implementations.** The relay exists in Rust already: [keepassxc-proxy-rust](https://github.com/varjolintu/keepassxc-proxy-rust) (a tiny standalone stdio→socket relay by the KeePassXC-Browser maintainer) and Bitwarden's [desktop_proxy](https://github.com/bitwarden/clients/tree/main/apps/desktop/desktop_native) (production Rust proxy with end-to-end encryption and replay-mitigating timestamps). Both are GPL-family, so they are study references for our own implementation, not vendored code.

### Securing the supply chain

Zero third-party code is not achievable: Helios, viem, solc, and the ethereumjs EVM are the product. The approach is minimize, pin, delay, verify. The one exception with no compromise: the scripts the extension injects into web pages are hand-written with zero dependencies.

JavaScript (pnpm):

- `minimumReleaseAge` ≥ 7 days: versions younger than a week never install
- lifecycle scripts disabled, near-empty allowlist
- exact pins, committed lockfile, `--frozen-lockfile` in CI
- Sigstore provenance via `npm audit signatures`

Rust (cargo):

- `global-min-publish-age` = 7 days in `app/.cargo/config.toml` (Cargo 1.100 and later): versions younger than a week are not resolved; a security fix that is younger needs `CARGO_RESOLVER_INCOMPATIBLE_PUBLISH_AGE=allow` for that one command, with the reason in the commit
- committed `Cargo.lock`, `--locked` in CI
- git dependencies pinned to exact revisions
- `cargo-deny`: advisories, licenses, sources
- `cargo-vet` audits (`build.rs` and proc-macros run code at compile time)

Both ecosystems:

- Renovate proposes updates weekly, with the same release-age delay; direct-dep changelogs are read before merging.
- [Socket](https://socket.dev) reviews every dependency-changing PR with behavioral analysis (install scripts, new network/filesystem/shell access, obfuscation, typosquats, maintainer changes). Deep tier covers npm; Rust relies on cargo-deny and cargo-vet.
- OSV scan in CI for known advisories across crates.io and npm; a software bill of materials ships with every release.
- solc binaries come only from the official solc-bin list, hash-checked before execution.
- Reproducible builds: the store-submitted extension package is diffable against its git tag.
- Releases are built and published only from CI; hardware-key two-factor on store and registry accounts.

### UX

The whole product in one interaction: a dapp request opens the wallet as usual, and at the same time the app verifies and explains it (verification result with sources and compiler settings, the exact function called, an "open files in your editor" action, Clear Signing as both extrapolated intent and a table of fields), so you can compare before you confirm in the wallet.

The app's visual style follows Sourcify's design language (sourcify.dev, verify.sourcify.dev, repo.sourcify.dev).

The UX came first: the `mock/` package in this repo holds the whole Version 0 frontend with fake data. The real app takes its UI from the mock one feature at a time; the mock stays the place where UX changes are tried before they enter the app.

### The app window: decided and open

The window of the app follows a mock too, `mock/frame.html`. The code is in `app/src/frame/` (the tab row, the home page, the paste page) and `app/src/settings/`.

Decided:

- **A tab row on top.** The logo, the "Home" tab, one tab for each signing request, a "+" button for a pasted request, and the gear for the settings. A new request opens its tab and the window comes to the front.
- **A finished request keeps its tab.** After the wallet answered, the page says so and stays until the user closes the tab. The app keeps no history on disk: after a restart no request is there.
- **The tab of a request shows the site and the sender.** Its icon and its host, and below the host a small line with the account that signs ("From: 0xd8dA…6045"). Its hover says what the request is. If the review finds a phishing site or a contract on a block list, the tab turns red, and the logo of the tab row shows the alarm with its speech bubble.
- **The home page says if Onay is ready.** A large eye that follows the cursor, one head line ("Onay is ready", "No browser is connected", "A browser extension wants to pair", "Helios is syncing"), and three states below it: the browser link, the chain data, the version of the app. The eye of the tab row stays still on the home page, so that two eyes do not move at once. Problems show as lines under the states, each with one action: a link error, a missing extension, a chain whose endpoint limits requests, a newer release.
- **Pairing is on the home page.** The code and the two buttons show under the head line.
- **The setup is a checklist on the home page.** Three steps: connect an RPC provider, choose auditors for Clear Signing, add the Etherscan and Blockscout keys (optional, done when the user gave both). Each step opens its place in the settings. A step that is done goes away, and the user can dismiss a step. The App section of the settings brings dismissed steps back.
- **The home page lists the signing requests.** Each row opens the tab of the request. The "Paste a request" button is at this list, and the home page has no paste field of its own. Below the list, the row "Try an example" has the example requests of the paste page. One click opens the review of that example in a new tab, with no paste step.
- **The settings have eight sections.** RPCs (the providers and the custom RPCs), Chains (the list with a search and filters, and for each chain its RPC, its Helios state and consensus endpoint, and its explorers), Data sources (the Etherscan key, the Blockscout PRO key, the token lists, and the switches of GoPlus, the prices and the error names), Address Book, Lists, Clear Signing (the trusted auditors), Browser (the link to the extension), App (the version and the release check).
- **The address book is a section of the settings.** It holds addresses with a name, and sites. The user adds one entry, or many at once as lines of text. A review says so when a request calls an address of the book, sends to it, or lets it spend a token: the book shows as a trusted list of the contract, and next to a spender and a receiver. The book stays on this machine. The page has no button that saves an address from a review yet.
- **The user can add lists.** Address lists and site lists, as allow lists or block lists, many URLs at once. An address list is a JSON file with one array of addresses, and the settings show this format with an example. Each built-in site list and address list has a switch.
- **A key is hidden until the user asks for it.** After a save, the settings show only the last four characters of a key, and dots in the place of the value of a header. A custom RPC shows its URL with dots in the place of each part that can be a key: each part of the path that is not a plain word, and each value of the query. An eye button next to each of them shows the full value, and a second click hides it again. The field for a new key has the same button and hides the text by default. A key is hidden again each time its section opens. An error text of an endpoint shows only the host of each URL. The keys are in the local storage of the app, a plain file that other programs of the user can read, and the settings say so.
- **The Blockscout PRO key is optional.** With it, the app asks the one PRO API of Blockscout for the chains that it has. Without it, the app asks the Blockscout instance of each chain, with no key. The PRO API sends no CORS (cross-origin resource sharing) header, so the webview cannot read its answers: the Rust side asks it for the webview (`web_get`), and it asks this one site only. The plan of a key does not have each chain: the PRO API then answers HTTP 402, and the app asks the Blockscout instance of that chain with no key. The hover of the Blockscout answer says so.
- **A warning of a security provider says why.** The hover of a red answer of GoPlus or Blockscout names each flag, what the provider means with it, the field of its answer, and its source. GoPlus gives no reason for one address, and the hover says that too. A warning stays red when a trusted list knows the address: the hover names those lists, and the page does not choose between the two claims.
- **Each chain has its native coin and its logo.** The chain list of the app holds the symbol of the native coin of each chain, from the chain list of ethereum-lists/chains, so the page writes "50 POL" on Polygon and "0.05 BNB" on BNB Smart Chain. A chain with no known symbol shows "native coin". The app ships the logos of 25 chains, from the icon set of Trust Wallet. A chain with no logo shows the first letter of its name. Ether has the logo of Ethereum on each chain.
- **The registry offers its auditors.** The Clear Signing section lists the auditors that have a folder in the `auditors/` directory of the registry, each with the name and the organization of its profile and a "Trust" button. The list comes from GitHub and is marked as the claim of the registry. The user can still give an address by hand.
- **A link never loads in the window.** Each link opens in the browser of the desktop. The window refuses to load a page of another site, also for a click with the middle button or "Open Link" of the context menu, and opens an allowed link in the browser instead.

Open:

- **A switch to the next RPC after a refusal.** For a Helios chain, the app stays on the RPC that the user chose or the first one. In RPC mode a review asks up to three RPCs, so the others answer when one refuses.
- **A button on the review page that saves an address to the address book.**
- **The test of a provider key.** dRPC and QuickNode are tested with a real key. For Alchemy and Infura only the refusal of a wrong key is measured.
- **An own node on another machine over http.** The window can ask an http address only on this machine, so the form of a custom RPC refuses any other http URL. An endpoint of an older version of the app stays in use.
- **What a list of the user covers.** The app takes each entry of a site list as it is. An entry such as `co.uk` puts each site below it on the list.
- **The window on a real desktop.** The pages are checked in a headless browser with a fake Tauri side, not yet in the Tauri window with a real wallet.

### The review page: decided and open

The review page of the app follows a mock, `mock/swap.html`. The mock shows cases. Each case is one real transaction from Ethereum mainnet, named by its hash, or one signature request that is rebuilt from the real transaction that used the signature. The file `mock/tools/cases/definitions.mjs` lists the cases: for each one the transaction hash, what the case is there to show, and the parts that are not on the chain and that a person chose (the site that asks, the lists that know it, the state of the chain data check). The script `mock/tools/cases/make.mjs` reads the rest from the chain and from the public services, and writes one data file for each case into `mock/src/data/cases/real/`: the traces of the transaction, the output of the real Clear Signing library, the source code facts from Sourcify, Etherscan and Blockscout, the block list of ScamSniffer, the answers of the security providers, and the prices of that moment. A case has no switches. The sidebar of the mock is a case browser, and its only switches are about the view: the window width, and the slow checks that still run.

The app and the mock are compared by a script, `mock/tools/compare/run.mjs`. It runs the page of the app on the request of each case, with the chain as it was at the block of the case, and compares the text of the two pages. Some values exist only in a run of the app, or the app measures them more exactly than the generator: the result of its own simulation, its logs, the answers of the site lists and the explorers at the time of the run. With `--adopt` the script writes these values into `mock/src/data/cases/app/`, and the mock lays them over the case. For these values the two pages are the same by construction, so the comparison checks the structure and the wording of the page there, not the value.

Decided:

- **One view, no modes.** The page has no easy mode and no power mode. Each section shows what a user needs first. More information is behind "Details" in the same section.
- **No verdict.** The page does not say "safe" or "do not sign" for the whole request. A problem shows at the fact that causes it.
- **The content shows at once.** Most of the page is there fast: the network, the estimated changes, the Clear Signing rendering. The slow checks, Helios and the source check, run behind the page, and only a small mark changes when they end. One earlier run on the development server took about 15 seconds for the simulation and more than a minute for the source check of each review.
- **Sections.** The site and the network on top, then five sections: "Simulation Results" with the token balance changes (out and in, with a total for each), "Your Transaction", "Contract", "Compare with your wallet", and "Ask your AI".
- **Each token of "Simulation Results" shows if a token list knows it.** Onay looks up the address of the token in the token lists of the user. A token on a list gets a blue seal with a tick on the top right corner of its icon, in the form and at the place of the seal of the site. A token on no list gets an amber seal with an exclamation mark there. ETH (ether) gets the tick, because it is the currency of the network and not a token contract. An NFT (non-fungible token) gets no badge, because token lists hold only fungible tokens. A hover on the token opens the details: the name that the token contract gives, the lists that hold the token and the lists that do not, and the full address with a copy button. For a token on no list, the details say that anyone can make a token with any name and symbol. The token of an allowance shows the same badge and the same details. In the mock the lists are Uniswap Labs Default and CoinGecko, and the generator reads the real lists.
- **"Your Transaction" has three tabs.** "Clear Signing" is the first one: the action of the descriptor as a highlighted first row, then the fields of the descriptor with the same weight for each, because a descriptor does not say which field is more important. "ABI Decoded" shows the function and its arguments as the verified ABI (Application Binary Interface) decodes them. A struct or a list is a box with its name, its type and the count of its parts, and its parts stand inside the box, so a struct in a list in a struct shows as three boxes. A value of the type `bytes` stands in a text box that scrolls. "Raw" shows the request in a text box.
- **The source of the chain data is one line under the network.** The best case: "Proven by Helios", when the Helios light client proves each answer on this machine. Without Helios, Onay asks up to three RPCs and compares the answers: the RPC that the user chose, then the next sources of the chain, each on another host. "3 RPCs agree" (or "2 RPCs agree") is no proof and shows in grey. "2 of 3 RPCs agree" is a warning in amber, and the page uses the answer of the two that agree. If no two RPCs agree, the line is red and a large red box on top of the page says that the chain data is not reliable, because each value of the page depends on it. The page then uses the answer of the first RPC that answered. An RPC of another chain, one with no answer, or one more than 64 blocks behind is left out at the start, and the review reads at the lowest head of the others. An RPC that gives no answer two times in a row is not asked again. If only one RPC answered a read, the line says "Partly one RPC, no proof" in amber. A chain with one RPC source says "One RPC, no proof". The statement is underlined, and a click opens the panel on the right with the details: for Helios the finalized checkpoint, the block, each contract code with "proof checked", the state read and the logs; for the RPCs one row for each with how its answers compare (the same, no answer with the last error, or another answer in some reads), and the kinds of read in which the answers differ.
- **The state of the descriptor shows under the Clear Signing fields.** A descriptor that no trusted auditor attested gets one grey line, "Descriptor not attested by someone you trust", and a tooltip explains what a descriptor and an attestation are.
- **"Contract" shows the contract that the request names.** First its name with a "Source code verified" mark, then its full address, then how often the account of the user interacted with it (a count of zero shows as a yellow warning with "never"), then the trusted lists that hold the contract (the address book of the user is one of them) and the answers of the security providers. A tooltip on the mark says where the source code is verified: on this machine, on Sourcify, on Etherscan, on Blockscout. Two links open the panel on the right: "Source code verification details" (the places, the compiler settings, and the other contracts that the transaction calls with the state of their check) and "Contract details" (the deployment, the balance, and the deployer with its own details). A proxy gets a "Proxy" badge next to its name, and an indented part below its address names the contract that holds its code, with the full address. A proxy with many implementations (a diamond) shows their number and the ones that this transaction runs, and a link opens the full list in the panel.
- **"Compare with your wallet" looks different from the checks.** It is the call to action of the page, not one more check, so its card is light blue with a blue outline and a larger blue title, and its values sit on white panels. The other sections keep the white card.
- **"Compare with your wallet" is a list.** One row each for the network, the full address and the amount. Below it, the ERC-8213 Calldata Digest shows under its full name, in groups of four characters, with the note "Not all wallets support calldata digest" and a "What's this" link.
- **"Ask your AI" is the last section.** It has two buttons. "Copy full prompt" copies a review prompt and all that Onay knows about the request. "Copy transaction checks" copies only the results of the checks of Onay, as JSON. Onay sends nothing itself: the user pastes the text into an AI of their choice.
- **A panel on the right holds longer explanations.** It slides in over the right side of the app window and closes with its button, with the Escape key, or with a click outside it. It has a narrow form for a short text (the "What's this" link of the Calldata Digest) and a wide form for tables (the chain data, the "Details" link of "Simulation Results" with the state changes, the events, the call tree and the logs, and the two details links of "Contract"). Each link that opens the panel has a dotted underline and its own mouse cursor, an arrow with a small window that has a filled right pane.
- **A contract on a block list gets a loud notice in "Contract".** The mock has a second case for it: a call of `Claim()` with 0.1 ETH on "ClaimAirdrops", a real contract from the ScamSniffer block list. A red box on top of the section says which list reports the contract. A row lists the block lists, the trusted lists row says "none", and the answer of a security provider with a warning is red. The other facts stay as they are: the source code of this contract is verified, and the page says so, because a verified source code does not make a contract safe. In this case "Simulation Results" shows "Nothing" on the "In" side, and the "Clear Signing" tab says that the contract has no descriptor.
- **A call into code with no verified source gets a notice in "Contract".** The mock has a third case for it: the swap goes through the trusted router, but it buys a token whose contract has no verified source code. An amber box on top of the section says how many contracts of the transaction have no verified source code, and gives their addresses. The details panel marks each such contract. A token with no price shows "no price", and the total of its side shows "unknown".
- **The compare section can show the raw calldata.** A "Show raw calldata" link under the Calldata Digest opens a text box with the calldata, to compare or to copy.
- **The Onay logo shows alarm.** For a phishing site or a scam contract, the eye of the logo turns red, shivers, and drops of sweat fly off its side. Its pupil keeps its size and still follows the cursor. A plain red speech bubble under the eye says "Potential threat detected", and the user can close it.
- **The look.** Each section is a soft card: white, large corners, a soft shadow, no border. In a wide window the title of a section is on the left of its content. In a window that is less than 800 pixels wide, the title is above the content.
- **The app has no verdict of a step.** The numbered steps of the app of today, each with "passed", "flagged" or "failed", go away with the old page. The "Compare with your wallet" section shows its values always. It does not hide a text when another section has a problem.
- **Only proven data shows, section by section.** A section shows when its own data is ready, and a small mark turns while a check still runs. No number shows before Helios proved the state that it comes from. An RPC answer without proof does not fill the page first. The real times are measured on real requests. If they are too long, this decision opens again.
- **No view waits for the compile of the source code.** Onay asks Sourcify about a contract at once, at the same time as it reads the code from the chain. The answer shows as a claim: "Verified on Sourcify", with a mark that says that the compile on this machine still runs. The log of the check (the read of the code, the answer of Sourcify, the compiler, the comparison) is in the panel "Source code verification", behind "show logs". The Clear Signing tab renders when the block is known, and renders again when a check gives more. While the compile runs, the "ABI Decoded" tab decodes with the ABI that Sourcify gives, and a line says so. That ABI never opens the inner transaction of a smart account, and when the compile ends, only its own result counts. The lookups of the "Contract" section start when the named contracts have their code, and run again when the simulation found more contracts and when the run ends.
- **The chain data line says "proven" only when each read ended well.** While a read of the review is on the way, the line says that Helios is proving. If a read failed (the code of a contract, or the state for the simulation), the line is red and says "Not complete", and the panel names what is missing, with the reason under the contract. A public endpoint that limits requests is the common cause, and the reason then says to set an execution endpoint with a key.
- **The page lives in the app window.** The window of the app comes to the front when a request arrives, as today. A small window that stays on top and a panel of the browser extension stay possible for later.
- **Signature requests are cases of the mock.** The group "Signatures" has six cases: an ERC-2612 permit for USDC (from a supply to Aave V3 with a permit), a Permit2 permit for the Uniswap Universal Router, a Seaport order (the listing behind the "Buy an NFT" case), the transaction of a Safe that one owner signs (the `SafeTx` behind the "Send a token from a Safe" case), a phishing permit from 2022 whose spender is an account on the ScamSniffer block list, and a plain sign-in message. The generator rebuilds the typed data (EIP-712, the Ethereum Improvement Proposal for signatures over structured data) from the transaction that used the signature. It refuses a case when the signature over the rebuilt data does not give the account that signed. A plain message is not on the chain, so that one case is made by hand and says so.
- **A signature request uses the same page with other content.** The head says that the site asks to sign a message. The sections are "Simulation Results", "Your Message", "Contract", "Compare with your wallet" and "Ask your AI". A plain message names no network and no contract, so the head shows no network and no chain data line, and the page has no "Contract" section.
- **"Simulation Results" of a signature says that nothing runs, and what the signature allows.** The first line says that the signature sends no transaction now, and that the one who holds it can use it on the chain later with no new request. For a form that the page knows, the section then shows what the signature allows, from the signed data and the chain state only. A permit (ERC-2612 or Permit2) shows as an allowance in the form of "Allowances": the spender, the amount, the token with its seal, when the allowance ends, and until when the holder can use the signature. A spender that is an account and not a contract gets an amber line, and a spender on a block list gets the red line. A Seaport order shows what leaves and what enters the account if someone fills it, what the other side pays to others, and until when. A `SafeTx` shows how many owners must sign, the contract that the Safe calls, the decoded function and the ETH that the Safe sends, with an amber line for a delegate call. A Sign-In with Ethereum message (ERC-4361) shows that the signature proves the account to the site. For any other message the section says that Onay cannot say what the signature gives.
- **"Your Message" has the tabs of "Your Transaction".** For typed data: "Clear Signing" with the output of the real library, "Typed Data" with the signer, the domain and the message, each field with its name and its type and each part of a struct or a list further right, and "Raw" with the request as JSON. For a plain message: "Message" with the text, and "Raw" with its bytes. A sign-in message gets a line that says if it names the site that asks and the account of the user, and an amber line if it does not.
- **"Contract" of a signature shows the verifying contract of the message,** with one line that says that this contract checks the signature. The count of earlier transactions to it is a grey line with no "never" warning, because a user signs for Permit2 or Seaport without a transaction to it.
- **"Compare with your wallet" of a signature shows what a wallet can show.** The network, the signer, the verifying contract (with the note that MetaMask names it "Interacting with"), the type of the message, then each field of the message, then the Domain Hash, the Message Hash and the EIP-712 Digest in groups of four characters. For a `SafeTx` a note says that the Safe app shows the digest as the safeTxHash. A plain message shows its text and its ERC-191 digest. A fold says how wallets show a message, and a link shows the raw typed data.
- **Clear Signing has one view.** The list: the action as a band, then one row for each field. The tiles view and the receipt view of the mock are gone.
- **Whose claim a value is shows in words, not as an icon on each value.** A value that this machine checked says so: "Source code verified", "Proven by the Helios light client". Each other value names its source in the text next to it, in its hover or in the panel: a remote source of the verification, a token list, a security provider, a block list.
- **The count of earlier transactions is a claim of Etherscan.** No proven source gives it. The app asks Etherscan with the key of the user for the transactions of the account up to the block of the review, in windows of blocks, and counts the ones to the contract. Without a key the page says that the count is not known. Etherscan can give two answers for the history of a busy account at two moments, so the count can differ by one.
- **The lists of sites.** The allow lists are the protocols of DefiLlama, the Safe Apps of Safe and the allow list of MetaMask. The block lists are the one of MetaMask and the domains of ScamSniffer. The app loads each list whole and looks up the host on this machine. The user can turn a list off and add lists by URL.
- **The app knows four signature forms without a descriptor.** An ERC-2612 permit, a Permit2 permit, a Seaport order and the transaction of a Safe. It knows a form by the EIP-712 encoding of its types, and only where the signed data binds the account: the owner of a permit and the offerer of an order must be the account that signs, and a Permit2 permit must name the Permit2 contract. A permit in the form of DAI is not among them yet.
- **The signature page follows the mock.** Where the mock and the pull request 89 of the app ("Safe: make signatures and execTransaction readable and comparable with the wallet") differ, the form of the mock is in the app: the page shows what a known form allows, the hashes show open with the explanation in the panel, and a long value shows in full.
- **A contract that only a remote source knows.** A contract of the run that Sourcify does not have, but that Etherscan or Blockscout call verified, shows the name that the explorer claims and the text "verified on Etherscan, not checked here". It gets no warning for a missing source code.
- **No network fee in the browser flow.** The wallet sets the fee, so a number from Onay can differ from the one that the user pays. The fee shows only where the request fixes it: a transaction that is already signed, or a request that carries its own fee fields.

Open:

- **A request with no descriptor.** The mock has a first form of it, in the case of the scam contract: one grey line, "No Clear Signing descriptor for this contract", and a pointer to the "ABI Decoded" tab. The Uniswap Universal Router, the contract that app.uniswap.org calls, is the harder case: it has no descriptor in the registry, and its ABI decodes to opaque bytes.
- **The content of "Details"**, and the order of the sections.
- **A date that the Clear Signing library cannot print.** The phishing permit has a deadline far after the year 9999. The library prints "NaN-NaN-NaN NaN:NaN:NaNZ" for it, and the mock shows that output as it is. The library needs a fix, or the page needs its own form for such a date. Scam permits use far deadlines often.
- **Checks of a permit that the mock does not make.** The page does not compare the nonce of the permit with the nonce on the chain, does not show the balance that the allowance can reach, and does not show an amount inside the call of a Safe as a token amount.
- **The comparison of three RPCs, in part.** The app compares only the reads of a review at its block. A read of the newest state (the Clear Signing reads and the head itself) goes to the first RPC only. The panel names the kinds of read that differ, not the values. No mock case uses these states, so the comparison run does not cover them. Many chains have one free endpoint at most, so a user with one provider key has one or two RPCs there.
- **What the old page showed and the new page does not.** The parameters of the `execTransaction` of a Safe in the compare section, the token holdings and the age notes of the address profile (the app does not read the token holdings while no page shows them: `holdings` in `src/context/store.ts`), the web searches for an address, the balance of the account next to an unlimited allowance, and the network fee of a transaction that carries its own fee fields. The code and the tests of these parts are still in the app (`paramsStruct`, `context/card.ts`, `searchLinks`, `balanceText`, `feeOf`), so each one can come back as a part of the new page or go away.
- **Known gaps of the page against a hostile site.** A review of the page with the site as the attacker found these, and they are not fixed. A token can give its symbol any text of 64 characters, with an emoji, so a symbol can look like a line of the page. If a block list of sites did not load, only the hover of the site chip says so. A Safe App whose address is a path on a shared gateway puts the whole host of the gateway on the allow list. The native coin shows as "ETH" on each chain. A contract can take the name of a known contract in its verified source code, and the page shows that name next to the spender, with the source only in the hover.
- **A recent threat case.** The search covered about 230 of the 2,530 addresses of the block list, the newest first. It found nine real USDC permits to a listed spender, all from 2022, and no Permit2 permit. The site of the case is made up, because the real phishing site is not on record.
- **What the wallet research says.** Six browser wallets got the same 36 requests. Each one that simulates puts the asset changes first. No wallet says where a fact comes from. For 15 requests that a user must not sign, each wallet missed a different part.

### Build order

Each step ends with something that runs and can be reviewed. Steps 3 to 6 work on the target contract alone; step 7 extends every one of them to the whole call tree.

0. **Foundations.** Repo layout, CI (continuous integration), and supply-chain checks before any real code.
   - Folders: `app/` (Tauri, relay included) and `extension/` inside this monorepo.
   - CI: frozen lockfiles, cargo-deny, OSV scan, Socket on dependency PRs.
1. **Skeleton.** A minimal Chrome extension and Tauri app talking over native messaging.
   - Tiny relay binary, bundled inside the app: users install only app and extension.
   - The browser starts the relay; it forwards stdin/stdout to the app's local socket.
   - The app installs the host manifest, allowlisting only our extension ID.
   - Ping from the extension, pong from the app, visible on both sides.
2. **Interception and secure channel.** Extension catches signing requests via the page's wallet provider (EIP-1193).
   - Transactions, typed data (EIP-712) and plain messages; everything else passes through untouched.
   - The app shows the raw request.
   - The wallet still receives the request at the same time; the app only serves as a second verification tool.
   - App not running: the extension asks to open it, then forwards.
   - Encrypted pairing (X25519 keys, HKDF, AES-256-GCM), first connection approved in the app.
   - Peer verification where the OS supports it.
   - **To analyse: can an attacker hand the app a different transaction than the one the wallet receives?**
3. **Gate 1: Helios.** Embed Helios; read the target contract's bytecode as verified chain state.
   - Chain registry (chain id plus RPC); Helios where supported, RPC mode elsewhere.
   - RPC mode sits behind the same interface, with its permanent trust notice.
   - Native Rust Helios, exposed to the webview as EIP-1193 over Tauri IPC (inter-process communication).
4. **Gate 2: Sourcify.** Fetch sources, recompile locally, compare against the verified on-chain bytecode.
   - Download solc only from the official list, hash-checked before running.
   - Proxies: the implementation is found by the simulation of step 7, not by reading EIP-1967 slots. Sourcify's proxy detection is read as a cross-check of that finding, shown as a third-party claim.
   - Show result, sources, compiler settings; "open files in your editor".
   - Requests to the Sourcify server carry a User-Agent header with the app name and version.
5. **Clear Signing (ERC-7730).** Decode the call with the verified ABI (Application Binary Interface).
   - Render intent and field table from ERC-7730 descriptors; plain decoding as fallback.
   - Use our own ERC-7730 library.
   - A descriptor counts as reviewed only when an auditor the user trusts attested it (ERC-8176), and shows as a preview with a warning otherwise; the attestation's revocation state is read on mainnet through Helios.
   - Every value the descriptor needs (token symbols and decimals, ENS names, block times) is read from the chain through the same gate as the code, never from a third-party API.
6. **Digest (ERC-8213).** Show what to compare with the wallet: network, recipient, value, calldata, signer, and the digest of the data.
   - Calldata Digest of each call, EIP-712 Digest with Domain Hash and Message Hash, ERC-191 Digest.
   - Typed data: the signed fields of the message as a table and as JSON. The note on how wallets show them and the parts of the digest open on demand.
   - The `execTransaction` of a Safe: the parameters of the call from the verified ABI, to compare with the Safe app. The old page had them. The review page of step 11 does not show them yet.
   - A digest only for data that every wallet hashes the same way; otherwise the reason.
   - The section shows its values always. The review page of step 11 has no verdict of a step.
7. **Call-tree simulation.** Run the transaction in a local EVM (ethereumjs) on verified state.
   - Collect every touched contract, run both gates on each, display them all.
   - This also covers proxies, delegatecalls and diamonds, so step 4 reads no EIP-1967 slots.
   - A transaction that sets a delegate (EIP-7702) fails the review until the gates check the delegate and the simulation runs with it (#48).
8. **Other inputs.** Pasted requests enter the same pipeline: a raw transaction, or a transaction or a JSON-RPC request as JSON. Typed data needs its signing account, so it goes in a JSON-RPC request. A transaction as the Safe app copies it reads as the call that the Safe makes, once the user gives the chain and the address of the Safe in the card. QR codes (ERC-4527) are out for now.
9. **Contract profile and explorer status.** Context for each address the request names, after the checks ended.
   - Explorer status: Etherscan (with the user's own key only) and Blockscout say whether they have the source code; a custom chain sets its own explorer hosts.
   - Profile: deployer, deployment time, transactions, ETH and token holdings from Sourcify, Blockscout, and Etherscan as a fallback; balances, token amounts, the deployer's code and block times are read from the chain through Helios, with a proof where Helios gives one.
   - Lists: Safe and Uniswap deployments and the PQ1 token list as allow lists, OFAC sanctions and ScamSniffer as block lists, fetched from GitHub once a day; the ERC-7730 registry and the token lists without a new fetch; GoPlus, on by default with a switch.
   - Trust rule: only a read with a proof counts as checked. Every other value is a claim, the page names its source in words, and no claim changes the result of the checks.
   - Open follow-up: the addresses inside the calldata or the typed data (a transfer recipient, an approve or Permit spender) are not yet checked against the block lists.
10. **Effects preview** (#34). The simulation of step 7 shows what the transaction does to the sender.
    - The state cache keeps the values of the chain apart from the writes of the EVM: a diff of balances, nonces and slots, and a state before the run for probes.
    - Each call runs as a transaction: the sender, the target, the coinbase and the precompiles warm, the intrinsic gas and the calldata floor (EIP-7623) on top of the gas of the run, the gas price of the request or the base fee. The fee is an estimate.
    - Effects: candidates from the written contracts, the transfer events and the targets of the calls; `balanceOf`, `ownerOf`, `allowance`, `getApproved` and `isApprovedForAll` before and after, in the local EVM. Symbol, name and decimals are the token's own claims.
    - Advanced view: the state diff, plain variables named with the storage layout of the local compile, events decoded with the verified ABI, the call tree.
    - Dollar values from DefiLlama, with a switch in the settings. A value shows no icon; its hover says that the price is a claim of DefiLlama.
    - Names: a proxy or a diamond names the code that its own code called with a delegatecall in the run, as its implementation. A custom error of a revert takes its name from a verified ABI of the run, else from 4byte.sourcify.dev, a claim that the page marks as one, with a switch in the settings.
    - Limits: the run is an estimate, not a promise. The transaction lands in a later block, on a later state, with the gas limit and the gas price that the wallet sets, and code can read each of these and take another path. Code that reads the gas price gets a small yellow line on the card, because the EVM shows that read. It is a hint, and the status of the step does not change: honest code reads the price too. The other reads give no line: nearly all code reads the remaining gas and the timestamp, and a storage value that changes after the run cannot be seen. The run also does not take the upfront fee from the balance of the sender (#82).
    - Not yet: signatures, Permit2 allowances, a new run at each block (#83), and names for the slots of mappings.
11. **The new review page.** The app has the review page of the mock. The mock is the specification. Its code did not move into the app: each part is written again, with tests.
    - The page is `app/src/review/`. Each section has a module with no React that builds what the section shows from the stores of the run, with unit tests, and a thin component on top.
    - The sections of a transaction: "Simulation Results" from the effects of step 10, with the seal of each token from the token lists; "Your Transaction" with its three tabs from step 5; "Contract" from steps 4 and 9, with the block lists for the contract, for the spender of an allowance and for the deployer, and the notice for a call into code with no verified source; "Compare with your wallet" from step 6; "Ask your AI".
    - A section shows when its own data is ready. The log page before the review is gone.
    - The site check with the public lists and the sites that the user added.
    - Signature requests on the same page, with the four forms that the app knows without a descriptor.
    - The old page, its numbered steps and the step verdicts are gone.
    - The comparison script runs the app on each of the 26 cases of the mock and compares the text of the two pages.
    - Not yet: a permit in the form of DAI, and the facts of the old page that the new page does not show (see "Open" in the review page section).
12. **The app window.** The app has the window of the mock `mock/frame.html`: the tab row, the home page, the paste page and the settings in eight sections.
    - The chain list of Sourcify, the RPC providers with a key, the custom RPCs and the test before a save: `app/src/rpc/`, modules with no browser call and with unit tests.
    - The frame: `app/src/frame/`. The rules of the tabs and the content of the home page are modules with no React, with unit tests.
    - The settings: `app/src/settings/`.
    - The address book, the lists of the user and the Blockscout PRO key.
    - The comparison script runs the review page inside the new window on each case of the mock.
    - Not yet: see "Open" in the app window section.

### Preparing for step 7 from day one

- Model a request as a list of contracts, even when it holds only one.
- Gates take one address and return one result; no single-target assumptions anywhere.
- One chain-state interface (Helios or RPC) that the EVM can later read from.
- Cache gate results per chain and code hash; call trees repeat the same contracts.
- Gates run in parallel and report progress per contract.
- The UI renders a contract list from the start; step 7 only adds entries.
- Early spike: ethereumjs EVM reading state lazily from Helios, to remove the biggest risk.
- Requests enter one pipeline regardless of source, so step 8 is just new inputs.

### Where code runs

- Verification pipeline in TypeScript, in the app's webview: lib-sourcify, ethereumjs, viem, ERC-7730.
- Contract profile and explorer status in TypeScript, in the webview too: `app/src/context/`, apart from the gates in `app/src/gates/`. It starts once the checks ended, and nothing it finds changes their result. The dollar values of the simulation live there too (`context/prices.ts`).
- Rust side: relay, native messaging socket, pairing crypto, Helios, file access.
- Helios reaches the webview through Tauri IPC, never a localhost port.
- RPC mode is just another EIP-1193 provider, in the webview: a plain fetch to the user's endpoint, so the webview's Content Security Policy must allow any HTTPS host and local nodes. The pipeline cannot tell the two modes apart. The policy also allows `blob:` scripts and workers, for the compiler worker of web-solc; the reasoning is in `app/README.md`.
- The Chrome extension only intercepts and forwards; it never verifies anything.

## Version 1+

To be planned. Candidates from the target, in no confirmed order: the effects of signatures (Permit, Seaport orders) and the names of all storage slots (ERC-8317 storage layout descriptors, mapping keys from the hashes of the run), the transaction builder and contract explorer, animated QR codes from air-gapped hardware wallets via [ERC-4527](https://eips.ethereum.org/EIPS/eip-4527) (the `eth-sign-request` Uniform Resources format used by Keystone, OneKey, and AirGap), Ledger signing, post-mining verification and activity history, Firefox port. Also for later: a list of trusted attesters that ships with the app, so that Clear Signing works before the user picks any.
