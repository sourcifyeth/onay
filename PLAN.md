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

- **Interception.** A thin extension wraps the page's EIP-1193 provider (the standard wallet-injection interface) and copies `eth_sendTransaction` and signing requests to the app. The call to the wallet is not delayed and not changed. For a page that reaches the wallet through WalletConnect, the extension reads the request from the record that the page's WalletConnect client keeps in the IndexedDB of the site, read only and without a change to the page. A hardware wallet that the page drives directly is not covered. If the app is not running, the extension asks you to open it, then forwards.
- **Beyond the extension.** The app also accepts requests that never touched a browser: transaction data pasted by hand (a raw transaction, or a transaction or a JSON-RPC request as JSON; an EIP-712 payload goes in a JSON-RPC request, with the account that signs it).
- **Simulation and effects preview.** The transaction is executed locally (ethereumjs EVM) against verified chain state. The run gives the call tree, so the review shows every contract the transaction actually touches, not just the entry point. A call that makes a smart account run a transaction of its own, the `execTransaction` of a Safe, also gives the effects for that account, because the signer pays only the fee. It also gives the effects for the sender: what the sender sends and receives (ETH, ERC-20 tokens, NFTs) and what the transaction allows others to spend (allowances and approvals), with the network fee as its own row. A contract that the transaction creates has its own row with the new address. Each amount is the change of a balance as the token answers it on the state before and after the run, not the amount that an event claims; the state diff and the events only say which contracts to ask. If the events of a token add up to a change while the balance does not change, the card shows a warning. If more contracts could hold an asset than the limit lets the app ask, the card says that the list is incomplete. An advanced view shows the raw state diff (plain variables by name from the storage layout of the local compile, other slots raw), the events (decoded with the verified ABI), and the call tree. Dollar values come from DefiLlama, a claim of a third party with a switch in the settings. Signatures (Permit, Seaport orders, a transaction of a Safe) are not simulated in this version: the card says that the holder of a signature can use it on chain later.
- **Local verification gate.** The app fetches the sources of every contract in the call tree from Sourcify, recompiles them locally, and compares the results against the on-chain bytecode. Sourcify's claim is never trusted; we reproduce it. A contract that the request names must pass. A contract whose code runs as a named contract, the implementation of a proxy or a facet of a diamond, must pass too. A contract that only the call tree reaches may have no sources on Sourcify: that does not block the request, but the review flags it, because what that contract does cannot be checked.
- **Clear Signing.** The verified ABI (Application Binary Interface) plus ERC-7730 descriptors render the request as human-readable intent. A descriptor from the registry counts as reviewed only after an auditor the user trusts attested it (ERC-8176); the user picks the auditors, and none is trusted by default. A descriptor that none attested shows as a preview with a warning. A call to a token on one of the user's token lists (Uniswap Token Lists format, the Uniswap Labs Default list from the start) renders with the bundled ERC-20 template; the list is a claim of its publisher and shows as such. Without a descriptor, the calldata shows as the verified ABI decodes it, and that view opens first. For the `execTransaction` of a Safe, the step also renders the inner transaction as a call of its own with the Safe as the sender: with a descriptor or the token template of its target, under a warning that the description is for a transaction of the Safe and not of the account that signs. The ABI-Decoded view shows the outer call only. The step does not describe an inner transaction that is a delegatecall, because a descriptor describes a call to its contract, not its code run as the Safe; it shows a warning instead.
- **Address profile.** Next to the checks, the review shows what is known about each address the request names: for a contract, who deployed it and when, its transactions, its ETH (ether) and token holdings, and the deployer's own history with its nonce (the number of transactions it sent); for an account, its nonce, its first transaction and its holdings; for every address, also an account without code, the allow lists and block lists that know it (Safe deployments, Uniswap deployments, the PQ1 token list, the sanctions list of OFAC (Office of Foreign Assets Control), ScamSniffer, the ERC-7730 registry, the user's token lists) and the flags of GoPlus, a closed security service that the user can turn off. The verification card shows what Etherscan and Blockscout claim about the source code. A value read from the chain through Helios with a proof gets the green local mark; every other value is a claim and shows the yellow third-party mark and the name of its source in a tooltip on the value, and in the log. A block-list hit shows a loud notice, and a young contract or one with few transactions a warning next to the value, but neither changes the result of the checks: the gates stay Helios and Sourcify.
- **Review next to the wallet.** The app shows its result while the wallet shows its own confirmation. You approve or reject in the wallet, as always.
- **Digest cross-check ([ERC-8213](https://github.com/ethereum/ERCs/pull/1639)).** The app shows what to compare with the confirmation screen of the wallet, field by field: network, recipient, value, calldata, and signer. The data is represented by its ERC-8213 digest, with the exact terminology the standard mandates: the Calldata Digest of each call (`keccak256(uint256(len(calldata)) || calldata)`, chain-independent by design), the EIP-712 Digest with its Domain Hash and Message Hash for typed-data signatures, and the ERC-191 Digest for personal_sign messages. For typed data, the app also shows the fields of the message that the signature covers, as a table with the type of each field and as JSON, because most wallets show no digest and show the message in one of these two forms. A wallet that shows an ERC-8213 digest (Keycard Shell, and Trezor Safe 5 and Safe 7 for the Calldata Digest) shows the same value before signing; comparing the two proves the wallet received exactly the bytes you reviewed, even if the dapp or browser was compromised in between. The digest covers only the data, so the other fields are compared too. This closes the last gap in the flow: the app verifies what you review, the comparison verifies what you sign.

### Chain support: every chain, two modes

The design is chain-generic from day one: any EVM chain can be added with a chain id and an RPC endpoint. Source verification is always local and trustless on every chain; only the way chain state is fetched differs.

- **Helios mode (automatic).** Where Helios supports the chain, state is verified by the light client. Today: Ethereum mainnet and testnets, and the OP Stack family (OP Mainnet, Base, Worldchain, Zora, Unichain). Requires an execution RPC that answers `eth_getProof` for recent blocks, not only for its newest one, because Helios asks at its own head.
- **RPC mode (any other chain).** State comes straight from an RPC endpoint the user provides. Running your own node makes this fully secure. RPC mode shows a permanent notice: **only use RPC endpoints you fully trust.**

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
   - The `execTransaction` of a Safe: the parameters of the call from the verified ABI, to compare with the Safe app.
   - A digest only for data that every wallet hashes the same way; otherwise the reason.
   - Above the values, the verdict of each step before: the steps that failed or warn, with the reason. The text about how to confirm shows only when every step passed.
7. **Call-tree simulation.** Run the transaction in a local EVM (ethereumjs) on verified state.
   - Collect every touched contract, run both gates on each, display them all.
   - This also covers proxies, delegatecalls and diamonds, so step 4 reads no EIP-1967 slots.
   - A transaction that sets a delegate (EIP-7702) fails the review until the gates check the delegate and the simulation runs with it (#48).
8. **Other inputs.** Pasted requests enter the same pipeline: a raw transaction, or a transaction or a JSON-RPC request as JSON. Typed data needs its signing account, so it goes in a JSON-RPC request. A transaction as the Safe app copies it reads as the call that the Safe makes, once the user gives the chain and the address of the Safe in the card. QR codes (ERC-4527) are out for now.
9. **Contract profile and explorer status.** Context for each address the request names, after the checks ended.
   - Explorer status: Etherscan (with the user's own key only) and Blockscout say whether they have the source code; a custom chain sets its own explorer hosts.
   - Profile: deployer, deployment time, transactions, ETH and token holdings from Sourcify, Blockscout, and Etherscan as a fallback; balances, token amounts, the deployer's code and block times are read from the chain through Helios, with a proof where Helios gives one.
   - Lists: Safe and Uniswap deployments and the PQ1 token list as allow lists, OFAC sanctions and ScamSniffer as block lists, fetched from GitHub once a day; the ERC-7730 registry and the token lists without a new fetch; GoPlus, on by default with a switch.
   - Trust rule: only a read with a proof gets the green mark. Every other value is a claim with the yellow mark and its source in words, and no claim changes the result of the checks.
   - Open follow-up: the addresses inside the calldata or the typed data (a transfer recipient, an approve or Permit spender) are not yet checked against the block lists.
10. **Effects preview** (#34). The simulation of step 7 shows what the transaction does to the sender.
    - The state cache keeps the values of the chain apart from the writes of the EVM: a diff of balances, nonces and slots, and a state before the run for probes.
    - Each call runs as a transaction: the sender, the target, the coinbase and the precompiles warm, the intrinsic gas and the calldata floor (EIP-7623) on top of the gas of the run, the gas price of the request or the base fee. The fee is an estimate.
    - Effects: candidates from the written contracts, the transfer events and the targets of the calls; `balanceOf`, `ownerOf`, `allowance`, `getApproved` and `isApprovedForAll` before and after, in the local EVM. Symbol, name and decimals are the token's own claims.
    - Advanced view: the state diff, plain variables named with the storage layout of the local compile, events decoded with the verified ABI, the call tree.
    - Dollar values from DefiLlama, with a switch in the settings. A value shows no mark; its tooltip names the source.
    - Names: a proxy or a diamond names the code that its own code called with a delegatecall in the run, as its implementation. A custom error of a revert takes its name from a verified ABI of the run, else from 4byte.sourcify.dev, a claim with the third-party mark and a switch in the settings.
    - Limits: the run is an estimate, not a promise. The transaction lands in a later block, on a later state, with the gas limit and the gas price that the wallet sets, and code can read each of these and take another path. Code that reads the gas price gets a small yellow line on the card, because the EVM shows that read. It is a hint, and the status of the step does not change: honest code reads the price too. The other reads give no line: nearly all code reads the remaining gas and the timestamp, and a storage value that changes after the run cannot be seen. The run also does not take the upfront fee from the balance of the sender (#82).
    - Not yet: signatures, Permit2 allowances, a new run at each block (#83), and names for the slots of mappings.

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

To be planned. Candidates from the target, in no confirmed order: the effects of signatures (Permit, Seaport orders) and the names of all storage slots (ERC-8317 storage layout descriptors, mapping keys from the hashes of the run), the transaction builder and contract explorer, animated QR codes from air-gapped hardware wallets via [ERC-4527](https://eips.ethereum.org/EIPS/eip-4527) (the `eth-sign-request` Uniform Resources format used by Keystone, OneKey, and AirGap), Ledger signing, post-mining verification and activity history, address book, Firefox port. Also for later: a list of trusted attesters that ships with the app, so that Clear Signing works before the user picks any.
