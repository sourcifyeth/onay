// Reads from a run of the app the values of a case that only the app can give: the result of its
// own simulation, its logs, and the answers of the lists and the explorers at the time of the run.
// The values go into `src/data/cases/app/<id>.json`, and the mock lays them over the case that
// `tools/cases/make.mjs` wrote. The page of the app imports its own modules again, so the values
// are the ones that the review shows.

/**
 * Runs in the page of the app, after the review settled. `request` is the signing request of the
 * case. Gives plain data: text and numbers.
 */
async function readReview(request) {
  const load = (path) => import(/* @vite-ignore */ path)
  const { verificationFor } = await load('/src/gates/verification.ts')
  const { contextFor } = await load('/src/context/store.ts')
  const { clearSigningFor } = await load('/src/clear-signing/store.ts')
  const { changesOf, allowancesOf, pricedTokens } = await load('/src/review/simulation.ts')
  const { listedOn, tokenListStore } = await load('/src/clear-signing/tokenLists.ts')
  const { fetchPrices } = await load('/src/context/prices.ts')
  const { accountRows, eventViews, callRows } = await load('/src/review/details.ts')
  const { coinOf } = await load('/src/rpc/catalog.ts')
  const { codeRows, hostOf } = await load('/src/review/chainState.ts')
  const contract = await load('/src/review/contract.ts')
  const { warningText, sourceOf, nameOf } = await load('/src/simulationCard.ts')
  const { argsOf, abiOfCall, clearViewOfCall } = await load('/src/review/transaction.ts')
  const { accountOf, siteOf } = await load('/src/review/request.ts')
  const { siteLists } = await load('/src/review/siteStore.ts')
  const { checkSite } = await load('/src/review/site.ts')
  const { checksum } = await load('/src/review/words.ts')

  const run = verificationFor(request)
  const verification = run.getSnapshot()
  const context = contextFor(request, run).getSnapshot()
  const clearSigning = verification.chain ? clearSigningFor(request, run).getSnapshot() : null
  const { contracts, chain, chainId } = verification
  const simulation = verification.simulation.status === 'passed' ? verification.simulation.value : null
  const you = accountOf(request) ?? '0x0000000000000000000000000000000000000000'
  const short = (hex) => `${hex.slice(0, 6)}…${hex.slice(-4)}`
  const remote = (address) => contract.remoteNameOf(context, address)
  const out = { rpc: chain ? hostOf(chain.executionRpc) : null }

  out.logs = {
    chain: verification.lines.filter((line) => line.source === chain?.mode).map((line) => line.text),
    simulation: verification.lines.filter((line) => line.source === 'evm').map((line) => line.text),
  }
  const bytesOf = (address) => {
    const found = contracts.find((item) => item.address === address.toLowerCase())
    return found?.helios.status === 'passed' ? (found.helios.value.code.length - 2) / 2 : 0
  }
  out.code = codeRows(verification, remote).map(({ name, address }) => ({ name, address, bytes: bytesOf(address) }))

  const host = siteOf(request)
  if (host) {
    const site = checkSite(host, await siteLists(), [])
    out.site = {
      host,
      state: site.state,
      ...(site.icon ? { icon: site.icon } : {}),
      lists: site.lists,
      blockLists: site.blockLists,
    }
  }

  // ----- the effects of the run -----
  const sources = { chainId: chainId ?? 0, listed: listedOn(tokenListStore.getSnapshot(), chainId ?? 0) }
  const effect = async (effects, owner) => {
    const prices = await fetchPrices(chainId, pricedTokens(effects), (url, init) => fetch(url, init), Date.now()).catch(
      () => null,
    )
    return {
      changes: changesOf(effects, sources, prices).map(({ sign, amount, token, usd }) =>
        token.address === null
          ? { sign, amount, symbol: token.symbol, usd, icon: token.icon ?? '' }
          : {
              sign,
              amount,
              symbol: token.symbol,
              name: token.name,
              token: token.address,
              ...(token.nft ? { nft: true } : { lists: token.lists }),
              usd,
              icon: token.nft ? '' : (token.icon ?? ''),
            },
      ),
      allowances: allowancesOf(effects, sources).map(({ amount, spender, token }) => ({
        amount,
        spender,
        token: token.symbol,
        tokenName: token.name,
        tokenAddress: token.address,
        tokenLists: token.lists,
        icon: token.icon ?? '',
      })),
      warnings: effects.warnings.map((warning) => ({
        title: warningText(warning, effects.tokens, owner),
        contract: checksum(warning.token),
        unverified: sourceOf(warning.token, contracts) === 'unverified',
      })),
    }
  }
  if (simulation) {
    if (simulation.effects.status === 'passed') out.effects = await effect(simulation.effects.value, 'you')
    const { account } = simulation
    if (account) {
      out.account = {
        address: checksum(account.address),
        name: nameOf(account.address, contracts, you),
        effects: account.effects.status === 'passed' ? await effect(account.effects.value, 'account') : null,
      }
    }
    const events = eventViews(simulation, contracts, you, remote)
    const coin = coinOf(verification.chainId)
    const calls = callRows(simulation, contracts, you, coin, remote)
    out.details = {
      read: { accounts: simulation.reads.accounts, slots: simulation.reads.slots },
      changes: accountRows(simulation, contracts, you, coin, remote).map((account) => ({
        ...account,
        implementation: account.implementation ?? undefined,
        slots: account.slots.map(({ slot, from, to, variables }) => ({
          slot,
          from,
          to,
          variables: variables.map(({ name, type, before, after }) => ({ name, type, before, after })),
        })),
      })),
      events: events.events,
      moreEvents: events.more,
      calls: calls.calls.map(({ value, error, ...call }) => ({
        ...call,
        ...(value ? { value } : {}),
        ...(error ? { error } : {}),
      })),
      moreCalls: calls.more,
    }
  }

  // ----- the call as the verified ABI decodes it, and the call inside it -----
  const rendering = clearSigning?.rendering ?? null
  const call = rendering?.kind === 'transaction' ? rendering.call : null
  if (call) {
    const abi = abiOfCall(call, contracts)
    const args = call.decoded && abi ? argsOf(abi, call.data) : null
    const by = call.decodedBy
    out.decoded =
      call.decoded && args
        ? {
            selector: call.decoded.selector,
            signature: call.decoded.signature,
            args: args.args,
            more: args.more,
            by:
              by && by.address !== call.to ? { name: by.name ?? 'the contract', address: checksum(by.address) } : null,
          }
        : null
    const inner = call.inner
    if (inner && !inner.delegatecall && inner.call.to && inner.call.data !== '0x') {
      const view = clearViewOfCall(inner.call)
      out.inner = {
        account: checksum(call.to),
        to: checksum(inner.call.to),
        clear: view && {
          intent: view.action,
          sentence: null,
          owner: view.owner,
          template: view.template ? view.template[0] : null,
          contractName: null,
          attested: view.attested,
          fields: view.fields.map(({ group, label, value, warning }) => ({ group, label, value, format: '', warning })),
          warnings: view.warnings,
        },
      }
    }
  }

  // ----- the contract of the request -----
  const named = contracts.find((item) => item.foundBy === 'request' && !item.implementationOf)
  if (named) out.logs.source = contract.checkLines(verification.lines, named.address)
  const code = named?.helios.status === 'passed' ? named.helios.value.code : '0x'
  if (named && code !== '0x' && !code.startsWith('0xef0100')) {
    const target = contract.targetOf(named, verification, context, you)
    const profile = context?.profiles[named.address]
    const hits = profile?.lists.state === 'known' ? profile.lists.value.hits : []
    const deployment = profile ? contract.deploymentOf(profile, coinOf(verification.chainId)) : null
    out.trustedLists = contract.trustedListsOf(hits)
    out.blockLists = contract.blockListsOf(hits)
    out.contract = {
      name: target.name,
      proxy: target.proxy,
      remote: target.remote.map(({ name, state, what, url }) => ({
        name,
        verified: state === 'verified',
        ...(what ? { what } : {}),
        url: url ?? '',
      })),
      source: target.facts,
      providers: profile ? contract.providersOf(profile) : [],
      deployerBlocks: (profile?.blocked ?? [])
        .filter((item) => item.of === 'deployer')
        .map((item) => `${item.source} reports the deployer of this contract: ${item.value}.`),
      ...(deployment
        ? {
            deployed: deployment.deployed,
            deployedBlock: deployment.block,
            creationTx: deployment.creationTx,
            balance: deployment.balance,
            deployer: deployment.deployer && {
              address: deployment.deployer.address,
              isContract: deployment.deployer.kind === null ? null : deployment.deployer.kind === 'a contract',
              sent: deployment.deployer.sent,
              first: deployment.deployer.first,
              balance: deployment.deployer.balance,
            },
          }
        : {}),
    }
    out.others = target.others.map(({ name, address, state, by }) => ({ name, address, state, by }))
  }
  return out
}

