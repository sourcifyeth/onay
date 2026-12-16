// The Clear Signing part: the action of the descriptor as a band, then a row for each field. It reads
// only what a descriptor gives for any request: the action, and the label and the value of each field.
// It does not decide that one field is more important. A descriptor can put fields into a group,
// for example the fields of a call inside the call: the name of the group shows above its fields.
import type { ReactNode } from 'react'
import type { ClearModel } from '../../data/cases/types'
import { Address } from '../address/Address'
import { WarningIcon } from '../Icons'

type Model = ClearModel & { warnings?: string[] }
type Field = Model['fields'][number]

/** the fields in runs: each run is the fields that follow each other in the same group */
function runs(fields: Field[]): { group: string | null; fields: Field[] }[] {
  const out: { group: string | null; fields: Field[] }[] = []
  for (const field of fields) {
    const group = field.group ?? null
    const last = out.at(-1)
    if (last && last.group === group) last.fields.push(field)
    else out.push({ group, fields: [field] })
  }
  return out
}

const GroupName = ({ children }: { children: ReactNode }) => (
  <p className="pt-3 pb-1 text-[11px] font-semibold tracking-wider text-gray-400 uppercase">{children}</p>
)

/**
 * The Clear Signing part of the request. `appWarnings`: the warnings of the fields are the ones that
 * the app shows. The generator also keeps the warning for an address with no name, which the app
 * does not show.
 */
export function ClearSigning({ model, appWarnings = false }: { model: Model; appWarnings?: boolean }) {
  const { intent, fields } = model
  return (
    <div>
      <div className="-mx-3 mb-2 grid grid-cols-[160px_minmax(0,1fr)] items-baseline gap-x-4 rounded-lg bg-cerulean-blue-100 px-3 py-2.5 text-2xl font-semibold text-cerulean-blue-700">
        <span>Action</span>
        <span>{intent}</span>
      </div>
      {runs(fields).map((run, i) => (
        <div key={i}>
          {run.group && <GroupName>{run.group}</GroupName>}
          {run.fields.map((field, j) => (
            <div key={j} className="grid grid-cols-[160px_minmax(0,1fr)] items-baseline gap-x-4 py-1.5">
              <span className="text-sm text-gray-500">{field.label}</span>
              <span className="min-w-0 text-sm break-words text-gray-900">
                {/^0x[0-9a-fA-F]{40}$/.test(field.value) ? (
                  <Address address={field.value} look="value" full />
                ) : (
                  field.value
                )}
                {appWarnings && field.warning && (
                  <span className="block pt-0.5 text-xs text-amber-700">{field.warning}</span>
                )}
              </span>
            </div>
          ))}
        </div>
      ))}
      {model.warnings?.map((warning) => (
        <p
          key={warning}
          className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-gray-800 ring-1 ring-amber-300"
        >
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0">{warning}</span>
        </p>
      ))}
    </div>
  )
}
