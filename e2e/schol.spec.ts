import { test, expect } from '@playwright/test'
import type { BufferGeometry, Material, Mesh, SkinnedMesh } from 'three'
import type { AnatomyLayer } from '@schol/viewer/anatomy'
import { scholStudies } from '@schol/viewer/studies'
import { scholLaunchOptions } from './schol-browser'

// Context creation happens before the per-study test.setTimeout call. On
// SwiftShader the previous WebGL context can still be releasing its buffers.
test.describe.configure({ timeout: 150000 })
test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1100, height: 720 },
  contextOptions: { reducedMotion: 'reduce' },
})

test('Schol renders the skeleton, isolates and animates organs, and moves the rig', async ({ page }, info) => {
  test.setTimeout(420000)
  const errors: string[] = []
  const models: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/Shader Error|VALIDATE_STATUS false|stale \(rig fingerprint/.test(m.text())) errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.url().endsWith('.glb')) models.push(r.url().split('/').pop()!)
    if (r.url().includes('/schol/') && r.status() >= 400) errors.push(r.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 500))
  })
  await page.goto('/schol/', { waitUntil: 'domcontentloaded' })
  const menu = page.getByLabel('Explore anatomy')
  await expect(menu).toHaveValue('skeleton', { timeout: 60000 })
  await page.waitForFunction(
    () => {
      let count = 0
      window.__scholScene?.traverseVisible((o) => {
        if (o.type === 'Mesh') count++
      })
      return count > 80
    },
    null,
    { timeout: 90000 },
  )
  expect(models).toEqual(['skeletal.glb'])
  const capture = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await capture('skeleton')
  for (const [id, label] of [
    ['heart', 'pulse'],
    ['lungs', 'breathing'],
  ]) {
    await menu.selectOption(id)

    await page.waitForFunction(
      (id) =>
        window.__scholBody?.ready &&
        window.__scholInspect?.state().view?.id === id &&
        window.__scholFocus?.getState().settled,
      id,
      { timeout: 120000 },
    )
    expect(await page.evaluate(() => window.__scholBody?.failedLayers)).toEqual([])
    await expect(page.getByTestId('organ-inspector')).toBeVisible()
    const play = page.getByRole('button', { name: 'Play ' + label })
    await expect(play).toBeVisible()
    const before = await capture(id)
    await play.click()
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    await page.getByRole('button', { name: 'Pause ' + label }).click()
    await expect(play).toBeVisible()
    if (id === 'lungs') expect((await capture('inhalation')).equals(before)).toBe(false)
  }
  expect(models.filter((n) => n === 'cardiovascular.glb')).toHaveLength(1)
  for (const organ of ['liver', 'kidney']) {
    await menu.selectOption(organ)
    await page.waitForFunction(
      (id) => window.__scholInspect?.state().view?.id === id && window.__scholFocus?.getState().settled,
      organ,
    )
    await capture(organ)
  }
  await menu.selectOption('walking')
  // The user's reduced-motion preference also applies to movement studies.
  await expect(page.getByRole('button', { name: 'Play simulation', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Play motion', exact: true }).click()
  await page.waitForFunction(() => window.__scholBody?.ready && window.__scholBody.getTimeSec() > 0, null, {
    timeout: 120000,
  })
  await page.getByRole('button', { name: 'Pause motion' }).click()
  expect(await page.evaluate(() => window.__scholBody?.failedLayers)).toEqual([])
  await capture('walking')
  await menu.selectOption('skeleton')
  await page.setViewportSize({ width: 375, height: 780 })
  await expect(page.getByTestId('mobile-dock')).toBeVisible({ timeout: 90000 })
  const dock = page.getByRole('navigation', { name: 'Panels' })
  const layers = dock.getByRole('button', { name: 'Layers' })
  const sheet = page.getByTestId('mobile-sheet')
  await layers.press('Enter')
  await expect(layers).toHaveAttribute('aria-expanded', 'true')
  await expect(sheet).toBeFocused()
  const opacity = sheet.getByRole('slider', { name: 'Skeletal opacity' })
  await expect(opacity).toHaveValue('1')
  await opacity.press('ArrowLeft')
  await expect(opacity).toHaveValue('0.99')
  await opacity.press('ArrowRight')
  await expect(opacity).toHaveValue('1')
  await expect(sheet.getByRole('switch', { name: 'Slice model' })).toBeAttached()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(layers).toBeFocused()
  await expect(layers).toHaveAttribute('aria-expanded', 'false')
  const motion = dock.getByRole('button', { name: 'Motion' })
  await motion.click()
  await expect(sheet).toHaveAccessibleName('Motion')
  await expect(sheet.getByRole('slider', { name: 'Peel layers' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Close panel' }).click()
  await expect(motion).toBeFocused()
  await page.getByRole('button', { name: 'Fit view', exact: true }).click()
  await capture('mobile')
  expect(errors).toEqual([])
})

test('live project exports a clean frame, isolated organ and selected component', async ({ page }, info) => {
  test.setTimeout(420000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 300))
  })
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded', timeout: 120000 })
  const viewer = page.locator('.schol-stage')
  await viewer.scrollIntoViewIfNeeded()
  const menu = viewer.getByLabel('Explore anatomy')
  await expect(menu).toBeVisible({ timeout: 90000 })
  await page.waitForFunction(() => !!window.__scholScene, null, { timeout: 90000 })
  await menu.selectOption('heart')
  await page.waitForFunction(
    () => window.__scholInspect?.state().view?.id === 'heart' && window.__scholFocus?.getState().settled,
    null,
    { timeout: 150000 },
  )
  await viewer.screenshot({ path: info.outputPath('viewer.png') })
  const download = async (label: RegExp) => {
    await viewer.getByRole('button', { name: 'Export', exact: true }).click()
    const action = viewer.getByRole('button', { name: label })
    await expect(action).toBeEnabled()
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), action.click()])
    expect(file.suggestedFilename()).toMatch(/^schol-[a-z0-9][a-z0-9-]*\.(glb|png)$/)
    const path = info.outputPath(file.suggestedFilename())
    await file.saveAs(path)
    return path
  }
  const { default: sharp } = await import('sharp')
  const frame = await download(/Screenshot/)
  const dimensions = await sharp(frame).metadata()
  expect(dimensions.width).toBeGreaterThan(await viewer.evaluate((el) => el.clientWidth))
  const stats = await sharp(frame).stats()
  expect(stats.channels[0].stdev).toBeGreaterThan(8)
  const cutout = await download(/Transparent cutout/)
  const alpha = (await sharp(cutout).stats()).channels[3]
  expect(alpha.min).toBe(0)
  expect(alpha.max).toBe(255)
  const { readFile } = await import('node:fs/promises')
  async function geometry() {
    const data = await readFile(await download(/3D component/))
    expect(data.toString('ascii', 0, 4)).toBe('glTF')
    expect(data.readUInt32LE(8)).toBe(data.length)
    const json = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    expect(JSON.stringify(json)).toContain('CC BY-SA 4.0')
    expect(json.meshes.length).toBeGreaterThan(0)
    return json.meshes.length
  }
  const all = await geometry()
  expect(all).toBeGreaterThan(1)
  const box = (await viewer.locator('canvas').first().boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(viewer.getByTestId('mobile-sheet')).toBeVisible({ timeout: 15000 })
  await viewer.getByTestId('mobile-tab-data').click()
  expect(await geometry()).toBeLessThan(all)
  const component = await download(/Transparent cutout/)
  const selectedAlpha = (await sharp(component).stats()).channels[3]
  expect(selectedAlpha.min).toBe(0)
  expect(selectedAlpha.max).toBe(255)
  expect((await sharp(component).metadata()).width!).toBeLessThan((await sharp(cutout).metadata()).width!)
  await page.setViewportSize({ width: 375, height: 800 })
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(viewer).toBeInViewport({ ratio: 1 })
  await expect(viewer.getByRole('button', { name: 'Export', exact: true })).toBeInViewport({ ratio: 1 })
  await viewer.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(viewer.getByRole('button', { name: /Transparent cutout/ })).toBeInViewport()
  await viewer.screenshot({ path: info.outputPath('mobile.png') })
  await viewer.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('button', { name: 'Controls guide' }).click()
  await expect(page.locator('#schol-controls')).toBeVisible()
  await page.getByRole('button', { name: 'Hide controls' }).click()
  await expect(page.locator('#schol-controls')).toBeHidden()
  expect(errors).toEqual([])
})

