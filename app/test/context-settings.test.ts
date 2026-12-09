import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  contextSettingsStore,
  DEFAULT_CONTEXT_SETTINGS,
  isBlockscoutKey,
  isEtherscanKey,
  loadContextSettings,
  parseContextSettings,
  saveContextSettings,
  STORAGE_KEY,
} from '../src/context/settings.ts'

const KEY = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ12345678'

// A storage in memory, as the webview has one.
function memoryStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

test('a fresh install has no key, and GoPlus, the prices and the error names on', () => {
  assert.deepEqual(loadContextSettings(null), {
    etherscanKey: '',
    blockscoutKey: '',
    goPlus: true,
    prices: true,
    signatures: true,
  })
  assert.deepEqual(DEFAULT_CONTEXT_SETTINGS, {
    etherscanKey: '',
    blockscoutKey: '',
    goPlus: true,
    prices: true,
    signatures: true,
  })
})

test('the settings survive a reload', () => {
  const storage = memoryStorage()
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  try {
    let calls = 0
    const stop = contextSettingsStore.subscribe(() => calls++)
    saveContextSettings({ etherscanKey: KEY, blockscoutKey: '', goPlus: false, prices: false, signatures: false })
    stop()
    assert.equal(calls, 1)
    assert.deepEqual(contextSettingsStore.getSnapshot(), {
      etherscanKey: KEY,
      blockscoutKey: '',
      goPlus: false,
      prices: false,
      signatures: false,
    })
    assert.deepEqual(loadContextSettings(storage.getItem(STORAGE_KEY)), {
      etherscanKey: KEY,
      blockscoutKey: '',
      goPlus: false,
      prices: false,
      signatures: false,
    })
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
    else delete (globalThis as { localStorage?: unknown }).localStorage
  }
})

test('saving works when the storage throws: the change stays in memory', () => {
  // Node 22 has no localStorage, so the write throws.
  saveContextSettings({ etherscanKey: ' KEY2 ', blockscoutKey: '', goPlus: true, prices: true, signatures: true })
  assert.deepEqual(contextSettingsStore.getSnapshot(), {
    etherscanKey: 'KEY2',
    blockscoutKey: '',
    goPlus: true,
    prices: true,
    signatures: true,
  })
})

test('a bad value in storage is dropped, the rest stays', () => {
  assert.deepEqual(loadContextSettings('not json'), DEFAULT_CONTEXT_SETTINGS)
  assert.deepEqual(loadContextSettings('[1,2]'), DEFAULT_CONTEXT_SETTINGS)
  assert.deepEqual(loadContextSettings('"text"'), DEFAULT_CONTEXT_SETTINGS)
  assert.deepEqual(
    parseContextSettings({
      etherscanKey: 'a b&c=d',
      blockscoutKey: '',
      goPlus: false,
      prices: false,
      signatures: false,
    }),
    {
      etherscanKey: '',
      blockscoutKey: '',
      goPlus: false,
      prices: false,
      signatures: false,
    },
  )
  assert.deepEqual(
    parseContextSettings({ etherscanKey: 42, blockscoutKey: '', goPlus: 'yes', prices: 1, signatures: 'no' }),
    DEFAULT_CONTEXT_SETTINGS,
  )
  assert.deepEqual(parseContextSettings({ etherscanKey: ` ${KEY} ` }), {
    etherscanKey: KEY,
    blockscoutKey: '',
    goPlus: true,
    prices: true,
    signatures: true,
  })
})

test('isEtherscanKey keeps other text out of the URL', () => {
  assert.ok(isEtherscanKey(KEY))
  assert.ok(isEtherscanKey(''))
  assert.ok(!isEtherscanKey('abc&apikey=x'))
  assert.ok(!isEtherscanKey('abc def'))
  assert.ok(!isEtherscanKey('A'.repeat(65)))
})

test('the Blockscout key: saved when it is a key, dropped when it is other text', () => {
  assert.ok(isBlockscoutKey('proapi_Ab12-cd34_EF56'))
  assert.ok(isBlockscoutKey(''))
  assert.ok(!isBlockscoutKey('abc&apikey=x'))
  assert.ok(!isBlockscoutKey('abc def'))
  assert.equal(parseContextSettings({ blockscoutKey: ' proapi_Ab12 ' }).blockscoutKey, 'proapi_Ab12')
  assert.equal(parseContextSettings({ blockscoutKey: 'a/b?c' }).blockscoutKey, '')
  assert.equal(parseContextSettings({ blockscoutKey: 7 }).blockscoutKey, '')
})
