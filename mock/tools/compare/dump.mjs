// Writes what a review page shows as text: the head, each section, each tab of a section, each
// hover text, and each panel that a link opens. The same walk runs on the app and on the mock, so
// the two texts compare line by line.

const clean = (text) =>
  text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '')
    .join('\n')

// Two things in a log differ from run to run, and the walk takes them out on both pages. The checks
// of the contracts run at the same time, so the order of their creation reads differs: each run of
// such lines is sorted. And the compiler comes from the network or from the cache of the webview,
// as it happens: the lines that say which are left out.
const CREATION = 'creation transaction '
const COMPILER = /^solc · (downloading |.* · (downloaded|from the cache) · )/
function stable(all) {
  const lines = all.filter((line) => !COMPILER.test(line))
  const result = []
  for (let at = 0; at < lines.length;) {
    let end = at
    while (end < lines.length && lines[end].startsWith(CREATION)) end++
    if (end === at) result.push(lines[at++])
    else {
      result.push(...lines.slice(at, end).sort())
      at = end
    }
  }
  return result
}

/**
 * @param page the Playwright page
 * @param root a CSS selector for the window content: the element that holds the review
 */
export async function dumpPage(page, root) {
  const out = []
  const scope = page.locator(root).first()
  const panel = page.locator('aside[role="dialog"]').first()

  const closePanel = async () => {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(350)
  }
  // the text of a panel, with its logs open
  const panelText = async () => {
    await page.waitForTimeout(450)
    const logs = panel.getByText('show logs', { exact: false })
    if ((await logs.count()) > 0) await logs.first().click()
    return clean(await panel.innerText())
  }
  // each link of an element that opens a panel: such a link has its own mouse cursor
  const panels = async (element, label) => {
    const links = element.locator('button[style*="cursor"]')
    const count = await links.count()
    for (let at = 0; at < count; at++) {
      const link = links.nth(at)
      const name = clean(await link.innerText())
      await link.click()
      out.push(`### panel · ${label} · ${name}`, await panelText())
      await closePanel()
    }
  }
  // each hover text of an element, in the order of the page
  const hints = async (element, label) => {
    const texts = await element
      .locator('[role="tooltip"]')
      .evaluateAll((nodes) => nodes.map((node) => node.innerText || node.textContent || ''))
    // innerText is empty for a hidden element in some browsers: read the text nodes then
    const all = await element.locator('[role="tooltip"]').evaluateAll((nodes) =>
      nodes.map((node) => {
        const parts = []
        const walk = (item) => {
          for (const child of item.childNodes) {
            if (child.nodeType === 3) parts.push(child.textContent)
            else if (child.nodeType === 1) {
              const block =
                /^(DIV|P|LI|UL|SPAN|B|BUTTON)$/.test(child.tagName) && getComputedStyle(child).display !== 'inline'
              if (block) parts.push('\n')
              walk(child)
              if (block) parts.push('\n')
            }
          }
        }
        walk(node)
        return parts.join('')
      }),
    )
    all.forEach((text, at) => out.push(`### hover · ${label} · ${at + 1}`, clean(text || texts[at])))
  }

  // the head of the review: the site, the network, the account
  const head = scope.locator('main header').first()
  out.push('## head', clean(await head.innerText()))
  await hints(head, 'head')
  await panels(head, 'head')
  const alarm = page.locator('[role="alert"].onay-bubble')
  out.push('## alarm', (await alarm.count()) > 0 ? clean(await alarm.first().innerText()) : 'none')

  const sections = scope.locator('main section')
  const total = await sections.count()
  for (let index = 0; index < total; index++) {
    const section = sections.nth(index)
    const title = clean(await section.locator('h2').first().innerText())
    const tabs = section.locator('[role="tab"]')
    const tabCount = await tabs.count()
    if (tabCount === 0) {
      out.push(`## section · ${title}`, clean(await section.innerText()))
      await hints(section, title)
    }
    for (let at = 0; at < tabCount; at++) {
      await tabs.nth(at).click()
      await page.waitForTimeout(120)
      const name = clean(await tabs.nth(at).innerText())
      out.push(`## section · ${title} · tab ${name}`, clean(await section.innerText()))
      // each box of text: the raw request, and a value of the type bytes
      const areas = section.locator('textarea')
      for (let box = 0; box < (await areas.count()); box++)
        out.push(`### text area${box > 0 ? ` ${box + 1}` : ''}`, clean(await areas.nth(box).inputValue()))
      await hints(section, `${title} · ${name}`)
    }
    if (tabCount > 0) await tabs.first().click()
    // a part that opens on a click: the raw calldata, the note about wallets
    const toggles = section.locator('button[aria-expanded="false"]')
    const toggleCount = await toggles.count()
    for (let at = 0; at < toggleCount; at++) {
      const toggle = toggles.nth(0)
      const name = clean(await toggle.innerText())
      await toggle.click()
      await page.waitForTimeout(120)
      const area = section.locator('textarea')
      out.push(
        `### open · ${title} · ${name}`,
        (await area.count()) > 0 ? clean(await area.first().inputValue()) : clean(await section.innerText()),
      )
    }
    await panels(section, title)
  }
  return stable(out.join('\n').split('\n')).join('\n') + '\n'
}
