// The app window: the tab row, and below it the home page, the settings,
// the paste page, or the review of one signing request. Each request has
// a tab. A request keeps its tab until the user closes it.

import { useCallback, useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { forgetClearSigning } from './clear-signing/store.ts'
import { refreshStaleTokenLists } from './clear-signing/tokenLists.ts'
import { forgetContext } from './context/store.ts'
import { alarmStore } from './frame/alarms.ts'
import { HomeTab } from './frame/HomeTab.tsx'
import { PasteTab } from './frame/PasteTab.tsx'
import { activeKey, afterChange, afterClose, sectionOf, type Active } from './frame/tabs.ts'
import { TabStrip } from './frame/TabStrip.tsx'
import { forgetVerification, requestKey } from './gates/verification.ts'
import type { Snapshot } from './messages.ts'
import { OpenSettings } from './openSettings.ts'
import { ReviewBoundary } from './review/ReviewBoundary.tsx'
import { ReviewPage } from './review/ReviewPage.tsx'
import { SettingsTab } from './settings/SettingsTab.tsx'
import { startUpdateCheck } from './updateCheck.ts'

const NO_KEYS: string[] = []

export default function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  // Set if the link did not start.
  const [failure, setFailure] = useState<string[] | null>(null)
  const [active, setActive] = useState<Active>({ kind: 'home' })
  const [pasteOpen, setPasteOpen] = useState(false)
  // The requests whose tab the user closed, until the app drops them.
  const [closed, setClosed] = useState<string[]>(NO_KEYS)
  // The tabs of the render before, in the order of the row.
  const before = useRef<string[]>(NO_KEYS)

  // The token lists refresh once a day.
  useEffect(() => {
    void refreshStaleTokenLists()
  }, [])

  useEffect(startUpdateCheck, [])

  useEffect(() => {
    const load = () => invoke<Snapshot>('link_state').then(setSnapshot, setFailure)
    load()
    const unlisten = listen('link-changed', load)
    return () => {
      unlisten.then((stop) => stop())
    }
  }, [])

  const requests = (snapshot?.requests ?? []).filter((request) => !closed.includes(requestKey(request)))
  const keys = requests.map(requestKey)
  // One string for the effect below. An id of a request can hold any text.
  const tabs = JSON.stringify(keys)

  // A new request opens its tab and takes the focus. A pasted request
  // takes the place of the paste page.
  useEffect(() => {
    const was = before.current
    const now = JSON.parse(tabs) as string[]
    before.current = now
    setActive((current) => afterChange(current, was, now))
    const fresh = (snapshot?.requests ?? []).filter((request) => {
      const key = requestKey(request)
      return now.includes(key) && !was.includes(key)
    })
    if (fresh.some((request) => request.source === 'paste')) setPasteOpen(false)
    // `snapshot` changes with `tabs`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs])

  const page = activeKey(active)
  // A new page starts at its top. In some browsers `scrollTo` gives a
  // promise, and an effect must not return one.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [page])

  const select = useCallback((next: Active) => {
    if (next.kind === 'paste') setPasteOpen(true)
    setActive(next)
  }, [])

  const close = (key: string) => {
    if (key === 'paste') {
      setPasteOpen(false)
      if (active.kind === 'paste') setActive({ kind: 'home' })
      return
    }
    const request = requests.find((item) => requestKey(item) === key)
    if (!request) return
    // The tab goes at once. The checks of the request stop, and the app
    // drops the request.
    setClosed((list) => [...list, key])
    setActive(afterClose(keys, key, active))
    before.current = keys.filter((other) => other !== key)
    forgetVerification(request)
    forgetClearSigning(request)
    forgetContext(request)
    alarmStore.forget(key)
    invoke('dismiss_request', { connection: request.connection, id: request.id }).catch((error: unknown) => {
      console.error('cannot dismiss the request:', error)
      setClosed((list) => list.filter((other) => other !== key))
    })
  }

  const pair = (connection: number, approve: boolean) => void invoke('answer_pairing', { connection, approve })

  const errors = failure ?? snapshot?.errors ?? []
  const opened = active.kind === 'request' ? requests.find((request) => requestKey(request) === active.key) : undefined
  const pairing = snapshot?.connections.some((connection) => connection.pairingCode !== null) ?? false

  return (
    <OpenSettings.Provider value={(field) => setActive({ kind: 'settings', section: sectionOf(field), field })}>
      <div className="@container min-h-screen bg-[#f1f4f9] font-sans">
        <TabStrip
          requests={requests}
          active={active}
          pasteOpen={pasteOpen}
          attention={pairing && active.kind !== 'home'}
          onSelect={select}
          onClose={close}
        />
        {/* The home page draws up to the edge of the window. */}
        <main className={active.kind === 'home' ? '' : 'px-6 py-8 @min-[800px]:px-12'}>
          {active.kind === 'home' && (
            <HomeTab snapshot={snapshot} errors={errors} requests={requests} onSelect={select} onPair={pair} />
          )}
          {active.kind === 'paste' && <PasteTab />}
          {active.kind === 'settings' && (
            <SettingsTab
              section={active.section}
              field={active.field}
              snapshot={snapshot}
              errors={errors}
              onSection={(section) => setActive({ kind: 'settings', section })}
            />
          )}
          {opened && (
            // Each request has its own page state.
            <ReviewBoundary key={page}>
              <ReviewPage request={opened} />
            </ReviewBoundary>
          )}
        </main>
      </div>
    </OpenSettings.Provider>
  )
}
