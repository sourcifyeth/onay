// The site that asks, as a chip: the icon of the site, its full address, and a small seal on the
// top right corner. The chip has four states. A hover says where Onay knows the site from.
//   known    on a public list              the icon of the site, a blue seal
//   added    the user added it by hand     the icon of the site, a green seal
//   unknown  on no list                    a question mark as the icon, no seal
//   scam     a block list reports it       a warning mark as the icon, a red seal
// The icon comes from the site. A phishing site copies the icon of the real one, so the icon
// proves nothing: the seal carries the fact.
import { useState, type ReactNode } from 'react'
import type { Site } from '../../data/cases/types'
import { WarningIcon } from '../Icons'

/** the seal of a site or of a token. `className` gives its color. */
export function Seal({
  className,
  size = 'h-4 w-4',
  children,
}: {
  className: string
  size?: string
  children: ReactNode
}) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${size} ${className}`} aria-hidden>
      <path
        fill="currentColor"
        stroke="#fff"
        strokeWidth="2.2"
        paintOrder="stroke"
        d="M12 1.5l2.6 2.1 3.3-.3 1 3.2 2.9 1.7-1.3 3 1.3 3.1-2.9 1.7-1 3.2-3.3-.3L12 22.5l-2.6-2.1-3.3.3-1-3.2-2.9-1.7 1.3-3.1-1.3-3 2.9-1.7 1-3.2 3.3.3z"
      />
      {children}
    </svg>
  )
}
export const Tick = () => (
  <path
    d="M7.8 12.3l2.8 2.8 5.6-5.9"
    fill="none"
    stroke="#fff"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)
export const Bang = () => (
  <>
    <path d="M12 7v6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="12" cy="16.8" r="1.5" fill="#fff" />
  </>
)

/** the icon of the site. If the site gives none, the first letter of its name. */
function SiteIcon({ host, src }: { host: string; src?: string }) {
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

/** the address of the site with its icon and its seal, for the first line of the review */
export function SiteMark({ site }: { site: Site }) {
  const { host, state } = site
  const scam = state === 'scam'
  return (
    <span className="group relative inline-flex">
      <span
        tabIndex={0}
        className={`relative inline-flex cursor-default items-center gap-2 rounded-full py-1 pr-4 pl-1.5 text-base ring-1 outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400 ${
          scam ? 'bg-light-coral-100/60 ring-light-coral-400' : 'bg-white ring-gray-200'
        }`}
      >
        {state === 'unknown' ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-400 text-[12px] font-semibold text-gray-500">
            ?
          </span>
        ) : scam ? (
          <WarningIcon className="h-5 w-5 shrink-0" />
        ) : (
          <SiteIcon host={host} src={site.icon} />
        )}
        <span className={`font-semibold ${scam ? 'text-light-coral-800' : 'text-gray-900'}`}>{host}</span>
        {state !== 'unknown' && (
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

      {/* the tooltip. It stays open while the pointer is on it, so that its button works. */}
      <span
        role="tooltip"
        className="invisible absolute top-full left-0 z-20 w-80 pt-2 text-left opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        <span className="block rounded-xl border border-gray-200 bg-white p-4 text-sm leading-relaxed font-normal text-gray-600 shadow-lg">
          {state === 'known' && (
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
          {state === 'added' && (
            <>
              <b className="block pb-1.5 font-semibold text-gray-900">One of your known sites</b>
              <span className="block">You added this site on 1 December 2026.</span>
              <span className="block pt-1 text-xs text-gray-400">It is on no public list.</span>
              <button className="mt-3 text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-800">
                Remove from my known sites
              </button>
            </>
          )}
          {state === 'unknown' && (
            <>
              <b className="block pb-1.5 font-semibold text-gray-900">An unknown site</b>
              <span className="block">
                It is on none of your lists, and you did not add it. That is normal for a new or a small site.
              </span>
              <button className="mt-3 rounded-lg bg-cerulean-blue-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-cerulean-blue-600">
                Add to my known sites
              </button>
            </>
          )}
          {scam && (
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
        </span>
      </span>
    </span>
  )
}

const names = (lists: { name: string }[]) => lists.map((list) => list.name).join(' and ')

/** one sentence under the first line, only for a site that a block list reports */
export function SiteLine({ site }: { site: Site }) {
  if (site.state !== 'scam') return null
  return (
    <p className="mt-3 flex items-start gap-2 rounded-lg bg-light-coral-100/50 px-3 py-2 text-sm text-gray-800 ring-1 ring-light-coral-300">
      <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <b className="font-semibold">
        {names(site.blockLists)} {site.blockLists.length === 1 ? 'reports' : 'report'} this site as phishing.
      </b>
    </p>
  )
}
