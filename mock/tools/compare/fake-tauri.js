// Runs in the page before the app: the Tauri side of the app, as a fake. Each command goes to the
// harness in Node through `__onayHarness`. The clock of the page is the time of the case.
;(() => {
  const config = window.__ONAY_CASE__
  const RealDate = Date
  const started = RealDate.now()
  const now = () => config.time + (RealDate.now() - started)
  class CaseDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(now())
      else super(...args)
    }
    static now() {
      return now()
    }
  }
  window.Date = CaseDate

  let nextCallback = 1
  const callbacks = new Map()
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main', windowLabel: 'main' } },
    transformCallback(callback, once) {
      const id = nextCallback++
      callbacks.set(id, { callback, once })
      return id
    },
    unregisterCallback(id) {
      callbacks.delete(id)
    },
    convertFileSrc: (path) => path,
    async invoke(command, args) {
      if (command.startsWith('plugin:event|')) return 0
      if (command === 'plugin:app|version') return config.version
      const answer = await window.__onayHarness(command, JSON.stringify(args ?? {}))
      const parsed = JSON.parse(answer)
      if (parsed.error !== undefined) throw parsed.error
      return parsed.result
    },
  }
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} }
  for (const [key, value] of Object.entries(config.storage ?? {})) window.localStorage.setItem(key, value)
})()
