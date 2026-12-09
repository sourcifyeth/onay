// The settings, in eight sections. A list on the left picks the section, so that no setting is at
// the end of one long page. In a narrow window the list is a row above the section.
import type { AppState, SettingsSection } from './state'
import { Chains } from './settings/Chains'
import { AddressBook, Lists } from './settings/Lists'
import { AppSection, Browser, ClearSigning } from './settings/Others'
import { Rpcs } from './settings/Rpcs'
import { Sources } from './settings/Sources'

const SECTIONS: { id: SettingsSection; name: string }[] = [
  { id: 'rpcs', name: 'RPCs' },
  { id: 'chains', name: 'Chains' },
  { id: 'sources', name: 'Data sources' },
  { id: 'book', name: 'Address Book' },
  { id: 'lists', name: 'Lists' },
  { id: 'clear-signing', name: 'Clear Signing' },
  { id: 'browser', name: 'Browser' },
  { id: 'app', name: 'App' },
]

export function SettingsTab({
  section,
  app,
  onApp,
  onSection,
}: {
  section: SettingsSection
  app: AppState
  onApp: (next: AppState) => void
  onSection: (section: SettingsSection) => void
}) {
  return (
    <div className="mx-auto w-full max-w-4xl @min-[800px]:grid @min-[800px]:grid-cols-[160px_minmax(0,1fr)] @min-[800px]:gap-x-8">
      <nav aria-label="Settings" className="pb-5 @min-[800px]:pb-0">
        <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-gray-500 uppercase">Settings</p>
        <ul className="flex flex-wrap gap-1 @min-[800px]:sticky @min-[800px]:top-[84px] @min-[800px]:flex-col">
          {SECTIONS.map((item) => (
            <li key={item.id}>
              <button
                onClick={() => onSection(item.id)}
                aria-current={item.id === section}
                className={`w-full cursor-pointer rounded-xl px-3 py-2 text-left transition-colors ${
                  item.id === section ? 'bg-white shadow-[0_6px_18px_-10px_rgba(7,30,82,0.3)]' : 'hover:bg-white/60'
                }`}
              >
                <span
                  className={`block text-sm font-medium ${item.id === section ? 'text-cerulean-blue-700' : 'text-gray-800'}`}
                >
                  {item.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex min-w-0 flex-col gap-5">
        {section === 'rpcs' && <Rpcs app={app} onApp={onApp} />}
        {section === 'chains' && <Chains app={app} onApp={onApp} onSection={onSection} />}
        {section === 'sources' && <Sources app={app} onApp={onApp} />}
        {section === 'book' && <AddressBook onLists={() => onSection('lists')} />}
        {section === 'lists' && <Lists />}
        {section === 'clear-signing' && <ClearSigning app={app} onApp={onApp} />}
        {section === 'browser' && <Browser app={app} onApp={onApp} />}
        {section === 'app' && <AppSection app={app} />}
      </div>
    </div>
  )
}