test.describe('organ structure controls on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('opens actions without hover and returns keyboard focus before closing Layers', async ({ page }) => {
    test.setTimeout(240000)
    await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
    const viewer = page.locator('.schol-stage')
    await page.waitForFunction(() => !!window.__scholScene, null, { timeout: 90000 })
    await viewer.getByLabel('Explore anatomy').selectOption('heart')
    await page.waitForFunction(
      () => window.__scholInspect?.state().view?.id === 'heart' && window.__scholFocus?.getState().settled,
      null,
      { timeout: 120000 },
    )
    const layers = viewer.getByRole('button', { name: 'Layers', exact: true })
    await layers.tap()
    const sheet = viewer.getByTestId('mobile-sheet')
    await sheet.getByRole('button', { name: 'Cardiovascular structures' }).tap()
    const group = sheet.getByRole('treeitem', { name: 'Arterial system', exact: true })
    await group.getByRole('button', { name: 'Expand Arterial system' }).tap()
    const heart = sheet.getByRole('treeitem', { name: 'Heart', exact: true })
    const trigger = heart.getByRole('button', { name: 'Actions for Heart' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await trigger.tap()
    const actions = heart.getByRole('group', { name: 'Actions for Heart' })
    await expect(actions).toBeVisible()
    for (const name of ['Solo', 'Isolate', 'Focus Heart']) {
      const action = actions.getByRole('button', { name, exact: true })
      await expect(action).toBeEnabled()
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    }
    const isolate = actions.getByRole('button', { name: 'Isolate' })
    await isolate.tap()
    await expect(heart.getByRole('checkbox')).toBeChecked()
    await page.setViewportSize({ width: 320, height: 750 })
    await expect.poll(() => sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    // The camera cannot frame into less than a quarter of the canvas.
    await expect.poll(() => viewer.evaluate((el) => {
      const toolbar = el.querySelector('.schol-toolbar')!.getBoundingClientRect()
      const dock = el.querySelector('.schol-dock')!.getBoundingClientRect()
      return (dock.top - toolbar.bottom) / el.getBoundingClientRect().height
    })).toBeGreaterThanOrEqual(0.249)
    await isolate.press('Escape')
    await expect(actions).toBeHidden()
    await expect(trigger).toBeFocused()
    await trigger.press('Enter')
    await page.keyboard.press('Tab')
    await expect(actions.getByRole('button', { name: 'Solo' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(layers).toBeFocused()
  })
})

test('themed studio keeps the renderer, pose, selected bone and PNG colours through a theme change', async ({
  page,
}, info) => {
  test.setTimeout(180000)
  const models: string[] = []
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (request) => {
    if (request.url().endsWith('.glb')) models.push(request.url().split('/').pop()!)
  })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 850 })
  await page.goto('/schol/', { waitUntil: 'domcontentloaded' })
  const viewer = page.locator('.schol')
  await page.waitForFunction(() => (window.__scholRenderer?.info.render.triangles ?? 0) > 100000)
  await expect(viewer).toHaveAttribute('data-schol-theme', 'light')
  const canvas = viewer.locator('canvas').first()
  const initialCanvas = await canvas.elementHandle()
  await expect.poll(() => page.evaluate(() => window.__scholRenderer!.info.render.calls)).toBeLessThan(50)
  await expect(viewer.locator('.schol-library').getByRole('button', { name: 'Skeleton' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await expect
    .poll(() =>
      viewer
        .locator('.schol-library img')
        .evaluateAll((items) => items.filter((item) => (item as HTMLImageElement).naturalWidth > 0).length),
    )
    .toBeGreaterThanOrEqual(10)
  await expect(viewer.locator('.schol-library button')).toHaveCount(scholStudies.length)
  const layers = viewer.getByRole('tab', { name: 'Layers' })
  await layers.press('ArrowRight')
  await expect(viewer.getByRole('tab', { name: 'Lines' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Home')
  await expect(layers).toHaveAttribute('aria-selected', 'true')

  const pose = () => page.evaluate(() => window.__scholCamera!.position.toArray())
  const start = await pose()
  await viewer.getByRole('button', { name: 'Zoom in' }).press('Enter')
  await expect.poll(async () => (await pose())[2]).toBeLessThan(start[2] - 0.2)
  const zoomed = await pose()
  await viewer.getByRole('button', { name: 'Rotate right' }).press('Enter')
  await expect.poll(async () => (await pose())[0]).toBeGreaterThan(zoomed[0] + 0.2)
  await viewer.getByRole('button', { name: 'Fit view' }).click()
  await expect.poll(async () => Math.abs((await pose())[2] - start[2])).toBeLessThan(0.001)

  await canvas.click({ position: { x: 640, y: 176 } })
  const selected = viewer.getByTestId('info-panel')
  await expect(selected).toContainText(/frontal bone/i)
  await viewer.getByRole('button', { name: 'Zoom in' }).click()
  const framed = await pose()
  const toggle = page.getByRole('switch', { name: 'Toggle dark mode' })
  await toggle.click()
  await expect(viewer).toHaveAttribute('data-schol-theme', 'dark')
  await expect
    .poll(() =>
      page.evaluate(() => {
        const bg = window.__scholScene?.background
        return bg && 'getHexString' in bg ? bg.getHexString() : ''
      }),
    )
    .toBe('111312')
  expect(await canvas.evaluate((element, original) => element === original, initialCanvas)).toBe(true)
  const after = await pose()
  for (const [axis, coordinate] of framed.entries()) expect(after[axis]).toBeCloseTo(coordinate, 10)
  await expect(selected).toContainText(/frontal bone/i)
  await page.screenshot({ path: info.outputPath('dark-selection.png') })

  const download = async (label: RegExp) => {
    await viewer.getByRole('button', { name: 'Export', exact: true }).click()
    const [file] = await Promise.all([
      page.waitForEvent('download', { timeout: 60000 }),
      viewer.getByRole('button', { name: label }).click(),
    ])
    const path = info.outputPath(file.suggestedFilename())
    await file.saveAs(path)
    return path
  }
  const { default: sharp } = await import('sharp')
  const cutout = await download(/Transparent cutout/)
  const alpha = (await sharp(cutout).stats()).channels[3]
  expect([alpha.min, alpha.max]).toEqual([0, 255])
  const frame = await download(/Screenshot/)
  const corner = await sharp(frame)
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer()
  expect([...corner]).toEqual([17, 19, 18])
  expect(models).toEqual(['skeletal.glb'])
  expect(errors).toEqual([])
})

test('project library shares a study, lets you select a component and sleeps off screen', async ({
  page,
}, info) => {
  test.setTimeout(240000)
  const fetched: string[] = []
  page.on('request', (req) => fetched.push(new URL(req.url()).pathname))
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const stage = page.locator('.schol-stage')
  await stage.scrollIntoViewIfNeeded()
  const library = stage.getByRole('button', { name: 'Library', exact: true })
  await library.press('Enter')
  const sheet = stage.getByTestId('mobile-sheet')
  await expect(sheet).toBeFocused()
  await sheet.getByRole('button', { name: 'Heart', exact: true }).press('Enter')
  await expect(sheet).toBeHidden()
  await expect(library).toBeFocused()
  await page.waitForFunction(
    () => window.__scholInspect?.state().view?.id === 'heart' && window.__scholFocus?.getState().settled,
  )
  const link = page.getByRole('link', { name: 'Open full viewer' })
  await expect(link).toHaveAttribute('href', /view=heart/)
  const href = (await link.getAttribute('href'))!
  // The taller viewer culls different bones at the edges. Compare the same
  // heart and context geometry across routes, and draw counts per viewport.
  const studyMeshes = () => page.evaluate(() => {
    const meshes: [string, number][] = []
    window.__scholScene!.traverseVisible((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh || !/^(body-|skeletal:)/.test(mesh.name)) return
      meshes.push([mesh.name, mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count])
    })
    return meshes.sort(([a], [b]) => a.localeCompare(b))
  })
  for (const name of ['skeletal.glb', 'draco_decoder.wasm']) {
    expect(fetched.filter((pathname) => pathname.endsWith('/' + name)), name).toHaveLength(1)
  }
  const embedded = await studyMeshes()
  expect(embedded.some(([name]) => name.startsWith('skeletal:'))).toBe(true)
  expect(embedded.some(([name]) => name === 'body-muscular')).toBe(true)
  expect(embedded.some(([name]) => name === 'body-cardiovascular')).toBe(true)
  const initial = await page.evaluate(() => window.__scholRenderer!.info.render.triangles)
  expect(initial).toBeGreaterThan(1000)
  expect(initial).toBeLessThan(250000)
  await stage.getByRole('button', { name: 'Play pulse' }).click()
  const countFrames = () =>
    page.evaluate(async () => {
      const gl = window.__scholRenderer!
      const start = gl.info.render.frame
      for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame)
      return gl.info.render.frame - start
    })
  await expect.poll(countFrames, { timeout: 15000 }).toBeGreaterThan(0)
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
  await expect(stage).not.toBeInViewport()
  await expect.poll(countFrames, { timeout: 15000 }).toBe(0)
  await stage.scrollIntoViewIfNeeded()
  await expect.poll(countFrames, { timeout: 15000 }).toBeGreaterThan(0)
  await stage.getByRole('button', { name: 'Pause pulse' }).click()
  await expect.poll(countFrames, { timeout: 15000 }).toBe(0)
  await page.goto(href, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => window.__scholInspect?.state().view?.id === 'heart' && window.__scholFocus?.getState().settled,
  )
  expect(await studyMeshes()).toEqual(embedded)
  const full = await page.evaluate(() => window.__scholRenderer!.info.render.triangles)
  expect(full).toBeGreaterThan(1000)
  expect(full).toBeLessThan(250000)
  const parts = page.getByRole('combobox', { name: 'Component' })
  const right = parts
    .locator('option')
    .filter({ hasText: /right ventricle/i })
    .first()
  await parts.selectOption((await right.getAttribute('value'))!)
  await expect(page.getByTestId('readout-structure')).toContainText(/right ventricle/i)
  await expect(page.getByTestId('inspect-target')).not.toContainText('????')
  await page.getByTestId('inspect-isolate').click()
  await expect
    .poll(() => page.evaluate(() => window.__scholRenderer!.info.render.triangles))
    .toBeLessThan(full)
  await page.getByTestId('inspect-undo').click()
  await expect.poll(() => page.evaluate(() => window.__scholRenderer!.info.render.triangles)).toBe(full)
  expect(await studyMeshes()).toEqual(embedded)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Export anatomy' })).toContainText(/right ventricle/i)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeFocused()
  for (const width of [320, 375, 390, 768]) {
    await page.setViewportSize({ width, height: 780 })
    await expect(page.getByTestId('mobile-dock')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Fit view' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeInViewport({ ratio: 1 })
    expect(
      await page.locator('.schol-toolbar').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1)
  }
  await page.getByTestId('mobile-tab-library').click()
  await page.screenshot({ path: info.outputPath('tablet-library.png') })
  await page.setViewportSize({ width: 375, height: 812 })
  const gallery = page.getByTestId('mobile-sheet')
  await expect(gallery.getByRole('button', { name: 'Heart', exact: true })).toHaveAttribute('aria-current', 'true')
  await expect(gallery.getByRole('button', { name: 'Squat', exact: true })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: info.outputPath('phone-library.png') })
})

test('study previews remain available after a WebGL failure and the renderer can retry', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: [string, unknown?]) {
      if (args[0] === 'webgl2') return null
      return original.apply(this, args)
    } as typeof original
    window.addEventListener('allow-3d', () => {
      HTMLCanvasElement.prototype.getContext = original
    })
  })
  await page.goto('/schol/', { waitUntil: 'domcontentloaded' })
  const previews = page.getByRole('main', { name: 'Anatomy previews' })
  await expect(previews).toBeVisible({ timeout: 60000 })
  await expect(previews.getByRole('link', { name: 'Heart' })).toHaveAttribute(
    'href',
    '/schol/studies/heart.webp',
  )
  await expect(previews.getByRole('link', { name: 'Credits' })).toBeVisible()
  await expect
    .poll(() =>
      previews
        .locator('img')
        .evaluateAll(
          (els) => els.filter((el) => el instanceof HTMLImageElement && el.naturalWidth > 0).length,
        ),
    )
    .toBe(scholStudies.length)
  await page.evaluate(() => window.dispatchEvent(new Event('allow-3d')))
  await previews.getByRole('button', { name: 'Retry 3D' }).click()
  await page.waitForFunction(() => (window.__scholRenderer?.info.render.triangles ?? 0) > 10000)
  await expect(page.getByLabel('Explore anatomy')).toHaveValue('skeleton')
})

