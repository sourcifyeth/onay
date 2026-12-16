// The tabs of the app window: which page the window shows, and which
// page it shows after a tab closes or a request arrives. This module has
// no browser or Tauri calls, so the tests run it.

import type { SettingsField } from '../openSettings.ts'

export type SettingsSection = 'rpcs' | 'chains' | 'sources' | 'book' | 'lists' | 'clear-signing' | 'browser' | 'app'

export const SECTIONS: { id: SettingsSection; label: string }[] = [
  { id: 'rpcs', label: 'RPCs' },
  { id: 'chains', label: 'Chains' },
  { id: 'sources', label: 'Data sources' },
  { id: 'book', label: 'Address Book' },
  { id: 'lists', label: 'Lists' },
  { id: 'clear-signing', label: 'Clear Signing' },
  { id: 'browser', label: 'Browser' },
  { id: 'app', label: 'App' },
]

// The page that the window shows: the home page, the settings, the paste
// page, or the review of a request, by the key of the request.
export type Active =
  | { kind: 'home' }
  // `field`: a field that the section brings into view.
  | { kind: 'settings'; section: SettingsSection; field?: SettingsField }
  | { kind: 'paste' }
  | { kind: 'request'; key: string }

export const activeKey = (active: Active): string => (active.kind === 'request' ? active.key : active.kind)

const FIELD_SECTION: Record<SettingsField, SettingsSection> = { 'etherscan-key': 'sources', goplus: 'sources' }

// The section that holds a field of the settings.
export const sectionOf = (field: SettingsField): SettingsSection => FIELD_SECTION[field]

// The page after a tab closes. `keys` are the tabs before the close, in
// the order of the row. The tab on the right takes the place, then the
// tab on the left, then the home page.
export function afterClose(keys: string[], closed: string, active: Active): Active {
  if (active.kind !== 'request' || active.key !== closed) return active
  const at = keys.indexOf(closed)
  const rest = keys.filter((key) => key !== closed)
  const next = rest[at] ?? rest[at - 1]
  return next === undefined ? { kind: 'home' } : { kind: 'request', key: next }
}

// The page after the requests change. A new request takes the focus: the
// newest one, if more than one is new. A request that is gone gives its
// place as a closed tab does.
export function afterChange(active: Active, before: string[], now: string[]): Active {
  const fresh = now.filter((key) => !before.includes(key))
  if (fresh.length > 0) return { kind: 'request', key: fresh[fresh.length - 1] }
  let next = active
  let keys = before
  for (const gone of before.filter((key) => !now.includes(key))) {
    next = afterClose(keys, gone, next)
    keys = keys.filter((key) => key !== gone)
  }
  return next
}
