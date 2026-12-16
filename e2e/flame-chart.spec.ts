import { expect, test } from '@playwright/test'
import { gotoSettled } from './settled'

for (const [width, colorScheme] of [
  [320, 'dark'],
  [1280, 'light'],
] as const) {
  test(`profile snapshots, scaling and keyboard zoom work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await gotoSettled(page, '/blog/flamechart-driven-micropod-optimizations/')
    await expect(page.getByRole('tablist', { name: 'Profile snapshots' })).toHaveCount(2, { timeout: 60000 })
    await expect(page.getByRole('img', { name: /Interactive FlameChart/ })).toHaveCount(3, { timeout: 60000 })

    const plot = page.getByRole('img', { name: /VirtioNet bidirectional/ })
    const chart = page.locator('figure').filter({ has: plot })
    const tabs = chart.getByRole('tab')
    // A tablist is horizontal by default. The SDK sets aria-orientation only when vertical.
    if (width < 600) await expect(chart.getByRole('tablist')).toHaveAttribute('aria-orientation', 'vertical')
    else await expect(chart.getByRole('tablist')).toHaveAttribute('data-orientation', 'horizontal')
    for (const tab of await tabs.all()) {
      expect((await tab.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    }
    // A fixed desktop viewBox used to scale the labels to about 4px on phones.
    await expect
      .poll(() =>
        plot
          .locator('text')
          .first()
          .evaluate((label) => {
            const matrix = (label as SVGTextElement).getScreenCTM()
            return parseFloat(getComputedStyle(label).fontSize) * Math.min(matrix?.a ?? 0, matrix?.d ?? 0)
          }),
      )
      .toBeGreaterThan(11)
    const firstBar = plot.locator('g rect').first()
    const originalWidth = (await firstBar.boundingBox())!.width
    const before = chart.getByRole('tab', { name: /Round 1/ })
    const after = chart.getByRole('tab', { name: /Round 2/ })
    await before.focus()
    await before.press(width < 600 ? 'ArrowDown' : 'ArrowRight')
    await expect(after).toBeFocused()
    await expect(after).toHaveAttribute('aria-selected', 'true')
    await expect(chart.getByText(/1,933 CPU samples/)).toBeVisible()
    await chart.getByRole('button', { name: /Scale: Fill/ }).click()
    await expect(chart.getByRole('button', { name: /Scale: Proportional/, pressed: true })).toBeVisible()
    await expect
      .poll(async () => (await firstBar.boundingBox())!.width / originalWidth)
      .toBeCloseTo(1933 / 5227, 2)

    const filter = chart.getByRole('searchbox')
    await filter.fill('memmove')
    await expect(chart.getByText('Matched: 9.6%')).toBeVisible()
    const summary = chart.locator('summary')
    await summary.press('Enter')
    const values = chart.getByRole('table', { name: 'Frame values in samples' })
    const frame = values.getByRole('button', { name: '_platform_memmove' })
    await expect(values.getByRole('row')).toHaveCount(2)
    await expect(values.getByRole('cell', { name: '186', exact: true }).first()).toBeVisible()
    await frame.press('Enter')
    await expect(frame).toHaveAttribute('aria-pressed', 'true')
    await expect(chart.getByText(/Zoom 9.6%/)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    expect(
      await values.evaluate((el) => el.parentElement!.scrollWidth - el.parentElement!.clientWidth),
    ).toBeLessThanOrEqual(1)
    await chart.getByRole('button', { name: 'Reset zoom' }).click()
    await expect(frame).toHaveAttribute('aria-pressed', 'false')
    await filter.fill('')
    await before.click()
    await expect(chart.getByText('5,227 CPU samples')).toBeVisible()
    await expect(page.getByText('4,660 ms CPU', { exact: true })).toBeVisible()
  })
}
