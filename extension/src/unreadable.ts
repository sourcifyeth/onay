// A WalletConnect request that a page sent and that the page script could
// not read. The status page then tells the user that Onay did not check
// that request. No browser calls, so the tests run it as it is.

// The user acts on the request in the wallet within this time.
export const UNREADABLE_MS = 2 * 60 * 1000

export class Unreadable {
  #entry: { origin: string; at: number; shown: boolean } | null = null

  report(origin: string, at: number): void {
    this.#entry = { origin, at, shown: false }
  }

  // The site of the newest report, while it is recent.
  current(now = Date.now()): { origin: string } | null {
    if (this.#entry && now - this.#entry.at > UNREADABLE_MS) this.#entry = null
    return this.#entry ? { origin: this.#entry.origin } : null
  }

  // True if a report arrived that the window did not show yet.
  unshown(now = Date.now()): boolean {
    return this.current(now) !== null && !this.#entry!.shown
  }

  markShown(): void {
    if (this.#entry) this.#entry.shown = true
  }

  // The user closed the window.
  clear(): void {
    this.#entry = null
  }
}
