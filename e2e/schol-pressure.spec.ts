import { readFile, writeFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import type { Mesh, MeshBasicMaterial } from 'three'
import { scholLaunchOptions } from './schol-browser'

const path = '/schol/'
test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1440, height: 960 },
  contextOptions: { reducedMotion: 'reduce' },
})
test.beforeEach(async ({ page }) => {
  test.setTimeout(240000)
  page.setDefaultTimeout(60000)
})
const button = (page: Page, name: string) => page.locator('.schol').getByRole('button', { name, exact: true })
const param = (page: Page, name: string) => new URL(page.url()).searchParams.get(name)
const foot = (page: Page, side: string) => page.getByTestId('pressure-' + side)
const region = (page: Page) => page.getByRole('combobox', { name: 'Foot region' })
const trace = (page: Page) => page.getByRole('slider', { name: 'Seek pressure trace' })
const strain = (page: Page) => page.getByRole('combobox', { name: 'Compare pressure with fascia chain' })
const panel = (page: Page) => page.getByTestId('pressure-inspector')

async function besideModel(page: Page) {
  const sheet = page.getByTestId('mobile-sheet')
  await expect
    .poll(() =>
      sheet.evaluate((el) => {
        const bar = el.parentElement!.querySelector('.schol-dock-bar')!
        return el.getBoundingClientRect().left - bar.getBoundingClientRect().right
      }),
    )
    .toBeGreaterThanOrEqual(0)
  for (const side of ['left', 'right']) {
    await expect(foot(page, side)).toBeInViewport({ ratio: 0.99 })
  }
  await expect(panel(page).locator('.schol-p-scale')).toBeInViewport({ ratio: 0.99 })
  await expect.poll(() => sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
}

const clock = (page: Page) =>
  page.evaluate(() => {
    const { time, playing, activeMovement, reviewCameraPresetId } = window.__scholStore!.getState()
    return { time, playing, activeMovement, camera: reviewCameraPresetId }
  })
const force = (page: Page) =>
  page.evaluate(() => {
    const f = window.__scholBody!.getFrame()!.dynamics!.grf
    return ['foot_l', 'foot_r'].map((id) => Number((f.find((p) => p.foot === id)?.force.y ?? 0).toFixed(3)))
  })
async function maps(page: Page) {
  await expect(panel(page)).toHaveAttribute('aria-busy', 'false', { timeout: 100000 })
  await expect(button(page, 'Peak')).toBeEnabled({ timeout: 90000 })
  await expect(page.getByTestId('pressure-correlation')).toContainText(/r = |No correlation estimate/, {
    timeout: 90000,
  })
}
async function sameForces(page: Page) {
  await expect(async () => {
    const forces = await force(page)
    const display = await Promise.all(
      ['left', 'right'].map(async (side) => Number(await foot(page, side).getAttribute('data-load'))),
    )
    expect(display).toEqual(forces)
    expect(forces[0] + forces[1]).toBeGreaterThan(200)
  }).toPass({ timeout: 20000 })
}
async function projection(page: Page) {
  return page.evaluate(() => {
    const scene = window.__scholScene!
    return ['left', 'right'].map((side) => {
      const mesh = scene.getObjectByName('pressure-' + side) as Mesh | undefined
      if (!mesh) return 'off'
      const texture = (mesh.material as MeshBasicMaterial).map
      if (!mesh.visible) return 'swing'
      const pixels = texture?.image as { width: number; height: number; data: Uint8Array }
      return pixels.width === 24 &&
        pixels.height === 56 &&
        pixels.data.some((v, i) => i % 4 === 3 && v > 0) &&
        mesh.matrixWorld.elements.every(Number.isFinite)
        ? 'loaded'
        : 'invalid'
    })
  })
}
// Project the actual panel dot onto the Three.js ground patch using the
// texture coordinates of the unmirrored sole. This catches swapped feet,
// a flipped texture, a lagging upload or a heel anchor used during roll.
async function checkGroundContact(page: Page, side: 'left' | 'right') {
  await expect(async () => {
    const sample = await page.evaluate((foot) => {
      const mesh = window.__scholScene!.getObjectByName('pressure-' + foot) as Mesh
      const surface = (mesh.material as MeshBasicMaterial).map!
      const tex = surface.image as { width: number; height: number; data: Uint8Array }
      const dot = document.querySelector('[data-testid="cop-' + foot + '"]')!
      const canvas = document.querySelector<HTMLCanvasElement>(
        '[data-testid="pressure-' + foot + '"] canvas',
      )!
      const pixels = canvas.getContext('2d')!.getImageData(0, 0, tex.width, tex.height).data
      const u = Number(dot.getAttribute('cx')) / tex.width - 0.5
      const v = Number(dot.getAttribute('cy')) / tex.height - 0.5
      const m = mesh.matrix.elements
      const x = m[0] * u + m[4] * v + m[12],
        z = m[2] * u + m[6] * v + m[14]
      const reaction = window
        .__scholBody!.getFrame()!
        .dynamics!.grf.find((f) => f.foot === (foot === 'left' ? 'foot_l' : 'foot_r'))!
      let diff = 0
      for (let i = 0; i < pixels.length; i += 4) {
        diff = Math.max(diff, Math.abs(pixels[i + 3] - tex.data[i + 3]))
        if (pixels[i + 3] === 255)
          for (let offset = 0; offset < 3; offset++)
            diff = Math.max(diff, Math.abs(pixels[i + offset] - tex.data[i + offset]))
      }
      return {
        flipped: surface.flipY,
        diff,
        errorMm: 1000 * Math.hypot(x - reaction.point.x, z - reaction.point.z),
      }
    }, side)
    expect(sample.flipped).toBe(false)
    expect(sample.diff).toBeLessThanOrEqual(1)
    expect(sample.errorMm).toBeLessThan(2)
  }).toPass({ timeout: 20000 })
}
async function download(page: Page, label: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, label).click()])
  expect(await file.failure()).toBeNull()
  const data = await readFile(await file.path(), 'utf8')
  await writeFile(test.info().outputPath(file.suggestedFilename()), data)
  return data
}

