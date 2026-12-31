import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  checkSite,
  cleanHost,
  domainsOf,
  MAX_OWN_BYTES,
  MAX_OWN_SITE_LISTS,
  MAX_OWN_SITES,
  NO_SITE_LISTS,
  ownSiteSource,
  parseDefiLlama,
  parseKnownSites,
  parseMetaMask,
  parseOwnSites,
  parseSafeApps,
  parseScamSniffer,
  parseSiteListSettings,
  siteKey,
  siteLine,
  siteLines,
  siteLoadsOf,
  SITE_PARSERS,
  SITE_SOURCES,
  withOwnSiteLists,
  type LoadedList,
  type SiteHosts,
  type SiteListId,
} from '../src/review/site.ts'

const LLAMA_ICON = 'https://icons.llama.fi/lido.png'
const SAFE_ICON = 'https://safe-transaction-assets.safe.global/safe_apps/1/icon.png'
const EMPTY = /a list with no site that reads/

test('cleanHost: lower case, without "www.", a port, or a dot at the end', () => {
  assert.equal(cleanHost('Lido.fi'), 'lido.fi')
  assert.equal(cleanHost(' www.lido.fi '), 'lido.fi')
  assert.equal(cleanHost('app.uniswap.org:8443'), 'app.uniswap.org')
  assert.equal(cleanHost('lido.fi.'), 'lido.fi')
  assert.equal(cleanHost('xn--80ak6aa92e.com'), 'xn--80ak6aa92e.com')
})

test('cleanHost: null for text that is not a host name with a dot', () => {
  for (const value of ['localhost', '', 'lido..fi', '.lido.fi', 'lido.fi/stake', 'https://lido.fi', 'lido.fi:x']) {
    assert.equal(cleanHost(value), null, value)
  }
  assert.equal(cleanHost(`${'a'.repeat(250)}.com`), null)
  assert.equal(cleanHost(42), null)
  assert.equal(cleanHost(null), null)
})

test('parseDefiLlama: the site of each protocol with its icon, and the first entry wins', () => {
  const { allow, block } = parseDefiLlama([
    { name: 'Lido', url: 'https://www.lido.fi/', logo: LLAMA_ICON },
    { name: 'Lido v2', url: 'https://lido.fi', logo: 'https://icons.llama.fi/other.png' },
    { name: 'Uniswap', url: 'https://app.uniswap.org' },
  ])
  assert.deepEqual(
    [...allow],
    [
      ['lido.fi', LLAMA_ICON],
      ['app.uniswap.org', null],
    ],
  )
  assert.equal(block.size, 0)
})

test('parseDefiLlama: no site for a URL with a path, a URL that is not https, or an entry with none', () => {
  const { allow } = parseDefiLlama([
    { url: 'https://lido.fi' },
    { url: 'https://twitter.com/some_protocol' },
    { url: 'https://github.com/org/repo?tab=readme' },
    { url: 'http://plain.example' },
    { url: 'not a url' },
    { name: 'No site' },
    'text',
    null,
  ])
  assert.deepEqual([...allow.keys()], ['lido.fi'])
})

test('parseSafeApps: the site of each app, also for a URL with a path', () => {
  const { allow } = parseSafeApps([
    { url: 'https://app.aave.com/safe', iconUrl: SAFE_ICON },
    { url: 'https://apps-portal.safe.global/tx-builder' },
  ])
  assert.deepEqual(
    [...allow],
    [
      ['app.aave.com', SAFE_ICON],
      ['apps-portal.safe.global', null],
    ],
  )
})

test('an icon: only an https URL on a host that the app loads images from', () => {
  const icon = (logo: unknown) => parseDefiLlama([{ url: 'https://lido.fi', logo }]).allow.get('lido.fi')
  assert.equal(icon('https://icons.llamao.fi/icons/protocols/lido'), 'https://icons.llamao.fi/icons/protocols/lido')
  assert.equal(icon('https://evil.example/lido.png'), null)
  assert.equal(icon('https://icons.llama.fi.evil.example/lido.png'), null)
  assert.equal(icon('http://icons.llama.fi/lido.png'), null)
  assert.equal(icon(`https://icons.llama.fi/${'a'.repeat(300)}`), null)
  assert.equal(icon('lido.png'), null)
  assert.equal(icon(7), null)
})

