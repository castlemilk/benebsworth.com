import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { Mesh, SkinnedMesh } from 'three'
import sharp from 'sharp'
import { scholLaunchOptions } from './schol-browser'
import { gotoSettled } from './settled'

test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1360, height: 890 },
  contextOptions: { reducedMotion: 'reduce', colorScheme: 'light' },
})
test.beforeEach(async ({ page }) => {
  test.setTimeout(240000)
  page.setDefaultTimeout(80000)
})
const button = (page: Page, name: string) => page.locator('.schol').getByRole('button', { name, exact: true })
const radio = (page: Page, name: string) => page.locator('.schol').getByRole('radio', { name, exact: true })
const field = (page: Page, name: string) => page.locator('.schol').getByRole('slider', { name, exact: true })
const explore = (page: Page) => page.getByLabel('Explore anatomy')
async function ready(page: Page) {
  await page.waitForFunction(
    () =>
      !!window.__scholScene?.getObjectByName('schol-condition') &&
      (window.__scholRenderer?.info.render.triangles ?? 0) > 2000,
  )
  await expect(page.locator('.condition-progress')).toHaveCount(0)
}
function monitor(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (
      /VALIDATE_STATUS false|Shader Error|WebGL: INVALID_OPERATION|Maximum update depth|ResizeObserver loop/i.test(
        m.text(),
      )
    )
      errors.push(m.text())
  })
  return errors
}
async function load(page: Page, id: string) {
  await page.goto('/schol/?condition=' + id, { waitUntil: 'domcontentloaded' })
  await ready(page)
}
async function matrix(page: Page, name: string) {
  return page.evaluate(
    (id) => window.__scholScene?.getObjectByName('study-' + id)?.matrixWorld.elements ?? [],
    name,
  )
}
async function download(page: Page, info: TestInfo, action: RegExp, prefix: string) {
  await button(page, 'Export').click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: action }).click(),
  ])
  const path = info.outputPath(prefix + '-' + file.suggestedFilename())
  await file.saveAs(path)
  return path
}
async function glb(page: Page, info: TestInfo, tag: string) {
  const path = await download(page, info, /3D component/, tag)
  const data = await readFile(path)
  expect(data.toString('ascii', 0, 4)).toBe('glTF')
  expect(data.readUInt32LE(8)).toBe(data.length)
  const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
  expect(JSON.stringify(doc)).toContain('CC BY-SA 4.0')
  return { doc, path }
}
async function frame(page: Page) {
  await page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
}
test('changes individual vertebrae, preserves planted feet and restores a saved frame', async ({
  page,
}, info) => {
  const errors = monitor(page)
  const requests: string[] = []
  page.on('response', (r) => {
    if (r.url().endsWith('.glb')) requests.push(r.url().split('/').pop()!)
  })
  await load(page, 'scoliosis')
  expect(requests.sort()).toEqual(['condition-muscles.glb', 'skeletal.glb'])
  await expect(radio(page, 'Conditions')).toBeChecked()
  // A SwiftShader frame can take longer than the default assertion timeout.
  // Wait for the new world transform after each edit, including the transition.
  const expectPose = expect.configure({ timeout: 30_000 })
  const t6 = await matrix(page, 'T6')
  expect(t6[8]).toBeLessThan(-0.1)
  expect(t6).not.toEqual(await matrix(page, 'T1'))
  await page.screenshot({ path: info.outputPath('s-curve.png') })
  await field(page, 'Thoracic bend').press('Home')
  await expectPose.poll(async () => (await matrix(page, 'T6'))[8]).toBeGreaterThan(0.1)
  await radio(page, 'Straight').click()
  await expectPose.poll(async () => (await matrix(page, 'T6'))[8]).toBeCloseTo(0, 6)
  await field(page, 'Left leg').press('End')
  await expect(page.getByText('25.0 mm L', { exact: true })).toBeVisible()
  await expectPose.poll(async () => (await matrix(page, 'pelvis'))[1]).toBeGreaterThan(0.13)
  for (const s of ['l', 'r']) expect((await matrix(page, 'foot_' + s))[13]).toBeCloseTo(0, 5)
  await radio(page, 'Level pelvis').click()
  await expectPose.poll(async () => (await matrix(page, 'foot_r'))[13]).toBeGreaterThan(0.023)
  expect((await matrix(page, 'pelvis'))[1]).toBeCloseTo(0, 5)
  await page.getByText('Femur and tibia', { exact: true }).click()
  await field(page, 'Share in femur').press('End')
  await expect(page.getByRole('table', { name: 'Length changes in millimetres' })).toContainText('+25.0 mm')
  await button(page, 'Inspect pelvis').click()
  await expect(button(page, 'Pelvis')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Foot lift', { exact: true })).toBeVisible()
  await page.locator('.condition-views').getByRole('button', { name: 'Full body' }).click()
  await frame(page)
  await page.screenshot({ path: info.outputPath('leg-length.png') })
  await button(page, 'Reference').click()
  await expectPose.poll(async () => (await matrix(page, 'foot_r'))[13]).toBeCloseTo(0, 5)
  await button(page, 'Model').click()
  await expectPose.poll(async () => (await matrix(page, 'foot_r'))[13]).toBeGreaterThan(0.023)
  await radio(page, 'C curve').click()
  await expectPose.poll(async () => Math.abs((await matrix(page, 'T6'))[8])).toBeGreaterThan(0.095)
  await button(page, 'Play curve transition').click()
  // Check the transition on each animation frame. The condition clock
  // advances at most 80 ms per draw, even on a software renderer.
  await page.waitForFunction(
    () => {
      const t6 = window.__scholScene?.getObjectByName('study-T6')
      return t6 && Math.abs(t6.matrixWorld.elements[8]) < 0.095
    },
    null,
    { timeout: 120_000 },
  )
  await button(page, 'Pause curve transition').click()
  await button(page, 'Model').click()
  await expect.poll(() => new URL(page.url()).searchParams.get('femurShare')).toBe('100')
  await expect.poll(() => new URL(page.url()).searchParams.get('blend')).toBeNull()
  const url = new URL(page.url())
  expect(url.searchParams.get('leftLeg')).toBe('25')
  expect(url.searchParams.get('angle')).toBe('full')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(radio(page, 'Level pelvis')).toBeChecked()
  await expect(field(page, 'Left leg')).toHaveValue('25')
  await expect(field(page, 'Thoracic bend')).toHaveValue('34')
  expect((await matrix(page, 'foot_r'))[13]).toBeGreaterThan(0.023)
  await button(page, 'Reset study').click()
  await expect(field(page, 'Left leg')).toHaveValue('0')
  await expect(radio(page, 'S curve')).toBeChecked()
  expect(errors).toEqual([])
})

test('inspects the solved angles and exports a chosen vertebra from the table', async ({ page }, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&layer=isolated')
  await page.getByText('Vertebral motion', { exact: true }).click()
  const table = page.getByRole('table', { name: 'Vertebral angles in degrees' })
  await expect(table.locator('tbody tr')).toHaveCount(17)
  const level = button(page, 'Select vertebra T6')
  await level.focus()
  await level.press('Enter')
  await expect(level).toHaveAttribute('aria-pressed', 'true')
  await expect(radio(page, 'Bones')).toBeChecked()
  await expect(button(page, 'Vertebra T6')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () => window.__scholScene!.getObjectByName('study-T6')!.userData.conditionParts?.[0]?.name,
      ),
    )
    .toBe('Vertebra T6')
  await frame(page)
  await page.screenshot({ path: info.outputPath('spine-motion.png') })
  const { path } = await glb(page, info, 'spine')
  expect(path).toMatch(/vertebra-t6\.glb$/)
  const json = await download(page, info, /Study data/, 'curve')
  const report = JSON.parse(await readFile(json, 'utf8'))
  expect(report.spine.nativeContacts).toEqual(['L2/L1', 'T9/T8'])
  expect(report.spine.summary.maxCorrectionDeg).toBeGreaterThan(0)
  expect(report.spine.summary.maxUtilisation).toBeLessThanOrEqual(1.02)
  const t6 = report.vertebrae.find((v: { id: string }) => v.id === 'T6')
  const dx = t6.superiorMm[0] - t6.inferiorMm[0],
    dy = t6.superiorMm[1] - t6.inferiorMm[1]
  expect(t6.rollDeg).toBeCloseTo((Math.atan2(-dx, dy) * 180) / Math.PI, 5)
  await expect(
    table
      .locator('tr')
      .filter({ has: page.getByRole('button', { name: 'Select vertebra T6', exact: true }) }),
  ).toContainText(Math.abs(t6.twistDeg).toFixed(1) + '°')
  await button(page, 'Reference').click()
  await expect(
    table
      .locator('tr')
      .filter({ has: page.getByRole('button', { name: 'Select vertebra T6', exact: true }) }),
  ).toContainText('0.0°0.0°')
  await button(page, 'Model').click()
  await level.click()
  await expect(level).toHaveAttribute('aria-pressed', 'false')
  await expect(button(page, 'Vertebra T6')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('compares and exports a muscle pair without switching the affected shoulder', async ({ page }, info) => {
  const errors = monitor(page)
  await load(page, 'scapular-winging&side=right&angle=back')
  const blade = await matrix(page, 'scapula_r')
  await radio(page, 'Pair').click()
  const table = page.getByRole('table', { name: 'Serratus anterior paths in millimetres' })
  await expect(table).toBeVisible()
  const lengths = table.getByRole('cell')
  await expect(lengths.nth(2)).toHaveText(/−[\d.]+/)
  await frame(page)
  expect(await matrix(page, 'scapula_r')).toEqual(blade)
  const visible = () =>
    page.evaluate(() => {
      const list: string[] = []
      window.__scholScene!.traverseVisible((obj) => {
        if (obj.userData.layer === 'muscular') list.push(obj.name)
      })
      return list.sort()
    })
  expect(await visible()).toEqual(['study-serratus_anterior_l', 'study-serratus_anterior_r'])
  const report = JSON.parse(await readFile(await download(page, info, /Study data/, 'pair'), 'utf8'))
  expect(report.pair.right.side).toBe('right')
  expect(await lengths.allTextContents()).toEqual([
    report.pair.left.currentMm.toFixed(1),
    report.pair.right.currentMm.toFixed(1),
    '−' + Math.abs(report.pair.leftMinusRightMm).toFixed(1),
  ])
  const muscle = await glb(page, info, 'pair')
  expect(muscle.path).toMatch(/serratus-anterior-right\.glb$/)
  expect(muscle.doc.meshes).toHaveLength(1)
  await expect.poll(() => new URL(page.url()).searchParams.get('layer')).toBe('pair')
  await button(page, 'Reference').click()
  await expect(lengths.nth(2)).toHaveText('0.0')
  await button(page, 'Model').click()
  await page.getByRole('button', { name: /Lower trapezius/ }).click()
  await expect
    .poll(visible)
    .toEqual(['study-ascending_part_of_trapezius_l', 'study-ascending_part_of_trapezius_r'])
  await page.screenshot({ path: info.outputPath('pair.png') })
  const point = await page.evaluate(() => {
    const tissue = window.__scholScene!.getObjectByName('study-ascending_part_of_trapezius_l') as SkinnedMesh
    tissue.computeBoundingBox()
    const camera = window.__scholCamera!
    const centre = tissue.boundingBox!.getCenter(camera.position.clone())
    centre.y += 0.045
    centre.applyMatrix4(tissue.matrixWorld).project(camera)
    const rect = window.__scholRenderer!.domElement.getBoundingClientRect()
    return [rect.left + ((centre.x + 1) * rect.width) / 2, rect.top + ((1 - centre.y) * rect.height) / 2]
  })
  await page.mouse.click(point[0], point[1])
  await expect(page.locator('.condition-pick')).toContainText('Lower trapezius (left)')
  await expect(radio(page, 'Right')).toBeChecked()
  expect(await matrix(page, 'scapula_r')).toEqual(blade)
  const other = await glb(page, info, 'other')
  expect(other.path).toMatch(/lower-trapezius-left\.glb$/)
  expect(other.doc.meshes).toHaveLength(2)
  await page.getByText('Path through motion', { exact: true }).click()
  const chart = page.getByRole('img', { name: /Path length in millimetres/ })
  await expect(chart).toHaveAttribute('aria-label', /right path.+left path/, { timeout: 30000 })
  await chart.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('paired-motion.png') })
  await radio(page, 'Single').click()
  await expect.poll(visible).toEqual(['study-ascending_part_of_trapezius_r'])
  expect(errors).toEqual([])
})

test('compares one angle at a time against an assumed length and restores the original pose', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(
    page,
    'scapular-winging&side=right&reach=55&muscle=pectoralis_minor&short-right-pectoralis_minor=8&leftLeg=9',
  )
  const blade = await matrix(page, 'scapula_r')
  const opposite = await matrix(page, 'scapula_l')
  await button(page, 'Tightness').click()
  await button(page, 'Compare angles').click()
  const panel = page.getByRole('group', { name: 'Angle comparisons' })
  const trial = (label: string) => panel.getByRole('button', { name: new RegExp(label) })
  await expect(trial('Clavicle protraction')).toBeVisible()
  await trial('Anterior tilt').click()
  await expect.poll(() => matrix(page, 'scapula_r')).not.toEqual(blade)
  await expect(field(page, 'Anterior tilt')).toHaveValue('18')
  await trial('Clavicle protraction').click()
  await expect(trial('Clavicle protraction')).toHaveAttribute('aria-pressed', 'true')
  await expect(field(page, 'Clavicle protraction')).toHaveValue('10')
  await expect(field(page, 'Anterior tilt')).toHaveValue('12')
  await expect(field(page, 'Arm raise')).toHaveValue('55')
  expect(await matrix(page, 'scapula_l')).toEqual(opposite)
  await page.screenshot({ path: info.outputPath('length-trials.png') })
  const json = await download(page, info, /Study data/, 'trial')
  const report = JSON.parse(await readFile(json, 'utf8'))
  expect(report.displayedParameters).toMatchObject({ glide: 10, tilt: 12, reach: 55, leftLeg: 9 })
  expect(report.pair.right.shorteningPercent).toBe(8)
  await expect(trial('Clavicle protraction')).toContainText(
    (report.pair.right.currentMm - report.pair.right.assumedMm).toFixed(1) + ' mm',
  )
  await page.setViewportSize({ width: 375, height: 740 })
  await button(page, 'Muscles').click()
  await trial('Starting pose').click()
  await expect.poll(() => matrix(page, 'scapula_r')).toEqual(blade)
  await trial('Clavicle depression').click()
  await page.screenshot({ path: info.outputPath('phone-trial.png') })
  await field(page, 'Assumed shortening').press('Home')
  await expect(panel).toHaveCount(0)
  expect(errors).toEqual([])
})

