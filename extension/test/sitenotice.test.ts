import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { SessionQuery } from '../src/messages.ts'
import { walletConnectSite } from '../src/sitenotice.ts'
import type { Tabs } from '../src/sitenotice.ts'

// The tabs of a browser whose tab in front gives `answer`.
function tabs(answer: () => Promise<unknown>, found: { id?: number }[] = [{ id: 7 }]) {
  const asked: [number, SessionQuery][] = []
  const fake: Tabs = {
    query: async (filter) => {
      assert.deepEqual(filter, { active: true, currentWindow: true })
      return found
    },
    sendMessage: (tab, message) => {
      asked.push([tab, message])
      return answer()
    },
  }
  return { fake, asked }
}

test('the origin of a site that answers', async () => {
  const { fake, asked } = tabs(async () => ({ origin: 'https://dapp.example' }))
  assert.equal(await walletConnectSite(fake), 'https://dapp.example')
  assert.deepEqual(asked, [[7, { onay: 'walletconnect?' }]])
})

test('a tab without the content script does not answer', async () => {
  const { fake } = tabs(() => Promise.reject(new Error('Receiving end does not exist.')))
  assert.equal(await walletConnectSite(fake), null)
})

test('no tab in front, or a tab without an ID, is not asked', async () => {
  for (const found of [[], [{}]]) {
    const { fake, asked } = tabs(async () => ({ origin: 'https://dapp.example' }), found)
    assert.equal(await walletConnectSite(fake), null)
    assert.deepEqual(asked, [])
  }
})

test('an answer that is not the origin of a web site is not shown', async () => {
  const answers = [undefined, null, 'text', {}, { origin: 7 }, { origin: 'javascript:alert(1)' }, { origin: 'null' }]
  for (const answer of [...answers, { origin: 'https://' + 'a'.repeat(100) }]) {
    const { fake } = tabs(async () => answer)
    assert.equal(await walletConnectSite(fake), null)
  }
})