/**
 * Runs in the page of the app. Gives what the lists of the app say about each address: the hits of
 * the trusted lists and of the block lists, with the name that a list gives and the words of the
 * card. An address that no list holds is left out. The address book is not part of it.
 */
async function readKnown(request, addresses) {
  const load = (path) => import(/* @vite-ignore */ path)
  const { knownAs, listName, hitText } = await load('/src/address/known.ts')
  const { addressListStore } = await load('/src/context/lists.ts')
  const { tokenListStore } = await load('/src/clear-signing/tokenLists.ts')
  const { verificationFor } = await load('/src/gates/verification.ts')
  const { chainId } = verificationFor(request).getSnapshot()
  const sources = { book: [], lists: addressListStore.getSnapshot(), tokenLists: tokenListStore.getSnapshot() }
  const known = {}
  for (const address of addresses) {
    const { trusted, blocked } = knownAs(sources, chainId, null, address)
    if (trusted.length + blocked.length === 0) continue
    const name = listName(trusted)
    const hitOf = (hit) => ({ list: hit.list, label: hit.label === name ? name : '', text: hitText(hit) })
    known[address] = { trusted: trusted.map(hitOf), blocked: blocked.map(hitOf) }
  }
  return known
}

/**
 * The values of the app for one case, in the form of the overlay file. `base` is the case of the
 * generator: the lists are asked about each address that it or the run names.
 */
