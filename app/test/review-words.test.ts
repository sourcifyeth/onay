import assert from 'node:assert/strict'
import { test } from 'node:test'

import { amountText, checksum, coinText, count, dayText, dollarText, exactText, short } from '../src/review/words.ts'

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const ETH = 10n ** 18n

test('amountText: a large amount shows fewer digits after the point', () => {
  // The digits are cut, not rounded.
  assert.equal(amountText(624_964_829_999_999_999n, 18), '0.62496482')
  assert.equal(amountText(5_123_456_789n, 9), '5.123456')
  assert.equal(amountText(963_093_349n, 6), '963.0933')
  assert.equal(amountText(1_250_567n, 3), '1,250.56')
  assert.equal(amountText(1_234_567_891n, 3), '1,234,567.89')
})

test('amountText: an amount under the last digit is not zero', () => {
  assert.equal(amountText(1n, 18), 'under 0.00000001')
  assert.equal(amountText(9_999_999_999n, 18), 'under 0.00000001')
  assert.equal(amountText(10_000_000_000n, 18), '0.00000001')
  assert.equal(amountText(0n, 18), '0')
})

test('amountText: no zeros at the end, and no point for a whole amount', () => {
  assert.equal(amountText(1_250_500_000n, 6), '1,250.5')
  assert.equal(amountText(2n * ETH, 18), '2')
  assert.equal(amountText(0n, 18), '0')
  assert.equal(amountText(1_000_000n, 0), '1,000,000')
})

test('coinText: an amount of the native coin, with the decimals of the coin', () => {
  assert.equal(coinText(15n * 10n ** 17n, { name: 'Ether', symbol: 'ETH', decimals: 18 }), '1.5 ETH')
  assert.equal(coinText(0n, { name: 'POL', symbol: 'POL', decimals: 18 }), '0 POL')
  // The Tron RPC counts in sun: one TRX is 10^6.
  assert.equal(coinText(1_500_000n, { name: 'Tron', symbol: 'TRX', decimals: 6 }), '1.5 TRX')
})

test('dayText: the day in UTC, not in the time zone of the machine', () => {
  assert.equal(dayText(Date.parse('2020-06-05T00:00:01Z')), '5 June 2020')
  assert.equal(dayText(Date.parse('2020-06-05T23:59:59Z')), '5 June 2020')
})

test('dollarText: two digits after the point, and groups of thousands', () => {
  assert.equal(dollarText(12), '$12.00')
  assert.equal(dollarText(1234.5), '$1,234.50')
  assert.equal(dollarText(0.126), '$0.13')
})

test('short: the first six and the last four characters', () => {
  assert.equal(short(USDC), '0xa0b8…eb48')
})

test('checksum: the address as wallets show it, and other text as it is', () => {
  assert.equal(checksum(USDC), '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')
  assert.equal(checksum('0x1234'), '0x1234')
  // Mixed case with a wrong checksum does not parse.
  const wrong = '0xA0B86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
  assert.equal(checksum(wrong), wrong)
})

test('count: the plural for each number but one', () => {
  assert.equal(count(1, 'list'), '1 list')
  assert.equal(count(0, 'list'), '0 lists')
  assert.equal(count(2, 'list'), '2 lists')
  assert.equal(count(1200, 'entry', 'entries'), '1,200 entries')
  assert.equal(count(1, 'entry', 'entries'), '1 entry')
})

test('amountText: a number of any size, and a negative one', () => {
  assert.equal(amountText(10n ** 200n, 18).startsWith('100,000,000,'), true)
  assert.equal(amountText(-1_500_000n, 6), '-1.5')
  assert.equal(amountText(5n, 255), 'under 0.00000001')
})

test('exactText: each digit after the point, and no zeros at the end', () => {
  assert.equal(exactText(2_000_000_000n, 18), '0.000000002')
  assert.equal(exactText(1n, 6), '0.000001')
  assert.equal(exactText(1_250_500_000n, 6), '1,250.5')
  assert.equal(exactText(7n, 0), '7')
  assert.equal(exactText(0n, 18), '0')
})