test('moves the selected scapula and exports the visible, deformed muscle', async ({ page }, info) => {
  const errors = monitor(page)
  await load(page, 'scapular-winging')
  const left = await matrix(page, 'scapula_l')
  const opposite = await matrix(page, 'scapula_r')
  await button(page, 'Reference').click()
  await expect.poll(() => matrix(page, 'scapula_l')).not.toEqual(left)
  expect(await matrix(page, 'scapula_r')).toEqual(opposite)
  await button(page, 'Model').click()
  await expect.poll(() => matrix(page, 'scapula_l')).toEqual(left)
  await page.screenshot({ path: info.outputPath('medial-wing.png') })
  await button(page, 'Play arm raise').click()
  await expect.poll(() => matrix(page, 'scapula_r')).not.toEqual(opposite)
  await button(page, 'Pause arm raise').click()
  await field(page, 'Arm raise').press('End')
  await radio(page, 'Right').click()
  await radio(page, 'Lateral').click()
  await expect(page.getByRole('heading', { name: 'Lower trapezius' })).toBeVisible()
  await radio(page, 'Group').click()
  await button(page, 'Back').click()
  await frame(page)
  expect(
    await page.evaluate(() => {
      const list: string[] = []
      window.__scholScene!.traverseVisible((m) => {
        if (m.userData.layer === 'muscular') list.push(m.name)
      })
      return list.filter((n) => n.endsWith('_r')).length
    }),
  ).toBe(7)
  await page.screenshot({ path: info.outputPath('lateral-group.png') })
  const multi = await glb(page, info, 'group')
  expect(multi.doc.meshes.length).toBe(2)
  expect(multi.path).toMatch(/lower-trapezius-right\.glb$/)
  await radio(page, 'Medial').click()
  await radio(page, 'Isolate').click()
  await expect(button(page, 'Side')).toHaveAttribute('aria-pressed', 'true')
  await frame(page)
  const visibleLabels = () =>
    page.evaluate(
      () =>
        window
          .__scholScene!.getObjectByName('condition-guides')!
          .children.filter((o) => o.type === 'Sprite' && o.visible).length,
    )
  await expect.poll(visibleLabels).toBe(2)
  await button(page, 'Back').click()
  await expect.poll(visibleLabels).toBe(2)
  await button(page, 'Side').click()
  await button(page, 'Tightness').click()
  await expect(page.locator('.condition-tightness .condition-field')).toBeInViewport({ ratio: 0.98 })
  await expect(page.locator('.condition-tightness')).toBeFocused()
  const blade = await matrix(page, 'scapula_r')
  await field(page, 'Assumed shortening').press('End')
  await expect(field(page, 'Assumed shortening')).toHaveValue('12')
  expect(await matrix(page, 'scapula_r')).toEqual(blade)
  await page.getByText('What changed the path?').click()
  await expect(page.locator('.condition-selected details dl')).toContainText('Internal rotation')
  await page.screenshot({ path: info.outputPath('serratus-isolated.png') })
  const cutout = await download(page, info, /Transparent cutout/, 'serratus')
  const alpha = (await sharp(cutout).stats()).channels[3]
  expect([alpha.min, alpha.max]).toEqual([0, 255])
  const dimensions = await page.evaluate(() => {
    const m = window.__scholScene!.getObjectByName('study-serratus_anterior_r') as SkinnedMesh
    m.computeBoundingBox()
    return m.boundingBox!.max.clone().sub(m.boundingBox!.min).toArray()
  })
  const { doc, path } = await glb(page, info, 'isolated')
  expect(path).toMatch(/serratus-anterior-right\.glb$/)
  expect(doc.meshes.length).toBe(1)
  const points = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION]
  for (let i = 0; i < 3; i++) expect(points.max[i] - points.min[i]).toBeCloseTo(dimensions[i], 4)
  const json = await download(page, info, /Study data/, 'motion')
  const report = JSON.parse(await readFile(json, 'utf8'))
  expect(report.format).toBe('schol-condition-v1')
  expect(report.solverVersion).toBe(3)
  expect(report.settings.side).toBe('right')
  expect(report.motion.value).toBe(110)
  expect(report.muscles[0].shorteningPercent).toBe(12)
  expect(report.muscles[0].currentMm).toBeCloseTo(report.motion.samples.at(-1).currentMm, 6)
  expect(report.shoulders.right.bladeClearanceMm).toBeGreaterThan(0)
  expect(report.vertebrae).toHaveLength(17)
  const photo = await download(page, info, /Screenshot/, 'view')
  expect((await sharp(photo).stats()).channels[0].stdev).toBeGreaterThan(10)
  await expect.poll(() => new URL(page.url()).searchParams.get('short-right-serratus_anterior')).toBe('12')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(radio(page, 'Right')).toBeChecked()
  await expect(radio(page, 'Isolate')).toBeChecked()
  await expect(field(page, 'Assumed shortening')).toHaveValue('12')
  await radio(page, 'Left').click()
  await expect(field(page, 'Assumed shortening')).toHaveValue('0')
  expect(errors).toEqual([])
})

