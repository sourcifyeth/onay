// What is behind the Onay window, for reference: a browser with the page of the site, and in the
// side panel of the browser a wallet with the signing request. All of it is drawn with CSS, and none
// of it belongs to Onay. The wallet is a made-up one, "Fox Wallet". The page of the site is a plain
// stand-in: it shows the name of the site and that it waits for the wallet.
import type { ReactNode } from 'react'
import type { RealCase } from '../../data/cases/types'
import { short } from './parts'

const SYSTEM = "[font-family:-apple-system,BlinkMacSystemFont,'Helvetica_Neue',sans-serif]"
const ACCENT = '#5b6ee1'

function BrowserChrome({ host }: { host: string }) {
  return (
    <div className={`shrink-0 bg-[#dfe3ea] ${SYSTEM}`}>
      <div className="flex h-10 items-end gap-2 px-3">
        <span className="flex gap-2 self-center pr-3">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        </span>
        <span className="flex h-8 w-60 items-center gap-2 rounded-t-lg bg-white px-3 text-xs text-gray-800">
          <span className="h-3.5 w-3.5 rounded-full" style={{ background: ACCENT }} />
          <span className="truncate">{host}</span>
          <span className="ml-auto text-gray-400">×</span>
        </span>
        <span className="pb-1.5 pl-1 text-lg leading-none text-gray-500">+</span>
      </div>
      <div className="flex h-10 items-center gap-3 bg-white px-3 text-gray-500">
        <span className="text-lg leading-none">←</span>
        <span className="text-lg leading-none text-gray-300">→</span>
        <span className="text-base leading-none">↻</span>
        <span className="flex h-7 flex-1 items-center gap-2 rounded-full bg-[#eef1f6] px-3.5 text-[13px] text-gray-800">
          <span className="text-[11px] text-gray-500">🔒</span>
          {host}
        </span>
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-orange-100 text-sm">🦊</span>
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white ring-1 ring-gray-200">
          <span className="flex h-4 w-4 items-center justify-center rounded-full border-[3px] border-[#071E52]">
            <span className="h-1 w-1 rounded-full bg-[#159BFA]" />
          </span>
        </span>
        <span className="text-lg leading-none">⋮</span>
      </div>
    </div>
  )
}

/** the page of the site: a stand-in that waits for the wallet */
function SitePage({ c }: { c: RealCase }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col bg-white">
      <div className="flex items-center gap-6 px-6 py-4 text-[15px] text-gray-500">
        <span className="flex items-center gap-2 text-lg font-semibold text-gray-900">
          <span className="h-6 w-6 rounded-full" style={{ background: ACCENT }} />
          {c.site.host}
        </span>
        <span className="ml-auto rounded-full bg-[#f4f4f7] px-3 py-2 font-mono text-xs text-gray-700">
          {short(c.from.address)}
        </span>
      </div>
      <div className="mx-auto w-[440px] max-w-full px-4 pt-10">
        <div className="rounded-3xl bg-[#f9f9fb] px-6 py-7 ring-1 ring-gray-100">
          <p className="text-2xl font-semibold text-gray-900">{c.clearSigning?.intent ?? c.title}</p>
          <div className="mt-4 space-y-2">
            <span className="block h-3 w-4/5 rounded-full bg-gray-200" />
            <span className="block h-3 w-3/5 rounded-full bg-gray-200" />
          </div>
          <p
            className="mt-6 flex items-center justify-center gap-2.5 rounded-2xl bg-[#eceefb] py-4 text-base font-semibold"
            style={{ color: ACCENT }}
          >
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#c9cff5] border-t-[#5b6ee1]" />
            {c.signature ? 'Sign in your wallet' : 'Confirm in your wallet'}
          </p>
        </div>
      </div>
    </div>
  )
}

const WalletRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3 py-2 text-[13px]">
    <span className="text-gray-500">{label}</span>
    <span className="min-w-0 text-right break-words text-gray-900">{children}</span>
  </div>
)

