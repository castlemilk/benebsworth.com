import { expect, test } from '@playwright/test'

const examples = [
  { slug: 'helical-pitch', stop: 'Full turn', time: '6.2832', preset: 'Steep thread', before: '6.36 m', after: '6.73 m' },
  { slug: 'bezier-handles', stop: 'Midpoint', time: '3.1416', preset: 'Level handle', before: '0.225 units', after: '-0.375 units' },
  { slug: 'refracted-ray', stop: 'At the interface', time: '2.5133', preset: 'Normal incidence', before: '2.00 / 5', after: '2.00 / 5' },
]

for (const width of [390, 1440]) {
  for (const theme of ['dark', 'light'] as const) {
    test(`inspect measured frames at ${width}px in ${theme}`, async ({ browser, baseURL }) => {
      test.setTimeout(90000)
      const phone = width === 390
      const context = await browser.newContext({ baseURL, viewport: { width, height: 900 }, hasTouch: phone, colorScheme: theme, reducedMotion: 'reduce' })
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
        for (const example of examples) {
          await page.goto(`/lab/${example.slug}/`)
          const bench = page.locator('[data-workbench]')
          const diagram = bench.locator('[data-curve-diagram]')
          await expect(bench.locator(phone ? '[data-renderer="svg"]' : 'canvas')).toBeVisible()
          const startingPhase = example.slug === 'refracted-ray' ? '2.5133' : '3.1416'
          await expect(bench).toHaveAttribute('data-phase', startingPhase)
          await expect(bench).toHaveAttribute('data-playing', 'false')
          const stop = bench.getByRole('button', { name: example.stop, exact: true })
          if (phone) await stop.tap()
          else { await stop.focus(); await stop.press('Enter') }
          await expect(stop).toHaveAttribute('aria-pressed', 'true')
          await expect(diagram).toContainText(example.before)
          await bench.getByRole('button', { name: example.preset, exact: true }).click()
          await expect(bench).toHaveAttribute('data-phase', example.time)
          await expect(diagram).toContainText(example.after)
          if (example.slug === 'refracted-ray') await expect(bench.locator('[data-readouts]')).toContainText('0.00 °')
          await bench.getByRole('button', { name: 'Reset experiment' }).click()
          await expect(bench).toHaveAttribute('data-phase', startingPhase)
          await expect(bench).toHaveAttribute('data-playing', 'false')
          await expect(bench.getByRole('button', { name: example.slug === 'helical-pitch' ? '3D view' : 'Front view' })).toHaveAttribute('aria-pressed', 'true')
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        }
        expect(errors).toEqual([])
      } finally { await context.close() }
    })
  }
}

test('each curve lesson can pause at a named event without moving the time on a preset change', async ({ page }) => {
  test.setTimeout(120000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const events = [
    ['rolling-wheel', 'Half a turn', 'Inside', '3.1416'],
    ['unwinding-string', 'Fully unwound', 'Half turn', '6.2832'],
    ['hanging-chain', 'Lowest point', 'Deep sag', '3.1416'],
    ['torus-winding', 'One lap', 'Five turns', '3.1416'],
    ['parabolic-focus', 'At the focus', 'Deep mirror', '6.2832'],
    ['scope-figures', 'Zero crossing', 'Quarter cycle', '1.5708'],
    ['sphere-to-plane', 'Quarter turn', 'Thirty south', '1.5708'],
  ]
  for (const [slug, stop, preset, phase] of events) {
    await page.goto('/lab/' + slug + '/')
    const bench = page.locator('[data-workbench]')
    const button = bench.getByRole('button', { name: stop, exact: true })
    await button.click()
    await bench.getByRole('button', { name: preset, exact: true }).click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(bench).toHaveAttribute('data-phase', phase)
    await expect(bench).toHaveAttribute('data-playing', 'false')
  }
})