test('picks a bone, keeps the same canvas, and returns to a paused facial expression', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await page.goto('/schol/?mode=head&expression=smile&time=0.5', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => window.__scholBody?.getFaceStats().faceOn && window.__scholFocus?.getState().settled,
  )
  const canvas = await page.locator('.schol canvas').first().elementHandle()
  const cameraPose = () =>
    page.evaluate(() => [
      ...window.__scholCamera!.position.toArray(),
      ...window.__scholCamera!.quaternion.toArray(),
    ])
  const initial = await cameraPose()
  expect(initial[2]).toBeGreaterThan(0.2)
  await button(page, 'Rotate left').click()
  await frame(page)
  const posed = await cameraPose()
  expect(posed).not.toEqual(initial)
  await radio(page, 'Conditions').click()
  await ready(page)
  await radio(page, 'Bones').click()
  const xy = await page.evaluate(() => {
    const m = window.__scholScene!.getObjectByName('study-scapula_l') as Mesh
    const pt = m.geometry
      .boundingSphere!.center.clone()
      .applyMatrix4(m.matrixWorld)
      .project(window.__scholCamera!)
    const rect = window.__scholRenderer!.domElement.getBoundingClientRect()
    return [rect.left + ((pt.x + 1) * rect.width) / 2, rect.top + ((1 - pt.y) * rect.height) / 2]
  })
  await page.mouse.click(xy[0], xy[1])
  await expect(page.locator('.condition-pick')).toContainText('Scapula (left)')
  const selection = await glb(page, info, 'bone')
  const sourceBytes = await readFile('public/schol/models/skeletal.glb')
  const source = JSON.parse(sourceBytes.toString('utf8', 20, 20 + sourceBytes.readUInt32LE(12)))
  const sourceIndex = source.nodes.find((item: { name: string }) => item.name === 'Scapula.l').mesh
  const pieceCount = source.meshes[sourceIndex].primitives.length
  expect(selection.doc.meshes).toHaveLength(pieceCount)
  for (const m of selection.doc.materials) {
    const [r, , b] = m.pbrMetallicRoughness.baseColorFactor
    expect(r).toBeGreaterThan(b)
  }
  const labels = selection.doc.nodes
    .filter((n: { mesh?: number }) => n.mesh != null)
    .map((n: { name: string }) => n.name)
  expect(labels).toEqual(Array(pieceCount).fill('Scapula (left)'))
  await button(page, 'Rotate left').click()
  await button(page, 'Zoom in').click()
  await frame(page)
  const studyOrbit = await cameraPose()
  await button(page, 'Hide panels').click()
  await expect(page.locator('.schol-panel')).toHaveCount(0)
  await frame(page)
  const clean = await cameraPose()
  for (let i = 3; i < 7; i++) expect(clean[i]).toBeCloseTo(studyOrbit[i], 4)
  await button(page, 'Show panels').click()
  await frame(page)
  const restored = await cameraPose()
  for (const [i, v] of studyOrbit.entries()) expect(restored[i]).toBeCloseTo(v, 4)
  await button(page, 'Fit view').click()
  await frame(page)
  expect(await cameraPose()).not.toEqual(studyOrbit)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('.schol')).toHaveAttribute('data-schol-theme', 'dark')
  await page.screenshot({ path: info.outputPath('dark.png') })
  await radio(page, 'Head').click()
  await page.waitForFunction(
    () =>
      window.__scholBody?.getFaceStats().faceOn === 1 &&
      !!window.__scholScene?.getObjectByName('body-skin') &&
      window.__scholFocus?.getState().settled,
  )
  await frame(page)
  const returned = await cameraPose()
  for (const [i, v] of posed.entries()) expect(returned[i]).toBeCloseTo(v, 4)
  expect(await page.evaluate(() => window.__scholStore?.getState().activeExpression)).toBe('smile')
  expect(await page.evaluate(() => window.__scholStore?.getState().time)).toBe(0.5)
  expect(await canvas?.evaluate((el) => el.isConnected)).toBe(true)
  await expect.poll(() => new URL(page.url()).searchParams.has('condition')).toBe(false)
  await page.screenshot({ path: info.outputPath('returned-smile.png') })
  await explore(page).selectOption('scoliosis')
  await ready(page)
  await explore(page).selectOption('skeleton')
  await page.waitForFunction(
    () =>
      !window.__scholScene?.getObjectByName('schol-condition') &&
      !!window.__scholScene?.getObjectByName('static-anatomy'),
  )
  expect(errors).toEqual([])
})