test('Schol loads every face file from the site and visibly deforms the mouth on the GPU', async ({ page }) => {
  test.setTimeout(240000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400 && /\/(models|schol)\//.test(r.url())) errors.push(r.url())
  })
  // A paused deep link must hold the requested pose, even while the skin and solver arrive independently.
  await page.goto('/schol/?mode=head&expression=smile&time=0.4&layers=skin,eyes', {
    waitUntil: 'domcontentloaded',
  })
  await page.waitForFunction(
    () => {
      const state = window.__scholBody?.getFaceStats().status.state
      return state === 'on' || state === 'error' || state === 'fallback'
    },
    null,
    { timeout: 150000 },
  )
  expect(errors).toEqual([])
  expect(await page.evaluate(() => window.__scholBody!.getFaceStats().status)).toEqual({
    state: 'on',
    reason: null,
  })
  await page.waitForFunction(
    () => {
      const b = window.__scholBody
      const f = b?.getFaceStats()
      return b?.ready && f?.faceOn === 1 && f.projection.on && window.__scholFocus?.getState().settled
    },
    null,
    { timeout: 120000 },
  )
  expect(await page.evaluate(() => window.__scholStore?.getState().playing)).toBe(false)
  const mouth = await page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('body-skin')!
    const parts = mesh.userData.parts as { id: string; vertexCount: number }[]
    // Oral region on the left side in skin-asset.json.
    const index = parts.findIndex((p) => p.id === 'Skin.l#31')
    if (index < 0) throw new Error('Missing oral region')
    const rows = Array.from({ length: 48 }, (_, k) => Math.floor((k * parts[index].vertexCount) / 48))
    const data = window.__scholBody!.readFaceVertices('skin' as AnatomyLayer, index, rows)
    if ('error' in data) throw new Error(data.error)
    const distance = (a: number[], b: number[]) => Math.hypot(...a.map((p, j) => p - b[j]))
    return {
      displaced: Math.max(...data.gpu.map((v, i) => distance(v, data.cpuRest[i]))),
      mismatch: Math.max(...data.gpu.map((v, i) => distance(v, data.cpu[i]))),
    }
  })
  expect(mouth.displaced).toBeGreaterThan(0.001)
  expect(mouth.mismatch).toBeLessThan(0.00001)
  expect(errors).toEqual([])
})

