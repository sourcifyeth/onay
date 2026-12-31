// The site that asks, as a chip: the icon of the site, its host, and a
// small seal on the top right corner. A hover says where Onay knows the
// site from.
//   known    on a public list              the icon, a blue seal
//   added    the user added it by hand     the first letter, a green seal
//   unknown  on no list                    a question mark, no seal
//   scam     a block list reports it       a warning mark, a red seal
// A phishing site copies the icon of the real one, so the icon proves
// nothing: the seal carries the fact.

import { useState } from 'react'
import { WarningIcon } from '../Icons.tsx'
import { Bang, Seal, Tick } from '../Icons.tsx'
import { Alert, Spinner } from './parts.tsx'
import type { SiteCheck } from './site.ts'
import { knownSiteStore } from './siteStore.ts'
import { dayText } from './words.ts'

// The icon that a list gives for the site. If it gives none, the first
// letter of the name of the site.
function SiteIcon({ host, src }: { host: string; src: string | null }) {
  const [failed, setFailed] = useState(false)
  if (src && !failed) {
    return (
      <img src={src} alt="" onError={() => setFailed(true)} className="h-5 w-5 shrink-0 rounded-full object-cover" />
    )
  }
  const letter = host.split('.').at(-2)?.[0]?.toUpperCase() ?? '?'
  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-700 text-[11px] font-semibold text-white">
      {letter}
    </span>
  )
}

const names = (lists: { name: string }[]) => lists.map((list) => list.name).join(' and ')

export function SiteMark({ host, site }: { host: string; site: SiteCheck | null }) {
  const state = site?.state ?? 'loading'
  const scam = state === 'scam'
  return (
    <span className="group relative inline-flex">
      <span
        tabIndex={0}
        className={`relative inline-flex cursor-default items-center gap-2 rounded-full py-1 pr-4 pl-1.5 text-base ring-1 outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400 ${
          scam ? 'bg-light-coral-100/60 ring-light-coral-400' : 'bg-white ring-gray-200'
        }`}
      >
        {state === 'loading' ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center">
            <Spinner />
          </span>
        ) : state === 'unknown' ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-400 text-[12px] font-semibold text-gray-500">
            ?
          </span>
        ) : scam ? (
          <WarningIcon className="h-5 w-5 shrink-0" />
        ) : (
          <SiteIcon host={host} src={site?.icon ?? null} />
        )}
        <span className={`font-semibold ${scam ? 'text-light-coral-800' : 'text-gray-900'}`}>{host}</span>
        {state !== 'unknown' && state !== 'loading' && (
          <span className="absolute -top-[3px] -right-[3px]">
            {state === 'known' && (
              <Seal className="text-[#1d9bf0]">
                <Tick />
              </Seal>
            )}
            {state === 'added' && (
              <Seal className="text-green-600">
                <Tick />
              </Seal>
            )}
            {scam && (
              <Seal className="text-light-coral-600">
                <Bang />
              </Seal>
            )}
          </span>
        )}
      </span>

      {/* The tooltip stays open while the pointer is on it, so that its button works. */}
      <span
        role="tooltip"
        className="invisible absolute top-full left-0 z-20 w-80 pt-2 text-left opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        <span className="block rounded-xl border border-gray-200 bg-white p-4 text-sm leading-relaxed font-normal text-gray-600 shadow-lg">
          {!site && <span className="block">Onay loads the lists of known sites and of phishing sites.</span>}
          {site?.state === 'known' && (
            <>
              <b className="block pb-1.5 font-semibold text-gray-900">A known site from these lists:</b>
              <ul className="list-disc pl-5">
                {site.lists.map((list) => (
                  <li key={list.name} className="py-0.5">
                    <span className="font-medium text-gray-900">{list.name}</span> · {list.what}
                  </li>
                ))}
              </ul>
            </>
          )}
          {site?.state === 'added' && (
            <>
              <b className="block pb-1.5 font-semibold text-gray-900">One of your known sites</b>
              {site.addedAt !== null && <span className="block">You added this site on {dayText(site.addedAt)}.</span>}
              <span className="block pt-1 text-xs text-gray-400">It is on no public list.</span>
              <button
                onClick={() => knownSiteStore.remove(host)}
                className="mt-3 text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-800"
              >
                Remove from my known sites
              </button>
            </>
          )}
          {site?.state === 'unknown' && (
            <>
              <b className="block pb-1.5 font-semibold text-gray-900">An unknown site</b>
              <span className="block">
                It is on none of your lists, and you did not add it. That is normal for a new or a small site.
              </span>
              <button
                onClick={() => knownSiteStore.add(host)}
                className="mt-3 rounded-lg bg-cerulean-blue-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-cerulean-blue-600"
              >
                Add to my known sites
              </button>
            </>
          )}
          {site?.state === 'scam' && (
            <>
              <b className="block pb-1.5 font-semibold text-light-coral-800">
                Reported as phishing on {site.blockLists.length === 1 ? 'this list' : 'these lists'}:
              </b>
              <ul className="list-disc pl-5">
                {site.blockLists.map((list) => (
                  <li key={list.name} className="py-0.5">
                    <span className="font-medium text-gray-900">{list.name}</span> · {list.what}
                  </li>
                ))}
              </ul>
            </>
          )}
          {site && site.missing.length > 0 && (
            <span className="mt-3 block border-t border-gray-100 pt-3 text-xs text-amber-700">
              {site.missing.length === 1 ? 'One list did not load' : `${site.missing.length} lists did not load`}:{' '}
              {site.missing.map((list) => `${list.name} (${list.reason})`).join(', ')}
            </span>
          )}
        </span>
      </span>
    </span>
  )
}

// One sentence under the first line, only for a site that a block list
// reports.
export function SiteLine({ site }: { site: SiteCheck | null }) {
  if (site?.state !== 'scam') return null
  return (
    <Alert tone="red" className="mt-3">
      <b className="font-semibold">
        {names(site.blockLists)} {site.blockLists.length === 1 ? 'reports' : 'report'} this site as phishing.
      </b>
    </Alert>
  )
}
