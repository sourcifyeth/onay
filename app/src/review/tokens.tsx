// A token on the review: its icon with a seal, and its details on hover.
// The seal says if a token list of the user holds the token.

import { useState, type ReactNode } from 'react'
import { Bang, Seal, Tick } from '../Icons.tsx'
import { CopyAddress } from './parts.tsx'
import { tokenState, type TokenView } from './simulation.ts'
import { UNKNOWN_COIN } from '../rpc/catalog.ts'

// Blue with a tick if a token list holds the token, amber with a mark if
// none does. The same form as the seal of the site.
export function TokenSeal({ known, size }: { known: boolean; size?: string }) {
  return (
    <Seal className={known ? 'text-[#1d9bf0]' : 'text-amber-500'} size={size}>
      {known ? <Tick /> : <Bang />}
    </Seal>
  )
}

// The icon of a token. If it does not load, the first letter of the
// symbol shows.
export function TokenIcon({ token, small = false }: { token: TokenView; small?: boolean }) {
  const [failed, setFailed] = useState(false)
  const state = tokenState(token)
  const size = small ? 'h-5 w-5' : 'h-6 w-6'
  return (
    <span className={`relative shrink-0 ${size}`}>
      {failed || !token.icon ? (
        // The letter stands for a picture, so it is not text of the page.
        <span
          aria-hidden
          data-letter={token.symbol[0]}
          className={`flex items-center justify-center rounded-full bg-gray-200 text-[11px] font-semibold text-gray-600 before:content-[attr(data-letter)] ${size}`}
        />
      ) : (
        <img
          src={token.icon}
          alt=""
          onError={() => setFailed(true)}
          className={`rounded-full object-contain ${size}`}
        />
      )}
      {state !== 'none' && (
        <span className="absolute -top-1.5 -right-1.5">
          <TokenSeal known={state !== 'unlisted'} />
        </span>
      )}
    </span>
  )
}

// The details of a token: where it is known from, and its full address.
// `asked` holds the names of the token lists of the user.
function TokenDetails({ token, asked }: { token: TokenView; asked: string[] }) {
  const state = tokenState(token)
  return (
    <span className="block cursor-default rounded-xl border border-gray-200 bg-white p-4 text-left text-sm leading-relaxed font-normal whitespace-normal text-gray-600 shadow-lg">
      <span className="flex items-center gap-2.5 pb-3">
        <TokenIcon token={token} />
        <span className="min-w-0">
          <b className="block font-semibold break-words text-gray-900">{token.name ?? token.symbol}</b>
          <span className="block text-xs text-gray-500">
            {token.symbol}
            {token.nft && ' · NFT collection'}
          </span>
        </span>
      </span>
      {state === 'native' && (
        <span className="flex items-start gap-2 text-gray-800">
          <span className="mt-0.5">
            <TokenSeal known size="h-[18px] w-[18px]" />
          </span>
          <span>
            The currency of the network. It is not a token contract, so it has no address and nobody can make a copy of
            it.
            <span className="block pt-1.5 text-xs text-gray-500">
              {token.symbol === UNKNOWN_COIN.symbol
                ? 'The chain list of the app has no coin for this network. Onay counts the amount with 18 decimals.'
                : 'Its name and its decimals come from the chain list of ethereum-lists/chains.'}
            </span>
          </span>
        </span>
      )}
      {state === 'listed' && (
        <>
          <span className="flex items-center gap-2 font-medium text-gray-900">
            <TokenSeal known size="h-[18px] w-[18px]" />
            Found in your token lists
          </span>
          <span className="flex flex-wrap gap-1.5 pt-2 pl-6">
            {token.lists.map((list) => (
              <span
                key={list}
                className="rounded-full bg-[#f1f5fc] px-2.5 py-0.5 text-xs font-medium text-gray-800 ring-1 ring-[#dbe4f5]"
              >
                {list}
              </span>
            ))}
          </span>
          {asked.length > token.lists.length && (
            <span className="block pt-1.5 pl-6 text-xs text-gray-500">
              Not in: {asked.filter((list) => !token.lists.includes(list)).join(', ')}
            </span>
          )}
        </>
      )}
      {state === 'unlisted' && (
        <span className="block rounded-lg bg-amber-50 px-3 py-2 text-gray-800 ring-1 ring-amber-300">
          <span className="flex items-center gap-2 font-semibold text-gray-900">
            <TokenSeal known={false} size="h-[18px] w-[18px]" />
            Not in your token lists
          </span>
          <span className="block pt-1">
            Anyone can make a token with any name and symbol. Compare the address with a source that you trust.
          </span>
          <span className="block pt-1.5 text-xs text-gray-500">
            {asked.length > 0 ? `Looked up in: ${asked.join(', ')}` : 'You have no token list.'}
          </span>
        </span>
      )}
      {state === 'none' && (
        <span className="block">
          Token lists hold only fungible tokens, so Onay did not look up this collection in them.
        </span>
      )}
      {token.address && (
        <span className="mt-3 block border-t border-gray-100 pt-3">
          <span className="flex items-center justify-between pb-1 text-xs text-gray-500">
            {token.nft ? 'Collection address' : 'Token address'}
            <CopyAddress address={token.address} />
          </span>
          <span className="block font-mono text-xs break-all text-gray-900 select-all">{token.address}</span>
        </span>
      )}
      {state !== 'native' && (
        <span className="block pt-3 text-xs text-gray-500">
          The name and the symbol are the answers of the token contract.
          {state === 'listed' && ' A token list is a claim of its publisher.'}
        </span>
      )}
    </span>
  )
}

// A token with its details on hover. The details line up with the row
// that holds the token: that row must be `relative`.
export function TokenHint({
  token,
  asked,
  align = 'left',
  className,
  children,
}: {
  token: TokenView
  asked: string[]
  // The side of the row that the details line up with.
  align?: 'left' | 'right'
  className: string
  children: ReactNode
}) {
  return (
    <span
      tabIndex={0}
      className={`group/token cursor-help rounded outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400 ${className}`}
    >
      {children}
      <span
        role="tooltip"
        className={`invisible absolute top-full z-20 -mt-2 w-96 max-w-[calc(100vw-3rem)] pt-2 opacity-0 transition-opacity group-hover/token:visible group-hover/token:opacity-100 group-focus-within/token:visible group-focus-within/token:opacity-100 ${
          align === 'right' ? 'right-0' : 'left-0'
        }`}
      >
        <TokenDetails token={token} asked={asked} />
      </span>
    </span>
  )
}
