// The colors of a state as text.
import type { RequestItem, Tone } from './model'

export const TONE_TEXT: Record<Tone, string> = {
  good: 'text-green-700',
  wait: 'text-cerulean-blue-600',
  warn: 'text-amber-700',
  bad: 'text-light-coral-800',
}

/** the color of the state of a request */
export const stateTone = (request: RequestItem) =>
  request.alarmed
    ? 'text-light-coral-800'
    : request.over
      ? 'text-gray-400'
      : request.running
        ? 'text-cerulean-blue-600'
        : 'text-gray-900'