test('opens a condition from the embedded gallery and carries its frame into the full viewer on a phone', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const host = page.url()
  const stage = page.locator('.schol')
  await stage.scrollIntoViewIfNeeded()
  await page.getByTestId('mobile-tab-library').click()
  await stage
    .getByRole('group', { name: 'Filter studies' })
    .getByRole('button', { name: 'Conditions' })
    .click()
  await stage.locator('.schol-library').getByRole('button', { name: 'Scapular winging' }).click()
  await ready(page)
  await button(page, 'Adjust').click()
  await radio(page, 'Right').click()
  await field(page, 'Arm raise').press('Home')
  await field(page, 'Arm raise').press('ArrowRight')
  await expect(field(page, 'Arm raise')).toHaveValue('1')
  await button(page, 'Readings').click()
  await expect(page.getByText('Shoulder height', { exact: true })).toBeVisible()
  await page.getByText('Model and sources').click()
  await expect(page.locator('.condition-notes a').first()).toHaveAttribute('href', /nih.gov/)
  await page.keyboard.press('Escape')
  await expect(page.locator('#condition-sheet')).toHaveCount(0)
  await button(page, 'Muscles').click()
  await page.getByRole('button', { name: /Pectoralis minor/ }).click()
  await button(page, 'Tightness').click()
  await expect(page.locator('.condition-tightness .condition-field')).toBeInViewport({ ratio: 0.98 })
  await expect(page.locator('.condition-tightness')).toBeFocused()
  await field(page, 'Assumed shortening').press('ArrowRight')
  await button(page, 'Close panel').click()
  await page.getByLabel('View angle').selectOption('front')
  await stage.screenshot({ path: info.outputPath('phone-project.png') })
  expect(page.url()).toBe(host)
  const full = page.getByRole('link', { name: 'Open full viewer' })
  await expect(full).toHaveAttribute('href', /angle=front/)
  const href = (await full.getAttribute('href'))!
  for (const param of [
    'side=right',
    'condition=scapular-winging',
    'reach=1',
    'short-right-pectoralis_minor=1',
  ])
    expect(href).toContain(param)
  await page.goto(href, { waitUntil: 'domcontentloaded' })
  await ready(page)
  await button(page, 'Muscles').click()
  await expect(field(page, 'Assumed shortening')).toHaveValue('1')
  await button(page, 'Close panel').click()
  for (const width of [320, 375, 430, 760, 992, 1040, 1280]) {
    await page.setViewportSize({ width, height: width < 350 ? 600 : 800 })
    await frame(page)
    await expect
      .poll(() => page.locator('.schol-conditions').getAttribute('data-compact'))
      .toBe(width < 1040 ? 'true' : 'false')
    const overflow = await stage.evaluate((el) =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          'header,.condition-views,.schol-panel,.schol-sheet,nav,.schol-segments',
        ),
      )
        .filter((node) => node.clientWidth && node.scrollWidth > node.clientWidth + 2)
        .map((node) => node.className),
    )
    expect(overflow, 'width ' + width).toEqual([])
  }
  expect(errors).toEqual([])
})

test('recovers in place after the muscle file fails without losing edits', async ({ page }) => {
  let downloads = 0
  await page.route('**/condition-muscles.glb', async (route) => {
    if (++downloads === 1) await route.fulfill({ status: 503, body: 'Unavailable' })
    else await route.continue()
  })
  await page.goto('/schol/?condition=scoliosis&thoracic=17', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('alert').filter({ hasText: 'study meshes' })).toBeVisible({ timeout: 60000 })
  await field(page, 'Left leg').press('ArrowRight')
  await button(page, 'Retry study').click()
  await ready(page)
  await expect(field(page, 'Left leg')).toHaveValue('1')
  await expect(field(page, 'Thoracic bend')).toHaveValue('17')
  expect(downloads).toBe(2)
  await expect(page.getByRole('alert').filter({ hasText: 'study meshes' })).toHaveCount(0)
})

test('scrubs a measured muscle path through either motion and matches the downloaded pose', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(page, 'scapular-winging')
  await page.getByText('Joint motion', { exact: true }).click()
  await expect(page.getByText('Blade upward rotation', { exact: true })).toBeVisible()
  const chart = page.getByRole('img', { name: /Path length in millimetres/ })
  await page.getByText('Path through motion', { exact: true }).click()
  await expect(chart).toBeVisible({ timeout: 30000 })
  const movement = field(page, 'Arm position')
  await movement.press('Home')
  await expect(field(page, 'Arm raise')).toHaveValue('0')
  const rest = await matrix(page, 'scapula_l')
  await movement.press('End')
  await expect(field(page, 'Arm raise')).toHaveValue('110')
  await expect.poll(() => matrix(page, 'scapula_l')).not.toEqual(rest)
  await expect(chart).toHaveAttribute('aria-label', /At 110°/)
  await chart.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('trajectory.png') })
  await button(page, 'Reference').click()
  await expect
    .poll(async () => {
      const pair = await page.locator('.condition-selected dd').allTextContents()
      return pair.length >= 2 && pair[0] === pair[1]
    })
    .toBe(true)
  await button(page, 'Model').click()
  await explore(page).selectOption('scoliosis')
  await ready(page)
  await page.getByText('Path through motion', { exact: true }).click()
  await expect(chart).toBeVisible({ timeout: 30000 })
  await field(page, 'Curve progress').press('Home')
  await field(page, 'Curve progress').press('ArrowRight')
  await expect(chart).toHaveAttribute('aria-label', /At 1%/)
  const file = await download(page, info, /Study data/, 'curve')
  const result = JSON.parse(await readFile(file, 'utf8'))
  expect(result.settings.blend).toBe(1)
  expect(result.displayedParameters.thoracic).toBeCloseTo(0.32, 6)
  expect(result.motion.samples).toHaveLength(11)
  expect(result.motion.samples[0].currentMm).toBeCloseTo(result.motion.samples[0].referenceMm, 5)
  await expect(chart).toHaveAttribute(
    'aria-label',
    new RegExp(result.muscles[0].currentMm.toFixed(1) + ' mm'),
  )
  expect(errors).toEqual([])
})

const grip = (page: Page, region: string) => page.locator('.curve-grip[data-region="' + region + '"]')
const degrees = (page: Page, key: string) =>
  page.getByRole('textbox', { name: key + ' degrees', exact: true })
const centre = (page: Page, key: string) => page.getByRole('combobox', { name: key + ' centre', exact: true })
const cameraPose = (page: Page) =>
  page.evaluate(() => [
    ...window.__scholCamera!.position.toArray(),
    ...window.__scholCamera!.quaternion.toArray(),
  ])
const curveReady = async (page: Page) => {
  await ready(page)
  for (const r of ['thoracic', 'lumbar']) await expect(grip(page, r)).toBeVisible({ timeout: 30000 })
}
async function pointOf(target: ReturnType<typeof grip>) {
  const box = await target.boundingBox()
  if (!box) throw new Error('The curve handle did not project into the view')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
async function pull(
  page: Page,
  region: string,
  dx: number,
  dy: number,
  control: 'handle' | 'label' | 'cancel' = 'handle',
) {
  const button = grip(page, region)
  const { x, y } = await pointOf(control === 'label' ? button.locator('.curve-tag') : button)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 5 })
  await frame(page)
  if (control === 'cancel') await page.keyboard.press('Escape')
  await page.mouse.up()
  await frame(page)
}

