import { readFile } from 'node:fs/promises'
import type { Mesh, PerspectiveCamera } from 'three'
import { expect, test, type Page } from '@playwright/test'
import { scholLaunchOptions } from './schol-browser'

const path = '/schol/'
test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1380, height: 900 },
  contextOptions: { reducedMotion: 'reduce' },
})
test.beforeEach(async ({ page }) => {
  test.setTimeout(270000)
  page.setDefaultTimeout(75000)
})
const choose = (page: Page, name: string) => page.locator('.schol').getByRole('button', { name, exact: true })
const time = (page: Page) => page.evaluate(() => window.__scholStore?.getState().time)
const chart = (page: Page) => page.getByRole('slider', { name: 'Scrub strain chart' })
const pose = (page: Page) =>
  page.evaluate(() => {
    const api = window.__scholBody!
    const m = api.getBoneWorldMatrices()
    return { chest: m.thorax, left: m.scapula_l, right: m.scapula_r, leg: m.tibia_l }
  })
const signal = (page: Page, key: string) =>
  page.evaluate((key) => {
    const line = window.__scholScene?.getObjectByName('fascial-line:' + key)
    if (!line?.visible) return null
    const { lineSignal: values, lineColour: colour, lineFocus: focus, lineSection: section } = line.userData
    return { colour, focus, section, min: Math.min(...values), max: Math.max(...values) }
  }, key)

async function ready(page: Page) {
  await page.waitForFunction(
    () =>
      window.__scholBody?.ready &&
      !!window.__scholBody.getFrame() &&
      !!window.__scholBody.getUi() &&
      (window.__scholRenderer?.info.render.triangles ?? 0) > 2000,
    null,
    { timeout: 150000 },
  )
  expect(await page.evaluate(() => window.__scholBody!.failedLayers)).toEqual([])
}

test('a paused walk accepts a curve, restores the exact reference frame and reopens with the same layers', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(
    path + '?movement=walking&time=0.42&preset=skeleton&camera=back&lines=sbl,ll&track=ll&xray=1',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await expect(page.getByTestId('sim-transport')).toHaveAttribute('data-variant', 'canvas')
  const base = await pose(page)
  const before = await time(page)
  const initial = await page.getByTestId('strain-left').textContent()
  expect(await page.evaluate(() => window.__scholCamera!.position.z)).toBeLessThan(0)
  await choose(page, 'Scoliosis').click()
  await expect.poll(async () => (await pose(page)).chest, { timeout: 60000 }).not.toEqual(base.chest)
  await page.getByRole('slider', { name: 'Thoracic bend' }).press('End')
  await expect(page.getByRole('slider', { name: 'Thoracic bend' })).toHaveValue('90')
  await expect(page.getByText(/Large curve/)).toBeVisible()
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const contact = page.getByTestId('motion-contact')
  await expect(contact).toHaveAttribute('aria-busy', 'false', { timeout: 60000 })
  await contact.locator('summary').click()
  await expect(contact).toContainText(/\d+ of 132 frames/)
  await expect(contact).toContainText('Largest foot target error')
  await contact.locator('summary').click()
  const adjusted = await pose(page)
  expect(adjusted.chest).not.toEqual(base.chest)
  await expect(page.getByTestId('strain-left')).not.toHaveText(initial!)
  await choose(page, 'Reference').click()
  await expect.poll(() => pose(page)).toEqual(base)
  await expect(page.getByTestId('strain-left')).toHaveText(initial!)
  expect(await time(page)).toBe(before)
  await choose(page, 'Adjusted').click()
  await expect.poll(() => pose(page), { timeout: 60000 }).toEqual(adjusted)
  expect(await time(page)).toBe(before)
  await expect.poll(() => new URL(page.url()).searchParams.get('thoracic')).toBe('90')
  const params = new URL(page.url()).searchParams
  expect(params.get('alignment')).toBe('scoliosis')
  expect(params.get('track')).toBe('ll')
  expect(params.get('xray')).toBe('1')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect.poll(() => pose(page), { timeout: 60000 }).toEqual(adjusted)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await page.screenshot({ path: info.outputPath('adjusted-walk.png') })
  await choose(page, 'Next frame').click()
  expect(await time(page)).toBeGreaterThan(before!)
  await choose(page, 'Previous frame').click()
  expect(Math.abs((await time(page))! - before!)).toBeLessThan(0.005)
  await page.getByRole('group', { name: 'Movement phases' }).getByRole('button').nth(4).click()
  expect(await time(page)).toBeGreaterThan(0.5)
  await page.getByTestId('sim-speed').selectOption('0.5')
  expect(await page.evaluate(() => window.__scholStore!.getState().speed)).toBe(0.5)
  await choose(page, 'Remove').click()
  await expect.poll(() => new URL(page.url()).searchParams.get('alignment')).toBeNull()
  expect(errors).toEqual([])
})