test('tracks the loaded foot and floor overlay through seeks and playback', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(
    path + '?movement=walking&playing=0&time=0.25&camera=back&preset=skeleton&lines=sbl,ll&track=sbl',
    { waitUntil: 'domcontentloaded' },
  )
  await button(page, 'Open foot pressure').click()
  await maps(page)
  await sameForces(page)
  await expect(foot(page, 'left')).toHaveAttribute('data-phase', 'flat')
  await expect(foot(page, 'right')).toHaveAttribute('data-peak', '0.000')
  await expect(page.getByTestId('cop-left')).toBeVisible()
  await expect(page.getByTestId('cop-right')).toHaveCount(0)
  await expect.poll(() => projection(page)).toEqual(['loaded', 'swing'])
  await checkGroundContact(page, 'left')
  await button(page, 'Focus camera on feet').click()
  await expect.poll(() => param(page, 'camera')).toBe('feet')
  // The feet camera is a preset. A structure focus can be unset throughout.
  await expect.poll(() => page.evaluate(() => window.__scholCamera?.position.z ?? -4)).toBeCloseTo(0.64, 2)
  await expect.poll(() => page.evaluate(() => window.__scholCamera?.position.x ?? -4)).toBeCloseTo(0, 2)
  await page.screenshot({ path: info.outputPath('walking-contact.png') })
  await button(page, 'Show live pressure on floor').click()
  await expect.poll(() => projection(page)).toEqual(['off', 'off'])
  await button(page, 'Show live pressure on floor').click()
  await trace(page).fill('99')
  await expect(foot(page, 'right')).toHaveAttribute('data-phase', 'flat')
  await expect(foot(page, 'left')).toHaveAttribute('data-peak', '0.000')
  await expect.poll(() => projection(page)).toEqual(['swing', 'loaded'])
  await checkGroundContact(page, 'right')
  // Scrubbing the detail graph pins the left region, even during swing.
  await expect(foot(page, 'left')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Follow hotspot').click()
  await expect(foot(page, 'right')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => param(page, 'foot')).toBeNull()
  await expect.poll(() => param(page, 'region')).toBeNull()
  await sameForces(page)
  await expect.poll(async () => (await clock(page)).time).toBe(0.75)
  await button(page, 'Restore body view').click()
  await expect.poll(() => param(page, 'camera')).toBe('back')
  await button(page, 'Play motion').click()
  await expect.poll(async () => (await clock(page)).time).not.toBe(0.75)
  await expect.poll(() => foot(page, 'left').getAttribute('data-load')).not.toBe('0.000')
  await button(page, 'Pause motion').click()
  await sameForces(page)
  const sides = await Promise.all(['left', 'right'].map((s) => foot(page, s).getAttribute('data-peak')))
  await expect(foot(page, Number(sides[0]) >= Number(sides[1]) ? 'left' : 'right')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const paused = await clock(page)
  await button(page, 'Fascia').click()
  await expect(panel(page)).toHaveCount(0)
  await expect.poll(() => projection(page)).toEqual(['off', 'off'])
  await expect.poll(() => param(page, 'pressure')).toBeNull()
  await button(page, 'Foot pressure').click()
  await maps(page)
  expect(await clock(page)).toEqual(paused)
  expect(errors).toEqual([])
})

test('pins peaks from either side and keeps exposure independent of the playback position', async ({
  page,
}, info) => {
  await page.goto(
    path + '?movement=walking&time=0.12&playing=0&pressure=live&camera=feet&lines=sbl,ll&track=sbl',
    { waitUntil: 'domcontentloaded' },
  )
  await maps(page)
  const current = Number(await foot(page, 'left').getAttribute('data-peak'))
  await expect(page.getByTestId('pressure-region-value')).toHaveText(Math.round(current) + ' kPa')
  await button(page, 'Pin hotspot').click()
  const pin = await region(page).inputValue()
  await trace(page).fill('60')
  await checkGroundContact(page, 'left')
  await expect(region(page)).toHaveValue(pin)
  await button(page, 'Follow hotspot').click()
  await expect.poll(() => region(page).inputValue()).not.toBe(pin)
  await button(page, 'Exposure').click()
  const exposure = await foot(page, 'left').getAttribute('data-peak')
  expect(Number(exposure)).toBeGreaterThan(10)
  await expect(foot(page, 'left')).toContainText('kPa·s')
  for (const t of [0, 110, 132, 11]) {
    await trace(page).fill(String(t))
    await expect(foot(page, 'left')).toHaveAttribute('data-peak', exposure!)
  }
  await button(page, 'Peak').click()
  // Neutral 70 kg walk from Schol's plantar-chains.csv, rounded to 0.1 kPa.
  for (const [side, peak] of [
    ['left', 622.046],
    ['right', 637.456],
  ] as const) {
    await expect.poll(async () => Number(await foot(page, side).getAttribute('data-peak'))).toBeCloseTo(peak, 1)
  }
  await panel(page).getByText('Compare both feet', { exact: true }).click()
  const comparison = page.getByRole('table', { name: 'Cycle peaks by foot and region' })
  await expect(comparison.getByRole('button')).toHaveCount(20)
  await comparison.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('bilateral-peaks.png') })
  const target = page.getByTestId('peak-right-mt2')
  const peak = parseInt((await target.innerText()).trim())
  await target.click()
  await expect(region(page)).toHaveValue('4')
  await expect(button(page, 'Live')).toHaveAttribute('aria-pressed', 'true')
  await expect(foot(page, 'right')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('pressure-region-value')).toHaveText(peak + ' kPa')
  expect((await clock(page)).playing).toBe(false)
  await expect.poll(() => param(page, 'region')).toBe('mt2')
  await expect.poll(() => param(page, 'foot')).toBe('right')
  await strain(page).selectOption('ll')
  await button(page, 'Account for foot load').click()
  await expect.poll(() => param(page, 'pressureAdjust')).toBe('1')
  await expect.poll(() => param(page, 'track')).toBe('ll')
  await expect(page.getByTestId('pressure-correlation')).toContainText('matched frames')
  const time = await clock(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await maps(page)
  expect(await clock(page)).toEqual(time)
  await expect(strain(page)).toHaveValue('ll')
  await expect(button(page, 'Account for foot load')).toHaveAttribute('aria-pressed', 'true')
  await expect(region(page)).toHaveValue('4')
  await expect(page.getByTestId('pressure-region-value')).toHaveText(peak + ' kPa')
})

