import { expect, test } from '@playwright/test'
import { scholLaunchOptions } from './schol-browser'

// Lightweight host-integration smoke contract that runs on every site PR and
// release. Full 109-test Schol WebGL regression lives in Schol's own CI and
// benebsworth.com's path-filtered schol-checks.yml workflow.
test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1100, height: 720 },
  contextOptions: { reducedMotion: 'reduce' },
})

test('Schol page imports @schol/viewer, renders the skeleton and obeys site theme', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = []
  const models: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/Shader Error|VALIDATE_STATUS false|stale \(rig fingerprint/.test(m.text())) errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.url().endsWith('.glb')) models.push(r.url().split('/').pop()!)
    if (r.url().includes('/schol/') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })

  await page.goto('/schol/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByLabel('Explore anatomy')).toHaveValue('skeleton', { timeout: 45000 })
  await page.waitForFunction(
    () => {
      let count = 0
      window.__scholScene?.traverseVisible((o) => {
        if (o.type === 'Mesh') count++
      })
      return count > 80
    },
    null,
    { timeout: 60000 },
  )
  expect(models).toEqual(['skeletal.glb'])
  expect(errors).toEqual([])
})

test('Schol project page embeds the viewer stage and static reports load cleanly', async ({ page, request }) => {
  test.setTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.url().includes('/schol/') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })

  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.schol-stage')).toBeVisible({ timeout: 30000 })
  await expect(page.getByRole('link', { name: 'Open full viewer' })).toHaveAttribute('href', '/schol/')

  const guide = page.locator('button[aria-controls="schol-controls"]')
  await expect(guide).toHaveText(/Controls guide/)
  await expect(guide).toHaveAttribute('aria-expanded', 'false')
  await guide.click()
  await expect(guide).toHaveAttribute('aria-expanded', 'true')
  await expect(guide).toHaveText(/Hide controls/)
  await expect(page.locator('#schol-controls')).toBeVisible()

  for (const path of [
    '/schol/pressure/',
    '/schol/pressure/pressure-reference.svg',
    '/schol/forces/',
    '/schol/forces/overground.svg',
    '/schol/forces/gait-reference.json',
    '/schol/credits.txt',
  ]) {
    const res = await request.get(path)
    expect(res.status(), path).toBe(200)
    expect((await res.body()).byteLength, path).toBeGreaterThan(0)
  }

  expect(errors).toEqual([])
})
