import { expect, test } from '@playwright/test'

test('the December CI update links to lifecycle percentiles and concurrent batch timings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/blog/micropod-ci-on-apple-silicon/')
  await expect(page.getByRole('row', { name: /Full disk report, warm/ })).toContainText('139.94 ms')
  await page.getByRole('link', { name: 'Explore the timings', exact: true }).first().click()
  await page.waitForURL('**/projects/micropod/#docker-operations', { waitUntil: 'load' })
  const panel = page.getByRole('region', { name: 'Everyday Docker performance' })
  await expect(panel.getByRole('button', { name: /legacy/i })).toHaveCount(0)
  await expect(panel.getByRole('group', { name: /Sep 2026/ })).toHaveCount(0)
  await expect(panel.getByRole('button', { name: 'Docker API', exact: true })).toBeVisible()
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const lifecycle = panel.getByRole('table', { name: 'Lifecycle' })
    await expect(lifecycle.getByRole('columnheader', { name: /95th percentile/ })).toBeVisible()
    await expect(lifecycle.getByRole('row', { name: /Full lifecycle/ })).toContainText('131.35 ms')
    await panel.getByRole('button', { name: '10 workers' }).press('Enter')
    await expect(panel.getByRole('table', { name: '10 workers' })).toContainText('635.5 ms')
    await panel.getByRole('button', { name: 'Lifecycle', exact: true }).click()
  }
})
