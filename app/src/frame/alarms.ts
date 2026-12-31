// The alarm of each request, by the key of the request: true if a block
// list reports the site, a contract or a spender. The review page of a
// request works it out and reports it here, so that the tab of the
// request and the home page show it while another page is open.

export type AlarmStore = {
  subscribe(listener: () => void): () => void
  getSnapshot(): Record<string, boolean>
  report(key: string, alarmed: boolean): void
  forget(key: string): void
}

export function createAlarmStore(): AlarmStore {
  const listeners = new Set<() => void>()
  let alarms: Record<string, boolean> = {}
  const set = (next: Record<string, boolean>) => {
    alarms = next
    for (const listener of listeners) listener()
  }
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => alarms,
    report(key, alarmed) {
      if (alarms[key] !== alarmed) set({ ...alarms, [key]: alarmed })
    },
    forget(key) {
      if (!(key in alarms)) return
      const { [key]: _gone, ...rest } = alarms
      set(rest)
    },
  }
}

export const alarmStore = createAlarmStore()
