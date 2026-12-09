// The Onay logo: the eye and the wordmark, as on onay.sh. The eye follows
// the cursor. With `alarm` the eye turns red and shivers, with drops of
// sweat: a block list reports the site, the contract or a spender.
// `OnayEye` is the eye alone, for a page that shows it large.

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'

// How far the pupil and the iris move, in units of the drawing.
const PUPIL_REACH = 17
const IRIS_REACH = 3
// The cursor must be this far away, in px, for the eye to look fully to the side.
const FULL_LOOK = 140

const NAVY = '#071E52'
const AZURE = '#159BFA'
const RED = '#e5383b'
const PINK = '#ffb3a8'
const WATER = '#58b8ff'

const STRAIGHT = { x: 0, y: 0 }

// Where the eye looks: a vector from -1 to 1 on each axis, toward the
// cursor. `center` is the center of the eye in the drawing, as a part of
// its width and of its height. With `follow` off, the eye looks straight.
function useLook(svg: RefObject<SVGSVGElement | null>, center: { x: number; y: number }, follow = true) {
  const [look, setLook] = useState({ x: 0, y: 0 })
  useEffect(() => {
    if (!follow || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const track = (event: MouseEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = svg.current?.getBoundingClientRect()
        if (!box) return
        const dx = event.clientX - (box.left + box.width * center.x)
        const dy = event.clientY - (box.top + box.height * center.y)
        const distance = Math.hypot(dx, dy)
        if (distance < 1) return setLook({ x: 0, y: 0 })
        const reach = Math.min(1, distance / FULL_LOOK)
        setLook({ x: (dx / distance) * reach, y: (dy / distance) * reach })
      })
    }
    const rest = () => setLook({ x: 0, y: 0 })
    window.addEventListener('mousemove', track)
    document.documentElement.addEventListener('mouseleave', rest)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('mousemove', track)
      document.documentElement.removeEventListener('mouseleave', rest)
    }
  }, [svg, center.x, center.y, follow])
  return follow ? look : STRAIGHT
}

// The eye has its center at (150, 145). The logo starts at (45, 40) and
// is 710 wide and 215 high.
const IN_LOGO = { x: 105 / 710, y: 105 / 215 }
const IN_EYE = { x: 0.5, y: 0.5 }

// The motions of the alarmed eye. They stop for a user who asks for less
// motion.
const KEYFRAMES = `
@keyframes onay-shiver { 0%,100% { transform: translateX(-4px) } 50% { transform: translateX(4px) } }
@keyframes onay-drop { 0% { transform: translate(0,0) scale(0.4); opacity: 0 } 25% { opacity: 1 } 100% { transform: translate(46px,-34px) scale(1); opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .onay-move { animation: none !important } }
`

const DROP = 'M 0 -15 C 9 -2 11 4 11 8 A 11 11 0 0 1 -11 8 C -11 4 -9 -2 0 -15 Z'