test('Head opens on a solid face and plays expressions without hiding the layer and movement tools', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/schol/', { waitUntil: 'domcontentloaded' })
  const modes = page.getByTestId('mode-segment')
  await modes.getByRole('radio', { name: 'Head', exact: true }).click({ timeout: 60000 })
  const smile = page.getByTestId('expression-option-smile')
  await expect(smile).toBeInViewport({ ratio: 1, timeout: 15000 })
  await expect(page.getByTestId('expression-picker').getByRole('button')).toHaveCount(14)
  await smile.click()
  await page.waitForFunction(() => window.__scholBody?.ready && window.__scholFocus?.getState().settled, null, {
    timeout: 180000,
  })
  const skin = await page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('body-skin') as Mesh<BufferGeometry, Material>
    return [mesh?.visible, mesh?.material.transparent, window.__scholScene!.getObjectByName('body-eyes')?.visible]
  })
  expect(skin).toEqual([true, false, true])
  await page.waitForFunction(
    () => window.__scholBody?.getFaceStats().faceOn === 1 && window.__scholStore?.getState().playing,
  )
  await page.getByTestId('sim-play').click()
  await expect(page.getByTestId('sim-play')).toHaveAccessibleName('Play simulation')
  await page.evaluate(() => window.__scholStore!.setTime(0.5))
  await expect(page.getByTestId('sim-phase')).toContainText('Apex')
  await expect(page.getByTestId('face-au-row').first()).toBeVisible()
  await expect(page.getByTestId('face-strain-row').first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('face-smile.png') })
  await page.getByTestId('expression-option-blink').click()
  await page.waitForFunction(
    () => window.__scholStore!.getState().cycle > 0 && window.__scholBody?.getFace()?.phase === 'closing',
  )
  await page.getByTestId('expression-option-jaw-open').click()
  await page.waitForFunction(() => (window.__scholBody?.getFace()?.jawDeg ?? 0) > 10)
  await page.getByTestId('expression-option-gaze-left').click()
  await page.waitForFunction(() => Math.abs(window.__scholBody?.getFace()?.gaze?.yawDeg ?? 0) > 1)
  await page.getByTestId('layer-preset-muscles').click()
  await page.waitForFunction(
    () => window.__scholBody?.ready && window.__scholScene?.getObjectByName('body-muscular')?.visible,
  )
  await page.getByTestId('expression-option-smile').click()
  await page.waitForFunction(() => window.__scholBody?.getFace()?.phase === 'apex')
  await page.screenshot({ path: info.outputPath('face-muscles.png') })
  const drawn = () =>
    page.evaluate(() => {
      const mesh = window.__scholScene!.getObjectByName('body-muscular') as SkinnedMesh
      const geometry = mesh.geometry
      const total = mesh.userData.parts.reduce((n: number, p: { indexCount: number }) => n + p.indexCount, 0)
      return Math.min(geometry.drawRange.count, geometry.index!.count) / total
    })
  await expect.poll(drawn, { timeout: 15000 }).toBeLessThan(0.65)
  await page.evaluate(() => {
    window.__scholStore!.setPlaying(false)
    window.__scholBody!.setFocusDistance(2.6)
  })
  await expect.poll(drawn, { timeout: 15000 }).toBeGreaterThan(0.95)
  await modes.getByRole('radio', { name: 'Body', exact: true }).click()
  await expect(page.getByLabel('Explore anatomy')).toHaveValue('skeleton')
  await expect(page.getByTestId('layer-visible-skin')).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByTestId('head-panel')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('eye details follow gaze and are covered by the eyelids during a blink', async ({ page }, info) => {
  test.setTimeout(180000)
  const { default: sharp } = await import('sharp')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/schol/?clean&mode=head&layers=skin,eyes&expression=gaze-left&camera=front', {
    waitUntil: 'domcontentloaded',
  })
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      window.__scholBody?.getFaceStats().faceOn &&
      window.__scholFocus?.getState().settled,
  )
  const eyes = async (name: string) => {
    await page.evaluate(
      () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
    const shot = await page.screenshot({ path: info.outputPath(name + '.png') })
    const { data, info: size } = await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    let x = 0
    let count = 0
    for (let y = Math.floor(size.height * 0.3); y < size.height * 0.68; y++)
      for (let i = Math.floor(size.width * 0.28); i < size.width * 0.72; i++) {
        const at = 3 * (y * size.width + i)
        // The blue iris is lighter than the pupil and distinct from the surrounding warm skin.
        if (data[at + 2] > data[at] + 12 && data[at] < 145) {
          x += i
          count++
        }
      }
    return { x: x / Math.max(count, 1), count }
  }
  const open = await eyes('looking-ahead')
  expect(open.count).toBeGreaterThan(80)
  await page.evaluate(() => window.__scholStore!.setTime(0.5))
  await page.waitForFunction(() => Math.abs(window.__scholBody?.getFace()?.gaze?.yawDeg ?? 0) > 1)
  const left = await eyes('looking-left')
  expect(Math.abs(left.x - open.x)).toBeGreaterThan(2)
  await page.evaluate(() => {
    window.__scholStore!.getState().setExpression('blink')
    window.__scholStore!.setTime(0.3)
  })
  await page.waitForFunction(
    () =>
      window.__scholBody?.getFace()?.expressionId === 'blink' &&
      window.__scholBody.getFaceStats().projection.path === 'exact',
  )
  const closed = await eyes('eyelids')
  expect(closed.count).toBeLessThan(open.count * 0.01)
  // Check the whites as well as the iris. A closed lid should mask an eye
  // even at its outer corner, where the two original rims gaped apart.
  const uncovered = () =>
    page.evaluate(() => {
      const gl = window.__scholRenderer!
      const scene = window.__scholScene!
      const camera = window.__scholCamera!
      const eyeballs = scene.getObjectByName('body-eyes')!
      const ctx = gl.getContext()
      const w = Math.floor(ctx.drawingBufferWidth * 0.44)
      const h = Math.floor(ctx.drawingBufferHeight * 0.38)
      const read = () => {
        gl.render(scene, camera)
        const bytes = new Uint8Array(w * h * 4)
        ctx.readPixels(
          Math.floor((ctx.drawingBufferWidth - w) / 2),
          Math.floor((ctx.drawingBufferHeight - h) / 2),
          w,
          h,
          ctx.RGBA,
          ctx.UNSIGNED_BYTE,
          bytes,
        )
        return bytes
      }
      const visible = read()
      eyeballs.visible = false
      const hidden = read()
      eyeballs.visible = true
      gl.render(scene, camera)
      let exposed = 0
      for (let i = 0; i < visible.length; i += 4) if (Math.abs(visible[i] - hidden[i]) > 20) exposed++
      return exposed
    })
  expect(await uncovered()).toBeLessThan(8)
  await page.evaluate(() => {
    window.__scholStore!.getState().setExpression('blink-voluntary')
    window.__scholStore!.setTime(0.225)
  })
  await page.waitForFunction(
    () =>
      window.__scholBody?.getFace()?.expressionId === 'blink-voluntary' &&
      window.__scholBody.getFaceStats().projection.path === 'exact',
  )
  expect(await uncovered()).toBeLessThan(8)
  const offset = await page.evaluate(() => {
    const m = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
    const i = m.userData.parts.findIndex((p: { id: string }) => p.id === 'Skin.l#27')
    const points = window.__scholBody!.readFaceVertices(
      'skin' as AnatomyLayer,
      i,
      [0, 100, 235, 334, 482, 701, 969, 1009, 1151, 1424, 1588, 1981],
    )
    if ('error' in points) throw new Error(points.error)
    return Math.max(...points.cpu.map((p, i) => Math.hypot(...p.map((n, k) => n - points.gpu[i][k]))))
  })
  expect(offset).toBeLessThan(0.00001)
  await page.evaluate(() => window.__scholStore!.setTime(0))
  await page.waitForFunction(() => window.__scholBody?.getFace()?.tNorm === 0)
  expect(await uncovered()).toBeGreaterThan(500)
})

