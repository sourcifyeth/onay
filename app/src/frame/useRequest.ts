// What the frame shows about one request: its row on the home page and
// its tab. The checks of the request start here, so a request that has no
// open page still runs them.

import { useSyncExternalStore } from 'react'
import { requestKey, verificationFor } from '../gates/verification.ts'
import type { SigningRequest } from '../messages.ts'
import { accountOf, siteOf, whatOf } from '../review/request.ts'
import type { SiteCheck } from '../review/site.ts'
import { useSite } from '../review/siteStore.ts'
import { checksum } from '../review/words.ts'
import { alarmStore } from './alarms.ts'
import { requestItem, type RequestItem } from './home.ts'

export type RequestInfo = RequestItem & {
  host: string | null
  // Null while the site lists load, and for a request with no site.
  site: SiteCheck | null
  pasted: boolean
  // The account that signs, with its checksum. Null if the request names none.
  account: string | null
  // The time of day when the request came.
  time: string
}

export function useRequestInfo(request: SigningRequest): RequestInfo {
  const store = verificationFor(request)
  const { status } = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const alarms = useSyncExternalStore(alarmStore.subscribe, alarmStore.getSnapshot)
  const host = siteOf(request)
  const site = useSite(host)
  const pasted = request.source === 'paste'
  const item = requestItem({
    host,
    pasted,
    what: whatOf(request),
    outcome: request.outcome,
    running: status === 'running',
    // The site lists answer before the review of the request opens.
    alarmed: site?.state === 'scam' || alarms[requestKey(request)] === true,
  })
  const time = new Date(request.receivedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const account = accountOf(request)
  return { ...item, host, site, pasted, account: account && checksum(account), time }
}
