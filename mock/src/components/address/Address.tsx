// One address, as each place of the app shows it: a badge that says if the user knows it, the name
// from the address book, and the address. A hover, or the focus of the keyboard, opens its card.
//   in the address book   the blue book, the name of the user, the short address
//   on a trusted list     the blue seal, the name that the list gives (if it gives one), the short address
//   on no list             the name in the source code, if the place has it
//   on a block list       a red triangle, the address in red
//   looks like a known one  a red diamond, the address in red with a wavy line
//   not known             a grey question mark, the short address
// The badge is always in front. The name never stands in place of the address. One name shows: the
// name of the user, or else the name of a list, or else the name in the source code. The card has
// the name in the source code in each case.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BlockedBadge, BookBadge, LookAlikeBadge, TrustedBadge, UnknownBadge } from './badges'
import { AddressCard } from './Card'
import { listName, short, useKnown, useLookAlike } from './book'
import { useAddressStyle } from './style'

export type Look = 'tiny' | 'inline' | 'value' | 'tree' | 'big'

const LOOKS: Record<Look, { name: string; address: string; badge: string }> = {
  // the second line of a tab
  tiny: {
    name: 'font-sans text-[10px] leading-3 font-medium',
    address: 'font-mono text-[10px] leading-3',
    badge: 'h-[11px] w-[11px]',
  },
  // inside a sentence
  inline: {
    name: 'font-sans font-medium text-gray-900',
    address: 'font-mono text-xs text-gray-500',
    badge: 'h-3.5 w-3.5',
  },
  // a value of the ABI tab
  value: {
    name: 'font-sans text-[13px] font-medium text-gray-900',
    address: 'font-mono text-xs text-gray-700',
    badge: 'h-3.5 w-3.5',
  },
  // a row of the call tree
  tree: {
    name: 'font-sans text-xs font-medium text-gray-900',
    address: 'font-mono text-xs text-gray-700',
    badge: 'h-3 w-3',
  },
  // the address of the "Contract" section
  big: {
    name: 'font-sans text-base font-semibold text-gray-900',
    address: 'font-mono text-base text-gray-900',
    badge: 'h-[18px] w-[18px]',
  },
}

const CARD_WIDTH = 328

