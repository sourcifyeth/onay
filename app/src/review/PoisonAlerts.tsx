// The warning for address poisoning: a receiver of the request looks
// like an address of the user, and is another address. A red box above
// the sections shows the two addresses, one above the other. It does not
// stop the user.

import { Compare } from '../address/Compare.tsx'
import { alikeText, POISON_TITLE, type LookAlike } from '../address/known.ts'
import { ROLE_TEXT, type Receiver } from '../address/receivers.ts'
import { Alert } from './parts.tsx'

export function PoisonAlerts({ found }: { found: (Receiver & { alike: LookAlike })[] }) {
  return found.map(({ address, role, alike }) => (
    <Alert key={address} tone="red" className="mb-5">
      <p className="font-semibold text-light-coral-800">{POISON_TITLE}</p>
      <p className="pt-0.5 pb-2">{alikeText(alike, ROLE_TEXT[role])}</p>
      <Compare address={address} alike={alike} size="text-[11px]" />
    </Alert>
  ))
}
