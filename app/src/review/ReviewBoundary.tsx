// A plain page for a review that stops with an error. Without it, an
// error in the page of one request removes the whole window. The tab row
// stays, so the user can close the tab.

import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode }

export class ReviewBoundary extends Component<Props, { error: string | null }> {
  state: { error: string | null } = { error: null }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) }
  }

  render() {
    if (this.state.error === null) return this.props.children
    return (
      <div>
        <div className="mx-auto max-w-2xl rounded-2xl bg-white px-7 py-6">
          <h1 className="text-xl font-semibold text-gray-900">Onay cannot show this request</h1>
          <p className="pt-3 text-sm leading-relaxed text-gray-700">
            The page stopped with an error, so it shows no check of this request. Do not sign the request unless you
            know what it does.
          </p>
          <p className="pt-3 font-mono text-xs break-all text-gray-500">{this.state.error}</p>
        </div>
      </div>
    )
  }
}
