import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Hex } from '../src/messages.ts'
import { formatCoin, revertText } from '../src/gates/words.ts'

test('revertText: the message of Error, the code of Panic, the selector of a custom error', () => {
  const error = `0x08c379a0${'00'.repeat(31)}20${'00'.repeat(31)}04${Buffer.from('nope').toString('hex')}${'00'.repeat(28)}`
  assert.equal(revertText(error as Hex), 'nope')
  assert.equal(revertText(`0x4e487b71${'00'.repeat(31)}11`), 'panic 0x11 · arithmetic overflow')
  assert.equal(revertText(`0x4e487b71${'00'.repeat(31)}ff`), 'panic 0xff')
  assert.equal(revertText('0x12345678'), 'custom error 0x12345678')
  assert.equal(revertText('0x'), 'reverted without a reason')
  assert.equal(revertText('0x08c379a0'), 'custom error 0x08c379a0')
})

test('revertText: data in the shape of Error(string) that lies is a custom error, never an exception', () => {
  const word = (n: number | bigint) => n.toString(16).padStart(64, '0')
  // An offset past the data, an offset that is not a word, a length past
  // the data, and an offset too large for a number.
  for (const words of [
    `${word(0x1000)}${word(4)}`,
    `${word(0x21)}${word(4)}${'6e6f7065'}${'00'.repeat(28)}`,
    `${word(0x20)}${word(0x1000)}${'6e6f7065'}${'00'.repeat(28)}`,
    `${word(2n ** 255n)}${word(4)}`,
    word(0x20),
  ]) {
    assert.equal(revertText(`0x08c379a0${words}`), 'custom error 0x08c379a0', words)
  }
})

test('formatCoin: up to six digits after the point, for a coin with any count of decimals', () => {
  assert.equal(formatCoin(0n, 18), '0')
  assert.equal(formatCoin(10n ** 18n, 18), '1')
  assert.equal(formatCoin(1_500_000_000_000_000_000n, 18), '1.5')
  assert.equal(formatCoin(1n, 18), '<0.000001')
  assert.equal(formatCoin(123_456_789_000_000n, 18), '0.000123')
  // TRX has 6 decimals, so the smallest unit shows.
  assert.equal(formatCoin(1_500_000n, 6), '1.5')
  assert.equal(formatCoin(1n, 6), '0.000001')
  assert.equal(formatCoin(25n, 2), '0.25')
  assert.equal(formatCoin(7n, 0), '7')
})
