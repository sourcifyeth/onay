// The signed fields of typed data, as a table: the name and the type of
// each field on the left, its value on the right. The Clear Signing
// step and the compare step both show it.

import type { MessageField, MessageStruct } from './compare/message.ts'

// A bytes32 value still fits on the row.
const ROW_LIMIT = 66

function FieldRow({ field }: { field: MessageField }) {
  const { node } = field
  const long = node.kind === 'value' && node.text.length > ROW_LIMIT
  return (
    <div className="py-1.5">
      <div className="flex items-baseline justify-between gap-6">
        <dt className="shrink-0 font-mono text-sm text-gray-700">
          {field.name} <span className="text-xs text-gray-400">{field.type}</span>
        </dt>
        <dd className="min-w-0 text-right font-mono text-sm break-all text-gray-800">
          {node.kind === 'missing' && <span className="text-amber-700">no value</span>}
          {node.kind === 'value' &&
            !long &&
            (node.text === '' ? <span className="text-gray-400">empty</span> : node.text)}
          {node.kind === 'value' && long && node.bytes !== null && (
            <span className="text-xs text-gray-500">{node.bytes} bytes</span>
          )}
        </dd>
      </div>
      {node.kind === 'value' && long && (
        <p className="mt-1 max-h-60 overflow-auto rounded-lg border border-gray-200 bg-gray-50 p-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-gray-800">
          {node.text}
        </p>
      )}
      {node.kind === 'group' && (
        <div className="mt-1 border-l-2 border-gray-200 pl-3">
          <MessageFields struct={node} />
        </div>
      )}
    </div>
  )
}

export function MessageFields({ struct }: { struct: MessageStruct }) {
  return (
    <>
      <dl className="divide-y divide-gray-100">
        {struct.fields.map((field) => (
          <FieldRow key={field.name} field={field} />
        ))}
      </dl>
      {struct.fields.length === 0 && <p className="py-1 font-mono text-xs text-gray-500">no fields</p>}
      {struct.unsigned.length > 0 && (
        <p className="py-1 text-xs leading-relaxed text-amber-700">
          Not signed, because the type does not list it: <span className="font-mono">{struct.unsigned.join(', ')}</span>
        </p>
      )}
    </>
  )
}
