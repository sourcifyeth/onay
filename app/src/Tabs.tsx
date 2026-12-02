// Tabs inside a card. Taken from the mock.

import { useState, type ReactNode } from 'react'

// The selection is the label, so that a list that changes keeps it when
// it can. Until the user chooses a tab that the list has, `first` shows,
// or the first tab.
export function Tabs({ tabs, first }: { tabs: { label: string; content: ReactNode }[]; first?: string }) {
  const [chosen, setChosen] = useState<string | null>(null)
  const indexOf = (label: string | null | undefined) => tabs.findIndex((tab) => tab.label === label)
  const current = Math.max(indexOf(chosen) >= 0 ? indexOf(chosen) : indexOf(first), 0)
  return (
    <div>
      <div className="flex gap-1 border-b border-gray-200">
        {tabs.map((tab, index) => (
          <button
            key={tab.label}
            onClick={() => setChosen(tab.label)}
            className={`-mb-px border-b-2 px-3 py-1.5 font-mono text-xs transition-colors ${
              index === current
                ? 'border-cerulean-blue-500 font-medium text-cerulean-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="pt-3">{tabs[current].content}</div>
    </div>
  )
}