/** the wallet in the side panel of the browser, with the request that it asks the user to confirm */
function FoxWallet({ c }: { c: RealCase }) {
  const method = c.decoded
    ? c.decoded.signature.split('(')[0]
    : c.request.calldata === '0x'
      ? 'Transfer'
      : c.request.calldata.slice(0, 10)
  const typed = c.signature?.typedData
  return (
    <div className={`flex w-[340px] shrink-0 flex-col border-l border-gray-200 bg-[#f6f7f9] ${SYSTEM}`}>
      <div className="flex items-center gap-2 border-b border-gray-200 bg-white px-4 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-100 text-base">🦊</span>
        <span className="text-sm font-semibold text-gray-900">Fox Wallet</span>
        <span className="ml-auto rounded-full bg-[#eef1f6] px-2.5 py-1 text-[11px] text-gray-700">
          {c.network.name}
        </span>
      </div>
      <div className="flex-1 px-4 py-4">
        <p className="text-lg font-semibold text-gray-900">
          {c.signature ? 'Signature request' : 'Transaction request'}
        </p>
        <p className="pt-1 text-[13px] text-gray-500">{c.site.host}</p>
        {c.changes.length > 0 && (
          <div className="mt-4 rounded-xl bg-white px-4 py-2 ring-1 ring-gray-200">
            <p className="pt-1.5 text-[11px] font-medium tracking-wide text-gray-400 uppercase">Estimated changes</p>
            {c.changes.slice(0, 4).map((change, i) => (
              <WalletRow key={i} label={change.sign === '−' ? 'You send' : 'You receive'}>
                <span className={`font-medium ${change.sign === '−' ? 'text-[#d73847]' : 'text-[#1c8234]'}`}>
                  {change.sign} {change.amount} {change.symbol}
                </span>
              </WalletRow>
            ))}
          </div>
        )}
        <div className="mt-3 rounded-xl bg-white px-4 py-2 ring-1 ring-gray-200">
          <WalletRow label="Account">
            {c.from.name}
            <span className="block font-mono text-[11px] text-gray-500">{short(c.from.address)}</span>
          </WalletRow>
          {typed ? (
            <>
              <WalletRow label="Interacting with">
                <span className="font-mono text-xs">{short(String(typed.domain.verifyingContract))}</span>
              </WalletRow>
              <WalletRow label="Primary type">{typed.primaryType}</WalletRow>
            </>
          ) : c.signature ? null : (
            <>
              <WalletRow label="Interacting with">
                <span className="font-mono text-xs">{c.request.to ? short(c.request.to) : 'new contract'}</span>
              </WalletRow>
              <WalletRow label="Amount">{c.request.value}</WalletRow>
              <WalletRow label="Method">{method}</WalletRow>
            </>
          )}
        </div>
        {c.signature && (
          <div className="mt-3 rounded-xl bg-white px-4 py-2 ring-1 ring-gray-200">
            <p className="pt-1.5 text-[11px] font-medium tracking-wide text-gray-400 uppercase">Message</p>
            {typed ? (
              (c.signature.rows ?? [])
                .filter((row) => row.depth === 0)
                .slice(0, 6)
                .map((row, i) => (
                  <WalletRow key={i} label={row.name[0].toUpperCase() + row.name.slice(1)}>
                    <span className="font-mono text-[11px]">
                      {/^0x[0-9a-fA-F]{40}$/.test(row.value)
                        ? short(row.value)
                        : row.value.length > 24
                          ? `${row.value.slice(0, 22)}…`
                          : row.value || row.type}
                    </span>
                  </WalletRow>
                ))
            ) : (
              <p className="max-h-40 overflow-hidden py-2 text-[12px] leading-relaxed break-words whitespace-pre-wrap text-gray-900">
                {c.signature.text}
              </p>
            )}
          </div>
        )}
      </div>
      <div className="flex gap-3 border-t border-gray-200 bg-white px-4 py-3">
        <span className="flex-1 rounded-full py-2.5 text-center text-sm font-semibold text-gray-900 ring-1 ring-gray-300">
          Cancel
        </span>
        <span className="flex-1 rounded-full bg-gray-900 py-2.5 text-center text-sm font-semibold text-white">
          {c.signature ? 'Sign' : 'Confirm'}
        </span>
      </div>
    </div>
  )
}

/** the browser behind, and the Onay window on top of it */
export function Backdrop({ c, children }: { c: RealCase; children: ReactNode }) {
  return (
    <div className="relative flex min-w-0 flex-1 flex-col bg-white">
      <div className="absolute inset-0 isolate flex flex-col overflow-hidden">
        <BrowserChrome host={c.site.host} />
        <div className="flex min-h-0 flex-1">
          <SitePage c={c} />
          <FoxWallet c={c} />
        </div>
      </div>
      {/* a light veil, so that the Onay window reads as the front one */}
      <div className="absolute inset-0 bg-[#0b1530]/20" />
      <div className="absolute inset-0 z-10 flex items-start justify-center overflow-auto px-6 pt-14 pb-10">
        {children}
      </div>
    </div>
  )
}