test('applies a condition at the same instant and exports inspectable pressure and strain data', async ({
  page,
}, info) => {
  await page.goto(
    path + '?movement=walking&time=0.32&playing=0&pressure=peak&region=mt2&camera=feet&lines=sbl&track=sbl',
    { waitUntil: 'domcontentloaded' },
  )
  await maps(page)
  const base = await page.getByTestId('pressure-region-value').innerText()
  const time = await clock(page)
  await button(page, 'Scoliosis').click()
  const bend = page.getByRole('slider', { name: 'Thoracic bend' })
  await bend.press('End')
  await expect(bend).toHaveValue('90')
  await maps(page)
  await expect(page.getByTestId('pressure-delta')).toContainText('(' + base + ')', { timeout: 90000 })
  const adjusted = await page.getByTestId('pressure-region-value').innerText()
  expect(adjusted).not.toBe(base)
  expect(await clock(page)).toEqual(time)
  await sameForces(page)
  await button(page, 'Reference').click()
  await maps(page)
  await expect(page.getByTestId('pressure-region-value')).toHaveText(base)
  await expect(page.getByTestId('pressure-delta')).toHaveCount(0)
  expect(await clock(page)).toEqual(time)
  await button(page, 'Adjusted').click()
  await maps(page)
  await expect(page.getByTestId('pressure-region-value')).toHaveText(adjusted)
  await page.screenshot({ path: info.outputPath('adjusted-pressure.png') })
  await button(page, 'Configure Scoliosis').click()
  const angle = page.getByRole('textbox', { name: 'Thoracic degrees' })
  await angle.fill('72')
  await angle.press('Enter')
  await expect.poll(() => param(page, 'thoracic')).toBe('72')
  await button(page, 'Use in Motion').click()
  await maps(page)
  await expect(region(page)).toHaveValue('4')
  await expect(button(page, 'Peak')).toHaveAttribute('aria-pressed', 'true')
  expect(await clock(page)).toEqual(time)
  await expect(page.getByTestId('pressure-delta')).toContainText('(' + base + ')', { timeout: 90000 })
  const csv = await download(page, 'Export pressure cycle CSV')
  const [header, ...data] = csv
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split(','))
  expect(data).toHaveLength(264)
  expect(data.every((r) => r.length === header.length)).toBe(true)
  const left = data.filter((r) => r[header.indexOf('side')] === 'left')
  expect(left).toHaveLength(132)
  const field = (r: string[], name: string) => Number(r[header.indexOf(name)])
  expect(data[0][header.indexOf('configuration')]).toContain('thoracic=72')
  expect(data[0][header.indexOf('chain')]).toContain('sbl')
  const traces = header.filter((key) => key.endsWith('_strain_from_standing_pct'))
  expect(new Set(traces).size).toBe(11)
  expect(header.filter((key) => key.endsWith('_used_for_correlation'))).toHaveLength(11)
  for (const key of ['strain_from_standing_pct', 'used_for_correlation']) {
    expect(data.every((row) => row[header.indexOf(key)] === row[header.indexOf('sbl_' + key)])).toBe(true)
  }
  // Even a line that is hidden in 3D is available on the same time grid.
  expect(data.some((row) => field(row, 'dbal_strain_from_standing_pct') !== 0)).toBe(true)
  expect(data.some((row) => field(row, 'dbal_used_for_correlation') === 1)).toBe(true)
  expect(left.some((r) => field(r, 'mt2_peak_kPa') !== field(r, 'mt2_reference_peak_kPa'))).toBe(true)
  const matched = left.filter((r) => field(r, 'used_for_correlation') === 1)
  expect(matched.length).toBeGreaterThan(40)
  const cutoff = Math.max(...left.map((r) => field(r, 'vertical_N'))) * 0.02
  expect(matched.every((r) => field(r, 'vertical_N') >= cutoff)).toBe(true)
  await expect(page.getByTestId('pressure-correlation')).toContainText(matched.length + ' matched frames')
  const x = matched.map((r) => field(r, 'mt2_peak_kPa')),
    y = matched.map((r) => field(r, 'strain_from_standing_pct'))
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const cov = (a: number[], b: number[]) => {
    const u = mean(a),
      v = mean(b)
    return a.reduce((s, z, i) => s + (z - u) * (b[i] - v), 0)
  }
  const r = cov(x, y) / Math.sqrt(cov(x, x) * cov(y, y))
  await expect(page.getByTestId('pressure-correlation')).toContainText(r.toFixed(2))
  const adjust = button(page, 'Account for foot load')
  const z = matched.map((r) => field(r, 'vertical_N'))
  const removeLoad = (a: number[]) =>
    a.map((v, i) => v - mean(a) - (cov(a, z) / cov(z, z)) * (z[i] - mean(z)))
  const u = removeLoad(x),
    v = removeLoad(y)
  const partial = cov(u, v) / Math.sqrt(cov(u, u) * cov(v, v))
  await adjust.click()
  await expect(adjust).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => param(page, 'pressureAdjust')).toBe('1')
  await expect(page.getByTestId('pressure-correlation')).toContainText(
    'Partial r = ' + (partial > 0 ? '+' : '') + partial.toFixed(2),
  )
  await page.getByTestId('pressure-correlation').scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('partial-correlation.png') })
  const pose = await clock(page)
  const figure = await download(page, 'Export pressure map and fascia traces SVG')
  const plot = await page.evaluate((svg) => {
    const document = new DOMParser().parseFromString(svg, 'image/svg+xml')
    if (document.querySelector('parsererror')) throw new Error('Invalid combined SVG')
    const traces = JSON.parse(document.querySelector('metadata')!.textContent!).traces
    return { traces, plots: document.querySelectorAll('#regional-pressure, #chain-strain').length }
  }, figure)
  expect(plot.plots).toBe(2)
  expect(figure).not.toMatch(/NaN|Infinity|<image|<canvas/)
  expect(plot.traces).toMatchObject({
    foot: 'left',
    region: 'mt2',
    chain: 'sbl',
    selected_score: 'partial_r',
    frame_index: Math.round(pose.time * 132) % 132,
    matched_indices: matched.map((row) => field(row, 'frame_index')),
  })
  expect(plot.traces.r).toBeCloseTo(r, 4)
  expect(plot.traces.partial_r).toBeCloseTo(partial, 4)
  const peakFrame = (values: number[]) =>
    field(matched[values.indexOf(Math.max(...values))], 'frame_index')
  const pressureFrame = peakFrame(x)
  const strainFrame = peakFrame(y)
  const distance = Math.abs(pressureFrame - strainFrame)
  const gap = (1000 * Math.min(distance, 132 - distance)) / 120
  expect(plot.traces.matched_pressure_frame).toBe(pressureFrame)
  expect(plot.traces.matched_strain_frame).toBe(strainFrame)
  expect(plot.traces.peak_separation_ms).toBeCloseTo(gap, 4)
  expect(figure.match(/data-matched-peak="/g)).toHaveLength(2)
  expect(await clock(page)).toEqual(pose)
  for (const row of data) {
    const sum = header.reduce(
      (s, c, i) =>
        s + (/^(inner-heel|outer-heel|midfoot|mt[1-5]|hallux|toes)_N$/.test(c) ? Number(row[i]) : 0),
      0,
    )
    expect(sum).toBeCloseTo(field(row, 'vertical_N'), 3)
    if (row[header.indexOf('phase')] === 'swing') expect(field(row, 'estimated_peak_kPa')).toBe(0)
  }
  await button(page, 'Exposure').click()
  const svg = await download(page, 'Export foot pressure SVG')
  const metadata = await page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
    return {
      name: doc.documentElement.localName,
      rects: doc.querySelectorAll('rect').length,
      error: doc.querySelector('parsererror')?.textContent,
    }
  }, svg)
  expect(metadata.error).toBeFalsy()
  expect(metadata.name).toBe('svg')
  expect(metadata.rects).toBeGreaterThan(600)
  expect(svg).toContain('kPa·s')
  expect(svg).toContain('thoracic=72')
  expect(svg).not.toContain('data:image')

  const timing = page.getByTestId('pressure-timing')
  await timing.locator('summary').click()
  await expect(timing).toContainText(gap ? Math.round(gap) + ' ms apart' : 'Same frame')
  await expect(panel(page).locator('.schol-p-markers')).toBeVisible()
  for (const [name, frame] of [
    ['Go to matched pressure peak', pressureFrame],
    ['Go to longest chain in matched frames', strainFrame],
  ] as const) {
    const control = button(page, name)
    await control.click()
    await expect.poll(async () => (await clock(page)).time * 132).toBeCloseTo(frame, 5)
    await expect(control).toHaveAttribute('aria-current', 'true')
    await expect(region(page)).toHaveValue('4')
    await expect(button(page, 'Live')).toHaveAttribute('aria-pressed', 'true')
    expect((await clock(page)).playing).toBe(false)
  }
  await page.screenshot({ path: info.outputPath('matched-peaks.png') })
})

