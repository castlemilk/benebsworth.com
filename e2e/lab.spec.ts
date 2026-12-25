import { test, expect } from '@playwright/test'
import { gotoSettled } from './settled'

test('lab index lists effects and links to a detail page', async ({ page }) => {
  await page.goto('/lab/')
  await expect(page.getByRole('heading', { level: 1, name: /^Ideas you can\s*put your hands on\.$/ })).toBeVisible()
  await page.getByRole('link', { name: /Orbits preview|Orbits/ }).first().click()
  await expect(page).toHaveURL(/\/lab\/[a-z-]+\/?/)
})

test('long experiment titles and categories fit their cards in both grid layouts', async ({ page }) => {
  await page.goto('/lab/')
  const cards = page.locator('.lab-experiment-card')
  await expect(cards.filter({ hasText: 'Electrical Engineering' }).first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 390, 639, 640, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    const overflowing = await cards.evaluateAll(links => links
      .filter(link => link.scrollWidth > link.clientWidth + 1)
      .map(link => link.getAttribute('href')))
    expect(overflowing, `card content at ${width}px`).toEqual([])
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, `page at ${width}px`).toBe(0)
  }
})

test('a knob updates the URL', async ({ page }) => {
  await gotoSettled(page, '/lab/orbits/')
  const slider = page.locator('input[type="range"]').first()
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/\?/)
})

test('reduced motion renders without error', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('/lab/starfield/')
  await expect(page.getByRole('img', { name: /Starfield animation/ })).toBeVisible()
  expect(errors).toEqual([])
})