test('drags both S curve handles in the live model, restores the gesture and exports centre measurements', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&leftLeg=8&layer=pair')
  await curveReady(page)
  const camera = await cameraPose(page)
  const before = await matrix(page, 'T8')
  const pelvis = await matrix(page, 'pelvis')
  const side = page.locator('.condition-pair').first()
  const lengths = await side.innerText()
  await page.screenshot({ path: info.outputPath('edit-initial.png') })
  await pull(page, 'thoracic', -57, -56)
  const top = Number(await field(page, 'Thoracic bend').inputValue())
  const t = Number(await centre(page, 'Thoracic').inputValue())
  expect(top).toBeGreaterThan(0)
  expect(top).toBeLessThan(28)
  expect(t).toBeLessThan(7)
  await expect(field(page, 'Lumbar bend')).toHaveValue('-21')
  await expect.poll(() => matrix(page, 'T8')).not.toEqual(before)
  await expect.poll(() => side.innerText()).not.toEqual(lengths)
  expect(await matrix(page, 'pelvis')).toEqual(pelvis)
  expect(await cameraPose(page)).toEqual(camera)
  await button(page, 'Undo curve edit').click()
  await expect(button(page, 'Undo curve edit')).toBeDisabled()
  await expect(field(page, 'Thoracic bend')).toHaveValue('32')
  await expect.poll(() => matrix(page, 'T8')).toEqual(before)
  await button(page, 'Redo curve edit').click()
  await expect(field(page, 'Thoracic bend')).toHaveValue(String(top))
  await pull(page, 'lumbar', 35, 36, 'label')
  const bottom = Number(await field(page, 'Lumbar bend').inputValue())
  expect(bottom).toBeGreaterThan(-21)
  expect(bottom).toBeLessThan(0)
  await expect(centre(page, 'Lumbar')).toHaveValue('4')
  await expect.poll(() => new URL(page.url()).searchParams.get('lumbarApex')).toBe('4')
  expect(await cameraPose(page)).toEqual(camera)
  const posed = await matrix(page, 'T8')
  await pull(page, 'thoracic', -126, 22, 'cancel')
  await expect(field(page, 'Thoracic bend')).toHaveValue(String(top))
  await expect.poll(() => matrix(page, 'T8')).toEqual(posed)
  await page.screenshot({ path: info.outputPath('edit-s-curve.png') })
  const saved = page.url()
  const file = await download(page, info, /Study data/, 'editable')
  const report = JSON.parse(await readFile(file, 'utf8'))
  expect(report.settings.values).toMatchObject({
    thoracic: top,
    lumbar: bottom,
    thoracicApex: t,
    lumbarApex: 4,
    leftLeg: 8,
  })
  expect(report.solverVersion).toBe(3)
  expect(report.spine.curves.thoracic.centre).toBe('T' + t)
  expect(report.spine.curves.lumbar.centre).toBe('L4')
  for (const [name, prefix] of [
    ['thoracic', 'T'],
    ['lumbar', 'L'],
  ]) {
    const group = report.vertebrae.filter((v: { id: string }) => v.id.startsWith(prefix))
    const axis = group.map((v: { rollDeg: number }) => v.rollDeg)
    const first = group[0].inferiorMm,
      last = group.at(-1).superiorMm
    const offsets = group
      .map((v: { id: string; inferiorMm: number[]; superiorMm: number[] }) => {
        const x = (v.inferiorMm[0] + v.superiorMm[0]) / 2,
          y = (v.inferiorMm[1] + v.superiorMm[1]) / 2
        return {
          level: v.id,
          mm: x - (first[0] + ((last[0] - first[0]) * (y - first[1])) / (last[1] - first[1])),
        }
      })
      .sort((a: { mm: number }, b: { mm: number }) => Math.abs(b.mm) - Math.abs(a.mm))
    const result = report.spine.curves[name]
    expect(result.sweepDeg).toBeCloseTo(Math.max(...axis) - Math.min(...axis), 6)
    expect(result.offsetMm).toBeCloseTo(offsets[0].mm, 6)
    expect(result.peak).toBe(offsets[0].level)
    const plot = page.locator('.curve-profile')
    const height = report.spine.curves.thoracic.topMm
    const dots = plot.locator('svg [data-region="' + name + '"] [data-level]')
    await expect(dots).toHaveCount(group.length)
    for (const point of offsets) {
      const sample = result.samples.find((s: { level: string }) => s.level === point.level)
      expect(sample.offsetMm).toBeCloseTo(point.mm, 6)
      const pos = await plot.locator('svg [data-level="' + point.level + '"]').evaluate((node) => {
        const matrix = (node as SVGGraphicsElement).transform.baseVal.getItem(0).matrix
        return [matrix.e, matrix.f]
      })
      expect(pos[0]).toBeCloseTo(53 - (42 * point.mm) / 25, 3)
      expect(pos[1]).toBeCloseTo(176 - (151 * sample.heightMm) / height, 3)
    }
    const peak = plot.getByRole('button', { name: 'Inspect ' + name + ' peak at ' + result.peak })
    const hotspot = await pointOf(peak.locator('.curve-locator'))
    const marker = await pointOf(plot.locator('svg [data-level="' + result.peak + '"] circle').last())
    expect(Math.hypot(hotspot.x - marker.x, hotspot.y - marker.y)).toBeLessThan(1)
    await page.mouse.click(marker.x, marker.y)
    await expect(peak).toHaveAttribute('aria-pressed', 'true')
    await expect(button(page, 'Vertebra ' + result.peak)).toBeVisible()
    await peak.press('Enter')
    await expect(peak).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.curve-input[data-region="' + name + '"] .curve-detail strong')).toHaveText(
      result.sweepDeg.toFixed(1) + '°',
    )
  }
  await page.goto(saved, { waitUntil: 'domcontentloaded' })
  await curveReady(page)
  expect(await matrix(page, 'T8')).toEqual(posed)
  await expect(button(page, 'Undo curve edit')).toBeDisabled()
  await expect(grip(page, 'lumbar').locator('b')).toHaveText('L4')
  expect(errors).toEqual([])
})

test('types exact angles from curve handles and keeps direction, mirror, presets and keyboard editing in sync', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&leftLeg=14')
  await curveReady(page)
  await grip(page, 'thoracic').click()
  const top = degrees(page, 'Thoracic')
  await expect(top).toBeFocused()
  await page.keyboard.type('18')
  await page.keyboard.press('Enter')
  await expect(field(page, 'Thoracic bend')).toHaveValue('18')
  await expect(field(page, 'Lumbar bend')).toHaveValue('-21')
  await button(page, 'Undo curve edit').click()
  await expect(top).toHaveValue('32')
  await button(page, 'Redo curve edit').click()
  await expect(top).toHaveValue('18')
  await degrees(page, 'Lumbar').fill('9')
  await degrees(page, 'Lumbar').press('Enter')
  await expect(field(page, 'Lumbar bend')).toHaveValue('-9')
  await centre(page, 'Thoracic').selectOption('6')
  await centre(page, 'Lumbar').selectOption('2')
  await button(page, 'Mirror curve').click()
  await expect(field(page, 'Lumbar bend')).toHaveValue('9')
  await expect(field(page, 'Thoracic bend')).toHaveValue('-18')
  await expect(centre(page, 'Thoracic')).toHaveValue('6')
  const presets = page.getByRole('combobox', { name: 'S curve angles' })
  for (const [t, l] of [
    [10, 6],
    [20, 12],
    [32, 21],
    [40, 26],
  ]) {
    await presets.selectOption(String(t))
    await expect(field(page, 'Thoracic bend')).toHaveValue(String(-t))
    await expect(field(page, 'Lumbar bend')).toHaveValue(String(l))
  }
  await expect(centre(page, 'Lumbar')).toHaveValue('2')
  await expect(field(page, 'Left leg')).toHaveValue('14')
  await grip(page, 'thoracic').press('ArrowRight')
  await grip(page, 'thoracic').press('Shift+ArrowRight')
  await expect(field(page, 'Thoracic bend')).toHaveValue('-34')
  await grip(page, 'thoracic').press('Control+z')
  await expect(field(page, 'Thoracic bend')).toHaveValue('-39')
  await grip(page, 'thoracic').press('Control+y')
  await expect(field(page, 'Thoracic bend')).toHaveValue('-34')
  await grip(page, 'thoracic').press('Meta+z')
  await expect(field(page, 'Thoracic bend')).toHaveValue('-39')
  await grip(page, 'thoracic').press('Meta+Shift+z')
  await expect(field(page, 'Thoracic bend')).toHaveValue('-34')
  await grip(page, 'thoracic').press('ArrowDown')
  await expect(centre(page, 'Thoracic')).toHaveValue('7')
  await grip(page, 'lumbar').press('Enter')
  await expect(degrees(page, 'Lumbar')).toBeFocused()
  await page.keyboard.type('92')
  await page.keyboard.press('Enter')
  await expect(degrees(page, 'Lumbar')).toHaveValue('90')
  await button(page, 'Bend lumbar curve left').click()
  await expect(field(page, 'Lumbar bend')).toHaveValue('-90')
  await radio(page, 'Straight').click()
  await expect(degrees(page, 'Axial rotation')).toBeDisabled()
  await grip(page, 'lumbar').press('ArrowLeft')
  await expect(field(page, 'Lumbar bend')).toHaveValue('-1')
  await expect(degrees(page, 'Axial rotation')).toBeEnabled()
  await radio(page, 'S curve').click()
  await expect(field(page, 'Left leg')).toHaveValue('14')
  await expect(field(page, 'Thoracic bend')).toHaveValue('32')
  await expect(centre(page, 'Lumbar')).toHaveValue('3')
  await page.emulateMedia({ colorScheme: 'dark' })
  await button(page, 'Mirror curve').click()
  await frame(page)
  await page.screenshot({ path: info.outputPath('edit-mirror-dark.png') })
  expect(errors).toEqual([])
})