test('switches, isolates and colours live fascia paths, follows the chart and highlights anatomical sections', async ({
  page,
}, info) => {
  await page.goto(path + '?movement=side-bend&time=0.36&lines=ll,sbl,ffl&track=ll&preset=skeleton', {
    waitUntil: 'domcontentloaded',
  })
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const track = await signal(page, 'll:left')
  expect(track?.colour).toBe('strain')
  expect(track?.focus).toBe(1)
  expect(track!.max - track!.min).toBeGreaterThan(0.05)
  expect((await signal(page, 'sbl:left'))?.focus).toBe(-1)
  const focus = choose(page, 'Highlight Lateral Line')
  await expect(focus).toHaveAttribute('aria-pressed', 'true')
  await focus.click()
  await expect.poll(async () => (await signal(page, 'll:left'))?.focus).toBe(0)
  await expect.poll(async () => (await signal(page, 'sbl:left'))?.focus).toBe(0)
  await focus.click()
  await expect.poll(async () => (await signal(page, 'll:left'))?.focus).toBe(1)
  await choose(page, 'Solo').click()
  await expect.poll(() => signal(page, 'sbl:left')).toBeNull()
  await choose(page, 'X-ray').click()
  await expect(choose(page, 'X-ray')).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Focus chain').selectOption('sbl')
  await expect.poll(() => signal(page, 'll:right')).toBeNull()
  await expect.poll(async () => (await signal(page, 'sbl:right'))?.focus).toBe(1)
  await choose(page, 'Restore').click()
  await expect.poll(async () => (await signal(page, 'll:right'))?.focus).toBe(-1)
  await choose(page, 'Chain').click()
  await expect.poll(async () => (await signal(page, 'sbl:left'))?.colour).toBe('chain')
  await choose(page, 'Tension').click()
  await expect.poll(async () => (await signal(page, 'sbl:left'))?.colour).toBe('tension')
  await choose(page, 'Strain').click()
  await expect.poll(async () => (await signal(page, 'sbl:left'))?.colour).toBe('strain')
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await chart(page).click({ position: { x: 25, y: 36 } })
  expect(await time(page)).toBeLessThan(0.2)
  expect(await page.evaluate(() => window.__scholStore!.getState().playing)).toBe(false)
  await choose(page, 'Jump to largest right change').click()
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const n = window.__scholBody!.getFrame()!.lines['sbl:right'].strainFromStanding
        const shown = document
          .querySelector('[data-testid=strain-right]')
          ?.textContent?.replace('−', '-')
          .replace('%', '')
        return n !== undefined && Number(shown) === Number((n * 100).toFixed(1))
      }),
    )
    .toBe(true)
  await choose(page, 'Sections').click()
  const sections = page.getByRole('group', { name: 'Strain by section' }).getByRole('button')
  await expect(sections.first()).toBeVisible()
  await sections.nth(1).click()
  await expect.poll(async () => (await signal(page, 'sbl:right'))?.section).toBe(1)
  expect((await signal(page, 'sbl:left'))?.section).toBe(1)
  expect((await signal(page, 'll:right'))?.section).toBe(-1)
  await page.screenshot({ path: info.outputPath('fascial-sections.png') })
  await choose(page, 'Cycle').click()
  await expect.poll(async () => (await signal(page, 'sbl:right'))?.section).toBe(-1)
  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await expect(page.locator('.schol-m-thumb')).toHaveCount(11)
  await expect(page.getByTestId('line-strain-ll')).toContainText('%')
  await page
    .getByTestId('line-row-ll')
    .getByRole('button', { name: /Lateral Line/ })
    .click()
  await expect(page.getByTestId('motion-strain')).toHaveAttribute('data-track', 'll')
  await page.screenshot({ path: info.outputPath('line-browser.png') })
})

test('reopens the selected anatomical interval, keeps it across phone sheets and rejects invalid intervals', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=side-bend&time=0.79&alignment=scoliosis&camera=back&lines=sbl,ll&track=sbl&preset=skeleton&section=18&xray=1',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  const detail = page.getByTestId('section-detail')
  await expect(detail).toContainText('18 / 29')
  await expect(detail).toContainText('L4')
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const reading = page.getByTestId('strain-left')
  await expect
    .poll(async () => Number((await reading.textContent())!.replace('%', '').replace('−', '-')))
    .toBeGreaterThan(5)
  await choose(page, 'Next section').click()
  await expect.poll(() => new URL(page.url()).searchParams.get('section')).toBe('19')
  await expect.poll(async () => (await signal(page, 'sbl:left'))?.section).toBe(18)
  const saved = await reading.textContent()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await expect(detail).toContainText('19 / 29')
  await expect(reading).toHaveText(saved!)
  await page.setViewportSize({ width: 375, height: 810 })
  const data = page.getByTestId('mobile-tab-data')
  await data.click()
  await expect(detail).toContainText('19 / 29')
  await choose(page, 'Previous section').click()
  await expect(detail).toContainText('18 / 29')
  await chart(page).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('section-phone.png') })
  await data.click()
  await expect(page.getByTestId('mobile-sheet')).not.toBeVisible()
  await expect.poll(async () => (await signal(page, 'sbl:left'))?.section).toBe(17)
  await data.click()
  await expect(detail).toContainText('18 / 29')
  await choose(page, 'All sections').click()
  await page.getByLabel('Order sections').selectOption('peak')
  await expect(page.locator('[data-section-index]').first()).toHaveAttribute('data-peak', /.+/, {
    timeout: 90000,
  })
  await page.getByLabel('Order sections').scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('sections-phone.png') })
  await expect.poll(() => new URL(page.url()).searchParams.get('plot')).toBe('sections')
  await expect.poll(() => new URL(page.url()).searchParams.has('section')).toBe(false)
  await page.setViewportSize({ width: 1300, height: 875 })
  await page.goto(path + '?movement=walking&track=sbl&lines=sbl&section=99999', {
    waitUntil: 'domcontentloaded',
  })
  await ready(page)
  await expect(choose(page, 'Pick on model')).toBeVisible()
  await expect.poll(async () => (await signal(page, 'sbl:left'))?.section).toBe(-1)
  await expect.poll(() => new URL(page.url()).searchParams.has('section')).toBe(false)
})

test('ranks the changing sections and can pick a second active chain directly on the posed model', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=side-bend&time=0.26&alignment=scoliosis&camera=back&lines=sbl,ll&track=sbl&preset=skeleton',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 120000 })
  const previous = await time(page)
  await choose(page, 'Sections').click()
  await page.getByLabel('Order sections').selectOption('peak')
  const buttons = page.getByRole('group', { name: 'Strain by section' }).getByRole('button')
  await expect(buttons.first()).toHaveAttribute('data-peak', /.+/, { timeout: 90000 })
  const peaks = await buttons.evaluateAll((list) => list.map((el) => Number(el.getAttribute('data-peak'))))
  expect(peaks).toEqual([...peaks].sort((a, b) => b - a))
  expect(peaks[0]).toBeGreaterThan(0.005)
  await expect(buttons.first().locator('.schol-m-mini')).toHaveCount(2)
  await buttons.first().click()
  await expect(chart(page)).toBeVisible()
  await choose(page, 'Jump to largest left change').click()
  await chart(page).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('active-section.png') })
  await choose(page, 'All sections').click()
  await expect(page.getByLabel('Order sections')).toHaveValue('peak')
  const xray = choose(page, 'X-ray')
  const saved = await xray.getAttribute('aria-pressed')
  await choose(page, 'Pick on model').click()
  await page.mouse.click(360, 245)
  await expect(page.getByText(/No path there/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(choose(page, 'Pick on model')).toBeVisible()
  await choose(page, 'Pick on model').click()
  const pointer = await page.evaluate(() => {
    // Inspect the mesh that actually reached the renderer. Pick its lateral
    // extent, away from the back line, with no model-space constants.
    const line = window.__scholScene!.getObjectByName('fascial-line:ll:left') as Mesh
    const camera = window.__scholCamera!
    const rect = window.__scholRenderer!.domElement.getBoundingClientRect()
    const v = line.position.clone()
    let x = Infinity,
      y = 0
    for (let i = 0; i < line.geometry.getAttribute('position').count; i++) {
      line.getVertexPosition(i, v).applyMatrix4(line.matrixWorld).project(camera)
      if (v.x < x && Math.abs(v.y) < 0.4) {
        x = v.x
        y = v.y
      }
    }
    return { x: rect.x + (rect.width * (1 + x)) / 2, y: rect.y + (rect.height * (1 - y)) / 2 }
  })
  await page.mouse.click(pointer.x, pointer.y)
  await expect(page.getByTestId('section-detail')).toBeVisible()
  await expect(page.getByLabel('Focus chain')).toHaveValue('ll')
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const index = Number(await page.getByTestId('motion-strain').getAttribute('data-section'))
  await expect.poll(async () => (await signal(page, 'll:right'))?.section).toBe(index)
  expect((await signal(page, 'sbl:left'))?.section).toBe(-1)
  expect(await xray.getAttribute('aria-pressed')).toBe(saved)
  expect(await page.evaluate(() => window.__scholStore!.getState().playing)).toBe(false)
  expect(previous).toBeCloseTo(0.26, 2)
  await chart(page).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('pick-section.png') })
})