test('keeps both prints visible on a phone and switches cleanly between pressure and fascia', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(path + '?movement=walking&time=0.73&playing=0&camera=feet', {
    waitUntil: 'domcontentloaded',
  })
  await page.getByTestId('mobile-tab-sim').click()
  await button(page, 'Open foot pressure').click()
  await maps(page)
  const sheet = page.getByTestId('mobile-sheet')
  await expect(sheet).toHaveAttribute('data-sheet', 'data')
  for (const s of ['left', 'right']) await expect(foot(page, s)).toBeInViewport({ ratio: 0.98 })
  await sameForces(page)
  const canvas = foot(page, 'right').locator('canvas')
  const bounds = (await canvas.boundingBox())!
  // Right big toe, medial (left edge of its mirrored map).
  await page.mouse.click(bounds.x + 0.25 * bounds.width, bounds.y + 0.11 * bounds.height)
  await expect(region(page)).toHaveValue('8')
  await expect(foot(page, 'right')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Peak').click()
  await page.screenshot({ path: info.outputPath('phone-pressure.png') })
  const times = page.getByTestId('pressure-timing')
  await times.locator('summary').click()
  await expect(times.getByRole('button')).toHaveCount(2)
  expect(await sheet.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2)
  await times.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('phone-peak-timing.png') })
  await times.locator('summary').click()
  await panel(page).getByText('Compare both feet', { exact: true }).click()
  await page.getByTestId('peak-right-mt5').scrollIntoViewIfNeeded()
  expect(await sheet.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2)
  await button(page, 'Fascia').click()
  await expect(panel(page)).toHaveCount(0)
  await button(page, 'Foot pressure').click()
  await maps(page)
  await expect(foot(page, 'right')).toBeInViewport({ ratio: 0.98 })
  await expect(region(page)).toHaveValue('8')
  await expect(button(page, 'Peak')).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 964, height: 678 })
  await besideModel(page)
  await expect(region(page)).toHaveValue('8')
  await page.screenshot({ path: info.outputPath('tablet-pressure.png') })
  await page.setViewportSize({ width: 344, height: 760 })
  await expect.poll(() => sheet.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2)
  await page.getByRole('button', { name: 'Close panel', exact: true }).click()
  await expect(sheet).toHaveCount(0)
})

test('ranks matched fascia signals and exports a signed change map', async ({ page }, info) => {
  await page.goto(
    path +
      '?movement=walking&time=0.37&playing=0&pressure=peak&region=mt3&alignment=scoliosis&thoracic=45&leftLeg=15&camera=feet&lines=sbl,ll&track=sbl',
    { waitUntil: 'domcontentloaded' },
  )
  await maps(page)
  const toggle = button(page, 'Change vs reference')
  await expect(toggle).toBeEnabled({ timeout: 90000 })
  const absolute = await foot(page, 'left').getAttribute('data-peak')
  const original = await clock(page)
  await toggle.click()
  await expect(foot(page, 'left')).toHaveAttribute('data-change', 'true')
  await expect.poll(() => param(page, 'pressureDelta')).toBe('1')
  expect(await foot(page, 'left').getAttribute('data-peak')).not.toBe(absolute)
  const signed = await foot(page, 'left').getAttribute('data-peak')
  await expect(foot(page, 'left')).toContainText('Change')
  await sameForces(page)
  await page.screenshot({ path: info.outputPath('change-map.png') })
  const svg = await download(page, 'Export foot pressure SVG')
  const doc = await page.evaluate((source) => {
    const xml = new DOMParser().parseFromString(source, 'image/svg+xml')
    return {
      error: xml.querySelector('parsererror')?.textContent,
      title: xml.querySelector('title')?.textContent,
      text: xml.documentElement.textContent,
      rects: xml.querySelectorAll('rect').length,
    }
  }, svg)
  expect(doc.error).toBeUndefined()
  expect(doc.title).toContain('Change vs reference')
  expect(doc.text).toContain('−150 kPa')
  expect(doc.text).toContain('+150 kPa')
  expect(doc.rects).toBeGreaterThan(40)
  const mark = await page.evaluate(
    (source) =>
      JSON.parse(
        new DOMParser().parseFromString(source, 'image/svg+xml').querySelector('metadata')!.textContent!,
      ).selected,
    svg,
  )
  expect(mark.region).toBe('mt3')
  expect(mark.foot).toBe('left')
  const { delta, reference, adjusted } = mark.change_point
  expect(delta).toBeCloseTo(adjusted - reference, 3)
  await expect(page.getByTestId('pressure-local-change')).toContainText(Math.round(delta) + ' kPa')
  await panel(page).getByText('Compare both feet', { exact: true }).click()
  const comparison = page.getByRole('table', { name: 'Cycle peaks by foot and region' })
  const deltas = await comparison.locator('tbody tr').evaluateAll((rows) =>
    rows.flatMap((row) => {
      const m = Array.from(row.querySelectorAll('small'), (e) => Math.abs(Number(e.textContent)))
      return m.length ? [Math.max(...m)] : []
    }),
  )
  expect(deltas).toHaveLength(10)
  expect(deltas).toEqual([...deltas].sort((a, b) => b - a))
  await comparison.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('bilateral-change.png') })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await maps(page)
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(foot(page, 'left')).toHaveAttribute('data-peak', signed!)
  expect(await clock(page)).toEqual(original)
  await button(page, 'Exposure').click()
  await expect(foot(page, 'left')).toContainText('kPa·s')
  await button(page, 'Live').click()
  await expect(foot(page, 'right')).toHaveAttribute('data-peak', '0.000')
  await button(page, 'Peak').click()
  await toggle.click()
  await expect(foot(page, 'left')).toHaveAttribute('data-peak', absolute!)
  await expect.poll(() => param(page, 'pressureDelta')).toBeNull()
  await page.getByText('Compare all chains', { exact: true }).click()
  const ranks = page.getByRole('group', { name: 'Fascia correlations' })
  await expect(ranks.getByRole('button')).toHaveCount(11)
  const values = await ranks.locator('strong').allTextContents()
  const scores = values.filter((v) => v !== '—').map((v) => Math.abs(Number(v)))
  expect(scores.length).toBeGreaterThan(3)
  expect(scores).toEqual([...scores].sort((a, b) => b - a))
  await ranks.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('ranked-chains.png') })
  const other = page.getByTestId('correlation-ll')
  const score = await other.locator('strong').innerText()
  const table = await download(page, 'Export correlations for all foot regions')
  const [header, ...entries] = table
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(','))
  expect(entries).toHaveLength(220)
  const row = entries.find(
    (r) =>
      r[header.indexOf('region')] === 'mt3' &&
      r[header.indexOf('side')] === 'left' &&
      r[header.indexOf('chain')] === '"ll"',
  )!
  expect(Number(row[header.indexOf('pearson_r')])).toBeCloseTo(Number(score), 2)
  const partial = Number(row[header.indexOf('partial_r_vertical_N')])
  expect(Number.isFinite(partial)).toBe(true)
  const adjust = button(page, 'Account for foot load')
  await adjust.click()
  await expect.poll(async () => Number(await other.locator('strong').innerText())).toBeCloseTo(partial, 2)
  await adjust.click()
  await other.click()
  await expect(strain(page)).toHaveValue('ll')
  await expect.poll(() => param(page, 'track')).toBe('ll')
  await expect(page.getByTestId('pressure-correlation')).toContainText('r = ' + score)
  await expect(region(page)).toHaveValue('5')
  expect(await clock(page)).toEqual(original)
})