test('groups a whole slider drag, cancels typing and keeps signed angles anchored at zero', async ({
  page,
}) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&thoracic=20&lumbar=-12')
  await curveReady(page)
  const upper = degrees(page, 'Thoracic')
  await upper.click()
  await page.keyboard.type('16')
  await expect(field(page, 'Thoracic bend')).toHaveValue('16')
  await page.keyboard.press('Escape')
  await expect(upper).toHaveValue('20')
  await expect(field(page, 'Thoracic bend')).toHaveValue('20')
  await expect(button(page, 'Undo curve edit')).toBeDisabled()
  // Moving straight from a text edit into a slider opens two undo steps.
  await upper.click()
  await page.keyboard.type('17')
  await expect(field(page, 'Thoracic bend')).toHaveValue('17')
  const lower = page.locator('.curve-input[data-region="lumbar"]')
  const thumb = lower.locator('[data-slot="slider-thumb"]')
  const { x, y } = await pointOf(thumb)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 145, y + 30, { steps: 10 })
  await page.mouse.up()
  await frame(page)
  expect(Number(await field(page, 'Lumbar bend').inputValue())).toBeGreaterThan(0)
  await button(page, 'Undo curve edit').click()
  await expect(field(page, 'Lumbar bend')).toHaveValue('-12')
  await expect(field(page, 'Thoracic bend')).toHaveValue('17')
  await button(page, 'Undo curve edit').click()
  await expect(field(page, 'Thoracic bend')).toHaveValue('20')
  await expect(button(page, 'Undo curve edit')).toBeDisabled()
  await expect(radio(page, 'S curve')).toBeChecked()
  for (const region of ['thoracic', 'lumbar']) {
    const track = page.locator('.curve-input[data-region="' + region + '"] [data-slot="slider-track"]')
    const bounds = await track.boundingBox()
    const fill = await track.locator('.curve-span').boundingBox()
    const thumb = await pointOf(track.locator('[data-slot="slider-thumb"]'))
    expect(bounds).toBeTruthy()
    expect(fill).toBeTruthy()
    const middle = bounds!.x + bounds!.width / 2
    expect(Math.abs(fill!.x - Math.min(middle, thumb.x))).toBeLessThan(1)
    expect(Math.abs(fill!.x + fill!.width - Math.max(middle, thumb.x))).toBeLessThan(1)
  }
  await expect(grip(page, 'thoracic')).toHaveCSS('cursor', 'grab')
  expect(errors).toEqual([])
})

test('projects the curve editor through front view, zoom, hidden panels and motion without stealing orbit', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&thoracic=8&lumbar=-6&rotation=4')
  await curveReady(page)
  await button(page, 'Front').click()
  await frame(page)
  const front = await cameraPose(page)
  await pull(page, 'thoracic', 37, 0)
  expect(Number(await field(page, 'Thoracic bend').inputValue())).toBeLessThan(8)
  expect(await cameraPose(page)).toEqual(front)
  const start = await pointOf(grip(page, 'lumbar'))
  await button(page, 'Zoom in').click()
  await frame(page)
  const zoomed = await pointOf(grip(page, 'lumbar'))
  expect(Math.abs(zoomed.y - start.y)).toBeGreaterThan(5)
  await button(page, 'Rotate left').click()
  await frame(page)
  await expect(grip(page, 'thoracic')).toBeVisible()
  await button(page, 'Hide panels').click()
  await expect(grip(page, 'thoracic')).toHaveCount(0)
  await button(page, 'Show panels').click()
  await expect(grip(page, 'thoracic')).toBeVisible()
  await button(page, 'Landmark guides').click()
  await expect(grip(page, 'lumbar')).toHaveCount(0)
  await button(page, 'Show curve handles').click()
  await curveReady(page)
  await button(page, 'Reference').click()
  await expect(grip(page, 'lumbar')).toHaveCount(0)
  await button(page, 'Model').click()
  await curveReady(page)
  await button(page, 'Play curve transition').click()
  await expect(grip(page, 'thoracic')).toHaveCount(0)
  await button(page, 'Pause curve transition').click()
  await button(page, 'Model').click()
  await curveReady(page)
  await button(page, 'Full body').click()
  await expect(grip(page, 'lumbar')).toHaveCount(0)
  await button(page, 'Show curve handles').click()
  await curveReady(page)
  const camera = await cameraPose(page)
  const box = (await page.locator('.schol canvas').first().boundingBox())!
  await page.mouse.move(box.x + box.width / 2 - 105, box.y + box.height / 2 - 80)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 55, box.y + box.height / 2 - 42, { steps: 4 })
  await page.mouse.up()
  await expect.poll(() => cameraPose(page)).not.toEqual(camera)
  await page.screenshot({ path: info.outputPath('edit-orbit.png') })
  expect(errors).toEqual([])
})

const strengthInput = (page: Page) =>
  page.getByRole('textbox', { name: 'Curve strength percent', exact: true })

// Three uses the same vertex reader for picking as the component exporter.
// A matrix-only assertion misses the extra curvature above the joint envelope.
const boundsOfT7 = (page: Page) =>
  page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('study-T7') as Mesh
    const point = mesh.position.clone()
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity]
    const pos = mesh.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld)
      for (let j = 0; j < 3; j++) {
        min[j] = Math.min(min[j], point.getComponent(j))
        max[j] = Math.max(max[j], point.getComponent(j))
      }
    }
    return { min, max }
  })

test('scales large S curves, shares them and exports the displayed vertebra and angles', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&layer=bones')
  await curveReady(page)
  const presets = page.getByRole('combobox', { name: 'S curve angles' })
  const strength = strengthInput(page)
  await expect(strength).toHaveValue('100')
  await expect(field(page, 'Curve strength')).toHaveAttribute('min', '0')
  await expect(field(page, 'Curve strength')).toHaveAttribute('max', '100')
  for (const [t, l] of [
    [60, 45],
    [75, 65],
    [90, 80],
  ]) {
    await presets.selectOption(String(t))
    await expect(field(page, 'Thoracic bend')).toHaveValue(String(t))
    await expect(field(page, 'Lumbar bend')).toHaveValue(String(-l))
    await expect(page.locator('.curve-mode')).toContainText('Illustrative shape')
  }
  await frame(page)
  const full = await boundsOfT7(page)
  await strength.fill('85')
  await strength.press('Enter')
  await expect(field(page, 'Curve strength')).toHaveValue('85')
  await expect(grip(page, 'thoracic')).toContainText('76.5° R')
  await expect(grip(page, 'lumbar')).toContainText('68° L')
  await expect(page.locator('.curve-detail strong')).toHaveText(['76.5°', '68.0°'])
  await expect(degrees(page, 'Thoracic')).toHaveValue('90')
  await expect(degrees(page, 'Lumbar')).toHaveValue('80')
  await expect.poll(() => new URL(page.url()).searchParams.get('strength')).toBe('85')
  await frame(page)
  const partial = await boundsOfT7(page)
  expect(Math.abs(partial.min[0] - full.min[0])).toBeGreaterThan(0.003)
  const saved = page.url()
  await page.screenshot({ path: info.outputPath('large-85.png') })
  await button(page, 'Undo curve edit').click()
  await expect(strength).toHaveValue('100')
  await button(page, 'Redo curve edit').click()
  await expect(strength).toHaveValue('85')
  await button(page, 'Mirror curve').click()
  await expect(grip(page, 'thoracic')).toContainText('76.5° L')
  await expect(grip(page, 'lumbar')).toContainText('68° R')
  await field(page, 'Curve strength').press('Home')
  await expect(strength).toHaveValue('0')
  await expect(page.locator('.curve-detail strong')).toHaveText(['0.0°', '0.0°'])
  await expect(degrees(page, 'Thoracic')).toHaveValue('90')
  await expect(page.locator('.curve-mode')).toContainText('Targets')
  await page.goto(saved, { waitUntil: 'domcontentloaded' })
  await curveReady(page)
  await expect(strength).toHaveValue('85')
  await expect.poll(() => boundsOfT7(page)).toEqual(partial)
  await page.getByText('Vertebral motion', { exact: true }).click()
  await button(page, 'Select vertebra T7').click()
  await expect(button(page, 'Vertebra T7')).toBeVisible()
  await frame(page)
  // Compare the shader output with the projected CPU geometry, including
  // the 12px border on each edge of the exported transparent PNG.
  const extent = await page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('study-T7') as Mesh
    const v = mesh.position.clone()
    const canvas = window.__scholRenderer!.domElement
    const camera = window.__scholCamera!
    let left = Infinity,
      right = -Infinity,
      low = Infinity,
      high = -Infinity
    for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).project(camera)
      left = Math.min(left, v.x)
      right = Math.max(right, v.x)
      low = Math.min(low, v.y)
      high = Math.max(high, v.y)
    }
    // Projected coordinates span [-1, 1]. The PNG defaults to two times the canvas resolution.
    return { width: (right - left) * canvas.width, height: (high - low) * canvas.height }
  })
  const png = await download(page, info, /Transparent cutout/, 'large')
  const image = await sharp(png).metadata()
  expect(image.hasAlpha).toBe(true)
  expect(Math.abs(image.width! - 24 - extent.width)).toBeLessThan(4)
  expect(Math.abs(image.height! - 24 - extent.height)).toBeLessThan(4)
  const { doc } = await glb(page, info, 'large')
  const attr = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION]
  for (const key of ['min', 'max'] as const)
    for (let i = 0; i < 3; i++) expect(attr[key][i]).toBeCloseTo(partial[key][i], 5)
  const report = JSON.parse(await readFile(await download(page, info, /Study data/, 'large'), 'utf8'))
  expect(report.spine.mode).toBe('illustrative')
  expect(report.settings.values).toMatchObject({ thoracic: 90, lumbar: -80, strength: 85 })
  expect(report.displayedParameters).toMatchObject({ thoracic: 76.5, lumbar: -68 })
  expect(report.spine.curves.thoracic.sweepDeg).toBeCloseTo(76.5, 6)
  expect(report.spine.curves.lumbar.sweepDeg).toBeCloseTo(68, 6)
  expect(errors).toEqual([])
})