export function Address({
  address,
  look = 'inline',
  full = false,
  lists = false,
  plain = false,
  named = false,
  own,
  ownTitle,
  code,
  codeNote,
  fallback,
}: {
  address: string
  look?: Look
  /** the whole address, not the short form */
  full?: boolean
  /** the card also offers the lists of the user */
  lists?: boolean
  /** the place names the account itself, such as "From:" in a tab, so "You" is left out */
  plain?: boolean
  /**
   * the place writes the name of the address itself, such as the title of the "Contract" section.
   * The name of a list and "You" are then left out. The name of the user always shows.
   */
  named?: boolean
  /**
   * the name of the contract in its source code. It shows after the badge if neither the user nor
   * a list names the address. `ownTitle` says whose claim the name is.
   */
  own?: string | null
  ownTitle?: string
  /** the name in the source code, for a place that writes the name itself. Only the card shows it. */
  code?: string | null
  codeNote?: string
  /** the words in the place of a name, if nobody names the address */
  fallback?: string
}) {
  const { you, book, trusted, blocked } = useKnown(address)
  const style = LOOKS[look]
  const { cue, place: badgeAt } = useAddressStyle()
  const corner = badgeAt === 'top-left' || badgeAt === 'top-right'
  // A badge on a corner of the text is smaller.
  const size = corner
    ? look === 'big'
      ? 'h-3.5 w-3.5'
      : look === 'tiny'
        ? 'h-2 w-2'
        : 'h-[11px] w-[11px]'
    : style.badge
  // Not null: the address is not known, and it looks like one that the user knows.
  const alike = useLookAlike(address)
  const bad = blocked.length > 0
  const red = bad || alike !== null

  const trigger = useRef<HTMLSpanElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const over = useRef(false)
  const timer = useRef(0)
  const [open, setOpen] = useState(false)
  // The card keeps its side while it is open, so that it does not jump when its height changes.
  const [place, setPlace] = useState<{ left: number; top?: number; bottom?: number } | null>(null)
  const side = useRef<'below' | 'above' | null>(null)
  // After a change in the card, the card stays for a moment, so that the user sees the result.
  const hold = useRef(0)

  // The card is open while the pointer is on the address or on the card, and while one of them
  // has the focus. The answer comes a moment later, so that the pointer can go to the card.
  const settle = useCallback(() => {
    window.clearTimeout(timer.current)
    const check = () => {
      const wait = hold.current - Date.now()
      if (wait > 0) {
        timer.current = window.setTimeout(check, wait)
        return
      }
      const active = document.activeElement
      const focused = Boolean(trigger.current?.contains(active) || card.current?.contains(active))
      setOpen(over.current || focused)
    }
    timer.current = window.setTimeout(check, 160)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // The card is below the address. If the window has no room there, it is above.
  const measure = useCallback(() => {
    const anchor = trigger.current?.getBoundingClientRect()
    if (!anchor) return
    const height = card.current?.offsetHeight ?? 0
    const left = Math.max(8, Math.min(anchor.left - 10, window.innerWidth - CARD_WIDTH - 8))
    if (side.current === null && height > 0) {
      const fits = anchor.bottom + height <= window.innerHeight - 8
      side.current = fits || anchor.top - height < 8 ? 'below' : 'above'
    }
    const next =
      side.current === 'above' ? { left, bottom: window.innerHeight - anchor.top } : { left, top: anchor.bottom }
    setPlace((was) =>
      was && was.left === next.left && was.top === next.top && was.bottom === next.bottom ? was : next,
    )
  }, [])
  useLayoutEffect(() => {
    if (!open) {
      side.current = null
      return
    }
    measure()
    window.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    // the form and the answers of the card change its height
    const watch = new ResizeObserver(measure)
    if (card.current) watch.observe(card.current)
    return () => {
      window.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
      watch.disconnect()
    }
  }, [open, measure])

  const mark = bad ? (
    <BlockedBadge size={size} />
  ) : alike ? (
    <LookAlikeBadge size={size} />
  ) : book ? (
    <BookBadge size={size} />
  ) : trusted.length > 0 ? (
    <TrustedBadge size={size} />
  ) : you ? null : (
    <UnknownBadge size={size} />
  )
  // a block list and the book: both badges show
  const second = bad && book ? <BookBadge size={size} /> : null
  const inChip = badgeAt === 'chip-left' || badgeAt === 'chip-right'
  const badges =
    (mark || second) &&
    (corner ? (
      // An element with no width at the first or the last character: the badge hangs on that corner.
      <span className="relative inline-block h-0 w-0 align-baseline">
        <span
          className={`absolute bottom-[0.42em] flex gap-px [&>svg]:rounded-full [&>svg]:bg-white [&>svg]:ring-1 [&>svg]:ring-white ${
            badgeAt === 'top-left' ? 'right-0 translate-x-[25%]' : 'left-0 -translate-x-[25%]'
          }`}
        >
          {mark}
          {second}
        </span>
      </span>
    ) : (
      // no flex here: a flex item starts a new line in the copied text
      <span
        className={`whitespace-nowrap [&>svg]:inline-block [&>svg]:align-[-0.16em] [&>svg+svg]:ml-0.5 ${
          badgeAt === 'after' || badgeAt === 'chip-right' ? 'ml-1' : 'mr-1'
        }`}
      >
        {mark}
        {second}
      </span>
    ))
  const first = badgeAt === 'before' || badgeAt === 'top-left' || badgeAt === 'chip-left'
  const last = badgeAt === 'after' || badgeAt === 'top-right' || badgeAt === 'chip-right'
  // A line under the text. The wavy red line of a look-alike wins.
  const line = {
    dotted: 'underline decoration-dotted decoration-gray-400 underline-offset-[3px]',
    'dotted-all': 'underline decoration-dotted decoration-gray-400 underline-offset-[3px]',
    dashed: 'underline decoration-dashed decoration-gray-400 underline-offset-[3px]',
    solid: 'underline decoration-gray-300 underline-offset-[3px]',
  }[cue as string]
  const box =
    cue === 'chip' || inChip
      ? `box-decoration-clone rounded-md ${look === 'tiny' ? 'px-1 py-px' : 'px-1.5 py-0.5'} ${bad || alike ? 'bg-light-coral-100 hover:bg-light-coral-200' : 'bg-black/[0.05] hover:bg-black/[0.1]'}`
      : cue === 'outline'
        ? `box-decoration-clone rounded-md px-1.5 py-0.5 ring-1 ${bad || alike ? 'ring-light-coral-300' : 'ring-gray-300'} hover:bg-gray-50`
        : '-mx-0.5 rounded px-0.5 hover:bg-black/[0.06]'
  const room = badgeAt === 'top-left' ? 'ml-[0.7em]' : badgeAt === 'top-right' ? 'mr-[0.7em]' : ''
  // One name shows. The name of the user wins over the name of a list, and the name of a list
  // wins over the name in the source code.
  const given = book?.name || (named ? null : listName(trusted))
  const source = given ? null : (own ?? null)
  const silent = named || Boolean(own)
  const name =
    [you && !plain && !silent ? 'You' : null, given].filter(Boolean).join(' · ') || (silent ? '' : (fallback ?? ''))
  const status = bad
    ? 'reported by a block list'
    : alike
      ? 'potential address poisoning: it looks like an address that you know, and is another address'
      : book
        ? 'in your Address Book'
        : trusted.length > 0
          ? 'on a trusted list'
          : you
            ? 'your account'
            : 'not known'

  return (
    <span
      className="inline"
      onMouseEnter={() => {
        over.current = true
        settle()
      }}
      onMouseLeave={() => {
        over.current = false
        settle()
      }}
      onFocus={settle}
      onBlur={settle}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        over.current = false
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
        hold.current = 0
        window.clearTimeout(timer.current)
        setOpen(false)
      }}
    >
      <span
        ref={trigger}
        tabIndex={0}
        role="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${source ? `${source}, ` : ''}${name ? `${name}, ` : ''}${address}, ${status}`}
        className={`cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400 ${box} ${room} ${
          open ? '!bg-black/[0.1]' : ''
        }`}
      >
        {first && badges}
        {source && (
          <>
            <span title={ownTitle} className={style.name}>
              {source}
            </span>{' '}
          </>
        )}
        {name && (
          <>
            <span
              className={`${style.name} ${bad ? '!text-light-coral-800' : ''} ${cue === 'dotted-all' && !alike ? line : ''}`}
            >
              {name}
            </span>{' '}
          </>
        )}
        {badgeAt === 'between' && badges}
        <span
          className={`${style.address} ${full ? 'break-all' : 'whitespace-nowrap'} ${
            red ? '!text-light-coral-800' : cue === 'blue' ? '!text-cerulean-blue-600' : ''
          } ${alike ? 'underline decoration-light-coral-400 decoration-wavy underline-offset-[3px]' : (line ?? '')}`}
        >
          {full ? address : short(address)}
        </span>
        {cue === 'caret' && (
          <svg viewBox="0 0 10 10" className="ml-0.5 inline-block h-2 w-2 align-[0.05em] text-gray-400" aria-hidden>
            <path
              d="M2 3.6 5 6.6 8 3.6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        {cue === 'dots' && (
          <svg viewBox="0 0 12 10" className="ml-0.5 inline-block h-2 w-2.5 align-[0.05em] text-gray-400" aria-hidden>
            <circle cx="2" cy="5" r="1.2" fill="currentColor" />
            <circle cx="6" cy="5" r="1.2" fill="currentColor" />
            <circle cx="10" cy="5" r="1.2" fill="currentColor" />
          </svg>
        )}
        {last && badges}
      </span>
      {open &&
        createPortal(
          <div
            ref={card}
            role="dialog"
            aria-label={`About the address ${address}`}
            style={{
              left: place?.left ?? 0,
              top: place?.top,
              bottom: place?.bottom,
              width: CARD_WIDTH,
              visibility: place ? 'visible' : 'hidden',
            }}
            className="fixed z-50 py-1.5"
          >
            <div className="rounded-xl border border-gray-200 bg-white p-3.5 shadow-[0_14px_36px_-10px_rgba(7,30,82,0.35)]">
              <AddressCard
                address={address}
                lists={lists}
                code={code ?? own}
                codeNote={code ? codeNote : ownTitle}
                onDone={() => {
                  hold.current = Date.now() + 1800
                  settle()
                }}
              />
            </div>
          </div>,
          document.body,
        )}
    </span>
  )
}
