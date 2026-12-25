import { test, expect } from '@playwright/test'
import { gotoSettled } from './settled'

/** Pages whose main piece is code that arrives after the words. It has to land in a place already kept for it. */
const PAGES = [
  ['a spatial Lab', '/lab/hopf-fibration/', '[data-workbench]'],
  ['an effect Lab', '/lab/lorenz-attractor/', '.lab-instrument canvas'],
  ['a linked drawing', '/vectors/?study=double-helix', '[data-gallery="live"]'],
] as const

for (const [name, path, piece] of PAGES) {
  for (const [size, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]] as const) {
    test(`${name} does not move while it loads on a ${size}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.addInitScript(() => {
        const seen = { moved: 0 }
        Object.assign(window, { seen })
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) seen.moved += (entry as PerformanceEntry & { value: number }).value
        }).observe({ type: 'layout-shift', buffered: true })
      })
      await gotoSettled(page, path)
      await expect(page.locator(piece).first()).toBeVisible()
      if (path.includes('study=')) await expect(page.locator('#study-editor')).toBeInViewport()
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
      expect(await page.evaluate(() => (window as unknown as { seen: { moved: number } }).seen.moved)).toBeLessThan(0.1)
    })
  }
}

test('a Lab page arrives with its instrument and controls already in it', async ({ page }) => {
  const read = async (path: string) => (await page.request.get(path)).text()
  const spatial = await read('/lab/hopf-fibration/')
  expect(spatial).toMatch(/data-workbench="hopf-fibration"[\s\S]*<h2[^>]*>The Hopf fibration<\/h2>[\s\S]*lab-detail-explanation/)
  expect(spatial).not.toContain('Open full lab')
  expect(await read('/lab/lorenz-attractor/')).toMatch(/lab-instrument-stage[\s\S]*<h1[\s\S]*type="range"[\s\S]*lab-detail-explanation/)
})

test('no two place names cover each other on a trail map, and its stops can be told apart by touch', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await gotoSettled(page, '/hiking/larapinta-trail/')
  const map = page.locator('figure', { has: page.locator('.jm-route') })
  await map.scrollIntoViewIfNeeded()
  const clashes = await map.evaluate((figure) => {
    const group = figure.querySelector('[role="group"]')!
    const boxes = [...group.querySelectorAll('span[aria-hidden]')].map((name) => name.getBoundingClientRect()).filter((box) => box.width)
    const covered = boxes.filter((a, i) => boxes.some((b, j) => j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length
    const missed = [...group.querySelectorAll('button')].filter((stop) => {
      const { x, y, width, height } = stop.getBoundingClientRect()
      return width < 24 || document.elementFromPoint(x + width / 2, y + height / 2) !== stop
    }).length
    return { names: boxes.length > 3, covered, missed }
  })
  expect(clashes).toEqual({ names: true, covered: 0, missed: 0 })
})

// A `loading.tsx` makes React send a page as a placeholder, with the real words hidden after it until a script
// swaps them in. Every page here is built ahead of time, so its first paint can be the page itself.
test('pages show their own words at first paint, even with scripts turned off', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage()
  for (const path of ['/', '/blog/', '/blog/every-orbit-draws-a-perfect-circle-in-velocity-space/', '/lab/', '/lab/hopf-fibration/', '/lab/lorenz-attractor/', '/projects/', '/about/', '/vectors/', '/hiking/']) {
    await page.goto(path)
    await expect(page.locator('h1').first(), path).toBeVisible()
    await expect(page.locator('main'), path).toHaveCount(1)
  }
  await page.context().close()
})

test('a slow click draws a line at the top until the next page is ready', async ({ page }) => {
  await gotoSettled(page, '/about/')
  let release = () => {}
  const held = new Promise<void>((done) => { release = done })
  await page.route(/\/lab\/.*\.txt/, async (route) => { await held; await route.continue() })
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Lab', exact: true }).click()
  await expect(page.locator('.page-turn')).toBeAttached()
  await expect(page).toHaveURL(/\/about\/$/)
  release()
  await expect(page).toHaveURL(/\/lab\/$/)
  await expect(page.locator('.page-turn')).toHaveCount(0)
})

test('a Lab inside an article is already at its full height when a reader reaches it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await gotoSettled(page, '/blog/every-orbit-draws-a-perfect-circle-in-velocity-space/')
  const lab = page.locator('[data-spatial-lab="kepler-equal-areas"]')
  await expect(lab.locator('[data-workbench]')).toBeAttached()
  await expect(lab.locator('canvas')).toHaveCount(0)
  const height = async () => (await lab.boundingBox())!.height
  const before = await height()
  await lab.scrollIntoViewIfNeeded()
  await lab.locator('canvas').waitFor()
  expect(Math.abs(await height() - before)).toBeLessThan(2)
})
