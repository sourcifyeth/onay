// The panel that slides in from the right edge of the window. A part of the
// review opens it with `usePanel()({ title, body })`. The page draws it with
// <PanelHost />.

import { useContext, useEffect, useState, type ReactNode } from 'react'
import { PANE_CURSOR, PanelContext, type PanelContent } from './panelContext.ts'

export function PanelProvider({ children }: { children: ReactNode }) {
  // The content stays after the panel closes, so that it does not go
  // blank while it slides out.
  const [content, setContent] = useState<PanelContent | null>(null)
  const [open, setOpen] = useState(false)
  const show = (next: PanelContent) => {
    setContent(next)
    setOpen(true)
  }
  return (
    <PanelContext.Provider value={{ content, open, show, close: () => setOpen(false) }}>
      {children}
    </PanelContext.Provider>
  )
}

// The panel covers the window below the header of the app.
export function PanelHost() {
  const { content, open, close } = useContext(PanelContext)
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])
  return (
    <div inert={!open} className={`fixed inset-0 z-40 overflow-hidden ${open ? '' : 'pointer-events-none'}`}>
      <div
        onClick={close}
        className={`absolute inset-0 bg-[#071E52]/20 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        role="dialog"
        aria-label={content?.title}
        className={`absolute inset-y-0 right-0 flex flex-col bg-white ${content?.wide ? 'w-[700px] max-w-[94%]' : 'w-[380px] max-w-[88%]'} transition-transform duration-300 ease-out ${
          // A closed panel has no shadow. The shadow would show at the edge of the window.
          open ? 'translate-x-0 shadow-[-16px_0_40px_-16px_rgba(7,30,82,0.35)]' : 'translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-5">
          <h2 className="text-base font-semibold text-gray-900">{content?.title}</h2>
          <button
            onClick={close}
            aria-label="Close"
            className="-mt-1 -mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-gray-600">{content?.body}</div>
      </aside>
    </div>
  )
}

// A link that opens the panel: a dotted underline, and its own cursor.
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
