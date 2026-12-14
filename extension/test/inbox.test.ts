import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Inbox, reportKey } from '../src/inbox.ts'

test('an ID is accepted once per document', () => {
  const inbox = new Inbox()
  assert.equal(inbox.accept('doc-a', '1'), true)
  assert.equal(inbox.accept('doc-a', '1'), false)
  assert.equal(inbox.accept('doc-a', '2'), true)
  // The same ID in another document is another request.
  assert.equal(inbox.accept('doc-b', '1'), true)
})

test('an outcome is known only for a forwarded request', () => {
  const inbox = new Inbox()
  assert.equal(inbox.known('doc-a', '1'), false)
  inbox.accept('doc-a', '1')
  assert.equal(inbox.known('doc-a', '1'), true)
  assert.equal(inbox.known('doc-b', '1'), false)
})

test('a forgotten document starts over', () => {
  const inbox = new Inbox()
  inbox.accept('doc-a', '1')
  inbox.forget('doc-a')
  inbox.forget('doc-never')
  assert.equal(inbox.known('doc-a', '1'), false)
  assert.equal(inbox.accept('doc-a', '1'), true)
})

test('the oldest documents go when the limit is reached', () => {
  const inbox = new Inbox(4)
  inbox.accept('old', '1')
  inbox.accept('old', '2')
  inbox.accept('new', '1')
  inbox.accept('new', '2')
  assert.equal(inbox.known('old', '1'), true)
  // One more than the limit: the oldest document is dropped as a whole.
  inbox.accept('newest', '1')
  assert.equal(inbox.known('old', '1'), false)
  assert.equal(inbox.known('old', '2'), false)
  assert.equal(inbox.known('new', '1'), true)
  assert.equal(inbox.known('newest', '1'), true)
  // One document alone is never dropped as a whole: its oldest ID goes.
  const one = new Inbox(2)
  for (const id of ['1', '2', '3']) one.accept('only', id)
  assert.equal(one.known('only', '1'), false)
  assert.equal(one.known('only', '3'), true)
  assert.equal(one.accept('only', '1'), true)
})

test('reportKey: a page report counts for its document, a WalletConnect report for its site', () => {
  assert.equal(reportKey(false, '7', 'https://dapp.example', '3:doc'), '3:doc')
  assert.equal(reportKey(true, 'wc1700000000000001', 'https://dapp.example', '3:doc'), 'site:https://dapp.example')
  assert.equal(reportKey(true, 'wc1700000000000001', 'http://localhost:3000', '3:doc'), 'site:http://localhost:3000')
})

test('reportKey: a WalletConnect report needs a web origin and the ID of a record', () => {
  for (const origin of ['', 'null', 'chrome-extension://abc']) {
    assert.equal(reportKey(true, 'wc1', origin, '3:doc'), null)
  }
  for (const id of ['1', 'wc', 'wc1 settled', 'wcx', 'wc123456789012345678901']) {
    assert.equal(reportKey(true, id, 'https://dapp.example', '3:doc'), null)
  }
})

test('reportKey: an origin that makes the ID too long for the app is not valid', () => {
  // The ID that the app gets is the key, a colon, and the ID of the report.
  const id = 'wc' + '9'.repeat(20)
  const longest = 'https://' + 'a'.repeat(92)
  assert.equal(`${reportKey(true, id, longest, '3:doc')}:${id}`.length, 128)
  assert.equal(reportKey(true, id, longest + 'a', '3:doc'), null)
})

test('the documents of one site share a key, and the outcome has its own key', () => {
  // As background.ts uses the inbox for a report of walletconnect.ts.
  const inbox = new Inbox()
  const site = reportKey(true, 'wc1', 'https://dapp.example', '3:doc')!
  assert.equal(inbox.accept(site, 'wc1'), true)
  assert.equal(inbox.accept(site, 'wc1'), false)
  assert.equal(inbox.known(site, 'wc1'), true)
  assert.equal(inbox.accept(`${site} settled`, 'wc1'), true)
  assert.equal(inbox.accept(`${site} settled`, 'wc1'), false)
  assert.equal(inbox.known('site:https://other.example', 'wc1'), false)
})
