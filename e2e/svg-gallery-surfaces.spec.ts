import { expect, test } from '@playwright/test'
import { STUDIES } from '../lib/generative-svg/model'
import ARTWORK from '../lib/editorial-artwork/manifest.json' with { type: 'json' }
import { gotoSettled, openGallery } from './settled'

for (const theme of ['light', 'dark'] as const) {
  test(`vector thumbnails preserve their ${theme} artwork surface in forced colors`, async ({ page }, testInfo) => {
    test.slow()
    await gotoSettled(page, '/vectors/')
    const controls = await openGallery(page)
    await page.getByRole('combobox', { name: 'Preview surface', exact: true }).selectOption(theme)
    await page.emulateMedia({ forcedColors: 'active' })
    await controls.getByRole('searchbox', { name: 'Find a study' }).fill('sine wave')
    const card = page.getByRole('region', { name: 'The collection', exact: true }).getByRole('button', { name: 'Open Sine wave', exact: true })
    await card.scrollIntoViewIfNeeded()
    await expect(card.locator('img')).toHaveJSProperty('naturalWidth', 320)
    const surface = card.locator('[data-surface]')
    await expect(surface).toHaveCSS('forced-color-adjust', 'none')
    await expect(surface).toHaveCSS('background-color', theme === 'dark' ? 'rgb(17, 19, 18)' : 'rgb(244, 241, 233)')
    // Only the art opts out; text, selection and keyboard focus use system colors.
    await expect(card).toHaveCSS('forced-color-adjust', 'auto')
    await card.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(card).toBeFocused()
    await expect(card).toHaveCSS('outline-style', 'solid')
    await expect(card).toHaveCSS('outline-width', '2px')
    await expect(card).toHaveAttribute('aria-pressed', 'true')
    await expect(card).toHaveCSS('border-bottom-width', '3px')
    const screenshot = testInfo.outputPath(`forced-colors-${theme}.png`)
    await card.screenshot({ path: screenshot })
    await testInfo.attach(`forced-colors-${theme}`, { path: screenshot, contentType: 'image/png' })
  })

  test(`printing in ${theme} includes drawings the reader has not scrolled to`, async ({ page, browserName }, testInfo) => {
    test.skip(browserName !== 'chromium', 'page.pdf is Chromium only')
    test.slow()
    await gotoSettled(page, '/vectors/')
    await openGallery(page)
    await page.getByRole('combobox', { name: 'Preview surface', exact: true }).selectOption(theme)
    const collection = page.getByRole('region', { name: 'The collection', exact: true })
    const printed = testInfo.outputPath(`gallery-print-${theme}.pdf`)
    await page.pdf({ path: printed, format: 'A4', printBackground: false })
    await testInfo.attach(`gallery-print-${theme}`, { path: printed, contentType: 'application/pdf' })
    // Thumbnails load as they come near; the browser fetches the rest before it prints.
    await expect.poll(() => collection.locator('img').evaluateAll((images) => images.every((image) => (image as HTMLImageElement).naturalWidth === 320))).toBe(true)
    await page.emulateMedia({ media: 'print' })
    const surfaces = collection.locator('[data-surface]')
    await expect(surfaces.last()).toHaveCSS('print-color-adjust', 'exact')
    await expect(surfaces.last()).toHaveCSS('background-color', theme === 'dark' ? 'rgb(17, 19, 18)' : 'rgb(244, 241, 233)')
  })
}

test('every study and artwork can be reached', async ({ page }) => {
  test.slow()
  await gotoSettled(page, '/vectors/')
  await openGallery(page, { all: true })
  await expect(page.locator('#svg-studies img')).toHaveCount(STUDIES.length)
  const artwork = page.getByRole('region', { name: 'Editorial artwork', exact: true })
  await expect(artwork.locator('img')).toHaveCount(ARTWORK.length)
  for (const { src } of ARTWORK) await expect(artwork.locator(`a[download][href="${src}"]`)).toHaveCount(1)
})