test('plays a large curve across the joint limits and exports the displayed muscle without rebuilding the scene', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&thoracic=90&lumbar=-85&strength=90&layer=pair')
  await curveReady(page)
  const mode = page.locator('.curve-mode')
  const anatomy = () =>
    page.evaluate(() => {
      const study = window.__scholScene!.getObjectByName('schol-condition')!
      return study.children.map((node) => (node as Mesh).geometry.uuid)
    })
  const geometry = await anatomy()
  const bone = await boundsOfT7(page)
  await expect(mode).toContainText('Illustrative shape')
  await button(page, 'Play curve transition').click()
  await expect(mode).toHaveText('Targets', { timeout: 45000 })
  const flatter = await boundsOfT7(page)
  expect(Math.abs(flatter.min[0] - bone.min[0])).toBeGreaterThan(0.01)
  await expect(mode).toContainText('Illustrative shape', { timeout: 45000 })
  await button(page, 'Pause curve transition').click()
  await button(page, 'Model').click()
  await frame(page)
  await expect(strengthInput(page)).toHaveValue('90')
  await expect(page.locator('.curve-detail strong')).toHaveText(['81.0°', '76.5°'])
  expect(await anatomy()).toEqual(geometry)
  expect(await boundsOfT7(page)).toEqual(bone)
  const muscle = await page.evaluate(() => {
    const mesh = window.__scholScene!.getObjectByName('study-multifidus_thoracis_l') as SkinnedMesh
    mesh.computeBoundingBox()
    return { min: mesh.boundingBox!.min.toArray(), max: mesh.boundingBox!.max.toArray() }
  })
  const { doc } = await glb(page, info, 'high-muscle')
  const positions = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION]
  for (const key of ['min', 'max'] as const)
    for (let i = 0; i < 3; i++) expect(positions[key][i]).toBeCloseTo(muscle[key][i], 5)
  expect(errors).toEqual([])
})

test('drags through the old limits and scales both bends in one slider gesture', async ({ page }, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&thoracic=50&lumbar=-50&leftLeg=9')
  await curveReady(page)
  const camera = await cameraPose(page)
  const legs = await matrix(page, 'pelvis')
  await pull(page, 'thoracic', 180, 0)
  await pull(page, 'lumbar', -180, 0)
  await expect(field(page, 'Thoracic bend')).toHaveValue('90')
  await expect(field(page, 'Lumbar bend')).toHaveValue('-90')
  await expect(page.locator('.curve-detail strong')).toHaveText(['90.0°', '90.0°'])
  await page.screenshot({ path: info.outputPath('large-max.png') })
  const rail = page.locator('.curve-input[data-region="strength"] [data-slot="slider-track"]')
  const box = (await rail.boundingBox())!
  const thumb = await pointOf(rail.locator('[data-slot="slider-thumb"]'))
  await page.mouse.move(thumb.x, thumb.y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.75, thumb.y, { steps: 6 })
  await page.mouse.up()
  const pct = Number(await strengthInput(page).inputValue())
  expect(pct).toBeGreaterThan(70)
  expect(pct).toBeLessThan(80)
  await expect(page.locator('.curve-detail strong')).toHaveText(Array(2).fill((pct * 0.9).toFixed(1) + '°'))
  await button(page, 'Undo curve edit').click()
  await expect(strengthInput(page)).toHaveValue('100')
  await button(page, 'Reference').click()
  await expect(page.locator('.curve-detail strong')).toHaveText(['0.0°', '0.0°'])
  await button(page, 'Model').click()
  await expect(page.locator('.curve-detail strong')).toHaveText(['90.0°', '90.0°'])
  expect(await matrix(page, 'pelvis')).toEqual(legs)
  expect(await cameraPose(page)).toEqual(camera)
  expect(errors).toEqual([])
})

test.describe('S curve touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('edits larger angles and strength directly on a phone', async ({ page }, info) => {
    const errors = monitor(page)
    await load(page, 'scoliosis&thoracic=90&lumbar=-85&strength=95')
    await curveReady(page)
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 568 })
      const shortcut = page.getByRole('button', { name: /Edit curve strength/ })
      await expect(shortcut).toBeInViewport()
      await shortcut.tap()
      const input = strengthInput(page)
      await expect(input).toBeFocused()
      await expect(input).toBeInViewport()
      await input.fill('80')
      await input.press('Enter')
      await expect(field(page, 'Curve strength')).toHaveValue('80')
      await expect(page.locator('.curve-targets')).toContainText('72°')
      await expect(page.locator('.curve-targets')).toContainText('68°')
      for (const node of await page.locator('.curve-targets,.curve-input,.schol-sheet').all())
        expect(await node.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
      await page.screenshot({ path: info.outputPath('strength-' + width + '.png') })
      await button(page, 'Close panel').tap()
      await expect(shortcut).toHaveText('80%')
      await expect(grip(page, 'thoracic')).toContainText('72° R')
      await expect(grip(page, 'lumbar')).toContainText('68° L')
      await expect(grip(page, 'lumbar')).toBeInViewport()
      await expect(grip(page, 'thoracic')).toBeInViewport()
      await page.screenshot({ path: info.outputPath('high-' + width + '.png') })
    }
    expect(errors).toEqual([])
  })
  test('edits in the embedded viewer by touch and preserves the curve on a small screen', async ({
    page,
    browserName,
  }, info) => {
    test.skip(browserName !== 'chromium', 'Multi-event touch input uses the Chromium protocol')
    const errors = monitor(page)
    const stage = page.locator('.schol')
    await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
    const host = page.url()
    await stage.scrollIntoViewIfNeeded()
    await page.getByTestId('mobile-tab-library').click()
    await stage
      .getByRole('group', { name: 'Filter studies' })
      .getByRole('button', { name: 'Conditions' })
      .click()
    await stage.locator('.schol-library').getByRole('button', { name: 'Scoliosis' }).click()
    await curveReady(page)
    const camera = await cameraPose(page)
    const scroll = await page.evaluate(() => window.scrollY)
    const client = await page.context().newCDPSession(page)
    const touch = async (
      region: string,
      dx: number,
      dy: number,
      finish: 'touchEnd' | 'touchCancel' = 'touchEnd',
    ) => {
      const p = await pointOf(grip(page, region))
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...p, id: 1 }] })
      for (let k = 1; k <= 6; k++) {
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: p.x + (dx * k) / 6, y: p.y + (dy * k) / 6, id: 1 }],
        })
      }
      await client.send('Input.dispatchTouchEvent', { type: finish, touchPoints: [] })
      await frame(page)
    }
    await touch('thoracic', -33, 42)
    await touch('lumbar', 14, -25)
    const full = page.getByRole('link', { name: 'Open full viewer' })
    await expect(full).toHaveAttribute('href', /lumbarApex=2/)
    const link = (await full.getAttribute('href'))!
    const values = new URL(link, host).searchParams
    expect(Number(values.get('thoracicApex'))).toBeGreaterThan(7)
    expect(Number(values.get('thoracic'))).toBeGreaterThan(0)
    expect(Number(values.get('thoracic'))).toBeLessThan(32)
    expect(Number(values.get('lumbar'))).toBeGreaterThan(-21)
    expect(Number(values.get('lumbar'))).toBeLessThan(0)
    expect(page.url()).toBe(host)
    expect(await cameraPose(page)).toEqual(camera)
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll)
    await touch('thoracic', 64, 10, 'touchCancel')
    await expect(full).toHaveAttribute('href', link)
    await expect(page.locator('#condition-sheet')).toHaveCount(0)
    await stage.screenshot({ path: info.outputPath('edit-embed-touch.png') })
    await page.getByRole('button', { name: /Edit curve strength/ }).tap()
    await expect(strengthInput(page)).toBeFocused()
    await strengthInput(page).fill('85')
    await strengthInput(page).press('Enter')
    await page.getByRole('combobox', { name: 'S curve angles' }).selectOption('90')
    await button(page, 'Close panel').tap()
    await expect(full).toHaveAttribute('href', /strength=85/)
    const large = new URL((await full.getAttribute('href'))!, host)
    expect(large.searchParams.get('thoracic')).toBe('90')
    expect(large.searchParams.get('lumbar')).toBe('-80')
    expect(page.url()).toBe(host)
    await expect(grip(page, 'thoracic')).toContainText('76.5° R')
    await stage.screenshot({ path: info.outputPath('large-embed-touch.png') })
    await page.goto(link, { waitUntil: 'domcontentloaded' })
    await curveReady(page)
    await grip(page, 'lumbar').tap()
    await expect(degrees(page, 'Lumbar')).toBeFocused()
    await expect(degrees(page, 'Lumbar')).toBeInViewport()
    await expect(centre(page, 'Lumbar')).toHaveValue('2')
    await expect(field(page, 'Thoracic bend')).toHaveValue(values.get('thoracic')!)
    await expect(field(page, 'Lumbar bend')).toHaveValue(values.get('lumbar')!)
    await page.screenshot({ path: info.outputPath('edit-touch-degrees.png') })
    await button(page, 'Close panel').tap()
    await page.setViewportSize({ width: 320, height: 568 })
    await curveReady(page)
    await grip(page, 'thoracic').tap()
    await expect(degrees(page, 'Thoracic')).toBeInViewport()
    await expect(centre(page, 'Thoracic')).toHaveValue(values.get('thoracicApex')!)
    await expect(page.locator('.curve-tools')).toHaveCount(1)
    for (const node of await page.locator('.curve-tools,.curve-input,.curve-detail,.schol-sheet').all()) {
      expect(await node.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    }
    await page.screenshot({ path: info.outputPath('edit-touch-small.png') })
    await client.detach()
    expect(errors).toEqual([])
  })
})