test('plots the same pair of landmarks on both sides and exports section deltas at solver speed', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=walking&time=0.5&alignment=scoliosis&thoracic=77&lumbar=-68&strength=86&preset=skeleton&lines=ll,sbl&track=ll&camera=back&xray=1',
    {
      waitUntil: 'domcontentloaded',
    },
  )
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 120000 })
  const values = () =>
    page.evaluate(() => {
      const sections = window.__scholBody!.getUi()!.lineSections!
      return ['left', 'right'].map((side) => sections['ll:' + side][11] * 100)
    })
  const before = await time(page)
  const adjusted = await values()
  await choose(page, 'Reference').click()
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const reference = await values()
  await choose(page, 'Adjusted').click()
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await choose(page, 'Sections').click()
  const rows = page.getByRole('group', { name: 'Strain by section' }).getByRole('button')
  await rows.nth(10).click()
  await expect(page.getByTestId('section-detail')).toContainText('11 /')
  await choose(page, 'Next section').click()
  await expect(page.getByTestId('section-detail')).toContainText('12 /')
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await expect.poll(async () => (await signal(page, 'll:right'))?.section).toBe(11)
  await expect.poll(() => values()).toEqual(adjusted)
  const signed = (n: number) => String(Number(n.toFixed(1)).toFixed(1)).replace('-', '−')
  for (const [i, side] of ['left', 'right'].entries())
    await expect(page.getByTestId('strain-' + side)).toContainText(signed(adjusted[i]) + '%')
  await page.getByLabel('Chart comparison').selectOption('reference')
  await page.getByLabel('Cycle samples').selectOption('frames')
  await expect(chart(page)).toBeVisible({ timeout: 120000 })
  const delta = adjusted.map((n, i) => n - reference[i])
  for (const [i, side] of ['left', 'right'].entries())
    await expect(page.getByTestId('strain-' + side)).toContainText(signed(delta[i]) + ' pp')
  expect(await time(page)).toBe(before)
  await chart(page).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('section-cycle.png') })
  const csvDownload = page.waitForEvent('download')
  await choose(page, 'Section CSV').click()
  const csv = await csvDownload
  expect(csv.suggestedFilename()).toBe('schol-walking-ll-section-12-difference.csv')
  const lines = (await readFile(await csv.path(), 'utf8')).trim().split(/\r?\n/)
  expect(lines).toHaveLength(134)
  expect(lines[0]).toContain('section_number,from_landmark,to_landmark')
  const row = lines[67].split(',')
  expect(row[5]).toBe('ll')
  expect(row[16]).toBe('12')
  for (const [i, n] of [...adjusted, ...reference, ...delta].entries())
    expect(Number(row[9 + i])).toBeCloseTo(n, 4)
  expect(lines[0]).toContain('left_standing_mm,right_standing_mm,left_posed_mm,right_posed_mm')
  await page.getByText('Path lengths (mm)', { exact: true }).click()
  const lengths = page.getByRole('table', { name: /Path lengths in the displayed/ })
  const [baseL, baseR, nowL, nowR] = row.slice(-4).map(Number)
  for (const [side, base, now, i] of [
    ['Left', baseL, nowL, 0],
    ['Right', baseR, nowR, 1],
  ] as const) {
    expect(base).toBeGreaterThan(1)
    expect(100 * (now / base - 1)).toBeCloseTo(adjusted[i], 4)
    const cells = await lengths
      .getByRole('row', { name: new RegExp(side) })
      .getByRole('cell')
      .allTextContents()
    expect(cells.slice(0, 2)).toEqual([base.toFixed(1), now.toFixed(1)])
    expect(Number(cells[2].replace('−', '-'))).toBeCloseTo(now - base, 1)
  }
  await lengths.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('interval-lengths.png') })
  const svgDownload = page.waitForEvent('download')
  await choose(page, 'Chart SVG').click()
  const svg = await svgDownload
  const document = await readFile(await svg.path(), 'utf8')
  expect(document).toContain('Lateral Line · Section 12')
  expect(document).not.toMatch(/NaN|undefined|Infinity/)
  expect(
    await page.evaluate(
      (xml) => new DOMParser().parseFromString(xml, 'image/svg+xml').querySelector('parsererror') === null,
      document,
    ),
  ).toBe(true)
  await choose(page, 'Jump to largest left change').click()
  const peak = Math.max(...lines.slice(1).map((row) => Math.abs(Number(row.split(',')[13]))))
  await expect(page.getByTestId('strain-left')).toContainText(peak.toFixed(1) + ' pp')
  await choose(page, 'Previous section').click()
  await expect(page.getByTestId('section-detail')).toContainText('11 /')
  await choose(page, 'All sections').click()
  await expect.poll(async () => (await signal(page, 'll:left'))?.section).toBe(-1)
  await expect(rows.nth(10)).toBeVisible()
  await choose(page, 'Cycle').click()
  await expect(chart(page)).toBeVisible({ timeout: 120000 })
  await expect(choose(page, 'All CSV')).toBeVisible()
  await expect(choose(page, 'Section CSV')).toHaveCount(0)
})

