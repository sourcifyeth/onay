// The results of the checks of Onay for one request, as text for an AI.
// This module has no browser or Tauri calls, so the tests run it as it
// is.

import { fieldsOf } from '../compare/fields.ts'
import type { Effects } from '../gates/effects.ts'
import { UNKNOWN } from '../gates/simulation.ts'
import { blockListsOf, providersOf, remoteNameOf, targetOf, trustedListsOf } from './contract.ts'
import { chainStateOf } from './chainState.ts'
import type { Review } from './context.ts'
import { callRows, eventViews } from './details.ts'
import { accountOf, siteOf } from './request.ts'
import { recognisedOf, signInOf } from './signature.ts'
import { allowancesOf, changesOf, type TokenSources } from './simulation.ts'
import type { SiteCheck } from './site.ts'
import { clearViewOf, clearViewOfCall } from './transaction.ts'
import { coinOf } from '../rpc/catalog.ts'

// A big number as text, so that the JSON keeps each digit.
const plain = (_key: string, value: unknown) => (typeof value === 'bigint' ? value.toString() : value)

// The results of the checks of Onay for this request, as text for an AI.
export function checksOf(review: Review, site: SiteCheck | null, sources: TokenSources): string {
  const { request, verification, clearSigning, context, tally } = review
  const { contracts } = verification
  const you = accountOf(request) ?? UNKNOWN
  const simulation = verification.simulation.status === 'passed' ? verification.simulation.value : null
  const effects = simulation?.effects.status === 'passed' ? simulation.effects.value : null
  const account = simulation?.account ?? null
  const accountEffects = account?.effects.status === 'passed' ? account.effects.value : null
  const changes = (of: Effects) =>
    changesOf(of, sources, null).map(({ sign, amount, token }) => ({
      sign,
      amount,
      symbol: token.symbol,
      token: token.address,
      inYourTokenLists: token.lists,
    }))
  const rendering = clearSigning?.rendering ?? null
  const calls =
    rendering?.kind === 'transaction' ? [rendering.call] : rendering?.kind === 'batch' ? rendering.calls : []
  const typed = rendering?.kind === 'typedData' ? rendering : null
  const views = typed
    ? [clearViewOf(typed.display, typed.source, typed.attested, typed.attestationError)]
    : calls.map(clearViewOfCall)
  const named = contracts.filter((contract) => contract.foundBy === 'request' && !contract.implementationOf)
  const fields = fieldsOf(request)
  const failed = simulation?.calls.find((call) => call.error !== null)
  const signature = fields.kind === 'typedData' || fields.kind === 'message'
  const recognised = recognisedOf(request)
  const signIn =
    fields.kind === 'message' && fields.text !== null ? signInOf(fields.text, siteOf(request), fields.signer) : null
  return JSON.stringify(
    {
      site: site
        ? { host: site.host, state: site.state, lists: site.lists, blockLists: site.blockLists }
        : { host: siteOf(request), state: 'not checked' },
      network: { chainId: verification.chainId, name: verification.chain?.name ?? null },
      request: { method: request.method, params: request.params },
      compare:
        fields.kind === 'message'
          ? { ...fields, bytes: undefined }
          : fields.kind === 'typedData'
            ? { ...fields, json: undefined }
            : fields,
      chainData: { state: chainStateOf(verification, tally).title, block: verification.head?.block ?? null },
      clearSigning: views.map((view) => view ?? 'no descriptor for this contract'),
      abiDecoded: calls.map((call) => call.decoded ?? 'no ABI'),
      simulation: simulation
        ? {
            block: simulation.header.number,
            reverted: failed?.error ?? null,
            tokenBalanceChanges: effects ? changes(effects) : 'not read',
            allowances: effects ? allowancesOf(effects, sources) : 'not read',
            // The smart account that the request acts for, such as a Safe.
            smartAccount: account
              ? {
                  address: account.address,
                  tokenBalanceChanges: accountEffects ? changes(accountEffects) : 'not read',
                  allowances: accountEffects ? allowancesOf(accountEffects, sources) : 'not read',
                }
              : undefined,
            calls: callRows(simulation, contracts, you, coinOf(verification.chainId), (address) =>
              remoteNameOf(context, address),
            ).calls,
            events: eventViews(simulation, contracts, you, (address) => remoteNameOf(context, address)).events,
          }
        : signature
          ? 'none: a signature runs nothing on the chain'
          : `not simulated: ${verification.simulation.status}`,
      // What the one who holds the signature can do with it, for a form
      // that Onay knows.
      signature: signature
        ? {
            knownForm: recognised?.label ?? 'none',
            units: recognised
              ? 'each amount is in the smallest unit of its token, and each time is in seconds'
              : undefined,
            gives: recognised ?? undefined,
            signIn: signIn ?? undefined,
          }
        : undefined,
      contracts: named.map((contract) => {
        const target = targetOf(contract, verification, context, you)
        const profile = context?.profiles[contract.address]
        const hits = profile?.lists.state === 'known' ? profile.lists.value.hits : []
        return {
          ...target,
          trustedLists: trustedListsOf(hits),
          blockLists: blockListsOf(hits),
          securityProviders: profile ? providersOf(profile) : 'not asked',
        }
      }),
    },
    plain,
    2,
  )
}