test('matches target angles under the joint limits and cancels a stale fit after another edit', async ({
  page,
}, info) => {
  const errors = monitor(page)
  await load(page, 'scoliosis&thoracic=20&lumbar=-12')
  await curveReady(page)
  const panel = page.locator('.curve-match')
  const t6 = await matrix(page, 'T6')
  await panel.locator('summary').click()
  const solve = button(page, 'Find closest bends')
  const preview = panel.getByRole('table', { name: 'Target angles and closest sweeps' })
  await page.evaluate(() => {
    const target = document.querySelector('.curve-match')!
    const watch = new MutationObserver(() => {
      const progress = target.querySelector('progress')
      if (progress && progress.value > 0) {
        target.setAttribute('data-tested-progress', String(progress.value))
        watch.disconnect()
      }
    })
    watch.observe(target, { subtree: true, childList: true, attributes: true, attributeFilter: ['value'] })
  })
  await solve.click()
  await expect(preview).toBeVisible({ timeout: 60000 })
  expect(Number(await panel.getAttribute('data-tested-progress'))).toBeGreaterThan(0)
  await expect(panel.getByRole('progressbar')).toHaveCount(0)
  const rows = preview.locator('tbody tr')
  const read = async (row: number, col: number) =>
    Number.parseFloat(await rows.nth(row).locator('td').nth(col).innerText())
  const error = async (col: number) => Math.hypot((await read(0, col)) - 20, (await read(1, col)) - 12)
  expect(await error(2)).toBeLessThan(0.5)
  expect(await error(2)).toBeLessThan(await error(1))
  await expect(panel.getByRole('status')).toContainText('1,040')
  expect(await matrix(page, 'T6')).toEqual(t6)
  const apply = panel.getByRole('button', { name: /Apply/ })
  await expect(apply).toBeInViewport({ ratio: 0.98 })
  await page.screenshot({ path: info.outputPath('edit-targets.png') })
  await apply.click()
  await expect.poll(() => matrix(page, 'T6')).not.toEqual(t6)
  const newT = Number(await field(page, 'Thoracic bend').inputValue())
  const newL = Number(await field(page, 'Lumbar bend').inputValue())
  expect(newT).toBeGreaterThan(0)
  expect(newL).toBeLessThan(0)
  await expect(field(page, 'Axial rotation')).toHaveValue('10')
  const file = await download(page, info, /Study data/, 'matched')
  const data = JSON.parse(await readFile(file, 'utf8'))
  expect(data.settings.values).toMatchObject({
    thoracic: newT,
    lumbar: newL,
    rotation: 10,
    thoracicApex: 7,
    lumbarApex: 3,
  })
  expect(data.spine.summary.thoracicSweepDeg).toBeCloseTo(await read(0, 2), 1)
  expect(data.spine.summary.lumbarSweepDeg).toBeCloseTo(await read(1, 2), 1)
  await button(page, 'Restore original bends').click()
  await expect.poll(() => matrix(page, 'T6')).toEqual(t6)
  await centre(page, 'Thoracic').selectOption('5')
  await expect(preview).toHaveCount(0)
  await solve.click()
  await field(page, 'Left leg').press('ArrowRight')
  await expect(solve).toBeVisible()
  await expect(preview).toHaveCount(0)
  await button(page, 'Reference').click()
  await expect(solve).toHaveCount(0)
  expect(errors).toEqual([])
})

test('opens the large S curve example directly from the Schol project', async ({ page }) => {
  const errors = monitor(page)
  await gotoSettled(page, '/projects/schol/')
  const example = page.getByRole('link', { name: /S curve at 85% strength/ })
  await example.scrollIntoViewIfNeeded()
  await example.click()
  await expect(page).toHaveURL(/\/schol\/\?condition=scoliosis&thoracic=90&lumbar=-80&strength=85&layer=bones$/)
  await curveReady(page)
  await expect(strengthInput(page)).toHaveValue('85')
  await expect(field(page, 'Thoracic bend')).toHaveValue('90')
  await expect(field(page, 'Lumbar bend')).toHaveValue('-80')
  await expect(page.locator('.curve-detail strong')).toHaveText(['76.5°', '68.0°'])
  await field(page, 'Curve strength').press('End')
  await expect(page.locator('.curve-detail strong')).toHaveText(['90.0°', '80.0°'])
  await expect(grip(page, 'thoracic')).toContainText('90° R')
  await expect(grip(page, 'lumbar')).toContainText('80° L')
  expect(errors).toEqual([])
})

test('condition artwork follows the gallery, controls and mobile sheet in both themes', async ({ page }, info) => {
  const errors = monitor(page)
  await page.goto('/schol/', { waitUntil: 'domcontentloaded' })
  const filters = page.getByRole('group', { name: 'Filter studies' })
  await filters.getByRole('button', { name: 'Conditions' }).click()
  const library = page.getByRole('region', { name: 'Conditions studies' })
  for (const [title, id] of [['Scoliosis', 'scoliosis'], ['Scapular winging', 'scapular-winging']]) {
    const image = library.getByRole('button', { name: title, exact: true }).locator('img')
    await expect(image).toHaveAttribute('src', '/schol/conditions/' + id + '.webp')
    await expect(image).toHaveAttribute('alt', '')
    expect(await image.evaluate(async (img: HTMLImageElement) => {
      await img.decode()
      return img.naturalWidth
    })).toBe(256)
  }
  await library.screenshot({ path: info.outputPath('condition-icons-light.png') })
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('.schol')).toHaveAttribute('data-schol-theme', 'dark')
  await library.screenshot({ path: info.outputPath('condition-icons-dark.png') })
  await library.getByRole('button', { name: 'Scoliosis', exact: true }).click()
  await ready(page)
  const title = page.getByRole('heading', { level: 2, name: 'Scoliosis', exact: true })
  await expect(title.locator('img')).toHaveAttribute('src', '/schol/conditions/scoliosis.webp')
  await explore(page).selectOption('scapular-winging')
  const shoulder = page.getByRole('heading', { level: 2, name: 'Scapular winging', exact: true })
  await expect(shoulder.locator('img')).toHaveAttribute('src', '/schol/conditions/scapular-winging.webp')
  await page.setViewportSize({ width: 320, height: 690 })
  await button(page, 'Adjust').click()
  await expect(shoulder.locator('img')).toBeInViewport({ ratio: 1 })
  expect(await shoulder.evaluate(el => el.scrollWidth <= el.clientWidth && el.clientHeight <= 44)).toBe(true)
  await page.screenshot({ path: info.outputPath('condition-icon-phone.png') })
  expect(errors).toEqual([])
})