test('a paused jaw pose receives the final skin correction when eyes load before skin', async ({ page }) => {
  test.setTimeout(120000)
  let releaseSkin!: () => void
  const waitForEyes = new Promise<void>((done) => {
    releaseSkin = done
  })
  await page.route('**/schol/models/skin.glb', async (route) => {
    await waitForEyes
    await route.continue()
  })
  try {
    await page.goto('/schol/?mode=head&expression=jaw-open&time=0.5&layers=skin,eyes', {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForFunction(() => window.__scholBody?.getFaceStats().projection.path === 'pending', null, {
      timeout: 60000,
    })
  } finally {
    releaseSkin()
  }
  await page.waitForFunction(() => window.__scholBody?.ready)
  await expect
    .poll(() => page.evaluate(() => window.__scholBody!.getFaceStats().projection.path), { timeout: 12000 })
    .toBe('exact')
  expect(await page.evaluate(() => window.__scholStore!.getState().time)).toBe(0.5)
})

test('every expression and movement study drives the shared scene without reloading it', async ({ page }) => {
  // Each selection must drive the same renderer through a fresh frame.
  // Placed at the start of the second half so shard 2/2 schedules this longest
  // SwiftShader study on worker 1 at t=0 while worker 2 clears shorter tests.
  test.setTimeout(900000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/schol/?mode=head', { waitUntil: 'domcontentloaded' })
  const menu = page.getByLabel('Explore anatomy')
  await page.waitForFunction(() => window.__scholBody?.ready && window.__scholFocus?.getState().settled)
  const renderer = await page.evaluateHandle(() => window.__scholRenderer)
  const phases: Record<string, number> = { blink: 0.3, 'blink-voluntary': 0.225, 'speech-jaw': 0.33 }
  for (const { group, id } of scholStudies) {
    if (group !== 'Face' || id === 'face') continue
    await menu.selectOption(id)
    await page.waitForFunction(
      (id) => window.__scholBody?.getFace()?.expressionId === id && window.__scholStore?.getState().playing,
      id,
    )
    await page.evaluate((t) => {
      window.__scholStore!.setPlaying(false)
      window.__scholStore!.setTime(t)
    }, phases[id] ?? 0.5)
    await page.waitForFunction(
      ({ id, t }) => {
        const b = window.__scholBody,
          face = b?.getFace()
        return (
          b?.ready &&
          b.getFaceStats().projection.path === 'exact' &&
          face?.expressionId === id &&
          Math.abs(face.tNorm - t) < 0.04
        )
      },
      { id, t: phases[id] ?? 0.5 },
      { timeout: 25000 },
    )
    const stats = await page.evaluate(() => {
      const api = window.__scholBody!,
        f = api.getFace()!
      return {
        active: Math.max(...f.au, f.jawDeg, Math.abs(f.gaze?.yawDeg ?? 0)),
        failed: api.failedLayers,
        frames: api.getFaceStats().faceOn,
      }
    })
    expect(stats.active, id).toBeGreaterThan(0.05)
    expect(stats.frames, id).toBe(1)
    expect(stats.failed, id).toEqual([])
  }
  // Verify that an explicit movement selection plays when animation is enabled.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const { group, id } of scholStudies) {
    if (group !== 'Movement') continue
    await menu.selectOption(id)
    await page.waitForFunction(
      (id) => {
        const api = window.__scholBody
        return (
          api?.ready &&
          api.getSource().id === id &&
          api.getTimeSec() > 0 &&
          api.getFace() === null &&
          window.__scholScene?.getObjectByName('body-muscular')?.visible
        )
      },
      id,
      { timeout: 120000 },
    )
    expect(await page.evaluate(() => window.__scholBody!.failedLayers), id).toEqual([])
    await expect(menu).toHaveValue(id)
  }
  expect(await page.evaluate((r) => r === window.__scholRenderer, renderer)).toBe(true)
  expect(errors).toEqual([])
})

test('project gallery keeps a paused expression and its layers when opening the full viewer', async ({ page }) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 390, height: 840 })
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const stage = page.locator('.schol-stage')
  await stage.scrollIntoViewIfNeeded()
  await stage.getByTestId('mobile-tab-library').click()
  const filters = stage.getByRole('group', { name: 'Filter studies' })
  await expect(filters).toBeVisible()
  await filters.getByRole('button', { name: 'Face', exact: true }).click()
  const sheet = stage.getByTestId('mobile-sheet')
  await expect(sheet.locator('.schol-library button')).toHaveCount(15)
  await sheet.getByRole('button', { name: 'Smile', exact: true }).click()
  await expect(sheet).toBeHidden()
  await expect(stage.getByLabel('Explore anatomy')).toHaveValue('smile')
  await page.waitForFunction(
    () => window.__scholBody?.getFaceStats().faceOn && window.__scholFocus?.getState().settled,
  )
  await stage.getByRole('button', { name: 'Pause simulation' }).click()
  await page.evaluate(() => window.__scholStore!.setTime(0.5))
  await stage.getByRole('button', { name: 'Expressions', exact: true }).click()
  await expect(sheet.getByTestId('expression-option-smile')).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.getByTestId('expression-option-smile')).toBeInViewport({ ratio: 1 })
  await sheet.getByRole('radio', { name: '0.25×' }).click({ timeout: 8000 })
  await sheet.getByRole('button', { name: 'Loop', exact: true }).click()
  await sheet.getByTestId('layer-preset-cutaway').click()
  await sheet.getByRole('button', { name: 'Close panel' }).click()
  const link = page.getByRole('link', { name: 'Open full viewer' })
  await expect(link).toHaveAttribute('href', /preset=cutaway/)
  const href = (await link.getAttribute('href'))!
  const query = new URL(href, page.url()).searchParams
  expect(query.get('mode')).toBe('head')
  expect(query.get('expression')).toBe('smile')
  expect(query.get('playing')).toBe('0')
  expect(query.get('time')).toBe('0.5')
  expect(query.get('speed')).toBe('0.25')
  expect(query.get('loop')).toBe('0')
  expect(new URL(page.url()).search).toBe('')
  await page.goto(href, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => window.__scholBody?.ready && window.__scholBody.getFaceStats().faceOn === 1,
    null,
    { timeout: 150000 },
  )
  await expect(page.getByLabel('Explore anatomy')).toHaveValue('smile')
  await expect(page.getByTestId('sim-phase')).toContainText('Apex')
  expect(await page.evaluate(() => window.__scholInspect!.layerOpacity().skin)).toBeCloseTo(0.22)
  await page.getByTestId('mobile-tab-data').click()
  await expect(page.getByTestId('readout-face')).toBeVisible()
  await expect(page.getByTestId('face-strain-row').first()).toBeVisible()
})