// The eye alone. It follows the cursor. With `sad` the iris is pink:
// something that Onay needs is missing.
export function OnayEye({ size, sad = false }: { size: number; sad?: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const look = useLook(svg, IN_EYE)
  const move = (reach: number): CSSProperties => ({
    transform: `translate(${look.x * reach}px, ${look.y * reach}px)`,
    transition: 'transform 90ms ease-out',
  })
  return (
    <svg ref={svg} width={size} height={size} viewBox="56 51 188 188" aria-hidden className="shrink-0">
      <circle cx="150" cy="145" r="89" fill={NAVY} />
      <g style={move(IRIS_REACH)}>
        <circle cx="150" cy="145" r="67" fill={sad ? PINK : AZURE} />
        <circle cx="150" cy="145" r="45" fill="#fff" />
        <g style={move(PUPIL_REACH)}>
          <circle cx="150" cy="145" r="21" fill={NAVY} />
          <circle cx="143" cy="138" r="4.7" fill="#fff" />
        </g>
      </g>
    </svg>
  )
}

// With `still` the eye does not follow the cursor: the page shows a large
// eye that does.
export function OnayLogo({
  height = 30,
  alarm = false,
  still = false,
}: {
  height?: number
  alarm?: boolean
  still?: boolean
}) {
  const svg = useRef<SVGSVGElement>(null)
  const look = useLook(svg, IN_LOGO, !still)
  const move = (reach: number): CSSProperties => ({
    transform: `translate(${look.x * reach}px, ${look.y * reach}px)`,
    transition: 'transform 90ms ease-out',
  })
  return (
    <svg
      ref={svg}
      width={(height * 710) / 215}
      height={height}
      viewBox="45 40 710 215"
      role="img"
      aria-label={alarm ? 'Onay, alarmed' : 'Onay'}
      className="overflow-visible"
    >
      {alarm && <style>{KEYFRAMES}</style>}
      <g className="onay-move" style={alarm ? { animation: 'onay-shiver 0.11s linear infinite' } : undefined}>
        <circle cx="150" cy="145" r="89" fill={alarm ? RED : NAVY} />
        <g style={move(IRIS_REACH)}>
          <circle cx="150" cy="145" r="67" fill={alarm ? PINK : AZURE} />
          <circle cx="150" cy="145" r="45" fill="#fff" />
          <g style={move(PUPIL_REACH)}>
            <circle cx="150" cy="145" r="21" fill={NAVY} />
            <circle cx="143" cy="138" r="4.7" fill="#fff" />
          </g>
        </g>
      </g>
      {alarm && (
        // Drops of sweat fly off the side of the eye.
        <g fill={WATER}>
          {[0, 0.35, 0.7].map((delay, i) => (
            <g key={delay} transform={`translate(${222 + i * 6} ${62 + i * 26})`}>
              <path
                className="onay-move"
                style={{ animation: `onay-drop 1.05s ease-out ${delay}s infinite` }}
                d={DROP}
              />
            </g>
          ))}
        </g>
      )}
      <g fill="none" stroke={NAVY} strokeWidth="24" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="339" cy="145" r="38" />
        <path d="M 418 184 V 145 C 418 120 432 107 454 107 C 477 107 489 122 489 145 V 184" />
        <circle cx="561" cy="145" r="38" />
        <path d="M 602 145 V 184" />
        <path d="M 642 113 C 649 150 666 176 684 180 C 704 184 717 152 724 113 M 724 113 C 716 164 701 205 679 227" />
      </g>
    </svg>
  )
}

// What the eye says in alarm: a red speech bubble under the eye. The user
// can close it.
export function ThreatBubble() {
  const [open, setOpen] = useState(true)
  if (!open) return null
  return (
    <span
      role="alert"
      className="onay-bubble absolute top-full left-[-8px] z-40 mt-2.5 flex items-center gap-1.5 rounded-lg bg-[#d92d30] py-1.5 pr-1.5 pl-3 text-xs font-medium whitespace-nowrap text-white shadow-[0_6px_16px_-6px_rgba(120,20,25,0.55)]"
      style={{ animation: 'onay-bubble-in 0.18s ease-out' }}
    >
      <style>{BUBBLE_KEYFRAMES}</style>
      <svg viewBox="0 0 14 7" className="absolute -top-[6px] left-[15px] h-[7px] w-[14px]" aria-hidden>
        <path d="M 0 7 L 7 0 L 14 7 Z" fill="#d92d30" />
      </svg>
      Potential threat detected
      <button
        onClick={() => setOpen(false)}
        aria-label="Close"
        className="flex h-5 w-5 items-center justify-center rounded text-sm leading-none text-white/80 hover:bg-white/20 hover:text-white"
      >
        ×
      </button>
    </span>
  )
}

// The bubble comes in with a short fade.
const BUBBLE_KEYFRAMES = `
@keyframes onay-bubble-in { from { opacity: 0; transform: translateY(-3px) } to { opacity: 1; transform: translateY(0) } }
@media (prefers-reduced-motion: reduce) { .onay-bubble { animation: none !important } }
`
