import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`reproduces the Orr swing and boundary-sensitive spectrum at ${width}px`, async ({ browser, baseURL }) => {
    const phone = width === 390
    const context = await browser.newContext({
      baseURL, viewport: { width, height: 900 }, hasTouch: phone, reducedMotion: 'reduce', colorScheme: phone ? 'dark' : 'light',
    })
    try {
      const page = await context.newPage()
      const errors: string[] = []
      page.on('pageerror', e => errors.push(e.message))
      if (phone) await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          return type.includes('webgl') ? null : original.apply(this, [type, ...args] as Parameters<typeof original>)
        } as typeof original
      })
      const bench = page.locator('[data-workbench]')
      await page.goto('/lab/kelvin-shear/')
      await expect(bench.locator(phone ? '[data-renderer="svg"]' : 'canvas')).toBeVisible()
      await expect(bench.locator('[data-readouts]')).toContainText('7.866')
      const damped = bench.getByRole('button', { name: 'Strong diffusion' })
      if (phone) await damped.tap()
      else { await damped.focus(); await damped.press('Enter') }
      await expect(bench.locator('[data-readouts]')).toContainText('0.907')
      await expect(bench.getByRole('img', { name: /kinetic energy gain is 0.907/ })).toBeVisible()
      await bench.getByRole('button', { name: 'Leading wave' }).click()
      await expect(bench.locator('[data-readouts]')).toContainText('1.000')
      await bench.getByRole('button', { name: 'Reset experiment' }).click()
      await expect(bench.locator('[data-readouts]')).toContainText('7.866')
      await page.goto('/lab/hatano-nelson/')
      await expect(bench.locator(phone ? '[data-renderer="svg"]' : 'canvas')).toBeVisible()
      await expect(bench.locator('[data-readouts]')).toContainText('31.14')
      await bench.getByRole('button', { name: 'Periodic ring' }).click()
      await expect(bench.locator('[data-readouts]')).toContainText('0.000 − 0.714i')
      await expect(bench.locator('[data-readouts]')).toContainText('16.50')
      await bench.getByRole('button', { name: 'Open chain' }).click()
      await bench.getByRole('button', { name: 'Left skin' }).click()
      await expect(bench.locator('[data-readouts]')).toContainText('1.86')
      await expect(bench.locator('[data-readouts]')).toContainText('1.310 + 0.000i')
      await bench.getByRole('button', { name: 'Mode 32' }).click()
      await expect(bench.getByRole('img', { name: /Open chain, mode 32/ })).toBeVisible()
      await bench.getByRole('button', { name: 'Reciprocal chain' }).click()
      await expect(bench.locator('[data-readouts]')).toContainText('Point gap closed')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect(errors).toEqual([])
    } finally { await context.close() }
  })
}
