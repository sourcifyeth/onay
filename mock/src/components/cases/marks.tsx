// Small marks that several parts of the review use.

export function Spinner() {
  return (
    <span className="inline-block h-3 w-3 shrink-0 animate-spin rounded-full border-[1.5px] border-gray-300 border-t-cerulean-blue-500" />
  )
}

export const InfoIcon = () => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden>
    <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <path d="M8 7.2v4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="8" cy="4.8" r="0.95" fill="currentColor" />
  </svg>
)

/** a white tick in a filled circle, in the color of the text */
export const CheckMark = ({ className }: { className: string }) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} aria-hidden>
    <circle cx="8" cy="8" r="8" fill="currentColor" />
    <path
      d="M4.6 8.3l2.3 2.3 4.5-4.9"
      fill="none"
      stroke="#fff"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

/** a white exclamation mark in a filled circle, in the color of the text: a problem */
export const AlertMark = ({ className }: { className: string }) => (
  <svg viewBox="0 0 16 16" className={`shrink-0 ${className}`} aria-hidden>
    <circle cx="8" cy="8" r="8" fill="currentColor" />
    <path d="M8 4.2v4.6" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
    <circle cx="8" cy="11.6" r="1.1" fill="#fff" />
  </svg>
)