test('open jaw keeps the lips joined at the midline and shades the inside of the mouth', async ({
  page,
}, info) => {
  test.setTimeout(150000)
  await page.setViewportSize({ width: 1120, height: 910 })
  await page.goto('/schol/?clean&mode=head&camera=front&expression=mouth-stretch&time=0.5', {
    waitUntil: 'domcontentloaded',
  })
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      window.__scholFocus?.getState().settled &&
      window.__scholBody.getFaceStats().projection.path === 'exact',
  )
  const { opening, centreX, centreY } = await page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
    const parts = mesh.userData.parts as { id: string }[]
    function upperLip(id: string) {
      const region = parts.findIndex((p) => p.id === id)
      const result = window.__scholBody!.readFaceVertices('skin' as AnatomyLayer, region, [6, 7, 8, 10, 11])
      if ('error' in result) throw new Error(result.error)
      return result.gpu
    }
    const left = upperLip('Skin.l#33')
    const right = upperLip('Skin.r#33')
    const opening = Math.max(...left.map((v, i) => Math.hypot(...v.map((n, j) => n - right[i][j]))))
    // Follow the aperture in the displayed pose so the check survives changes in framing.
    const rim = window.__scholBody!.readFaceVertices(
      'skin' as AnatomyLayer,
      parts.findIndex((p) => p.id === 'Skin.l#30'),
      [4, 24],
    )
    if ('error' in rim) throw new Error(rim.error)
    const centre = mesh.position.clone().fromArray(rim.gpu[0])
      .lerp(mesh.position.clone().fromArray(rim.gpu[1]), 0.5).project(window.__scholCamera!)
    return { opening, centreX: (1 + centre.x) / 2, centreY: (1 - centre.y) / 2 }
  })
  const { default: sharp } = await import('sharp')
  const frame = await page.screenshot({ path: info.outputPath('open-jaw.png') })
  const { width, height } = await sharp(frame).metadata()
  const centre = await sharp(frame)
    .extract({ left: Math.round(centreX * width!) - 11, top: Math.round(centreY * height!) - 9, width: 22, height: 19 })
    .removeAlpha()
    .raw()
    .toBuffer()
  // The source halves overlap by 0.22 mm. A split here used to exceed 2 mm.
  expect(opening).toBeLessThan(0.00045)
  // The model has an open vestibule. Looking in should reveal shadow, never cervical vertebrae or canvas.
  expect(centre.reduce((a, b) => a + b, 0) / centre.length).toBeLessThan(115)
})

