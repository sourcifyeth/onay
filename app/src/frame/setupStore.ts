// The steps of the setup that the user closed without doing them. Saved
// in the webview, so a closed step stays closed.

import { parseDismissed, type SetupStep } from './home.ts'

const STORAGE_KEY = 'onay.setup'
const listeners = new Set<() => void>()
let dismissed: SetupStep[] | null = null

function read(): SetupStep[] {
  if (dismissed === null) {
    try {
      dismissed = parseDismissed(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'))
    } catch {
      dismissed = []
    }
  }
  return dismissed
}

function save(next: SetupStep[]) {
  dismissed = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // The change stays until the app closes.
  }
  for (const listener of listeners) listener()
}

export const setupStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot: read,
  dismiss: (step: SetupStep) => save(parseDismissed([...read(), step])),
  // Shows each closed step again.
  restore: () => save([]),
}