test('applies winging while playing, mirrors it at a fixed reach and keeps it across a clip change', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=overhead-reach&preset=skeleton&camera=back&lines=sbal,sfal&time=0.46&playing=1&speed=0.25',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  await choose(page, 'Scapular winging').click()
  await expect(choose(page, 'Left shoulder')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(/The movement sets arm elevation/)).toBeVisible()
  const first = await pose(page)
  await expect.poll(async () => (await pose(page)).left).not.toEqual(first.left)
  expect(await page.evaluate(() => window.__scholStore!.getState().playing)).toBe(true)
  await page.getByTestId('sim-play').click()
  await page
    .getByRole('group', { name: 'Movement phases' })
    .getByRole('button', { name: 'Jump to Top' })
    .click()
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const top = await time(page)
  const left = await pose(page)
  await choose(page, 'Right shoulder').click()
  await expect.poll(async () => (await pose(page)).right).not.toEqual(left.right)
  const right = await pose(page)
  // The full-body balance adjustment may also redistribute a small amount of trunk lean.
  expect(Math.hypot(...right.chest.slice(12, 15).map((n, i) => n - left.chest[12 + i]))).toBeLessThan(0.03)
  expect(right.left).not.toEqual(left.left)
  expect(await time(page)).toEqual(top)
  await page.getByRole('slider', { name: 'Internal rotation' }).press('ArrowLeft')
  await expect(page.getByRole('slider', { name: 'Internal rotation' })).toHaveValue('20')
  await expect(page.getByTestId('motion-contact')).toHaveAttribute('aria-busy', 'false', { timeout: 90000 })
  await choose(page, 'Edit in Conditions').click()
  await expect(page.locator('.schol-conditions')).toBeVisible({ timeout: 90000 })
  await choose(page, 'Use in Motion').click()
  await ready(page)
  await expect(choose(page, 'Right shoulder')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('slider', { name: 'Internal rotation' })).toHaveValue('20')
  expect(await time(page)).toEqual(top)
  await page.getByTestId('movement-picker').locator('summary').click()
  await page.getByRole('searchbox', { name: 'Search movements' }).fill('lateral raise')
  await page.getByTestId('movement-option-lateral-raise').click()
  await expect(choose(page, 'Right shoulder')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => window.__scholBody!.getUi()?.movementId)).toBe('lateral-raise')
  await choose(page, 'Back').click()
  await expect.poll(() => page.evaluate(() => window.__scholCamera!.position.z)).toBeLessThan(0)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await page.screenshot({ path: info.outputPath('winging.png') })
})

test('phone carries a large curve into walking, stays scrubbable and exposes strain in Details', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(path + '?condition=scoliosis&thoracic=77&lumbar=-68&strength=86&layer=bones', {
    waitUntil: 'domcontentloaded',
  })
  await choose(page, 'Adjust').click()
  await choose(page, 'Use in Motion').click()
  await ready(page)
  const dock = page.getByTestId('mobile-dock')
  await expect(dock.getByTestId('sim-transport')).toHaveAttribute('data-variant', 'compact')
  await page.getByTestId('mobile-tab-sim').click()
  const sheet = page.getByTestId('mobile-sheet')
  await expect(sheet.getByRole('slider', { name: 'Thoracic bend' })).toHaveValue('77')
  await expect(sheet.getByRole('slider', { name: 'Lumbar bend' })).toHaveValue('-68')
  await expect(sheet.getByRole('slider', { name: 'Curve strength' })).toHaveValue('86')
  await sheet.getByLabel('Focus chain').selectOption('ll')
  await choose(page, 'X-ray').click()
  await page.getByTestId('mobile-tab-data').click()
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await expect(dock.locator('.schol-m-jump')).toHaveCount(0)
  await expect(page.getByTestId('motion-contact')).toHaveAttribute('data-warning', 'false')
  await chart(page).press('End')
  expect(await time(page)).toBe(1)
  await chart(page).press('Home')
  expect(await time(page)).toBe(0)
  await expect.poll(() => page.evaluate(() => window.__scholBody!.getFrame()!.solved.timeSec)).toBe(0)
  await chart(page).scrollIntoViewIfNeeded()
  const overlaps = await page.evaluate(() => {
    const el = document.querySelector('[data-testid=mobile-sheet]')!
    const dock = document.querySelector('[data-testid=mobile-dock]')!
    const top = document.querySelector('.schol-toolbar')!.getBoundingClientRect().bottom
    return { width: el.scrollWidth - el.clientWidth, space: dock.getBoundingClientRect().top - top }
  })
  expect(overlaps.width).toBeLessThan(2)
  expect(overlaps.space).toBeGreaterThan(130)
  await page.screenshot({ path: info.outputPath('strain-phone.png') })

  for (const [width, height] of [
    [844, 390],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await expect
      .poll(() =>
        page.evaluate(() => {
          const sheet = document.querySelector('[data-testid=mobile-sheet]')!
          const bar = document.querySelector('.schol-dock-bar')!
          const header = document.querySelector('.schol-toolbar')!
          const view = (window.__scholCamera as PerspectiveCamera | undefined)?.view
          return {
            beside: sheet.getBoundingClientRect().left > bar.getBoundingClientRect().right,
            usable: sheet.clientHeight > 215 && sheet.scrollWidth <= sheet.clientWidth + 1,
            toolbar: header.clientHeight < 65 && header.scrollWidth <= innerWidth,
            framed:
              !!view?.enabled &&
              Math.abs(view.fullWidth - sheet.getBoundingClientRect().left) < 2 &&
              view.fullHeight > 135,
          }
        }),
      )
      .toEqual({ beside: true, usable: true, toolbar: true, framed: true })
    await chart(page).press('ArrowRight')
    await expect(chart(page)).toBeInViewport({ ratio: 0.98 })
    await page.screenshot({ path: info.outputPath('strain-landscape-' + width + '.png') })
  }
  const after = await time(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() => page.evaluate(() => (window.__scholCamera as PerspectiveCamera | undefined)?.view?.fullWidth))
    .toBe(390)
  expect(await time(page)).toBe(after)
  await choose(page, 'Close panel').click()
  await expect(sheet).toBeHidden()
})

