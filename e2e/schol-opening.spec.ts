import { expect, test, type Page } from '@playwright/test'
import { scholLaunchOptions } from './schol-browser'

// The picture that stands in for the model, the files a link starts early, and
// the way back to a visitor's last view.
test.use({ launchOptions: scholLaunchOptions, contextOptions: { reducedMotion: 'reduce' } })
test.describe.configure({ timeout: 90_000 })

const drawn = (page: Page) => page.waitForFunction(() => {
  let count = 0
  window.__scholScene?.traverseVisible(object => { if (object.type === 'Mesh') count++ })
  return count > 80
}, null, { timeout: 60_000 })

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`the picture stands where the model will at ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    let release = () => {}
    const held = new Promise<void>(resolve => { release = resolve })
    await page.route('**/schol/models/skeletal.glb', async route => { await held; await route.continue() })
    await page.goto('/schol/')
    const picture = page.locator('.schol-opening img')
    await expect(picture).toBeVisible()
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
    await expect(page.getByLabel('Explore anatomy')).toHaveValue('skeleton', { timeout: 45_000 })
    const box = (await picture.boundingBox())!
    // The skeleton fills this much of the picture; the rest is its shadow.
    const expected = { top: box.y, height: box.height * 1222 / 1319, middle: box.x + box.width / 2 }
    release()
    await drawn(page)
    await expect(picture).toHaveCount(0)
    // The bare stage, between the viewer's bars and panels.
    const wide = viewport.width > 1000
    const stage = wide
      ? { x: 340, y: 70, width: viewport.width - 680, height: viewport.height - 110 }
      : { x: 0, y: 104, width: viewport.width, height: viewport.height - 180 }
    await page.waitForTimeout(500)
    const shot = (await page.screenshot({ clip: stage, scale: 'css' })).toString('base64')
    const seen = await page.evaluate(async source => {
      const image = new Image()
      image.src = `data:image/png;base64,${source}`
      await image.decode()
      const copy = document.createElement('canvas')
      copy.width = image.naturalWidth
      copy.height = image.naturalHeight
      const context = copy.getContext('2d')!
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, copy.width, copy.height)
      let [left, right, top, bottom] = [copy.width, 0, copy.height, 0]
      for (let y = 0; y < copy.height; y++) for (let x = 0; x < copy.width; x++) {
        const i = (y * copy.width + x) * 4
        // Bone is much darker than the page. Its shadow isn't.
        if (Math.abs(data[i] - data[0]) + Math.abs(data[i + 1] - data[1]) + Math.abs(data[i + 2] - data[2]) < 110) continue
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      }
      return { left, right, top, bottom }
    }, shot)
    const model = { top: seen.top + stage.y, height: seen.bottom - seen.top, middle: stage.x + (seen.left + seen.right) / 2 }
    expect(Math.abs(model.top - expected.top)).toBeLessThan(viewport.height * 0.02)
    expect(Math.abs(model.height - expected.height)).toBeLessThan(viewport.height * 0.03)
    expect(Math.abs(model.middle - expected.middle)).toBeLessThan(viewport.width * 0.02)
  })
}

test('only one loading message shows before the viewer arrives', async ({ page }) => {
  // Hold the scripts, so the page stays as it was sent.
  const waiting = page.getByText('The 3D model is on its way')
  const own = page.getByText('Loading anatomy…')
  await page.route('**/*.js', route => /\/_next\//.test(route.request().url()) ? route.abort() : route.continue())
  for (const path of ['/schol/', '/projects/schol/']) {
    await page.goto(path)
    await expect(waiting).toBeVisible()
    await expect(own).toBeHidden()
  }
  await page.goto('/schol/?view=heart')
  await expect(own).toBeVisible()
  await expect(waiting).toBeHidden()
})

test('a shared link starts its own files early and never shows the stand-in', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 720 })
  const unused: string[] = []
  page.on('console', message => { if (/schol\/\S+ was preloaded using link preload but not used/.test(message.text())) unused.push(message.text()) })
  const times = new Map<string, number>()
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/schol/models/')) times.set(path, (times.get(path) ?? 0) + 1)
  })
  await page.goto('/schol/?movement=walking&playing=0&time=0.2', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.schol-opening')).toBeHidden()
  const started = () => page.evaluate(() => [...document.querySelectorAll<HTMLLinkElement>('link[rel=preload][as=fetch]')].map(link => new URL(link.href).pathname))
  await expect.poll(started, { timeout: 45_000 }).toContain('/schol/models/skeletal.glb')
  const early = await started()
  expect(early).toContain('/schol/models/rig/bone-distance-fields.bin')
  await page.waitForFunction(() => Boolean(window.__scholScene), null, { timeout: 60_000 })
  await page.waitForTimeout(6000)
  // Each file is fetched once: the viewer picks up what the page started.
  for (const path of early.filter(path => path.startsWith('/schol/models/'))) expect(times.get(path), path).toBe(1)
  expect(unused).toEqual([])
})

test('offers the last view on the plain page, and gets out of the way', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('schol:last-view', '?movement=walking&alignment=scoliosis&time=0.3&playing=0'))
  await page.goto('/schol/')
  const offer = page.getByRole('complementary', { name: 'Your last visit' })
  const link = offer.getByRole('link', { name: 'Go back to walking, scoliosis' })
  await expect(link).toHaveAttribute('href', '/schol/?movement=walking&alignment=scoliosis&time=0.3&playing=0')
  await expect(page.getByLabel('Explore anatomy')).toBeVisible({ timeout: 45_000 })
  // It sits on the stage, clear of the viewer's own controls.
  const box = (await offer.boundingBox())!
  const controls = (await page.getByLabel('Explore anatomy').boundingBox())!
  expect(box.y).toBeGreaterThan(controls.y + controls.height)
  await offer.getByRole('button', { name: 'Dismiss' }).click()
  await expect(offer).toHaveCount(0)
  await page.goto('/schol/?view=heart')
  await expect(offer).toHaveCount(0)
})