test('opens the same pinned pressure view from the project without changing its URL', async ({
  page,
}, info) => {
  test.skip(path.length === 1, 'Only the site has a project embed')
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const host = page.url()
  await page.locator('.schol-stage').scrollIntoViewIfNeeded()
  await page.getByLabel('Explore anatomy').selectOption('walking')
  const mobile = page.getByTestId('mobile-tab-sim')
  if (await mobile.isVisible()) await mobile.click()
  await button(page, 'Open foot pressure').click()
  await maps(page)
  await besideModel(page)
  await panel(page).getByText('Compare both feet', { exact: true }).click()
  await page.getByTestId('peak-right-hallux').click()
  await button(page, 'Focus camera on feet').click()
  const link = page.getByRole('link', { name: 'Open full viewer' })
  await expect(link).toHaveAttribute('href', /region=hallux/)
  await expect(link).toHaveAttribute('href', /camera=feet/)
  const full = (await link.getAttribute('href'))!
  const settings = new URL(full, host).searchParams
  expect(settings.get('movement')).toBe('walking')
  expect(settings.get('pressure')).toBe('live')
  expect(settings.get('foot')).toBe('right')
  expect(settings.get('playing')).toBe('0')
  await sameForces(page)
  const peak = await page.getByTestId('pressure-region-value').innerText()
  expect(page.url()).toBe(host)
  await page.screenshot({ path: info.outputPath('project-embed.png') })
  await page.goto(full, { waitUntil: 'domcontentloaded' })
  await maps(page)
  await expect(region(page)).toHaveValue('8')
  await expect(foot(page, 'right')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('pressure-region-value')).toHaveText(peak)
  expect((await clock(page)).playing).toBe(false)
})

test('recomputes pressure after a mass change and discards stale cycles after switching movement', async ({
  page,
}) => {
  await page.goto(path + '?movement=walking&pressure=live&playing=0&time=0.2&mass=70&camera=feet', {
    waitUntil: 'domcontentloaded',
  })
  await maps(page)
  const before = await clock(page)
  const initial = Number(await foot(page, 'left').getAttribute('data-peak'))
  await page.getByText('Model mass · 70 kg', { exact: true }).click()
  const input = page.getByRole('spinbutton', { name: 'Body mass in kilograms' })
  await input.fill('0')
  await button(page, 'Apply body mass').click()
  expect(await input.evaluate((e) => !(e as HTMLInputElement).checkValidity())).toBe(true)
  await input.fill('84')
  await button(page, 'Apply body mass').click()
  await expect.poll(() => param(page, 'mass')).toBe('84')
  await maps(page)
  await sameForces(page)
  const change = Number(await foot(page, 'left').getAttribute('data-peak'))
  expect(change / initial).toBeCloseTo(1.2, 3)
  expect(await clock(page)).toEqual(before)
  const svg = await download(page, 'Export foot pressure SVG')
  expect(svg).toContain('84 kg')
  const csv = await download(page, 'Export pressure cycle CSV')
  const [header, ...rows] = csv
    .trim()
    .split(/\r?\n/)
    .map((r) => r.split(','))
  expect(rows.every((r) => Number(r[header.indexOf('body_kg')]) === 84)).toBe(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await maps(page)
  await expect(foot(page, 'left')).toHaveAttribute('data-peak', change.toFixed(3))
  const menu = page.getByLabel('Explore anatomy')
  await menu.selectOption('hip-abduction')
  await menu.selectOption('squat')
  await expect.poll(async () => (await clock(page)).activeMovement).toBe('squat')
  await maps(page)
  await expect(trace(page)).toHaveAttribute('max', '360')
  await trace(page).fill('112')
  await sameForces(page)
  await expect(page.getByText('Model mass · 84 kg', { exact: true })).toBeVisible()
  await menu.selectOption('standing')
  await expect.poll(async () => (await clock(page)).activeMovement).toBe('standing')
  // Quiet standing now records four seconds on demand. Wait for its own
  // cycle instead of testing for a transient loading state.
  await maps(page)
  await expect(trace(page)).toHaveAttribute('max', '480')
  const standing = await download(page, 'Export pressure cycle CSV')
  const entries = standing.trim().split(/\r?\n/).slice(1)
  expect(entries).toHaveLength(960)
  expect(
    entries.every(
      (row) => row.startsWith('"standing",') && Number(row.split(',')[header.indexOf('body_kg')]) === 84,
    ),
  ).toBe(true)
  if ((await clock(page)).playing) await button(page, 'Pause motion').click()
  await sameForces(page)
  await page.getByText('Model mass · 84 kg', { exact: true }).click()
  await button(page, 'Reset body mass').click()
  await expect.poll(() => param(page, 'mass')).toBeNull()
  await expect(page.getByText('Model mass · 70 kg', { exact: true })).toBeVisible()
  await sameForces(page)
})

test('records breathing and sway on demand without changing the standing pose', async ({ page }, info) => {
  await page.goto(
    path +
      '?movement=standing&pressure=integral&time=0.25&playing=0&camera=feet&region=inner-heel&lines=sbl&track=sbl',
    { waitUntil: 'domcontentloaded' },
  )
  await maps(page)
  await sameForces(page)
  await expect(button(page, 'Exposure')).toHaveAttribute('aria-pressed', 'true')
  await expect(trace(page)).toHaveAttribute('max', '480')
  const time = await clock(page)
  const exposure = await foot(page, 'left').getAttribute('data-peak')
  expect(Number(exposure)).toBeGreaterThan(100)
  const cycle = await download(page, 'Export pressure cycle CSV')
  const [keys, ...rows] = cycle
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(','))
  expect(rows.length).toEqual(960)
  const forces = await force(page)
  for (const [j, s] of ['left', 'right'].entries()) {
    const record = rows.find(
      (row) => row[keys.indexOf('side')] === s && row[keys.indexOf('frame_index')] === '120',
    )!
    expect(Number(record[keys.indexOf('vertical_N')])).toBeCloseTo(forces[j], 2)
  }
  await page.screenshot({ path: info.outputPath('quiet-standing.png') })
  await button(page, 'Scoliosis').click()
  await maps(page)
  await expect(page.getByTestId('pressure-delta')).toContainText('vs reference (', { timeout: 90000 })
  await sameForces(page)
  expect(await clock(page)).toEqual(time)
  await button(page, 'Reference').click()
  await maps(page)
  await expect(foot(page, 'left')).toHaveAttribute('data-peak', exposure!)
})

