import { expect, test } from '@playwright/test'
import { waitForSettled } from './settled'

const article = '/blog/flamechart-driven-micropod-optimizations/'
for (const width of [390, 1280]) {
  test(`side navigation follows authored sections and preserves focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 830 })
    await page.goto(article, { waitUntil: 'networkidle' })
    await waitForSettled(page)
    await expect(page.getByText('Interactive FlameChart: Live guest runner Go pprof CPU capture (4.66 s)')).toBeVisible()
    const trigger = page.getByRole('button', { name: 'Browse sections' })
    const panel = page.getByRole('navigation', { name: 'Article sections' })
    await trigger.press('Enter')
    const target = panel.getByRole('link', { name: 'All verified numbers at a glance' })
    const hash = await target.getAttribute('href')
    await target.press('Enter')
    await expect(panel).toBeHidden()
    await expect(page).toHaveURL(url => url.hash === hash)
    const heading = page.getByRole('heading', { name: 'All verified numbers at a glance' })
    await expect(heading).toBeFocused()
    await expect.poll(() => heading.evaluate(h => h.getBoundingClientRect().top -
      document.querySelector('[data-site-breadcrumb]')!.getBoundingClientRect().bottom)).toBeCloseTo(16, 0)
    await trigger.press('Enter')
    await expect(target).toHaveAttribute('aria-current', 'location')
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(trigger).toBeFocused()
    await page.goBack()
    await expect(page).toHaveURL(url => !url.hash)
  })
}

test('dragging the section track scrolls without opening the index or changing history', async ({ page }) => {
  await page.goto(article, { waitUntil: 'networkidle' })
  await waitForSettled(page)
  const handle = page.getByRole('button', { name: 'Browse sections' })
  await expect(handle).toBeVisible()
  const rect = (await handle.boundingBox())!
  const x = rect.x + rect.width / 2
  await page.mouse.move(x, rect.y + 8)
  await page.mouse.down()
  await page.mouse.move(x, rect.y + rect.height / 2, { steps: 8 })
  await page.mouse.up()
  expect(await page.evaluate(() => window.scrollY / document.documentElement.scrollHeight)).toBeGreaterThan(.35)
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(page).toHaveURL(url => !url.hash)
})
