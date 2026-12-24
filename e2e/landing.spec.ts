import { expect, test, type Page } from '@playwright/test'
import { gotoSettled } from './settled'

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
/** Everything the page asks for that only a living drawing or a film needs. */
function watchMotion(page: Page) {
  const asked: string[] = []
  page.on('request', (request) => {
    if (/\/ink\/(field\.json|film-.*\.(mp4|webm))/.test(request.url())) asked.push(new URL(request.url()).pathname)
  })
  return asked
}

test('the landing page keeps its text inside the page at every width', async ({ page }) => {
  await gotoSettled(page, '/')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1920, 1440, 1024, 900, 899, 640, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await overflow(page), `at ${width}px`).toBeLessThanOrEqual(0)
    const name = await page.getByRole('heading', { level: 1 }).boundingBox()
    expect(name!.x + name!.width, `name at ${width}px`).toBeLessThanOrEqual(width + 1)
  }
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('the finished field shows, and the living one and the films are never fetched', async ({ page }) => {
    const asked = watchMotion(page)
    await gotoSettled(page, '/')
    await expect(page.locator('img[src^="/ink/field-phone-"]').filter({ visible: true })).toBeVisible()
    await page.touchscreen.tap(200, 300)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(1500)
    expect(asked).toEqual([])
    await expect(page.locator('[data-live]')).toHaveCount(0)
  })
})

/** What a reader can see of a drawing: its picture, its living copy or its film. */
const showing = (page: Page, selector: string) => page.locator(selector).first().evaluate((box) =>
  [...box.querySelectorAll(':scope > img, :scope > canvas, :scope > video, :scope > svg')].filter((el) => {
    const { width, height } = el.getBoundingClientRect()
    return width > 200 && height > 100 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.matches('[class*="pen"]')
  }).map((el) => el.tagName.toLowerCase()))

const FIELD = 'div:has(> img[src^="/ink/field-light"])'
const SEA = 'figure:has(> img[src^="/ink/film-sea"])'
const SEEDS = 'figure:has(> img[src^="/ink/seed-light"])'

test('the field, the sea and the seed head are never empty while a window is narrowed and widened', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Requires WebGL2 in a headless browser')
  test.slow()
  await page.setViewportSize({ width: 1280, height: 900 })
  await gotoSettled(page, '/')
  await page.mouse.move(600, 400)
  await expect(page.locator(FIELD)).toHaveAttribute('data-live', '', { timeout: 30_000 })
  for (const width of [1280, 820, 560, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => showing(page, FIELD), { message: `the field at ${width}px` }).toContain('canvas')
    expect(await overflow(page), `at ${width}px`).toBeLessThanOrEqual(0)
  }
  await page.locator(SEA).scrollIntoViewIfNeeded()
  await expect(page.locator(SEA)).toHaveAttribute('data-playing', '', { timeout: 30_000 })
  for (const width of [820, 560, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => showing(page, SEA), { message: `the sea at ${width}px` }).toContain('video')
  }
  await gotoSettled(page, '/vectors/')
  await page.mouse.move(640, 420)
  await expect(page.locator(SEEDS)).toHaveAttribute('data-live', '', { timeout: 30_000 })
  for (const width of [820, 560, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => showing(page, SEEDS), { message: `the seed head at ${width}px` }).toEqual(['canvas'])
  }
})

test('a narrow window on a computer moves too, and a stalk can be picked there', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Requires WebGL2 in a headless browser')
  test.slow()
  await page.setViewportSize({ width: 700, height: 900 })
  await gotoSettled(page, '/')
  expect(await showing(page, FIELD)).toEqual(['img'])
  await page.mouse.move(350, 300)
  await expect(page.locator(FIELD)).toHaveAttribute('data-live', '', { timeout: 30_000 })
  await expect.poll(() => showing(page, FIELD)).toContain('canvas')
  const link = page.getByRole('link', { name: /^Browse the field/ })
  const newest = await link.getAttribute('href')
  await link.focus()
  for (let i = 0; i < 90; i++) await page.keyboard.press('ArrowLeft') // more than there are in view
  await expect(link).not.toHaveAttribute('href', newest!)
  const name = page.locator(`${FIELD} > p[aria-live]`)
  await expect(name).toBeVisible()
  const { x, width } = (await name.boundingBox())!
  expect(x).toBeGreaterThanOrEqual(0)
  expect(x + width).toBeLessThanOrEqual(700)
})