test('seeks a limited contact and omits its pressure from the matched correlation', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=walking&alignment=scoliosis&thoracic=80&lumbar=-58&rotation=14&leftLeg=25&rightLeg=-25&pressure=peak&camera=feet&playing=0',
    { waitUntil: 'domcontentloaded' },
  )
  await maps(page)
  // Check the hallux peak independently of the frames with a limited fit.
  const leftPeak = async () => Number(await foot(page, 'left').getAttribute('data-peak'))
  await expect.poll(leftPeak).toBeCloseTo(973.9, 1)
  const warning = page.getByTestId('pressure-warning')
  await expect(warning).toContainText('limited fit')
  const summary = panel(page).getByText(/Review \d+ limited samples?/)
  await summary.click()
  const samples = page.getByTestId('pressure-fit-sample')
  const sample = samples.filter({ hasText: 'Centre offset' }).first()
  await expect(sample).toBeVisible()
  const side = (await sample.getAttribute('data-side'))!
  const i = Number(await sample.getAttribute('data-index'))
  const count = await samples.count()
  await sample.click()
  await expect(button(page, 'Live')).toHaveAttribute('aria-pressed', 'true')
  await expect(foot(page, side)).toHaveAttribute('aria-pressed', 'true')
  await expect(warning).toContainText('Centre offset')
  await expect.poll(async () => (await clock(page)).time).toBeCloseTo(i / 132, 6)
  expect((await clock(page)).playing).toBe(false)
  await sameForces(page)
  await page.screenshot({ path: info.outputPath('review-limited.png') })
  const csv = await download(page, 'Export pressure cycle CSV')
  const [columns, ...rows] = csv
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split(','))
  const get = (row: string[], name: string) => row[columns.indexOf(name)]
  const pressure = (row: string[]) => Number(get(row, 'estimated_peak_kPa'))
  const peak = rows.reduce((a, b) => (pressure(a) > pressure(b) ? a : b))
  expect(get(peak, 'side')).toBe('left')
  expect(get(peak, 'frame_index')).toBe('68')
  expect(get(peak, 'peak_region')).toBe('hallux')
  expect(pressure(peak)).toBeCloseTo(973.9, 1)
  const limited = rows.filter(
    (row) =>
      Number(get(row, 'vertical_N')) > 0 &&
      (get(row, 'limited_fit') === '1' || get(row, 'balance_flag') === '1'),
  )
  expect(limited).toHaveLength(count)
  expect(limited.every((row) => get(row, 'used_for_correlation') === '0')).toBe(true)
  const selected = limited.find((row) => Number(get(row, 'frame_index')) === i && get(row, 'side') === side)!
  expect(Number(get(selected, 'centroid_error_mm'))).toBeGreaterThan(2)
  await expect.poll(() => param(page, 'region')).toBe(get(selected, 'peak_region'))
  const svg = await download(page, 'Export foot pressure SVG')
  expect(svg).toContain('Includes frames with limited fit.')
  await button(page, 'Reference').click()
  await maps(page)
  await expect(warning).toHaveCount(0)
  await expect(summary).toHaveCount(0)
})

const groundHeel = (page: Page, side: string, col: number) =>
  page.evaluate(
    ({ side, col }) => {
      const camera = window.__scholCamera!
      const patch = window.__scholScene!.getObjectByName('pressure-' + side)!
      const point = patch.position.clone().set((col + 0.5) / 24 - 0.5, 48.5 / 56 - 0.5, 0)
      point.applyMatrix4(patch.matrixWorld).project(camera)
      const rect = window.__scholRenderer!.domElement.getBoundingClientRect()
      const x = rect.left + (rect.width * (point.x + 1)) / 2
      const y = rect.top + (rect.height * (1 - point.y)) / 2
      return { x, y, visible: document.elementFromPoint(x, y) === window.__scholRenderer!.domElement }
    },
    { side, col },
  )

test('pins a loaded area directly on each 3D foot and keeps orbit separate from selection', async ({
  page,
}, info) => {
  await page.goto(path + '?movement=walking&time=0.12&playing=0&camera=feet&pressure=live', {
    waitUntil: 'domcontentloaded',
  })
  await maps(page)
  const pin = (side: string) =>
    page.evaluate((side) => {
      const root = window.__scholScene!
      const mark = root.getObjectByName('pressure-pin-' + side)
      if (!mark?.visible || !mark.parent?.visible) return null
      return [(mark.position.x + 0.5) * 24, (mark.position.y + 0.5) * 56]
    }, side)
  for (const side of ['left', 'right'] as const) {
    if (side === 'right') {
      await trace(page).fill('82')
      await expect.poll(() => projection(page)).toEqual(['swing', 'loaded'])
      await expect.poll(() => pin('left')).toBeNull()
    }
    const time = await clock(page)
    const target = await groundHeel(page, side, side === 'left' ? 16 : 9)
    expect(target.visible).toBe(true)
    await page.mouse.click(target.x, target.y)
    await expect.poll(() => param(page, 'region')).toBe(side === 'left' ? 'inner-heel' : 'outer-heel')
    await expect(foot(page, side)).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => pin(side)).not.toBeNull()
    const mark = await pin(side)
    expect(mark![1]).toBeGreaterThan(40)
    if (side === 'left') expect(mark![0]).toBeGreaterThanOrEqual(13)
    else expect(mark![0]).toBeLessThan(13)
    expect(await clock(page)).toEqual(time)
    await page.screenshot({ path: info.outputPath(side + '-floor-pin.png') })
  }
  const start = await groundHeel(page, 'right', 16)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 65, start.y + 12, { steps: 6 })
  await page.mouse.up()
  await expect
    .poll(() => page.evaluate(() => Math.abs(window.__scholCamera!.position.x)))
    .toBeGreaterThan(0.03)
  expect(param(page, 'region')).toBe('outer-heel')
  await button(page, 'Show live pressure on floor').click()
  await expect.poll(() => projection(page)).toEqual(['off', 'off'])
  await expect.poll(() => pin('right')).toBeNull()
  expect(param(page, 'region')).toBe('outer-heel')
})