test('parseMetaMask: the allow list and the block list of the configuration', () => {
  const { allow, block } = parseMetaMask({
    whitelist: ['MetaMask.io', 'www.ethereum.org', 7],
    blacklist: ['metamask.io.evil.example', 'no dot', null, 'evil.example'],
    fuzzylist: ['metamask.io'],
  })
  assert.deepEqual(
    [...allow],
    [
      ['metamask.io', null],
      ['ethereum.org', null],
    ],
  )
  assert.deepEqual([...block], ['metamask.io.evil.example', 'evil.example'])
  // An allow list is not necessary.
  assert.equal(parseMetaMask({ blacklist: ['evil.example'] }).allow.size, 0)
})

test('parseScamSniffer: the hosts of the array that read', () => {
  const { allow, block } = parseScamSniffer(['Evil.example', 'evil.example', 'claim.evil.example', 'no dot', 7])
  assert.deepEqual([...block], ['evil.example', 'claim.evil.example'])
  assert.equal(allow.size, 0)
})

test('each parser refuses a body with no site that reads', () => {
  assert.throws(() => parseDefiLlama([{ url: 'https://twitter.com/a' }]), EMPTY)
  assert.throws(() => parseDefiLlama({ protocols: [] }), EMPTY)
  assert.throws(() => parseSafeApps([]), EMPTY)
  assert.throws(() => parseSafeApps(null), EMPTY)
  // An allow list alone is not the configuration of MetaMask.
  assert.throws(() => parseMetaMask({ whitelist: ['metamask.io'] }), EMPTY)
  assert.throws(() => parseMetaMask('text'), EMPTY)
  assert.throws(() => parseScamSniffer({ domains: ['evil.example'] }), EMPTY)
  assert.throws(() => parseScamSniffer(['no dot']), EMPTY)
})

test('each source has its parser, and says what its lists are', () => {
  assert.deepEqual(SITE_SOURCES.map((source) => source.id).sort(), Object.keys(SITE_PARSERS).sort())
  for (const source of SITE_SOURCES) {
    assert.ok(source.url.startsWith('https://'), source.id)
    assert.ok(source.allow !== null || source.block !== null, source.id)
  }
})

test('domainsOf: the host and its parent domains, down to two labels', () => {
  assert.deepEqual(domainsOf('a.stake.lido.fi'), ['a.stake.lido.fi', 'stake.lido.fi', 'lido.fi'])
  assert.deepEqual(domainsOf('lido.fi'), ['lido.fi'])
  assert.deepEqual(domainsOf('localhost'), [])
})

test('parseKnownSites: the sites with a host and a time that read', () => {
  const sites = parseKnownSites([
    { host: 'App.Example.org', addedAt: 5 },
    { host: 'localhost', addedAt: 5 },
    { host: 'b.example.org', addedAt: '5' },
    { host: 'c.example.org', addedAt: Number.NaN },
    { addedAt: 5 },
    null,
    'd.example.org',
  ])
  assert.deepEqual(sites, [
    { host: 'app.example.org', addedAt: 5 },
    { host: 'localhost', addedAt: 5 },
  ])
  assert.deepEqual(parseKnownSites({ host: 'a.example.org', addedAt: 5 }), [])
  assert.deepEqual(parseKnownSites(null), [])
})

const source = (id: SiteListId) => SITE_SOURCES.find((item) => item.id === id)!
const hosts = (allow: [string, string | null][], block: string[] = []): SiteHosts => ({
  allow: new Map(allow),
  block: new Set(block),
})
const loaded = (id: SiteListId, list: SiteHosts): LoadedList => ({ source: source(id), hosts: list, error: null })

const LISTS = [
  loaded('defillama', hosts([['lido.fi', LLAMA_ICON]])),
  loaded('safe', hosts([['stake.lido.fi', SAFE_ICON]])),
  loaded('metamask', hosts([['lido.fi', null]], ['evil.example'])),
  loaded('scamsniffer', hosts([], ['evil.example', 'lido.fi.evil.example'])),
]

test('checkSite: a site on public lists is known, with each list and the first icon', () => {
  assert.deepEqual(checkSite('stake.lido.fi', LISTS, []), {
    host: 'stake.lido.fi',
    state: 'known',
    // The list of DefiLlama holds the parent domain.
    icon: LLAMA_ICON,
    lists: [
      { name: 'DefiLlama', what: 'list of protocols' },
      { name: 'Safe', what: 'list of Safe Apps' },
      { name: 'MetaMask', what: 'allow list of sites' },
    ],
    blockLists: [],
    addedAt: null,
    missing: [],
  })
})

