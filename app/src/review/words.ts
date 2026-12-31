// How the review writes amounts, dates and addresses. This module has no
// browser or Tauri calls, so the tests run it as it is.

import { getAddress } from 'ethers'

import type { Coin } from '../rpc/catalog.ts'

// An amount with a few digits after the point, fewer for a large amount,
// and no zeros at the end: "0.62496482", "963.0933", "1,250.5". An
// amount that is too small for these digits is not zero, and says so.
// The function reads a number of any size.
export function amountText(value: bigint, decimals: number): string {
  if (value < 0n) return `-${amountText(-value, decimals)}`
  const places = Number.isInteger(decimals) && decimals > 0 ? decimals : 0
  const text = value.toString().padStart(places + 1, '0')
  const whole = text.slice(0, text.length - places)
  const fraction = text.slice(text.length - places)
  const digits = whole === '0' ? 8 : whole.length > 3 ? 2 : whole.length > 1 ? 4 : 6
  const cut = fraction.slice(0, digits).replace(/0+$/, '')
  if (whole === '0' && cut === '' && value > 0n) return `under 0.${'0'.repeat(digits - 1)}1`
  const grouped = BigInt(whole).toLocaleString('en-US')
  return cut ? `${grouped}.${cut}` : grouped
}

// An amount with each digit after the point: "0.000000002". For a small
// amount where the last digits matter, such as the price of gas.
export function exactText(value: bigint, decimals: number): string {
  const places = Number.isInteger(decimals) && decimals > 0 ? decimals : 0
  const text = value.toString().padStart(places + 1, '0')
  const whole = BigInt(text.slice(0, text.length - places)).toLocaleString('en-US')
  const fraction = text.slice(text.length - places).replace(/0+$/, '')
  return fraction ? `${whole}.${fraction}` : whole
}

// An amount of the native coin of a chain, such as "1.5 POL". The amount
// is in the smallest unit of the coin.
export const coinText = (amount: bigint, coin: Coin) => `${amountText(amount, coin.decimals)} ${coin.symbol}`

// A day in UTC: "5 June 2020". The time is in milliseconds.
export const dayText = (time: number) =>
  new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export const dollarText = (value: number) =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const short = (hex: string) => `${hex.slice(0, 6)}…${hex.slice(-4)}`

// The address with its checksum, as wallets show it. An address that
// does not parse stays as it is.
export function checksum(address: string): string {
  try {
    return getAddress(address)
  } catch {
    return address
  }
}

export const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