test('compares all paired chains on one clock and scrubs the canvas from a row', async ({ page }, info) => {
  await page.goto(path + '?movement=side-bend&time=0.25&lines=ll&track=ll&preset=skeleton&xray=1', {
    waitUntil: 'domcontentloaded',
  })
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await choose(page, 'Compare').click()
  const map = page.getByRole('region', { name: 'Compare fascia chains' })
  await expect(map.getByRole('slider')).toHaveCount(11)
  const strip = map
    .getByRole('slider', { name: /Scrub (left|right) Lateral Line/ })
    .locator('..')
    .locator('span')
  const colors = await strip.evaluate((e) => getComputedStyle(e).backgroundImage)
  expect(colors).toContain('linear-gradient')
  await map.getByRole('button', { name: 'Right', exact: true }).click()
  await expect.poll(() => strip.evaluate((e) => getComputedStyle(e).backgroundImage)).not.toEqual(colors)
  await map.getByLabel('Comparison colour range').selectOption('2')
  await map.getByRole('button', { name: 'Track Superficial Back Line' }).click()
  await expect(page.getByTestId('motion-strain')).toHaveAttribute('data-track', 'sbl')
  const scrub = map.getByRole('slider', { name: 'Scrub right Lateral Line' })
  await scrub.press('End')
  await expect.poll(() => time(page)).toEqual(1)
  await expect(page.getByTestId('motion-strain')).toHaveAttribute('data-track', 'll')
  const rect = (await scrub.boundingBox())!
  await scrub.click({ position: { x: rect.width * 0.7, y: rect.height / 2 } })
  await expect.poll(() => time(page)).toBeLessThan(0.85)
  const position = (await time(page))!
  expect(position).toBeGreaterThan(0.6)
  await expect.poll(async () => (await signal(page, 'll:right'))?.focus).toBe(1)
  // The transport seeks immediately. The model and both labels follow on the next frame.
  await expect(async () => {
    const frame = await page.evaluate(() => {
      const ui = window.__scholBody!.getUi()!
      return { time: ui.tNorm, percent: ui.lineMechanics!['ll:right'].strainFromStanding * 100 }
    })
    expect(frame.time).toBeCloseTo(position, 1)
    const reading = await page.getByTestId('strain-right').textContent()
    expect(parseFloat(reading!.replace('−', '-'))).toBeCloseTo(frame.percent, 1)
    expect(await map.getByLabel('Lateral Line right change').textContent()).toBe(reading)
  }).toPass({ timeout: 20000 })
  await expect.poll(() => map.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2)
  await map.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('chain-compare.png') })
  const csvPromise = page.waitForEvent('download')
  await choose(page, 'All CSV').click()
  const csv = await csvPromise
  expect(csv.suggestedFilename()).toBe('schol-side-bend-chains.csv')
  const data = (await readFile(await csv.path(), 'utf8')).trim().split(/\r?\n/)
  expect(data).toHaveLength(1 + 11 * 101)
  expect(data[0]).toContain('left_change_from_standing_percent')
  expect(data.join(' ')).not.toMatch(/NaN|Infinity|undefined/)
  const svgPromise = page.waitForEvent('download')
  await choose(page, 'Chart SVG').click()
  const svg = await svgPromise
  expect(svg.suggestedFilename()).toBe('schol-side-bend-ll.svg')
  const image = await readFile(await svg.path(), 'utf8')
  const paths = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
    return doc.querySelector('parsererror')
      ? []
      : [...doc.querySelectorAll('path')]
          .map((p) => p.getAttribute('d')!)
          .filter((d) => d.split('L').length === 101)
  }, image)
  expect(paths).toHaveLength(2)
  expect(paths[0]).not.toBe(paths[1])
  expect(image).toContain('Lateral Line')
  await choose(page, 'Cycle').click()
  await expect(chart(page)).toBeVisible()
})

