// What a part of the review needs to open the panel on the right:
// `usePanel()({ title, body })`. Panel.tsx draws the panel.

import { createContext, useContext, type ReactNode } from 'react'

export type PanelContent = {
  title: string
  body: ReactNode
  // More room, for a panel with tables and long values.
  wide?: boolean
}

export const PanelContext = createContext<{
  content: PanelContent | null
  open: boolean
  show: (content: PanelContent) => void
  close: () => void
}>({ content: null, open: false, show: () => {}, close: () => {} })

export const usePanel = () => useContext(PanelContext).show

// A pointing hand with a small window that has a filled right pane.
const CURSOR_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='28' viewBox='0 0 32 28'>" +
  "<g transform='translate(1 0.500) scale(0.860)' stroke-linejoin='round' stroke-linecap='round'>" +
  "<path d='M6 14V4a2 2 0 0 1 4 0v5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v3a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.860-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820z' fill='white' stroke='%23111' stroke-width='1.600'/>" +
  "<path d='M10 9v3.500M14 10v2.500M18 11v1.500' fill='none' stroke='%23111' stroke-width='1.300'/>" +
  '</g>' +
  "<rect x='17' y='15.500' width='14' height='11' rx='2' fill='white' stroke='%23071E52' stroke-width='1.400'/>" +
  "<path d='M25 15.500h4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-4z' fill='%23159BFA' stroke='%23071E52' stroke-width='1.400'/>" +
  '</svg>'

// The mouse cursor over a link that opens the panel.
export const PANE_CURSOR = { cursor: `url("data:image/svg+xml,${CURSOR_SVG}") 8 2, pointer` }