test('reduced motion on a computer plays no film', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const asked = watchMotion(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await gotoSettled(page, '/')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(1500)
  expect(asked.filter((path) => path.includes('film'))).toEqual([])
})

test('data saving on a computer fetches neither the living field nor a film', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  const asked = watchMotion(page)
  await page.setViewportSize({ width: 820, height: 900 })
  await gotoSettled(page, '/')
  await page.mouse.move(400, 500)
  await page.waitForTimeout(1500)
  expect(await showing(page, FIELD)).toEqual(['img'])
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await page.waitForTimeout(1500)
  expect(asked).toEqual([])
})

test('the field can be browsed from the keyboard once it is alive', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Requires WebGL2 in a headless browser')
  await page.setViewportSize({ width: 1440, height: 900 })
  await gotoSettled(page, '/')
  await page.mouse.move(700, 300) // the wind waits for a reader
  await expect(page.locator('[data-live]')).toHaveCount(1, { timeout: 30_000 })
  const field = page.getByRole('link', { name: /^Browse the field/ })
  const newest = await field.getAttribute('href')
  await field.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(field).not.toHaveAttribute('href', newest!)
  const chosen = await field.getAttribute('href')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL((url) => url.pathname === new URL(chosen!, url).pathname)
})

test('the word grid spells its links and opens the archive, also after a shuffle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoSettled(page, '/')
  const grid = page.getByRole('group', { name: 'Index', exact: true })
  for (const [name, href] of [['Projects', '/projects/'], ['Blog', '/blog/'], ['About', '/about/']]) {
    const word = grid.getByRole('link', { name, exact: true })
    await expect(word).toHaveAttribute('href', href)
    await expect(word.locator('text')).toHaveText([...name.toUpperCase()])
  }
  await page.getByRole('button', { name: 'Shuffle the grid' }).click()
  // A word's centre can fall in an empty cell. Press a real letter.
  await grid.getByRole('link', { name: 'Blog', exact: true }).locator('text').first().click()
  await expect(page).toHaveURL(/\/blog\/?$/)
  await expect(page.getByRole('searchbox', { name: 'Search posts', exact: true })).toBeVisible()
})

test('latest writing keeps the lead and its six titles readable at each breakpoint', async ({ page }) => {
  await gotoSettled(page, '/#latest-writing-heading')
  const section = page.getByRole('region', { name: 'Latest writing' })
  const titles = section.getByRole('listitem')
  await expect(titles).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1280, 900, 899, 640, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const boxes = await section.locator('a[href^="/blog/"]').evaluateAll((links) => links.map((link) => {
      const { left, right } = link.getBoundingClientRect()
      return { inside: left >= 0 && right <= innerWidth + 1, fits: link.scrollWidth <= link.clientWidth + 1 }
    }))
    expect(boxes.every(({ inside, fits }) => inside && fits), `at ${width}px`).toBe(true)
  }
})

test('the lab section shows four laws, each linked to its experiment', async ({ page }) => {
  await gotoSettled(page, '/#from-the-lab-heading')
  const lab = page.getByRole('region', { name: 'From the lab' })
  await expect(lab.getByRole('listitem')).toHaveCount(4)
  for (const image of await lab.locator('img').all()) {
    await image.scrollIntoViewIfNeeded()
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
  }
  await expect(lab.getByRole('link', { name: /All \d+ experiments/ })).toHaveAttribute('href', /\/lab\/?$/)
})
