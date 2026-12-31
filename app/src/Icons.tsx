// The trust icons of the mock (mock/src/components/Icons.tsx). Each is a
// solid shape with a symbol cut out through a mask, so it stays readable at
// small sizes and on any background. The color is part of the meaning.

import { useId, type ReactNode } from 'react'

type IconProps = {
  className?: string
  // Without a title, the icon is decoration and screen readers skip it.
  title?: string
}

function CutoutIcon({
  className = 'h-4 w-4',
  title,
  fillClass,
  shape,
  cutout,
}: IconProps & { fillClass: string; shape: ReactNode; cutout: ReactNode }) {
  const maskId = useId()
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <mask id={maskId}>
        <rect width="24" height="24" fill="white" />
        {cutout}
      </mask>
      <g className={fillClass} mask={`url(#${maskId})`}>
        {shape}
      </g>
    </svg>
  )
}

// A laptop with a check mark: checked on this machine.
export function LocallyVerifiedIcon(props: IconProps) {
  return (
    <CutoutIcon
      {...props}
      fillClass="fill-green-600"
      shape={
        <>
          <rect x="3.5" y="4" width="17" height="12" rx="1.5" />
          <rect x="1" y="17.5" width="22" height="2.5" rx="1.25" />
        </>
      }
      cutout={
        <path
          d="M7.75 9.75 10.75 12.75 16.25 7.25"
          fill="none"
          stroke="black"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      }
    />
  )
}

// A triangle with an exclamation mark: a warning.
export function WarningIcon(props: IconProps) {
  return (
    <CutoutIcon
      {...props}
      fillClass="fill-amber-500"
      shape={<path d="M10.27 3.5a2 2 0 0 1 3.46 0l8.66 15a2 2 0 0 1-1.73 3H3.34a2 2 0 0 1-1.73-3Z" />}
      cutout={
        <>
          <path d="M12 9v4.5" stroke="black" strokeWidth="3" strokeLinecap="round" />
          <circle cx="12" cy="17.75" r="1.5" fill="black" />
        </>
      }
    />
  )
}

// A cloud with an exclamation mark: from a third party, not checked here.
export function ThirdPartyIcon(props: IconProps) {
  return (
    <CutoutIcon
      {...props}
      fillClass="fill-yellow-500"
      shape={<path d="M6 19A4.5 4.5 0 1 1 7.01 10.12A5.5 5.5 0 1 1 17.97 11.03A4 4 0 1 1 18.5 19Z" />}
      cutout={
        <>
          <path d="M12 8v3" stroke="black" strokeWidth="3" strokeLinecap="round" />
          <circle cx="12" cy="16" r="1.5" fill="black" />
        </>
      }
    />
  )
}

// Two sheets: copy. It is not a trust mark, so it takes the color of the text.
export function CopyIcon({ className = 'h-3.5 w-3.5', title }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </svg>
  )
}

// The seal of a site or of a token. `className` gives its color.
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
