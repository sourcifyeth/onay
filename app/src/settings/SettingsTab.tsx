// The settings, in eight sections. A list on the left picks the section,
// so that no setting is at the end of one long page. In a narrow window
// the list is a row above the section.

import { useEffect } from 'react'
import { SECTIONS, type SettingsSection } from '../frame/tabs.ts'
import type { Snapshot } from '../messages.ts'
import type { SettingsField } from '../openSettings.ts'
import { Chains } from './Chains.tsx'
import { AddressBook, Lists } from './Lists.tsx'
import { AppSection, Browser, ClearSigning } from './Others.tsx'
import { Rpcs } from './Rpcs.tsx'
import { Sources } from './Sources.tsx'

export function SettingsTab({
  section,
  field,
  snapshot,
  errors,
  onSection,
}: {
  section: SettingsSection
  // A field that a link of the review asked for.
  field?: SettingsField
  snapshot: Snapshot | null
  errors: string[]
  onSection: (section: SettingsSection) => void
}) {
  // The field comes into view, and takes the focus.
  useEffect(() => {
    if (!field) return
    const target = document.getElementById(field)
    target?.scrollIntoView({ block: 'center' })
    target?.focus({ preventScroll: true })
  }, [field, section])

  return (
    <div className="mx-auto w-full max-w-4xl @min-[800px]:grid @min-[800px]:grid-cols-[160px_minmax(0,1fr)] @min-[800px]:gap-x-8">
      <nav aria-label="Settings" className="pb-5 @min-[800px]:pb-0">
        <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-gray-500 uppercase">Settings</p>
        <ul className="flex flex-wrap gap-1 @min-[800px]:sticky @min-[800px]:top-[84px] @min-[800px]:flex-col">
          {SECTIONS.map((item) => (
            <li key={item.id}>
              <button
                onClick={() => onSection(item.id)}
                aria-current={item.id === section ? 'page' : undefined}
                className={`w-full cursor-pointer rounded-xl px-3 py-2 text-left transition-colors ${
                  item.id === section ? 'bg-white shadow-[0_6px_18px_-10px_rgba(7,30,82,0.3)]' : 'hover:bg-white/60'
                }`}
              >
                <span
                  className={`block text-sm font-medium ${item.id === section ? 'text-cerulean-blue-700' : 'text-gray-800'}`}
                >
                  {item.label}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-col gap-5">
        {section === 'rpcs' && <Rpcs />}
        {section === 'chains' && <Chains onSection={onSection} />}
        {section === 'sources' && <Sources />}
        {section === 'book' && <AddressBook onLists={() => onSection('lists')} />}
        {section === 'lists' && <Lists />}
        {section === 'clear-signing' && <ClearSigning />}
        {section === 'browser' && <Browser snapshot={snapshot} errors={errors} />}
        {section === 'app' && <AppSection />}
      </div>
    </div>
  )
}
