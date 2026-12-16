// The five badges of an address. Each one has its own form and its own
// color, so a small badge still reads: a light blue seal, a blue book, a
// red triangle, a red diamond, a grey circle.

import { Seal, Tick } from '../Icons.tsx'

type BadgeProps = { size?: string }

// A trusted list holds the address.
export const TrustedBadge = ({ size = 'h-3.5 w-3.5' }: BadgeProps) => (
  <Seal className="text-[#1d9bf0]" size={size}>
    <Tick />
  </Seal>
)

// The address is in the address book of the user.
export const BookBadge = ({ size = 'h-3.5 w-3.5' }: BadgeProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 text-cerulean-blue-600 ${size}`} aria-hidden>
    <rect x="1.8" y="0.8" width="12.8" height="14.4" rx="2.4" fill="currentColor" />
    <path d="M4.5 0.8v14.4" stroke="#fff" strokeWidth="1" opacity="0.5" />
    <circle cx="9.6" cy="5.9" r="2" fill="#fff" />
    <path d="M6.1 12.1c.5-2.1 1.8-3 3.5-3s3 .9 3.5 3z" fill="#fff" />
  </svg>
)

// A block list reports the address.
export const BlockedBadge = ({ size = 'h-3.5 w-3.5' }: BadgeProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 text-[#d92d30] ${size}`} aria-hidden>
    <path d="M6.7 1.7a1.5 1.5 0 0 1 2.6 0l6 10.6a1.5 1.5 0 0 1-1.3 2.2H2a1.5 1.5 0 0 1-1.3-2.2z" fill="currentColor" />
    <path d="M8 5.6v3.9" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
    <circle cx="8" cy="12" r="1" fill="#fff" />
  </svg>
)

// The address looks like one that the user knows, and is another one.
export const LookAlikeBadge = ({ size = 'h-3.5 w-3.5' }: BadgeProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 text-[#d92d30] ${size}`} aria-hidden>
    <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.9" transform="rotate(45 8 8)" fill="currentColor" />
    <path
      d="M4.7 6.9c1.1-1.1 2.2-1.1 3.3 0s2.2 1.1 3.3 0M4.7 9.9c1.1-1.1 2.2-1.1 3.3 0s2.2 1.1 3.3 0"
      fill="none"
      stroke="#fff"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
  </svg>
)

// No list and no book entry.
export const UnknownBadge = ({ size = 'h-3.5 w-3.5' }: BadgeProps) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${size}`} aria-hidden>
    <circle cx="8" cy="8" r="7.3" fill="#eef0f3" stroke="#9ca3af" strokeWidth="1.1" />
    <path
      d="M5.9 6.3c0-1.2.9-2.1 2.2-2.1s2.2.8 2.2 1.9c0 1.7-2.1 1.7-2.1 3.4"
      fill="none"
      stroke="#4b5563"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="8.2" cy="11.9" r="0.95" fill="#4b5563" />
  </svg>
)
