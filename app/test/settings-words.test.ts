import assert from 'node:assert/strict'
import { test } from 'node:test'

import { agoText } from '../src/settings/words.ts'

test('agoText: minutes, hours and days', () => {
  const now = 1_000_000_000
  assert.equal(agoText(now - 20_000, now), 'just now')
  assert.equal(agoText(now - 5 * 60_000, now), '5 min ago')
  assert.equal(agoText(now - 3 * 3_600_000, now), '3 h ago')
  assert.equal(agoText(now - 50 * 3_600_000, now), '2 d ago')
})