test('a selected lip exports just that region at the displayed facial pose', async ({ page }, info) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 1370, height: 910 })
  await page.goto('/schol/?mode=head&camera=front&expression=smile&time=0.5', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      window.__scholFocus?.getState().settled &&
      window.__scholBody.getFaceStats().projection.path === 'exact',
  )
  const canvas = page.locator('.schol canvas').first()
  const area = (await canvas.boundingBox())!
  const sample = await page.evaluate(({ width, height }) => {
    const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
    const parts = mesh.userData.parts as {
      id: string
      vertexStart: number
      indexStart: number
      indexCount: number
    }[]
    const index = parts.findIndex((p) => p.id === 'Skin.l#31')
    const region = parts[index]
    const order = [
      ...new Set(
        Array.from(mesh.geometry.index!.array.slice(region.indexStart, region.indexStart + region.indexCount)),
      ),
    ]
    const offsets = [0, 70, 260, 650, 850]
    const result = window.__scholBody!.readFaceVertices(
      'skin' as AnatomyLayer,
      index,
      offsets.map((i) => order[i] - region.vertexStart),
    )
    if ('error' in result) throw new Error(result.error)
    for (const dy of [0.78, 0.8, 0.76, 0.74, 0.72, 0.7, 0.68, 0.66]) {
      const x = Math.floor(width / 2 + height * 0.054),
        y = Math.floor(height * dy)
      if (window.__scholBody!.pickAt(x, y)?.partIndex === index) return { x, y, offsets, points: result.gpu }
    }
    throw new Error('The oral region could not be picked')
  }, area)
  await page.mouse.click(area.x + sample.x, area.y + sample.y)
  await expect(page.getByTestId('readout-structure')).toContainText('Oral region')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Export anatomy' })).toContainText('Oral region')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /3D component/ }).click(),
  ])
  const path = info.outputPath(file.suggestedFilename())
  await file.saveAs(path)
  const data = await (await import('node:fs/promises')).readFile(path)
  const end = 20 + data.readUInt32LE(12)
  const json = JSON.parse(data.toString('utf8', 20, end))
  expect(json.meshes.length).toBe(1)
  const pos = json.accessors[json.meshes[0].primitives[0].attributes.POSITION]
  const buffer = json.bufferViews[pos.bufferView]
  const start = end + 8 + (buffer.byteOffset ?? 0) + (pos.byteOffset ?? 0)
  for (const [i, offset] of sample.offsets.entries()) {
    const actual = sample.points[i].map((_, axis) =>
      data.readFloatLE(start + offset * (buffer.byteStride ?? 12) + axis * 4),
    )
    expect(Math.hypot(...actual.map((v, j) => v - sample.points[i][j]))).toBeLessThan(0.00001)
  }
})

test('a blink keeps playing over a longer walk, and respects the loop control', async ({ page }) => {
  test.setTimeout(150000)
  await page.goto('/schol/?mode=head&movement=walking&expression=blink&cycle=1&time=0.45', {
    waitUntil: 'domcontentloaded',
  })
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      window.__scholBody.getFaceStats().faceOn &&
      window.__scholFocus?.getState().settled,
  )
  const frame = () =>
    page.evaluate(() => {
      const body = window.__scholBody!
      const s = window.__scholStore!.getState()
      return {
        id: body.getSource().id,
        t: body.getSolvedTimeSec(),
        phase: body.getFace()?.tNorm,
        cycle: s.cycle,
        seconds: s.durationSec * 1.45,
      }
    })
  const sample = await frame()
  expect(sample.id).toBe('walking')
  expect(sample.cycle).toBe(1)
  expect(sample.t).toBeCloseTo(sample.seconds, 1)
  if (sample.t === null) throw new Error('No solved frame')
  expect(sample.phase).toBeCloseTo((sample.t / 0.4174) % 1, 3)
  await page.evaluate(() => window.__scholStore!.getState().toggleLoop())
  await expect.poll(async () => (await frame()).phase).toBe(1)
})