test('follows suggested chains, checks the whole walk and remembers an explicit empty set', async ({
  page,
}) => {
  await page.goto(path + '?movement=walking&alignment=scoliosis&time=0.2&preset=skeleton', {
    waitUntil: 'domcontentloaded',
  })
  await ready(page)
  const readout = page.getByTestId('motion-strain')
  const contact = page.getByTestId('motion-contact')
  await expect(readout).toHaveAttribute('data-track', 'dfl', { timeout: 90000 })
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await contact.locator('summary').click()
  await expect(contact).toContainText('132 of 132 frames')
  await expect(contact.getByRole('button', { name: 'Next flagged frame' })).toHaveCount(0)
  await expect(page.locator('.schol-m-jump, .schol-m-flags')).toHaveCount(0)
  await contact.locator('summary').click()
  await expect.poll(() => new URL(page.url()).searchParams.has('lines')).toBe(false)
  await page.getByTestId('movement-picker').locator('summary').click()
  await page.getByTestId('movement-option-overhead-reach').click()
  await expect(readout).toHaveAttribute('data-track', 'ffl', { timeout: 60000 })
  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await page.getByRole('group', { name: 'Line selection' }).getByRole('button', { name: 'None' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('lines')).toBe('')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(page.getByRole('button', { name: 'Show fascia chains' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await page.getByRole('tab', { name: 'Lines', exact: true }).click()
  await page.getByRole('button', { name: 'Follow motion', exact: true }).click()
  await expect(readout).toHaveAttribute('data-track', 'ffl', { timeout: 60000 })
  await expect.poll(() => new URL(page.url()).searchParams.has('lines')).toBe(false)
})

test('foot loads and fascia share one clock and the balance export matches the displayed solve', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=walking&time=0.42&alignment=scoliosis&camera=back&lines=sbl,ll&track=sbl&preset=skeleton',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const contact = page.getByTestId('motion-contact')
  const compact = page.getByRole('slider', { name: 'Scrub foot loads with strain' })
  await expect(compact).toHaveAttribute('max', '132')
  await compact.press('Home')
  await compact.press('ArrowRight')
  await expect.poll(() => time(page)).toBeCloseTo(1 / 132, 6)
  await expect(page.getByTestId('chain-support')).toHaveAttribute('data-frame', '1')
  await contact.locator('summary').click()
  const load = contact.getByRole('slider', { name: 'Scrub balance chart' })
  await expect(load).toHaveValue('1')
  const saving = page.waitForEvent('download')
  await choose(page, 'Balance CSV').click()
  const [fields, ...lines] = (await readFile(await (await saving).path(), 'utf8')).trim().split(/\r?\n/)
  expect(fields).toContain('left_phase,right_phase,left_vertical_n,right_vertical_n')
  expect(lines).toHaveLength(132)
  const rows = lines.map((line) =>
    Object.fromEntries(fields.split(',').map((k, i) => [k, line.split(',')[i]])),
  )
  expect(rows[1].settings).toContain('condition=scoliosis')
  expect(rows.filter((r) => r.balance_flag === '1')).toHaveLength(0)
  for (const side of ['left', 'right'] as const) {
    const swing = rows.filter((row) => row[side + '_phase'] === 'swing')
    expect(swing.length).toBeGreaterThan(0)
    expect(
      swing.every((row) => row[side + '_vertical_n'] === '0' && row[side + '_target_error_mm'] === ''),
    ).toBe(true)
    const forces = rows.map((row) => Number(row[side + '_vertical_n']))
    const peak = Math.max(...forces)
    const index = forces.indexOf(peak)
    expect(peak).toBeGreaterThan(0)
    await choose(page, 'Jump to peak ' + side + ' foot load').click()
    await expect.poll(() => time(page)).toBeCloseTo(index / 132, 6)
    await expect
      .poll(() => page.evaluate(() => window.__scholBody!.getFrame()!.solved.timeSec))
      .toBeCloseTo(index / 120, 5)
    const actual = await page.evaluate((side) => {
      const frame = window.__scholBody!.getFrame()!
      const foot = side === 'left' ? 'foot_l' : 'foot_r'
      return {
        force: frame.dynamics!.grf.find((r) => r.foot === foot)?.force.y,
        phase: frame.solved.contacts[side].phase,
      }
    }, side)
    expect(actual.force).toBeCloseTo(peak, 3)
    expect(actual.phase).toBe(rows[index][side + '_phase'])
    await expect(compact).toHaveValue(String(index))
    await expect(load).toHaveAttribute('aria-valuetext', new RegExp(Math.round(peak) + ' N'))
    await expect(page.getByTestId('chain-support')).toHaveAttribute('data-frame', String(index))
  }
  await page.screenshot({ path: info.outputPath('balance-walk.png') })
  await load.press('End')
  await expect(compact).toHaveValue('132')
  await expect(chart(page)).toHaveValue('1')
  await expect(page.getByTestId('chain-support')).toHaveAttribute('data-frame', '0')
  await choose(page, 'Jump to largest left change').click()
  await expect
    .poll(async () => Number(await compact.inputValue()))
    .toBe(Math.round((await time(page))! * 132))
  await expect(page.getByTestId('motion-strain')).toBeVisible()
  await page.screenshot({ path: info.outputPath('strain-walk.png') })
  expect(await page.evaluate(() => window.__scholStore!.getState().playing)).toBe(false)
})

test('a deep lunge with a large leg difference exposes the remaining contact limits', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=lunge&alignment=scoliosis&thoracic=90&lumbar=-90&rotation=16&leftLeg=-25&rightLeg=25&time=0.2&preset=skeleton',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const contact = page.getByTestId('motion-contact')
  await contact.locator('summary').click()
  await expect(contact).toContainText('381 of 384 frames')
  await expect(contact.locator('summary')).toContainText('3 flagged')
  await expect(page.locator('.schol-m-plot .schol-m-flags i')).toHaveCount(2)
  const dock = page.getByTestId('sim-transport').filter({ visible: true })
  await expect(dock.locator('.schol-m-flags i')).toHaveCount(2)
  const jump = dock.getByRole('button', { name: /3 frames exceed the balance limits/ })
  await expect(jump).toBeVisible()
  await page.screenshot({ path: info.outputPath('lunge-limits.png') })
  const next = contact.getByRole('button', { name: 'Next flagged frame' })
  await next.click()
  await expect.poll(() => time(page)).not.toBe(0.2)
  await expect(contact).toHaveAttribute('data-warning', 'true')
  await expect(contact).toContainText('exceeds the model')
  const frame = await time(page)
  await next.click()
  await expect.poll(() => time(page)).not.toBe(frame)
  await expect(contact).toHaveAttribute('data-warning', 'true')
  await expect(contact).toContainText('friction limit')
  const checks = contact.getByRole('table', { name: 'Balance checks for the displayed frame' })
  await expect(checks.getByRole('row', { name: /Friction ratio/ })).toHaveAttribute('data-warning', 'true')
  await expect(checks.getByRole('row', { name: /Outside support/ })).toContainText('10 mm')
  expect(await page.evaluate(() => window.__scholStore!.getState().playing)).toBe(false)
  await jump.click()
  await expect.poll(() => time(page)).toBeCloseTo(318 / 384, 5)
  await expect(contact).toContainText('High acceleration')
  await expect(checks.getByRole('row', { name: /Acceleration/ })).toHaveAttribute('data-warning', 'true')
  await page.screenshot({ path: info.outputPath('lunge-physical-checks.png') })
  const saving = page.waitForEvent('download')
  await choose(page, 'Balance CSV').click()
  const [headers, ...forces] = (await readFile(await (await saving).path(), 'utf8')).trim().split(/\r?\n/)
  expect(forces).toHaveLength(384)
  const names = headers.split(',')
  const column = (key: string) => forces.map((line) => Number(line.split(',')[names.indexOf(key)]))
  expect(column('balance_flag').flatMap((v, i) => (v ? [i] : []))).toEqual([130, 131, 318])
  expect(column('friction_clamped').flatMap((v, i) => (v ? [i] : []))).toEqual([130, 131])
  expect(column('com_acceleration_limit_g')[318]).toBe(1.5)
  expect(column('com_acceleration_g')[318]).toBeGreaterThan(column('com_acceleration_limit_g')[318])
  expect(column('friction_ratio')[131]).toBeGreaterThan(column('friction_limit')[131])
  expect(column('outside_support_limit_mm')[131]).toBe(10)
  const sampling = page.getByLabel('Cycle samples')
  await sampling.selectOption('frames')
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  await expect.poll(() => new URL(page.url()).searchParams.get('samples')).toBe('frames')
  const download = page.waitForEvent('download')
  await choose(page, 'All CSV').click()
  const data = (await readFile(await (await download).path(), 'utf8')).trim().split(/\r?\n/)
  expect(data).toHaveLength(1 + 11 * 385)
  expect(data[0]).toContain('frame_index,balance_flag')
  const flagged = data
    .slice(1)
    .map((row) => row.split(','))
    .filter((row) => row[4] === '1')
  expect(flagged).toHaveLength(33)
  expect([...new Set(flagged.map((row) => row[3]))]).toEqual(['130', '131', '318'])
  const id = await page.getByTestId('motion-strain').getAttribute('data-track')
  const signal = await page.evaluate(
    (id) => window.__scholBody!.getFrame()!.lines[id + ':left'].strainFromStanding,
    id,
  )
  const current = flagged.find((row) => row[3] === '318' && row[5] === id)!
  expect(Number(current.at(-2))).toBeCloseTo(100 * signal!, 4)
  await page.setViewportSize({ width: 360, height: 760 })
  await expect(dock).toHaveAttribute('data-variant', 'compact')
  await expect(dock.locator('.schol-m-flags i')).toHaveCount(2)
  await jump.click()
  await expect.poll(() => time(page)).toBeCloseTo(130 / 384, 5)
  expect(await dock.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath('lunge-phone.png') })
  await dock.getByLabel('Jump to phase').selectOption('4')
  await expect(dock.getByTestId('sim-phase')).toContainText('Bottom')
  await expect.poll(() => time(page)).toBeGreaterThan(0.5)
  expect(await page.evaluate(() => window.__scholStore!.getState().playing)).toBe(false)
})

test('compares the same frame against a neutral solve and exports the bilateral difference', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=overhead-reach&time=0.5&preset=skeleton&alignment=scapular-winging&lines=sbal,bfl&track=sbal&xray=1&camera=back',
    { waitUntil: 'domcontentloaded' },
  )
  const values = () =>
    page.evaluate(() => {
      const lines = window.__scholBody!.getUi()!.lineMechanics!
      return ['left', 'right'].map((side) => lines['sbal:' + side].strainFromStanding * 100)
    })
  await ready(page)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const adjusted = await values()
  const shown = await pose(page)
  await choose(page, 'Reference').click()
  await expect.poll(async () => (await pose(page)).left).not.toEqual(shown.left)
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const reference = await values()
  expect(adjusted[0]).not.toBeCloseTo(reference[0], 3)
  await choose(page, 'Adjusted').click()
  await expect.poll(() => pose(page)).toEqual(shown)
  const select = page.getByRole('combobox', { name: 'Chart comparison' })
  await select.selectOption('reference')
  const difference = adjusted.map((p, i) => p - reference[i])
  for (const [i, side] of ['left', 'right'].entries()) {
    const label = page.getByTestId('strain-' + side)
    await expect(label).toContainText(' pp', { timeout: 120000 })
    expect(parseFloat((await label.textContent())!.replace('−', '-'))).toBeCloseTo(difference[i], 1)
  }
  await expect(chart(page)).toBeVisible()
  await expect.poll(() => new URL(page.url()).searchParams.get('delta')).toBe('1')
  expect(await time(page)).toBe(0.5)
  expect(await pose(page)).toEqual(shown)
  await chart(page).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('difference.png') })

  const csvPromise = page.waitForEvent('download')
  await choose(page, 'All CSV').click()
  const csv = await csvPromise
  const rows = (await readFile(await csv.path(), 'utf8')).trim().split(/\r?\n/)
  expect(rows).toHaveLength(1112)
  expect(rows[0]).toContain(
    'left_reference_percent,right_reference_percent,left_difference_pp,right_difference_pp',
  )
  const line = rows.find((row) => row.includes(',sbal,') && row.includes(',50,1.5,'))
  expect(line).toBeDefined()
  const cells = line!.split(',').slice(-7).map(Number)
  for (const [i, value] of [...adjusted, ...reference, ...difference].entries()) {
    expect(cells[i]).toBeCloseTo(value, 4)
  }
  const svgPromise = page.waitForEvent('download')
  await choose(page, 'Chart SVG').click()
  const svg = await svgPromise
  expect(svg.suggestedFilename()).toBe('schol-overhead-reach-sbal-difference.svg')
  expect(await readFile(await svg.path(), 'utf8')).toContain('Difference from reference')
  await choose(page, 'Compare').click()
  const map = page.getByRole('region', { name: 'Compare fascia chains' })
  await expect(map.getByRole('slider')).toHaveCount(11)
  await expect(map.getByLabel('Superficial Back Arm Line left change')).toHaveText(
    (await page.getByTestId('strain-left').textContent())!,
  )
  await expect(map.getByLabel('Superficial Back Arm Line left change')).toContainText(' pp')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(select).toHaveValue('reference')
  await expect(page.getByTestId('strain-left')).toContainText(' pp', { timeout: 120000 })
  await select.selectOption('standing')
  await expect(page.getByTestId('strain-left')).toContainText('%')
  await expect.poll(() => new URL(page.url()).searchParams.has('delta')).toBe(false)
})

