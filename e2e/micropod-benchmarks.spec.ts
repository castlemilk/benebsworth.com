import { expect, test } from '@playwright/test'

test('Micropod identifies the measured builds and keeps Docker Desktop in every comparison', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/blog/micropod-ci-on-apple-silicon/')
  await expect(page.getByRole('row', { name: /Full disk report, warm/ })).toContainText('139.94 ms')
  await page.getByRole('link', { name: 'Compare all four workloads', exact: true }).first().click()
  await page.waitForURL('**/projects/micropod/#engine-comparison', { waitUntil: 'load' })
  const matched = page.getByRole('region', { name: 'Micropod vs Docker Desktop vs OrbStack' })
  const api = page.getByRole('region', { name: 'Everyday Docker performance' })
  await expect(api.getByRole('button', { name: 'v0.23.4 highlights' })).toHaveAttribute('aria-pressed', 'true')
  await expect(api.getByRole('row', { name: /10 concurrent/ })).toContainText('635.50 ms')
  await expect(api.getByRole('row', { name: /10 concurrent/ })).toContainText('2,620.00 ms')
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const panel of [matched, api]) {
      await expect(panel.getByRole('button', { name: /legacy/i })).toHaveCount(0)
      for (const button of await panel.getByRole('button').all()) {
        await button.press('Enter')
        await expect(button).toHaveAttribute('aria-pressed', 'true')
        const table = panel.getByRole('table')
        await expect(table.getByRole('link', { name: 'Docker Desktop', exact: true })).toBeVisible()
        const labels = panel === matched ? ['v0.14.3', 'v4.101.0', 'v2.2.5'] : ['v0.23.3', 'Sep 2026']
        for (const label of labels) await expect(table.getByText(label, { exact: true })).toBeVisible()
        await expect(table).not.toContainText('v0.23.4')
      }
    }
    await expect(api.getByRole('row', { name: /Full lifecycle/ })).toContainText('2,266.56 ms')
    await expect(api.getByRole('row', { name: /Full lifecycle/ })).toContainText('2,252.00 ms')
  }
})