test('a trip to the face keeps an isolated heart and exposes the gallery and detailed readings', async ({
  page,
}) => {
  test.setTimeout(210000)
  await page.setViewportSize({ width: 1280, height: 860 })
  await page.goto('/schol/', { waitUntil: 'domcontentloaded' })
  const menu = page.getByLabel('Explore anatomy')
  await menu.selectOption('heart')
  const heartReady = () =>
    page.waitForFunction(
      () =>
        window.__scholBody?.ready &&
        window.__scholInspect?.state().view?.id === 'heart' &&
        window.__scholFocus?.getState().settled,
      null,
      { timeout: 80000 },
    )
  await heartReady()
  const heart = () =>
    page.evaluate(() => {
      const api = window.__scholBody!
      return {
        focus: api.getFocus().focus?.name,
        distance: api.getFocus().cameraDistance,
        layers: window.__scholInspect!.layerOpacity(),
      }
    })
  const before = await heart()
  const modes = page.getByTestId('mode-segment')
  await modes.getByRole('radio', { name: 'Head', exact: true }).click()
  await page.getByTestId('expression-option-frown').click()
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      window.__scholFocus?.getState().settled &&
      window.__scholBody.getFaceStats().faceOn,
  )
  await page.getByTestId('sim-play').click()
  await page.evaluate(() => window.__scholStore!.setTime(0.5))
  await expect(menu).toHaveValue('frown')
  const panel = page.getByTestId('right-panel')
  await expect(panel.getByTestId('face-au-header')).toContainText('Target')
  await expect.poll(() => new URL(page.url()).searchParams.get('expression')).toBe('frown')
  await panel.getByRole('button', { name: 'Study library' }).click()
  await expect(panel.getByRole('button', { name: 'Smile', exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Back to details' }).click()
  await expect(panel.getByTestId('face-jaw-row')).toContainText('Incisor gap')
  await modes.getByRole('radio', { name: 'Body', exact: true }).click()
  await heartReady()
  const after = await heart()
  expect(after.focus).toEqual(before.focus)
  expect(after.layers).toEqual(before.layers)
  expect(after.distance).toBeCloseTo(before.distance, 2)
  await expect(panel.getByTestId('organ-inspector')).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('expression')).toBeNull()
  await expect(menu).toHaveValue('heart')
})

test('expression links open on the visible face, accept layer overrides and survive reload', async ({ page }) => {
  test.setTimeout(150000)
  await page.goto('/schol/?expression=smile&time=0.5&camera=front', { waitUntil: 'domcontentloaded' })
  const modes = page.getByTestId('mode-segment')
  await expect(modes.getByRole('radio', { name: 'Head', exact: true })).toHaveAttribute('aria-checked', 'true', {
    timeout: 12000,
  })
  await page.waitForFunction(() => window.__scholBody?.ready && window.__scholBody.getFaceStats().faceOn === 1)
  expect(await page.evaluate(() => window.__scholInspect!.layerOpacity().skin)).toBe(1)
  await page.getByTestId('layer-preset-skeleton').click()
  await page.getByTestId('expression-option-jaw-open').click()
  await page.waitForFunction(() => (window.__scholBody?.getFace()?.jawDeg ?? 0) > 1)
  await page.getByTestId('sim-play').click()
  await page.evaluate(() => window.__scholStore!.setTime(0.5))
  await expect.poll(() => new URL(page.url()).searchParams.get('preset')).toBe('skeleton')
  await expect.poll(() => new URL(page.url()).searchParams.get('time')).toBe('0.5')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => window.__scholBody?.ready && window.__scholBody.getFace()?.expressionId === 'jaw-open',
  )
  expect(await page.evaluate(() => window.__scholBody!.getFace()!.jawDeg)).toBeCloseTo(25, 1)
  expect(await page.evaluate(() => window.__scholInspect!.layerOpacity().skin)).toBe(0)
  await page.getByLabel('Explore anatomy').selectOption('blink')
  await page.waitForFunction(
    () => window.__scholBody?.ready && window.__scholBody.getFace()?.expressionId === 'blink',
  )
  expect(await page.evaluate(() => window.__scholInspect!.layerOpacity().skin)).toBe(1)
})

test('a failed face download is visible on a phone and can be retried on the same frame', async ({ page }) => {
  test.setTimeout(150000)
  await page.setViewportSize({ width: 375, height: 810 })
  let sdf = 0
  await page.route('**/schol/models/rig/face-sdf.bin', (route) => {
    sdf++
    return sdf === 1 ? route.fulfill({ status: 503, body: 'Try again' }) : route.continue()
  })
  await page.goto('/schol/?mode=head&expression=smile&time=0.5', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__scholBody?.getFaceStats().status.state === 'error')
  const status = page.getByTestId('face-deformation-status')
  await expect(status).toBeInViewport()
  await status.getByRole('button', { name: 'Retry' }).click()
  await page.waitForFunction(() => window.__scholBody?.getFaceStats().projection.path === 'exact')
  expect(sdf).toBe(2)
  await expect(status).toHaveCount(0)
  expect(await page.evaluate(() => window.__scholBody!.getFace()?.phase)).toBe('apex')
  expect(await page.evaluate(() => window.__scholStore!.getState().time)).toBe(0.5)
})

test('choosing an expression from Motion reveals the face and returns to the paused walk', async ({ page }) => {
  // Two camera fits and a cold facial mesh can exceed the default 30 s on SwiftShader.
  test.setTimeout(150000)
  await page.goto('/schol/?movement=walking&time=0.42&preset=skeleton', { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: 'Motion' }).click()
  await page.waitForFunction(() => window.__scholBody?.ready && window.__scholBody.getSource().id === 'walking')
  await page.getByTestId('expression-option-smile').click()
  const modes = page.getByTestId('mode-segment')
  await expect(modes.getByRole('radio', { name: 'Head', exact: true })).toHaveAttribute('aria-checked', 'true')
  await page.waitForFunction(
    () => window.__scholBody?.getFaceStats().faceOn === 1 && window.__scholFocus?.getState().settled,
  )
  expect(await page.evaluate(() => window.__scholInspect!.layerOpacity().skin)).toBe(1)
  expect(await page.evaluate(() => window.__scholBody!.getSource().id)).toBe('walking')
  await modes.getByRole('radio', { name: 'Body', exact: true }).click()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__scholStore!.getState()
        return [
          s.activeMovement,
          s.activeExpression,
          s.playing,
          s.time,
          window.__scholInspect!.layerOpacity().skin,
        ]
      }),
    )
    .toEqual(['walking', null, false, 0.42, 0])
})

test('a close-up tracks the corner of the mouth through a smile and a wide jaw movement', async ({ page }) => {
  test.setTimeout(300000)
  await page.goto('/schol/?mode=head&camera=front&expression=smile&time=0.5', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      window.__scholFocus?.getState().settled &&
      window.__scholBody.getFaceStats().projection.path === 'exact',
  )
  const index = await page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
    const i = mesh.userData.parts.findIndex((part: { id: string }) => part.id === 'Skin.l#29')
    window.__scholBody!.focusPart('skin' as AnatomyLayer, i)
    return i
  })
  const offscreen = () =>
    page.evaluate((i) => {
      const b = window.__scholBody!
      const c = window.__scholCamera!
      const m = window.__scholScene!.getObjectByName('body-skin') as SkinnedMesh
      const verts = Array.from({ length: m.userData.parts[i].vertexCount }, (_, j) => j)
      const points = b.readFaceVertices('skin' as AnatomyLayer, i, verts)
      if ('error' in points) throw new Error(points.error)
      const v = m.position.clone()
      return points.gpu.filter((pt) => {
        v.fromArray(pt).project(c)
        return Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || Math.abs(v.z) > 1
      }).length
    }, index)
  await page.waitForFunction(
    (i) => window.__scholBody?.getFocus().focus?.partIndex === i && window.__scholBody?.getFocus().settled,
    index,
  )
  expect(await offscreen()).toBe(0)
  await page.getByTestId('expression-option-mouth-stretch').click()
  await page.evaluate(() => {
    window.__scholStore!.setPlaying(false)
    window.__scholStore!.setTime(0.5)
  })
  await page.waitForFunction(
    () =>
      window.__scholBody?.getFace()?.expressionId === 'mouth-stretch' &&
      window.__scholBody.getFaceStats().projection.path === 'exact',
  )
  await expect.poll(offscreen, { timeout: 60000 }).toBe(0)
  expect(await page.evaluate(() => window.__scholBody!.getFocus().focus?.partIndex)).toBe(index)
})