test('checkSite: a hit on a block list wins over each allow list, also for a subdomain', () => {
  const lists = [loaded('defillama', hosts([['evil.example', LLAMA_ICON]])), ...LISTS]
  assert.deepEqual(checkSite('claim.evil.example', lists, [{ host: 'claim.evil.example', addedAt: 5 }]), {
    host: 'claim.evil.example',
    state: 'scam',
    icon: null,
    lists: [{ name: 'DefiLlama', what: 'list of protocols' }],
    blockLists: [
      { name: 'MetaMask', what: 'block list of sites' },
      { name: 'ScamSniffer', what: 'block list of sites' },
    ],
    addedAt: 5,
    missing: [],
  })
})

test('checkSite: a site that the user added is added only if no public list holds it', () => {
  const added = [
    { host: 'mine.example', addedAt: 5 },
    { host: 'lido.fi', addedAt: 6 },
  ]
  const check = (host: string) => {
    const { state, addedAt } = checkSite(host, LISTS, added)
    return [state, addedAt]
  }
  assert.deepEqual(check('mine.example'), ['added', 5])
  assert.deepEqual(check('lido.fi'), ['known', 6])
  // The user added the host, not its subdomains.
  assert.deepEqual(check('app.mine.example'), ['unknown', null])
  assert.deepEqual(check('other.example'), ['unknown', null])
})

test('checkSite: a list that did not load is missing with its reason, and the others still answer', () => {
  const lists: LoadedList[] = [
    { source: source('metamask'), hosts: null, error: 'HTTP 503' },
    loaded('scamsniffer', hosts([], ['evil.example'])),
  ]
  const check = checkSite('evil.example', lists, [])
  assert.equal(check.state, 'scam')
  assert.deepEqual(check.missing, [{ name: 'MetaMask', reason: 'HTTP 503' }])
  assert.equal(checkSite('lido.fi', [lists[0]], []).state, 'unknown')
})

test('checkSite: a host with a port, or with "www.", is looked up without them', () => {
  assert.equal(checkSite('evil.example:8443', LISTS, []).state, 'scam')
  assert.equal(checkSite('www.lido.fi', LISTS, []).state, 'known')
  // The page still shows the host as the site gave it.
  assert.equal(checkSite('evil.example:8443', LISTS, []).host, 'evil.example:8443')
})

test('a host with an underscore, or with a hyphen at the end of a label, is a host', () => {
  // The block list of MetaMask holds such hosts, and a browser opens them.
  assert.equal(cleanHost('coinbase_1_login.godaddysites.com'), 'coinbase_1_login.godaddysites.com')
  assert.equal(cleanHost('claim-.evil.example'), 'claim-.evil.example')
  const lists = [
    loaded('metamask', parseMetaMask({ blacklist: ['coinbase_1_login.godaddysites.com', 'evil.example'] })),
  ]
  assert.equal(checkSite('coinbase_1_login.godaddysites.com', lists, []).state, 'scam')
  // An underscore and a port do not hide a parent domain on a block list.
  assert.equal(checkSite('a_b.evil.example:8443', lists, []).state, 'scam')
  assert.equal(checkSite('-a.evil.example:8443', lists, []).state, 'scam')
})

test('a site that the user added is the same site after the list is read again', () => {
  for (const host of ['www.example.org', 'app.example.org:8443', 'localhost:3000']) {
    const kept = parseKnownSites(JSON.parse(JSON.stringify([{ host: siteKey(host), addedAt: 5 }])))
    assert.equal(checkSite(host, [], kept).state, 'added', host)
  }
  assert.equal(siteKey('WWW.Example.org:8443'), 'example.org')
  assert.equal(siteKey('LocalHost:3000'), 'localhost:3000')
})

const OWN_ALLOW = 'https://lists.example.org/team/sites.json'
const OWN_BLOCK = 'https://lists.example.org/team/bad-sites.json'

test('parseSiteListSettings: the built-in lists that are off, and the lists of the user', () => {
  assert.deepEqual(parseSiteListSettings(null), NO_SITE_LISTS)
  assert.deepEqual(
    parseSiteListSettings({
      off: ['metamask', 'metamask', 'no such list', 5],
      own: [
        { url: OWN_ALLOW, kind: 'allow', enabled: false },
        { url: OWN_ALLOW, kind: 'block' },
        { url: OWN_BLOCK, kind: 'block' },
        { url: 'http://plain.example.org/sites.json', kind: 'allow' },
        { url: 'https://lists.example.org/x.json', kind: 'maybe' },
        null,
      ],
    }),
    {
      off: ['metamask'],
      own: [
        { url: OWN_ALLOW, kind: 'allow', enabled: false },
        { url: OWN_BLOCK, kind: 'block', enabled: true },
      ],
    },
  )
})