test('a blocked worker falls back to the same solve and honours only the last edit', async ({ page }) => {
  // Block the balance worker specifically. Leave decoding and face workers intact.
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (
      message: { movementId?: string; mass?: number; step?: number; state?: { id: string } },
      options?: StructuredSerializeOptions | Transferable[],
    ) {
      if (message?.movementId && message.step && message.mass && 'state' in message) {
        document.documentElement.dataset.blockedFit = message.state?.id ?? 'reference'
        throw new DOMException('Module workers disabled', 'SecurityError')
      }
      Reflect.apply(send, this, [message, options])
    }
  })
  await page.goto(path + '?movement=walking&time=0.42&preset=skeleton&lines=ll&track=ll', {
    waitUntil: 'domcontentloaded',
  })
  await ready(page)
  await expect(page.locator('html')).toHaveAttribute('data-blocked-fit', 'reference', { timeout: 60000 })
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const before = await pose(page)
  const paused = await time(page)
  await choose(page, 'Scapular winging').click()
  await expect(page.locator('html')).toHaveAttribute('data-blocked-fit', 'scapular-winging')
  await choose(page, 'Scoliosis').click()
  const bend = page.getByRole('slider', { name: 'Thoracic bend' })
  await bend.press('Home')
  await bend.press('End')
  await expect(bend).toHaveValue('90')
  await expect(page.locator('html')).toHaveAttribute('data-blocked-fit', 'scoliosis')
  await expect(chart(page)).toBeVisible({ timeout: 90000 })
  const contact = page.getByTestId('motion-contact')
  await contact.locator('summary').click()
  await expect(contact).toContainText(/\d+ of 132 frames/)
  await expect(contact).not.toContainText('unavailable')
  const after = await pose(page)
  expect(after.chest).not.toEqual(before.chest)
  await choose(page, 'Reference').click()
  await expect.poll(() => pose(page)).toEqual(before)
  await choose(page, 'Adjusted').click()
  await expect.poll(() => pose(page)).toEqual(after)
  expect(await time(page)).toBe(paused)
})