test.describe('Touch selection in the feet close-up', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('pins the right heel above the open phone sheet using the offset camera', async ({ page }, info) => {
    await page.goto(path + '?movement=walking&time=0.62&playing=0&camera=feet&pressure=live', {
      waitUntil: 'domcontentloaded',
    })
    if (!(await panel(page).isVisible()))
      await page.getByTestId('mobile-dock').getByRole('button', { name: 'Details', exact: true }).click()
    await maps(page)
    await expect.poll(() => projection(page)).toEqual(['swing', 'loaded'])
    const before = await clock(page)
    const heel = await groundHeel(page, 'right', 9)
    expect(heel.visible).toBe(true)
    await page.touchscreen.tap(heel.x, heel.y)
    await expect.poll(() => param(page, 'foot')).toBe('right')
    await expect.poll(() => param(page, 'region')).toBe('outer-heel')
    await expect(region(page)).toHaveValue('1')
    await expect(foot(page, 'right')).toBeInViewport({ ratio: 0.98 })
    expect(await clock(page)).toEqual(before)
    await page.screenshot({ path: info.outputPath('phone-floor-pin.png') })
  })
})

test('opens a walking comparison from the project and reproduces its chosen peak', async ({ page }) => {
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const compare = page.getByRole('link', { name: 'Compare pressure across 75 walks' })
  await expect(compare).toHaveAttribute('href', '/schol/pressure/')
  await compare.click()
  await expect(page.getByRole('heading', { name: 'Foot pressure across 75 walks' })).toBeVisible()
  const cells = page.locator('table button')
  await expect(cells).toHaveCount(75)
  await expect(cells.nth(12)).toHaveAttribute('aria-pressed', 'true')
  await cells.nth(12).press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(cells.nth(11)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Largest centre shift' }).click()
  await page.getByRole('button', { name: /Find maximum/ }).click()
  const before = new URL((await page.locator('#before').getAttribute('href'))!, page.url())
  const after = new URL((await page.locator('#after').getAttribute('href'))!, page.url())
  const frame = (u: URL) => Math.round(Number(u.searchParams.get('time')) * 132)
  expect(frame(after)).toBe((frame(before) + 1) % 132)
  expect(after.searchParams.get('foot')).toBe(before.searchParams.get('foot'))
  const selection = page.url()
  await page.reload()
  await expect(page).toHaveURL(selection)
  await expect(page.locator('#step')).toHaveAttribute('aria-pressed', 'true')
  const saving = page.waitForEvent('download')
  await page.getByRole('link', { name: /Download all 75/ }).click()
  const csv = await readFile(await (await saving).path(), 'utf8')
  expect(csv.trim().split(/\r?\n/)).toHaveLength(76)
  const measured = page.locator('#reference')
  await measured.locator('summary').click()
  const figure = measured.locator('.figure > svg')
  await figure.scrollIntoViewIfNeeded()
  await expect(figure).toBeVisible()
  await expect(figure).toHaveAttribute('viewBox', '0 0 1120 862')
  await expect(figure.locator('#mun104-left')).toHaveCount(1)
  const mapDownload = page.waitForEvent('download')
  await measured.getByRole('link', { name: 'Download comparison SVG' }).click()
  const svg = await readFile(await (await mapDownload).path(), 'utf8')
  expect(svg).toContain('id="mun104-left"')
  expect(svg).toContain('id="schol-right"')
  const ranges = measured.locator('.row-range')
  await expect(ranges).toHaveCount(2)
  await expect(ranges.first()).toContainText('Mean 72.4%')
  await expect(ranges.last()).toContainText('Mean 71.4%')
  await expect(measured.locator('.spread b')).toHaveText('70.5%')
  const neutral = await measured.getByRole('link', { name: 'Open neutral walk' }).getAttribute('href')
  expect(neutral).toContain('movement=walking&pressure=peak')
  expect(neutral).not.toContain('alignment=')
  await page.setViewportSize({ width: 390, height: 815 })
  const right = measured.getByRole('button', { name: 'Right foot' })
  await right.click()
  await expect(right).toHaveAttribute('aria-pressed', 'true')
  await expect(measured.locator('.paired svg').first()).toHaveAttribute('viewBox', '383 203 204 420')
  await expect(measured.locator('.paired svg').last()).toHaveAttribute('viewBox', '844 203 204 420')
  const crops = measured.locator('.paired use')
  await expect(crops.first()).toHaveAttribute('href', '#schol-right')
  await expect(crops.last()).toHaveAttribute('href', '#mun104-right')
  await expect.poll(() => crops.last().evaluate((e) => (e as SVGUseElement).getBBox().width)).toBeGreaterThan(100)
  await measured.getByRole('button', { name: 'Left foot' }).click()
  await expect(crops.first()).toHaveAttribute('href', '#schol-left')
  await expect(crops.last()).toHaveAttribute('href', '#mun104-left')
  for (const track of await ranges.locator('.track').all()) {
    const within = await track.evaluate((bar) => {
      const { left, right } = bar.getBoundingClientRect()
      const marker = bar.querySelector('i')!.getBoundingClientRect()
      return marker.left > left && marker.right < right && right <= innerWidth
    })
    expect(within).toBe(true)
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  await page.setViewportSize({ width: 1440, height: 960 })
  await measured.locator('summary').click()
  await expect(page).toHaveURL(selection)
  await page.getByRole('button', { name: 'Peak pressure' }).click()
  await page.getByRole('button', { name: /Find maximum/ }).click()
  const kPa = parseFloat((await page.locator('#peakValue').textContent())!)
  const open = page.getByRole('link', { name: /Open peak in Schol/ })
  const atPeak = new URL((await open.getAttribute('href'))!, page.url())
  const popup = page.waitForEvent('popup')
  await open.click()
  const viewer = await popup
  try {
    await maps(viewer)
    const side = atPeak.searchParams.get('foot')!
    expect((await clock(viewer)).playing).toBe(false)
    expect((await clock(viewer)).time * 132).toBeCloseTo(frame(atPeak), 4)
    await expect(foot(viewer, side)).toHaveAttribute('aria-pressed', 'true')
    expect(Number(await foot(viewer, side).getAttribute('data-peak'))).toBeCloseTo(kPa, 1)
    const zone = (await page.locator('#peakDetail').innerText()).split(' · ')[1]
    await expect(region(viewer).locator('option:checked')).toHaveText(zone)
    expect(param(viewer, 'region')).toBe(atPeak.searchParams.get('region'))
    await panel(viewer).getByText('How pressure is estimated', { exact: true }).click()
    const recorded = viewer.waitForEvent('popup')
    await panel(viewer).getByRole('link', { name: 'Compare with recorded walks' }).click()
    const report = await recorded
    try {
      await expect(report).toHaveURL(/\/schol\/pressure\/#reference$/)
      await expect(report.locator('#reference')).toHaveJSProperty('open', true)
      await expect(report.locator('.spread')).toBeVisible()
      await report.locator('#reference summary').click()
      await expect(report).toHaveURL(/#peak-12$/)
    } finally {
      await report.close()
    }
    expect((await clock(viewer)).time * 132).toBeCloseTo(frame(atPeak), 4)
  } finally {
    await viewer.close()
  }
})

test('holds a foot region and chain fixed across walks and replays both correlations', async ({ page }) => {
  await page.goto('/schol/pressure/#strain-12-right-inner-heel-sl-load')
  const adjust = page.getByRole('checkbox', { name: 'Account for foot load' })
  const pair = page.getByRole('button', { name: 'Pressure & strain' })
  await expect(pair).toHaveAttribute('aria-pressed', 'true')
  await expect(adjust).toBeChecked()
  await expect(page.locator('#chain')).toHaveValue('sl')
  await expect(page.locator('#pairName')).toHaveText('Right inner heel · Spiral Line')
  await expect(page.locator('#rawScore')).toHaveText('−0.01')
  await expect(page.locator('#adjustedScore')).toHaveText('+0.22')
  await expect(page.locator('#reversals')).toContainText('30 walks')
  await expect(page.locator('#reversals')).toContainText('2 of these, a score rounds to zero')
  const cells = page.locator('table button')
  await expect(cells.nth(12)).toHaveText('+0.22')
  await expect(cells.nth(52)).toHaveText('0.00')
  await adjust.uncheck()
  await expect(cells.nth(12)).toHaveText('−0.01')
  await expect(cells.nth(11)).toHaveText('0.00')
  await expect(page).toHaveURL(/#strain-12-right-inner-heel-sl-raw$/)
  await page.setViewportSize({ width: 861, height: 950 })
  const offsets = await page.locator('#matrices table').evaluateAll(els => els.map(t => t.getBoundingClientRect().top))
  expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThan(1)
  await page.setViewportSize({ width: 350, height: 800 })
  await page.locator('#foot').selectOption('left')
  await page.locator('#region').selectOption('mt3')
  await page.locator('#chain').selectOption('sbl')
  await adjust.check()
  await expect(page.locator('#ties')).toContainText(/rounds to 0.81/)
  await expect(cells.nth(12)).toHaveText('−0.42')
  await page.getByRole('button', { name: /Find strongest/ }).click()
  await expect(page).toHaveURL(/#strain-54-left-mt3-sbl-load$/)
  await expect(page.locator('#profile')).toHaveValue('2')
  await expect(page.locator('#adjustedScore')).toHaveText('−0.64')
  await expect(page.locator('#reading')).toContainText('68 matched frames')
  await expect(page.locator('#fit')).toContainText('8 limited foot samples')
  await page.reload()
  await expect(page.locator('#region')).toHaveValue('mt3')
  await expect(page.locator('#chain')).toHaveValue('sbl')
  await expect(cells.nth(54)).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  const saving = page.waitForEvent('download')
  await page.getByRole('link', { name: /Download this pair/ }).click()
  const file = await saving
  expect(file.suggestedFilename()).toBe('schol-walking-left-mt3-sbl.csv')
  const [header, ...rows] = (await readFile(await file.path(), 'utf8')).trim().split(/\r?\n/)
  expect(rows).toHaveLength(75)
  const keys = header.split(',')
  const records = rows.map(row => Object.fromEntries(row.split(',').map((v, i) => [keys[i], v])))
  expect(records.every(r => r.side === 'left' && r.region === 'mt3' && r.chain === 'sbl')).toBe(true)
  const values = records.map(r => Math.abs(Number(r.partial_r_vertical_N)))
  const index = values.indexOf(Math.max(...values))
  const record = records[index]
  expect(index).toBe(54)
  expect(record.matched_frames).toBe('68')
  await page.setViewportSize({ width: 1440, height: 960 })
  const opened = page.waitForEvent('popup')
  await page.getByRole('link', { name: /View traces in Schol/ }).click()
  const viewer = await opened
  try {
    await maps(viewer)
    await expect(foot(viewer, 'left')).toHaveAttribute('aria-pressed', 'true')
    await expect(region(viewer).locator('option:checked')).toHaveText('3rd metatarsal')
    expect(param(viewer, 'region')).toBe(record.region)
    await expect(strain(viewer)).toHaveValue(record.chain)
    expect((await clock(viewer)).time * 132).toBeCloseTo(Number(record.peak_frame), 4)
    await expect(viewer.getByTestId('pressure-region-value')).toContainText(Math.round(Number(record.peak_kPa)) + ' kPa')
    const score = viewer.getByTestId('pressure-correlation')
    await expect(score).toContainText('Partial r = ' + Number(record.partial_r_vertical_N).toFixed(2), { timeout: 90000 })
    await expect(score).toContainText(record.matched_frames + ' matched frames')
    await button(viewer, 'Account for foot load').click()
    await expect(score).toContainText(Number(record.pearson_r).toFixed(2))
  } finally {
    await viewer.close()
  }
})

test('rounds very small coefficients consistently without losing the signed export', async ({ page }) => {
  await page.goto('/schol/pressure/#strain-34-left-mt2-sl-load')
  await expect(page.locator('#adjustedScore')).toHaveText('0.00')
  await expect(page.locator('#rawScore')).toHaveText('−0.42')
  const url = new URL((await page.locator('#atPair').getAttribute('href'))!, page.url())
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await maps(page)
  await expect(page.getByTestId('pressure-correlation')).toContainText('Partial r = 0.00', { timeout: 90000 })
  const figure = await download(page, 'Export pressure map and fascia traces SVG')
  const plot = await page.evaluate(svg => {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    return {
      meta: JSON.parse(doc.querySelector('metadata')!.textContent!),
      scores: Array.from(doc.querySelectorAll('text[y="638"]'), t => t.textContent),
    }
  }, figure)
  expect(plot.scores).toEqual(['-0.42', '0.00'])
  expect(plot.meta.traces.partial_r).toBeCloseTo(-0.00277791, 6)
  await panel(page).getByText('Compare all chains', { exact: true }).click()
  await expect(page.getByTestId('correlation-sl').locator('strong')).toHaveText('0.00')
  const csv = await download(page, 'Export correlations for all foot regions')
  const [header, ...rows] = csv.trim().split(/\r?\n/).map(row => row.split(','))
  const selected = rows.find(row => row[4] === 'left' && row[5] === 'mt2' && row[6] === '"sl"')!
  expect(Number(selected[header.indexOf('partial_r_vertical_N')])).toBeCloseTo(plot.meta.traces.partial_r, 5)
})