test('withOwnSiteLists: adds each new URL one time, up to the cap', () => {
  const settings = withOwnSiteLists(NO_SITE_LISTS, [OWN_ALLOW, OWN_ALLOW, 'not a url'], 'allow')
  assert.deepEqual(settings.own, [{ url: OWN_ALLOW, kind: 'allow', enabled: true }])
  assert.deepEqual(withOwnSiteLists(settings, [OWN_ALLOW], 'block').own, settings.own)
  const urls = Array.from({ length: MAX_OWN_SITE_LISTS + 5 }, (_, index) => `https://lists.example.org/${index}.json`)
  assert.equal(withOwnSiteLists(NO_SITE_LISTS, urls, 'block').own.length, MAX_OWN_SITE_LISTS)
})

test('parseOwnSites: an array of hosts, as an allow list or as a block list', () => {
  const allow = parseOwnSites(['App.Example.org', 'https://not-a-host/path', 7, 'vote.example.org'], 'allow')
  assert.deepEqual([...allow.allow.keys()], ['app.example.org', 'vote.example.org'])
  assert.equal(allow.block.size, 0)
  const block = parseOwnSites(['bad.example.org'], 'block')
  assert.deepEqual([...block.block], ['bad.example.org'])
  assert.equal(block.allow.size, 0)
  assert.throws(() => parseOwnSites({ hosts: ['app.example.org'] }, 'allow'), /the file is not an array/)
  assert.throws(() => parseOwnSites(['no host'], 'allow'), EMPTY)
  assert.throws(
    () =>
      parseOwnSites(
        Array.from({ length: MAX_OWN_SITES + 1 }, () => 'a.example.org'),
        'allow',
      ),
    /more than 50,000 entries/,
  )
})

test('siteLoadsOf: the lists that are on, each with its parser and its cap', () => {
  const settings = parseSiteListSettings({
    off: ['metamask'],
    own: [
      { url: OWN_ALLOW, kind: 'allow', enabled: false },
      { url: OWN_BLOCK, kind: 'block' },
    ],
  })
  const loads = siteLoadsOf(settings)
  assert.deepEqual(
    loads.map((load) => [load.source.id, load.maxBytes]),
    [
      ['defillama', null],
      ['safe', null],
      ['scamsniffer', null],
      [`own:${OWN_BLOCK}`, MAX_OWN_BYTES],
    ],
  )
  // The same URL as the other kind is another loaded copy.
  const asBlock = loads[3]
  const asAllow = siteLoadsOf({ off: [], own: [{ url: OWN_BLOCK, kind: 'allow', enabled: true }] }).at(-1)!
  assert.equal(asBlock.source.id, asAllow.source.id)
  assert.notEqual(asBlock.key, asAllow.key)
  assert.deepEqual([...loads[3].parse(['bad.example.org']).block], ['bad.example.org'])
  assert.equal(siteLoadsOf(NO_SITE_LISTS).length, SITE_SOURCES.length)
})

test('a list of the user in the check: an allow list makes the site known, a block list wins', () => {
  const allow = ownSiteSource({ url: OWN_ALLOW, kind: 'allow', enabled: true })
  const block = ownSiteSource({ url: OWN_BLOCK, kind: 'block', enabled: true })
  assert.equal(allow.name, 'lists.example.org/team/sites.json')
  const lists: LoadedList[] = [
    { source: allow, hosts: parseOwnSites(['example.org'], 'allow'), error: null },
    { source: block, hosts: null, error: 'HTTP 404' },
  ]
  const known = checkSite('app.example.org', lists, [])
  assert.equal(known.state, 'known')
  assert.deepEqual(known.lists, [{ name: allow.name, what: 'an allow list of sites that you added' }])
  assert.deepEqual(known.missing, [{ name: block.name, reason: 'HTTP 404' }])
  lists[1] = { source: block, hosts: parseOwnSites(['app.example.org'], 'block'), error: null }
  const scam = checkSite('app.example.org', lists, [])
  assert.equal(scam.state, 'scam')
  assert.deepEqual(scam.blockLists, [{ name: block.name, what: 'a block list of sites that you added' }])
})

test('siteLine and siteLines: a host, or the host of a full URL', () => {
  assert.equal(siteLine('app.example.org'), 'app.example.org')
  assert.equal(siteLine(' HTTPS://www.App.Example.org/swap?x=1 '), 'app.example.org')
  assert.equal(siteLine('app.example.org:8443/path'), 'app.example.org')
  assert.equal(siteLine('localhost'), null)
  assert.equal(siteLine('two words.org'), null)
  assert.deepEqual(siteLines('app.example.org\n\nhttps://app.example.org/x\nvote.example.org\nnot a host\n'), {
    hosts: ['app.example.org', 'vote.example.org'],
    bad: 1,
  })
})
