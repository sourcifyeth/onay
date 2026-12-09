// A panel that slides in from the right edge of the app window, for a short explanation. Any part
// of the page can open it: `usePanel()({ title, body })`. The window draws it with <PanelHost />.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export interface PanelContent {
  title: string
  body: ReactNode
  /** more room, for a panel with tables and long values */
  wide?: boolean
}

const PanelContext = createContext<{
  content: PanelContent | null
  open: boolean
  show: (content: PanelContent) => void
  close: () => void
}>({ content: null, open: false, show: () => {}, close: () => {} })

export function PanelProvider({ children }: { children: ReactNode }) {
  // the content stays after the panel closes, so that it does not go blank while it slides out
  const [content, setContent] = useState<PanelContent | null>(null)
  const [open, setOpen] = useState(false)
  const show = (next: PanelContent) => {
    setContent(next)
    setOpen(true)
  }
  const close = useCallback(() => setOpen(false), [])
  return <PanelContext.Provider value={{ content, open, show, close }}>{children}</PanelContext.Provider>
}

/** opens the panel with a title and a body */
export const usePanel = () => useContext(PanelContext).show

/** closes the panel, for a page that changes under it */
export const useClosePanel = () => useContext(PanelContext).close

/** the panel itself. Its parent must be `relative` and have the size of the window content. */
export function PanelHost() {
  const { content, open, close } = useContext(PanelContext)
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])
  return (
    <div inert={!open} className={`absolute inset-0 z-40 overflow-hidden ${open ? '' : 'pointer-events-none'}`}>
      <div
        onClick={close}
        className={`absolute inset-0 bg-[#071E52]/20 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        role="dialog"
        aria-label={content?.title}
        className={`absolute inset-y-0 right-0 flex flex-col bg-white ${content?.wide ? 'w-[700px] max-w-[94%]' : 'w-[380px] max-w-[88%]'} transition-transform duration-300 ease-out ${
          // a closed panel has no shadow: the shadow would show at the edge of the window
          open ? 'translate-x-0 shadow-[-16px_0_40px_-16px_rgba(7,30,82,0.35)]' : 'translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-5">
          <h2 className="text-base font-semibold text-gray-900">{content?.title}</h2>
          <button
            onClick={close}
            aria-label="Close"
            className="-mt-1 -mr-2 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-gray-600">{content?.body}</div>
      </aside>
    </div>
  )
}

// a pointing hand with a small window that has a filled right pane: a click opens the panel on the right
const CURSOR_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='28' viewBox='0 0 32 28'>" +
  "<g transform='translate(1 0.500) scale(0.860)' stroke-linejoin='round' stroke-linecap='round'>" +
  "<path d='M6 14V4a2 2 0 0 1 4 0v5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v3a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.860-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820z' fill='white' stroke='%23111' stroke-width='1.600'/>" +
  "<path d='M10 9v3.500M14 10v2.500M18 11v1.500' fill='none' stroke='%23111' stroke-width='1.300'/>" +
  '</g>' +
  "<rect x='17' y='15.500' width='14' height='11' rx='2' fill='white' stroke='%23071E52' stroke-width='1.400'/>" +
  "<path d='M25 15.500h4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-4z' fill='%23159BFA' stroke='%23071E52' stroke-width='1.400'/>" +
  '</svg>'
/** the mouse cursor over a link that opens the panel */
export const PANE_CURSOR = { cursor: `url("data:image/svg+xml,${CURSOR_SVG}") 8 2, pointer` }

/** a link that opens the panel on the right: a dotted underline, and its own mouse cursor */
export function PaneLink({
  onClick,
  className = 'text-xs font-medium text-cerulean-blue-600 hover:text-cerulean-blue-700',
  children,
}: {
  onClick: () => void
  className?: string
  children: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      style={PANE_CURSOR}
      className={`rounded underline decoration-dotted underline-offset-4 outline-none hover:decoration-solid focus-visible:ring-2 focus-visible:ring-cerulean-blue-400 ${className}`}
    >
      {children}
    </button>
  )
}
