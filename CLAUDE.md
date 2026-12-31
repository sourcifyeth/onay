# Onay

A local signing companion: a desktop app with a thin browser extension that gives every transaction a second, independent check before the wallet signs. It is view only and holds no keys. Read `PLAN.md` before doing anything: it is the plan of record and a living document (edit it in place; updates replace content, never append sections).

## What this repo is

A from-zero build. Every line that enters this repo is written deliberately and reviewed; no vibecoded code outside `mock/`.

## Layout

- `PLAN.md` — the plan of record.
- `README.md` — how to run and build everything, for development and production. Keep it current when commands change.
- `mock/` — Vite + React + TypeScript playground (client-only, no SSR). The one place where vibecoding is allowed: Version 0's whole UX is mocked here with fake data, and the app takes its UI from the mock one feature at a time. The review page of the mock (`mock/swap.html`) shows real mainnet transactions as cases: `mock/tools/cases/` generates them, and `mock/tools/compare/` runs the app on each case and compares the two pages. The app window of the mock is `mock/frame.html`: the tab row, the home page and the settings. `mock/addresses.html` is the gallery of the address badges, the address card and the address poisoning warning.
- `app/` — the Tauri app: Vite + React + TypeScript webview in `app/src/`, Rust in `app/src-tauri/`, and the native messaging relay crate in `app/relay/`. One Cargo workspace at `app/Cargo.toml`, lockfile committed. In the webview, `src/frame/` is the window (tab row, home page, paste page), `src/settings/` the settings, `src/review/` the review page, and `src/rpc/` the chain list and the RPC settings; `node tools/chains/pull.mjs` in `app/` writes the chain list `src/rpc/catalogData.ts` from the chain file of Sourcify. `app/README.md` explains the architecture.
- `extension/` — the Chrome extension (Manifest V3). Zero runtime dependencies: TypeScript compiled by `tsc` into plain ES modules in `extension/dist/`, no bundler. `inpage.ts`, `walletconnect.ts`, and `content.ts` are plain scripts, not modules: no imports or exports, types through `import('./messages.ts')`. `extension/README.md` explains the architecture.
- `site/` — the download page at onay.sh: Vite + Tailwind, no React, no script at view time. The build reads the releases from the GitHub API (`site/releases.mjs`) and renders them into `index.html` (`site/src/releases.ts`). Cloudflare Pages builds and hosts it. Its look follows the Onay logo (navy #071e52, azure #159bfa, IBM Plex Sans), not the Sourcify tokens.
- `testdata/` — test vectors that the Rust and the TypeScript implementation of the encrypted channel must both match.
- `extension/key.pem` (gitignored) is the private key behind the `key` field in `extension/manifest.json`. It fixes the extension ID to `iobfgkmfcccohihielbadfbebklmbdbp`, which the app's host manifest allowlists. Back it up; never commit it.

## Rules

- Package manager is pnpm (workspace root). Supply-chain guardrails are non-negotiable: `minimumReleaseAge` stays in `pnpm-workspace.yaml`, lifecycle scripts stay disabled, lockfile committed. The one exception from the release age is `@ethereum-sourcify/clear-signing`, Sourcify's own library. For Rust, the same seven days stay as `global-min-publish-age` in `app/.cargo/config.toml`; a younger version only for a security fix, with `CARGO_RESOLVER_INCOMPATIBLE_PUBLISH_AGE=allow` on that one command and the reason in the commit. Do not add dependencies casually; prefer zero-dep solutions, especially for anything that will ship in the extension.
- UI style must match the Sourcify projects (sourcify.dev, verify.sourcify.dev, repo.sourcify.dev). The design tokens in `mock/src/index.css` (IBM Plex Sans/Mono, VT323, cerulean-blue #2b50aa, light-coral #ff858d) are copied from `~/Projects/repo.sourcify.dev/src/app/globals.css`; check that repo when in doubt about look and feel.
- Messages that cross a layer boundary (popup, service worker, page script, relay, app, webview) get explicit TypeScript types in one shared file per package, such as `extension/src/messages.ts`, imported with `import type` on both sides. Where the other side is Rust, the type names the Rust struct it mirrors. Types are not validation: check at runtime whatever comes from an untrusted sender.
- Data that the app shows but did not check on this machine (a token list, a registry profile, the answer of an explorer, an RPC answer without proof) is marked as the claim of its source. On the review page (`app/src/review/`) the mark is words, not an icon on each value: the text next to the value, its hover, or the panel names the source, and a value that this machine checked says so ("Source code verified", "Proven by the Helios light client"). The name, symbol and decimals of a token in the effects of the simulation are the answers of its own code in the local run: the hover of the token says that they are the claim of the token contract. In the settings, the yellow third-party icon (`ThirdPartyIcon` in `app/src/Icons.tsx`) marks such data, and the text next to it says whose claim it is. One exception: the release status of the app (the line on the home page and the App section of the settings) shows no icon, though it comes from GitHub. It is not data of a review, and its only link goes to the fixed page onay.sh.
- Write a comment only when it is necessary. Keep each comment short.
- Write each comment in ASD-STE100 Simplified Technical English: short sentences, active voice, simple tenses, and one topic for each sentence.
- The user tests interactive UIs by hand: deliver, then ask for feedback; don't click through flows with browser tooling.
- Prose style in docs: no em dashes, no hard-wrapped paragraphs (one paragraph = one line), expand acronyms on first use.

## Testing

- Every module with logic gets unit tests in the same change: one module, everything outside it replaced by a fake, next to the code. A `#[cfg(test)]` block in Rust, `extension/test/` with `node --test` for the extension.
- Keep logic apart from the platform so that it can run under test. Rust modules take a closure or a trait for the system call they need (`peer.rs` takes the file owner lookup, `link.rs` takes the peer verdict). TypeScript modules take the browser or Tauri calls as parameters (`link.ts` takes the port and the store), and the pure parts of a module live in functions with no imports of `chrome` or `@tauri-apps/api`.
- Integration tests cover the places where real parts can disagree: the link over a socket pair, the relay binary in `relay/tests/`, the built `dist/inpage.js` and `dist/walletconnect.js` inside a fake page. They run the real artifact where a fake would hide a difference.
- Two implementations of one protocol must match shared vectors. `testdata/` holds them, and a third, independent script generates them. Both test suites check them.
- Prefer the built-in runners: Rust's test harness, Node's `node --test` with type stripping. Add Vitest to the app only when a React component needs a test.
- No browser-driven tests. The user tests interactive UIs by hand.
- CI runs all of it: `cargo test`, `pnpm -r test`, clippy, rustfmt, lint, and the format check.

## Commands

- `pnpm install` — install everything (workspace).
- `pnpm format` — format all JavaScript, TypeScript, JSON, CSS, YAML, TOML, and Markdown files with oxfmt (`.oxfmtrc.json`); `pnpm format:check` is what CI runs.
- `pnpm --filter mock dev` — run the mock app (also available as the `onay-mock` launch.json preview, port 5199).
- `pnpm --filter mock build` — typecheck + build the mock.
- `pnpm --filter app tauri dev` — run the app (needs the Tauri Linux prerequisites: webkit2gtk 4.1 dev headers and friends).
- `pnpm --filter app build` — typecheck + build the app webview only.
- `pnpm --filter app test` — type-check and run the webview tests with `node --test` (pure modules only, no React).
- `pnpm --filter extension build` — build the extension into `extension/dist/`; load that folder unpacked in Chrome (its ID must match the one above).
- `pnpm --filter app bundle` — production package of the app with the relay inside (`app/target/release/bundle/`). Bundle settings live in `app/src-tauri/tauri.bundle.conf.json`, kept out of the main config so `tauri dev` needs no packaged relay.
- `pnpm --filter extension package` — store zip of the extension (`extension/onay-extension.zip`), without the `key` field. `pnpm --filter extension package:first` adds `key.pem` to it, for the first upload to the store only.
- `pnpm version:set app|extension X.Y.Z` — write the version of one package into every file that holds it; `--check` before the arguments only verifies it, as the release workflow does.
- `pnpm test` — run the tests of `scripts/` with `node --test`.
- `pnpm --filter site dev` — run the download page (port 5198); `build` writes `site/dist/`; both call the GitHub API once. `test` runs its tests.
- `pnpm --filter extension test` — build, type-check the tests, and run them with `node --test`.
- `cargo build` in `app/` — build the Rust workspace (app and relay).
- `cargo test` in `app/` — run the Rust tests.
- `cargo deny check` in `app/` — advisories, licenses, sources, bans; same as CI (`cargo install --locked cargo-deny` once).
