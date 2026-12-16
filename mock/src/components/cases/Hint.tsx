// A text with a longer explanation that opens below it on hover or on focus.
import type { ReactNode } from 'react'

export function Hint({
  label,
  align = 'left',
  children,
}: {
  label: ReactNode
  /** the side of the label that the explanation lines up with */
  align?: 'left' | 'right'
  children: ReactNode
}) {
  return (
    <span className="group relative inline-flex">
      <span
        tabIndex={0}
        className="cursor-help rounded outline-none focus-visible:ring-2 focus-visible:ring-cerulean-blue-400"
      >
        {label}
      </span>
      <span
        role="tooltip"
        className={`invisible absolute top-full z-20 w-80 pt-2 text-left opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${
          align === 'right' ? 'right-0' : 'left-0'
        }`}
      >
        <span className="block rounded-xl border border-gray-200 bg-white p-4 text-sm leading-relaxed font-normal text-gray-600 shadow-lg">
          {children}
        </span>
      </span>
    </span>
  )
}