export async function adoptFrom(page, request, base) {
  const read = await page.evaluate(`(${readReview.toString()})(${JSON.stringify(request)})`)
  const named = JSON.stringify([base, read, request]).match(/0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g) ?? []
  const addresses = [...new Set(named.map((address) => address.toLowerCase()))].sort()
  const known = await page.evaluate(
    `(${readKnown.toString()})(${JSON.stringify(request)}, ${JSON.stringify(addresses)})`,
  )
  const overlay = { rpc: read.rpc, logs: read.logs }
  if (read.site) overlay.site = read.site
  if (read.effects) {
    overlay.changes = read.effects.changes
    overlay.allowanceAmounts = read.effects.allowances.map((allowance) => allowance.amount)
    overlay.eventWarnings = read.effects.warnings
  }
  if (read.account) overlay.account = read.account
  if (read.decoded !== undefined) overlay.decoded = read.decoded
  if (read.inner) overlay.inner = read.inner
  if (read.trustedLists) overlay.trustedLists = read.trustedLists
  if (read.blockLists) overlay.blockLists = read.blockLists
  if (read.contract) overlay.contract = read.contract
  if (read.others) overlay.others = read.others
  overlay.known = known
  overlay.details = { code: read.code, ...(read.details ?? {}) }
  return overlay
}