test('the project embed hands a paused condition and chain to the full viewer without navigating the project', async ({
  page,
}) => {
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  await page.locator('.schol-stage').scrollIntoViewIfNeeded()
  const host = page.url()
  await page.getByTestId('mobile-tab-sim').click()
  await page.getByTestId('movement-option-overhead-reach').click()
  await ready(page)
  await choose(page, 'Scapular winging').click()
  await choose(page, 'Right shoulder').click()
  await page.getByLabel('Focus chain').selectOption('sbal')
  await choose(page, 'X-ray').click()
  const link = page.getByRole('link', { name: 'Open full viewer' })
  await expect(link).toHaveAttribute('href', /track=sbal/)
  const href = (await link.getAttribute('href'))!
  const q = new URL(href, page.url()).searchParams
  expect(q.get('alignment')).toBe('scapular-winging')
  expect(q.get('side')).toBe('right')
  expect(q.get('movement')).toBe('overhead-reach')
  expect(q.get('xray')).toBe('1')
  expect(page.url()).toBe(host)
  await page.goto(href, { waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(choose(page, 'Right shoulder')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('motion-strain')).toHaveAttribute('data-track', 'sbal')
})

test('playback speed preserves the pose, load and fascia readings at the same press frame', async ({
  page,
}) => {
  await page.goto(
    path +
      '?movement=overhead-press&alignment=scapular-winging&time=0.37&lines=sfal,sbal&track=sbal&preset=skeleton&camera=back&xray=1',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  const load = page.getByRole('slider', { name: 'Scrub foot loads with strain' })
  await expect(load).toBeVisible({ timeout: 90000 })
  const expectFrame = expect.configure({ timeout: 30_000 })
  const snapshot = () =>
    page.evaluate(() => {
      const body = window.__scholBody!
      const frame = body.getFrame()!
      const force = frame.dynamics!
      return {
        time: body.getSolvedTimeSec(),
        external: force.externalLoadKg,
        force: force.grf.map((g) => g.force.y),
        strain: frame.lines['sbal:right'].strainFromStanding,
        shoulder: body.getBoneWorldMatrices().scapula_l,
      }
    })
  const seek = async () => {
    // Scrubbing changes phase within the current repetition. At 2×, playback
    // can wrap before Pause lands. Rewind first so the bit-for-bit comparison
    // uses the same absolute solver time for both speeds.
    await page.evaluate(() => window.__scholStore!.setTimeSec(0))
    await expectFrame.poll(async () => (await snapshot()).time).toBe(0)
    await load.fill('179')
    await expectFrame.poll(() => time(page)).toBeCloseTo(179 / 480, 5)
    await expectFrame.poll(async () => (await snapshot()).time).toBeCloseTo(179 / 120, 5)
  }
  await seek()
  const base = await snapshot()
  expect(base.external).toBe(16)
  expect(Number.isFinite(base.strain)).toBe(true)
  expect(base.force.length).toBe(2)
  const readout = await load.getAttribute('aria-valuetext')
  for (const rate of ['0.25', '2']) {
    await page.getByTestId('sim-speed').selectOption(rate)
    await page.getByTestId('sim-play').click()
    await expectFrame.poll(async () => (await snapshot()).time).not.toBe(base.time)
    const samples = await page.evaluate(async () => {
      const body = window.__scholBody!
      const samples: number[] = []
      let version = body.getFrameVersion()
      // Measure clock agreement on 12 distinct rendered frames. The CPU
      // renderer can take more than a second to finish each one.
      const deadline = performance.now() + 60_000
      while (samples.length < 12 && performance.now() < deadline) {
        await new Promise<void>((r) => requestAnimationFrame(() => r()))
        if (body.getFrameVersion() === version) continue
        version = body.getFrameVersion()
        const gap = Math.abs(body.getTimeSec() - body.getSolvedTimeSec()!) % 4
        samples.push(Math.min(gap, 4 - gap))
      }
      return samples
    })
    expect(samples).toHaveLength(12)
    expect(Math.max(...samples)).toBeLessThanOrEqual(1 / 240 + 1e-6)
    await page.getByTestId('sim-play').click()
    await seek()
    await expectFrame.poll(snapshot).toEqual(base)
    await expect(load).toHaveAttribute('aria-valuetext', readout!)
  }
})

test.describe('motion on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 780 } })
  test('tapping a foot strip seeks the skeleton, force plot and path together', async ({ page }, info) => {
    await page.goto(
      path + '?movement=walking&alignment=scoliosis&lines=sbl,ll&track=sbl&time=0.55&xray=1&preset=skeleton',
      {
        waitUntil: 'domcontentloaded',
      },
    )
    await ready(page)
    await page.getByTestId('mobile-tab-data').tap()
    const details = page.getByTestId('mobile-sheet')
    const strip = details.getByRole('slider', { name: 'Scrub foot loads with strain' })
    await expect(strip).toBeVisible({ timeout: 90000 })
    const w = (await strip.boundingBox())!.width
    const start = await pose(page)
    await strip.tap({ position: { x: w * 0.2, y: 10 } })
    await expect.poll(() => time(page)).toBeLessThan(0.27)
    const frame = Number(await strip.inputValue())
    expect(frame).toBeGreaterThan(0)
    await expect
      .poll(() => page.evaluate(() => window.__scholBody!.getFrame()!.solved.timeSec))
      .toBeCloseTo(frame / 120, 5)
    expect(await pose(page)).not.toEqual(start)
    expect(Number(await chart(page).inputValue())).toBeCloseTo(frame / 132, 2)
    await strip.tap({ position: { x: w * 0.8, y: 22 } })
    await expect.poll(() => time(page)).toBeGreaterThan(0.73)
    const target = Number(await strip.inputValue())
    const balance = details.getByTestId('motion-contact')
    await balance.locator('summary').tap()
    const load = balance.getByRole('slider', { name: 'Scrub balance chart' })
    await expect(load).toHaveValue(String(target))
    await load.tap({ position: { x: 50, y: 50 } })
    await expect.poll(() => time(page)).toBeLessThan(0.4)
    await expect(strip).toHaveValue(await load.inputValue())
    expect(await page.evaluate(() => window.__scholStore!.getState().playing)).toBe(false)
    await balance.getByRole('table').scrollIntoViewIfNeeded()
    expect(await details.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: info.outputPath('balance-touch.png') })
  })
})
