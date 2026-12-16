import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { scholLaunchOptions } from './schol-browser'

test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1440, height: 960 },
  contextOptions: { reducedMotion: 'reduce' },
})
test.beforeEach(async ({ page }) => {
  test.setTimeout(240000)
  page.setDefaultTimeout(60000)
})
const route = '/schol/?movement=walking&playing=0'
const setup = '&alignment=scoliosis&leftLeg=15&thoracic=45'
const panel = (page: Page) => page.getByTestId('force-inspector')
const plot = (page: Page) => page.getByTestId('force-trace')
const slider = (page: Page) => page.getByRole('slider', { name: 'Scrub force cycle' })
const channel = (page: Page) => page.getByLabel('Force channel', { exact: true })
const btn = (page: Page, name: string) => page.locator('.schol').getByRole('button', { name, exact: true })
const query = (page: Page, key: string) => new URL(page.url()).searchParams.get(key)
async function ready(page: Page) {
  await expect(panel(page)).toHaveAttribute('data-ready', 'true', { timeout: 100000 })
  await expect(panel(page).getByRole('button', { name: 'Samples CSV' })).toBeEnabled()
}
async function file(page: Page, name: string) {
  const download = page.waitForEvent('download')
  await btn(page, name).click()
  const d = await download
  expect(await d.failure()).toBeNull()
  return readFile(await d.path(), 'utf8')
}
function records(data: string) {
  // All configuration values are URL encoded and no comma appears inside
  // the quoted pressure fields used below.
  const [columns, ...lines] = data
    .trim()
    .split(/\r?\n/)
    .map((s) => s.split(',').map((x) => x.replace(/^"|"$/g, '')))
  return lines.map((row) => {
    expect(row.length).toBe(columns.length)
    return Object.fromEntries(columns.map((key, i) => [key, row[i]]))
  })
}
async function at(page: Page, frame: number, n = 132) {
  await expect(slider(page)).toHaveValue(String(frame))
  await expect(plot(page)).toHaveAttribute('data-frame', String(frame % n))
  await expect
    .poll(() =>
      page.evaluate(() => {
        const store = window.__scholStore!.getState()
        return store.playing ? -1 : store.time
      }),
    )
    .toBeCloseTo(frame / n, 6)
}
async function screenshotChecks(page: Page) {
  const error = await panel(page).evaluate((el) =>
    [
      el,
      ...el.querySelectorAll<HTMLElement>(
        'table,tr,td,select,.schol-f-planes,.schol-f-now,.schol-f-peaks,.schol-f-save,.schol-f-actions,.schol-m-segments',
      ),
    ]
      .filter((e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2)
      .map((e) => [e.className, e.clientWidth, e.scrollWidth]),
  )
  expect(error).toEqual([])
}

test('the exported neutral walk matches the moving body, contact events, arrows and pressure at each selected foot', async ({
  page,
}, info) => {
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await btn(page, 'Open force analysis').click()
  await ready(page)
  await expect(channel(page)).toHaveValue('vertical')
  await expect.poll(() => query(page, 'impact')).toBe('vertical')
  await expect(panel(page).getByTestId('force-events')).toContainText('109 steps/min')
  await expect(slider(page)).toHaveAttribute('max', '132')
  await expect(plot(page).locator('path[data-role=active]')).toHaveCount(2)
  await expect(plot(page).locator('path[data-role=reference]')).toHaveCount(0)
  const frames = records(await file(page, 'Samples CSV'))
  const results = records(await file(page, 'Results CSV'))
  expect(frames).toHaveLength(132)
  expect(
    frames.every((r, i) => Number(r.frame_index) === i && r.role === 'active' && r.limited === '0'),
  ).toBe(true)
  const integrated =
    frames.reduce((sum, r) => sum + Number(r.left_vertical_N) + Number(r.right_vertical_N), 0) / 120
  expect(integrated).toBeCloseTo(70 * 9.80665 * 1.1, 4)
  expect(
    frames.every((r) => r.left_phase !== 'swing' || (r.left_cop_x_m === '' && !Number(r.left_vertical_N))),
  ).toBe(true)
  const metric = (key: string, side: string) => results.find((r) => r.metric === key && r.side === side)!
  expect(Number(metric('double_support', 'both').active)).toBeCloseTo(168.538, 2)
  expect(Number(metric('rise', 'left').active) / Number(frames[0].body_weight_N)).toBeCloseTo(10.629, 2)
  expect(Number(metric('landing', 'right').active)).toBeCloseTo(45.579, 2)
  const expected = await page.request.get('/schol/forces/neutral-frames.csv')
  expect(expected.ok()).toBe(true)
  const rows = records(await expected.text())
  for (const name of [
    'left_vertical_N',
    'right_anterior_N',
    'left_leftward_N',
    'lumbar_l5_mz_Nm',
    'femur_r_fx_N',
  ]) {
    expect(Math.max(...frames.map((r, i) => Math.abs(Number(r[name]) - Number(rows[i][name]))))).toBeLessThan(
      0.002,
    )
  }
  await btn(page, '3D arrows').click()
  await expect.poll(() => query(page, 'forces')).toBe('1')
  for (const [metricId, text, side, axis] of [
    ['early', 'landing peak', 'left', 'vertical'],
    ['rise', 'loading rate', 'right', 'vertical'],
    ['brake', 'braking', 'left', 'anterior'],
    ['push', 'push-off', 'right', 'anterior'],
  ]) {
    const index = Number(metric(metricId, side).frame_index)
    await panel(page)
      .getByRole('button', { name: new RegExp('^Jump to ' + side + ' ' + text, 'i') })
      .click()
    await expect(channel(page)).toHaveValue(axis)
    await at(page, index)
    const row = frames[index]
    await expect
      .poll(async () => {
        const raw = await page.evaluate(() => {
          const { grf, jointMomentVectors: m } = window.__scholBody!.getFrame()!.dynamics!
          const foot = (side: string) => grf.find((f) => f.foot === side)?.force
          return [foot('foot_l')?.y ?? 0, foot('foot_r')?.z ?? 0, foot('foot_l')?.x ?? 0, m.lumbar_l5!.z]
        })
        return Math.max(
          ...['left_vertical_N', 'right_anterior_N', 'left_leftward_N', 'lumbar_l5_mz_Nm'].map((key, k) =>
            Math.abs(raw[k] - Number(row[key])),
          ),
        )
      })
      .toBeLessThan(0.005)
  }
  await slider(page).fill('132')
  await at(page, 132)
  await slider(page).press('Home')
  await at(page, 0)
  await slider(page).press('ArrowRight')
  await at(page, 1)
  await btn(page, 'BW').click()
  await channel(page).selectOption('vertical')
  await slider(page).fill('19')
  await at(page, 19)
  await expect(plot(page)).toContainText('1.12 BW')
  await screenshotChecks(page)
  await page.screenshot({ path: info.outputPath('landing.png') })
  await btn(page, 'Inspect foot pressure at this frame').click()
  await expect(page.getByTestId('pressure-inspector')).toHaveAttribute('aria-busy', 'false', {
    timeout: 90000,
  })
  await expect.poll(() => query(page, 'pressure')).toBe('live')
  await expect.poll(() => query(page, 'impact')).toBeNull()
  await expect(page.getByRole('slider', { name: 'Seek pressure trace' })).toHaveValue('19')
  const plantar = records(await file(page, 'Export pressure cycle CSV'))
  expect(plantar).toHaveLength(264)
  expect(
    Math.max(
      ...plantar.map((r) =>
        Math.abs(Number(r.vertical_N) - Number(frames[Number(r.frame_index)][r.side + '_vertical_N'])),
      ),
    ),
  ).toBeLessThan(0.001)
  await btn(page, 'Forces').click()
  await ready(page)
  await at(page, 19)
  await btn(page, 'Play motion').click()
  await expect.poll(() => slider(page).inputValue()).not.toBe('19')
  await btn(page, 'Pause motion').click()
  await btn(page, 'Fascia').click()
  await expect(panel(page)).toHaveCount(0)
  await expect.poll(() => query(page, 'impact')).toBeNull()
})

test('isolates the curve from leg length and distinguishes peak change from a change in peak', async ({
  page,
}, info) => {
  await page.goto(route + setup + '&impact=l5&jointLoad=frontal&units=bw', { waitUntil: 'domcontentloaded' })
  await ready(page)
  await expect(btn(page, 'Same legs')).toHaveAttribute('aria-pressed', 'true')
  await expect(btn(page, 'Frontal')).toHaveAttribute('aria-pressed', 'true')
  await expect(plot(page)).toContainText('N·m/kg')
  await expect(plot(page).locator('path[data-role=reference]')).toHaveCount(1)
  await expect.poll(() => query(page, 'basis')).toBe('legs')
  const data = records(await file(page, 'Samples CSV'))
  const active = data.slice(0, 132)
  const prior = data.slice(132)
  expect(data).toHaveLength(264)
  for (const r of [active[0], prior[0]]) {
    expect(new URLSearchParams(r.configuration).get('leftLeg')).toBe('15')
  }
  expect(new URLSearchParams(prior[0].configuration).get('thoracic')).toBe('0')
  expect(new URLSearchParams(prior[0].configuration).get('rotation')).toBe('0')
  const read = async () =>
    records(await file(page, 'Results CSV')).find((r) => r.metric === 'l5_frontal_peak')!
  const summary = await read()
  expect(Number(summary.thoracic_target_deg)).toBe(45)
  const signedPeak = (values: number[]) => values.reduce((a, b) => (Math.abs(a) >= Math.abs(b) ? a : b))
  const loads = (v: typeof data) => v.map((s) => Number(s.lumbar_l5_mz_Nm))
  const changes = loads(active).map((v, i) => v - loads(prior)[i])
  expect(Number(summary.delta)).toBeCloseTo(signedPeak(loads(active)) - signedPeak(loads(prior)), 6)
  expect(Number(summary.max_change)).toBeCloseTo(signedPeak(changes), 6)
  expect(Number(summary.max_change)).not.toBeCloseTo(Number(summary.delta), 2)
  expect(Number(summary.rms_change)).toBeCloseTo(Math.sqrt(changes.reduce((s, x) => s + x * x, 0) / 132), 5)
  await btn(page, 'Show force changes').click()
  await expect(plot(page)).toHaveAttribute('data-difference', 'true')
  await expect(plot(page).locator('path[data-role=change]')).toHaveCount(1)
  await expect(plot(page).locator('path[data-role=reference]')).toHaveCount(0)
  await expect.poll(() => query(page, 'forceDelta')).toBe('1')
  const jump = panel(page).getByRole('button', { name: /^Jump to Spine peak change/ })
  await jump.click()
  await at(page, Number(summary.change_frame_index))
  await screenshotChecks(page)
  await page.screenshot({ path: info.outputPath('lumbar-change.png') })
  const svg = await file(page, 'SVG')
  expect(svg).toContain('data-role="change"')
  expect(svg).not.toMatch(/<(?:script|foreignObject)\b|NaN|Infinity|undefined/)
  const details = await page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
    return JSON.parse(doc.querySelector('metadata')!.textContent!)
  }, svg)
  expect(details).toMatchObject({
    channel: 'l5',
    output: 'frontal',
    relative: true,
    difference: true,
    unit: 'N·m/kg',
    reference: prior[0].configuration,
    frame: Number(summary.change_frame_index),
  })
  expect(details.peaks[0].value).toBeCloseTo(signedPeak(changes), 6)
  await expect
    .poll(() => Number(query(page, 'time')))
    .toBeCloseTo(Number(summary.change_frame_index) / 132, 7)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await at(page, Number(summary.change_frame_index))
  await expect(plot(page)).toHaveAttribute('data-difference', 'true')
  await expect(channel(page)).toHaveValue('l5')
  await btn(page, 'Inspect foot pressure at this frame').click()
  await expect(page.getByTestId('pressure-inspector')).toHaveAttribute('aria-busy', 'false', {
    timeout: 90000,
  })
  await expect(btn(page, 'Same legs')).toHaveAttribute('aria-pressed', 'true')
  const pressure = records(await file(page, 'Export pressure cycle CSV'))
  expect(pressure[0].reference_configuration).toBe(prior[0].configuration)
  await btn(page, 'Forces').click()
  await ready(page)
  await at(page, Number(summary.change_frame_index))
  await btn(page, 'Neutral').click()
  await ready(page)
  await expect.poll(() => query(page, 'basis')).toBe('neutral')
  const neutral = await read()
  expect(neutral.reference_configuration).toBe('neutral')
  expect(neutral.active).toBe(summary.active)
  expect(neutral.reference).not.toBe(summary.reference)
  await btn(page, 'Reference').click()
  await ready(page)
  await expect(plot(page)).toHaveAttribute('data-difference', 'false')
  expect((await read()).configuration).toBe('neutral')
  await btn(page, 'Adjusted').click()
  await ready(page)
  await expect(plot(page)).toHaveAttribute('data-difference', 'true')
  await btn(page, 'Show force changes').click()
  await channel(page).selectOption('knee')
  await btn(page, 'Moment').click()
  await btn(page, 'N·m').click()
  await expect(plot(page).locator('path[data-role=reference]')).toHaveCount(2)
  await expect(plot(page)).toContainText('N·m')
  await expect.poll(() => query(page, 'units')).toBeNull()
  await expect.poll(() => query(page, 'jointLoad')).toBe('moment')
})

test('recalculates mass and rejects stale reference data after a curve edit or a switch to a loaded movement', async ({
  page,
}, info) => {
  await page.goto(route + setup + '&impact=hip&jointLoad=moment&time=0.5', { waitUntil: 'domcontentloaded' })
  await ready(page)
  await at(page, 66)
  const summary = async () => records(await file(page, 'Results CSV'))
  const peak = async () =>
    Number((await summary()).find((x) => x.metric === 'hip_moment_peak' && x.side === 'right')!.active)
  const original = await peak()
  await panel(page).getByText('Model mass · 70 kg', { exact: true }).click()
  const input = page.getByRole('spinbutton', { name: 'Body mass in kilograms' })
  await input.fill('310')
  await btn(page, 'Apply body mass').click()
  expect((await input.evaluate((e) => (e as HTMLInputElement).validationMessage)).length).toBeGreaterThan(0)
  expect(await input.evaluate((e) => (e as HTMLInputElement).checkValidity())).toBe(false)
  await input.fill('84')
  await btn(page, 'Apply body mass').click()
  await expect.poll(() => query(page, 'mass')).toBe('84')
  await ready(page)
  expect((await peak()) / original).toBeCloseTo(1.2, 4)
  await at(page, 66)
  const top = page.getByRole('slider', { name: 'Thoracic bend', exact: true })
  await top.fill('13')
  await top.blur()
  await top.fill('82')
  await top.blur()
  await expect.poll(() => query(page, 'thoracic')).toBe('82')
  await ready(page)
  const r = await summary()
  expect(
    r.every((s) => Number(s.body_kg) === 84 && s.shaped === '1' && Number(s.thoracic_target_deg) === 82),
  ).toBe(true)
  await expect(panel(page)).toContainText('beyond joint travel')
  await at(page, 66)
  await panel(page).getByText('Force balance & units').click()
  await expect(panel(page).getByRole('link', { name: 'Compare with force plates' })).toHaveAttribute(
    'href',
    '/schol/forces/',
  )
  await page.screenshot({ path: info.outputPath('support-and-units.png') })
  const menu = page.getByLabel('Explore anatomy')
  await menu.selectOption('standing')
  await menu.selectOption('overhead-press')
  await expect.poll(() => query(page, 'movement')).toBe('overhead-press')
  await ready(page)
  await expect(panel(page)).not.toContainText('Loading rate')
  await expect(slider(page)).toHaveAttribute('max', '480')
  const press = await summary()
  const row = press.find((x) => x.metric === 'total_vertical_impulse')!
  expect(row.external_kg).toBe('16')
  expect(Number(row.active)).toBeCloseTo(100 * 9.80665 * 4, 3)
  expect(
    press.every(
      (x) => x.movement === 'overhead-press' && x.body_kg === '84' && x.reference_configuration !== '',
    ),
  ).toBe(true)
  await menu.selectOption('standing')
  await expect.poll(() => query(page, 'movement')).toBe('standing')
  await ready(page)
  const standing = await summary()
  expect(standing.every((r) => r.movement === 'standing' && r.external_kg === '0')).toBe(true)
  expect(standing.some((r) => r.metric === 'stance' || r.metric === 'early' || r.metric === 'speed')).toBe(
    false,
  )
})

test('keeps the force timeline and gait table usable on phones, in dark mode, and in landscape', async ({
  page,
}, info) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(route + setup + '&impact=vertical&units=bw&mass=300', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('mobile-tab-data').click()
  await ready(page)
  await expect(slider(page)).toBeInViewport({ ratio: 0.92 })
  await screenshotChecks(page)
  await page.screenshot({ path: info.outputPath('gait-phone.png') })
  const box = await slider(page).boundingBox()
  await page.mouse.click(box!.x + box!.width * 0.33, box!.y + box!.height * 0.55)
  await expect.poll(async () => Math.abs(Number(await slider(page).inputValue()) - 44)).toBeLessThan(3)
  await btn(page, 'N').click()
  await panel(page).getByText('Left vs right', { exact: true }).click()
  await panel(page).getByText('Timing & horizontal impulse').click()
  await page.setViewportSize({ width: 320, height: 740 })
  await ready(page)
  await screenshotChecks(page)
  const brake = panel(page).getByRole('button', { name: /^Jump to Right braking/ })
  await brake.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('impact-table-narrow.png') })
  await brake.click()
  await expect(channel(page)).toHaveValue('anterior')
  await expect(plot(page)).toBeInViewport()
  await screenshotChecks(page)
  await channel(page).selectOption('hip')
  await btn(page, 'Frontal').click()
  await btn(page, '/kg').click()
  await btn(page, 'Show force changes').click()
  await expect(plot(page)).toContainText('N·m/kg')
  await screenshotChecks(page)
  await page.screenshot({ path: info.outputPath('frontal-narrow.png') })
  await page.setViewportSize({ width: 844, height: 390 })
  const sheet = page.getByTestId('mobile-sheet')
  await expect(sheet).toBeVisible()
  await slider(page).scrollIntoViewIfNeeded()
  await screenshotChecks(page)
  await expect.poll(() => sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await page.screenshot({ path: info.outputPath('frontal-landscape.png') })
})

test('opens the measured comparison, scrubs stance and returns to the selected step of the neutral model', async ({
  page,
}, info) => {
  await page.goto('/schol/forces/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Walking forces' })).toBeVisible()
  await expect(page.getByText(/1,998 foot contacts/)).toBeVisible()
  await expect(page.locator('#metrics')).toContainText('10.64')
  await expect(page.locator('#metrics')).toContainText('9.03')
  const pairs = page.locator('#differences')
  await expect(pairs.locator('tr')).toHaveCount(7)
  await expect(pairs.locator('.band')).toHaveCount(7)
  await expect(pairs.getByRole('row', { name: /Landing peak/ })).toContainText('4.6%')
  await expect(pairs.getByRole('row', { name: /Loading rate/ })).toContainText('17.8%')
  const widths = await pairs
    .locator('.band span')
    .evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().width))
  expect(widths.every((n) => n > 0)).toBe(true)
  const seek = page.getByRole('slider', { name: 'Percent of stance' })
  for (const [name, err] of [
    ['Vertical', '0.073'],
    ['Fore–aft', '0.044'],
    ['Sideways', '0.022'],
  ]) {
    await page.getByRole('button', { name }).click()
    await expect(page.locator('#error')).toContainText(err)
    for (const key of ['curve', 'mean', 'range']) {
      await expect(page.locator('#' + key)).toHaveAttribute('d', /^M0 /)
      expect(await page.locator('#' + key).getAttribute('d')).not.toMatch(/NaN|Infinity|undefined/)
    }
    await seek.fill('80')
    await seek.press('ArrowRight')
    await expect(page.locator('#percent')).toHaveText('81%')
  }
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 320, height: 740 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBe(0)
  await page.screenshot({ path: info.outputPath('plates-phone-dark.png'), fullPage: true })
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.getByRole('button', { name: 'Fore–aft' }).click()
  await page.screenshot({ path: info.outputPath('braking-dark.png') })
  const ref = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Model and group curves' }).click()
  const reference = JSON.parse(await readFile(await (await ref).path(), 'utf8'))
  expect(reference).toMatchObject({
    participants: 120,
    trials: 999,
    stances: 1998,
    model_hz: 120,
    plate_hz: 250,
  })
  expect(reference.signals.AP.model).toHaveLength(101)
  expect(Number((await page.locator('#reading').innerText()).replace('−', '-'))).toBeCloseTo(
    reference.signals.AP.model[81],
    3,
  )
  await page.locator('#method summary').click()
  await expect(page.getByRole('link', { name: 'Gutenberg Gait Database' })).toHaveAttribute(
    'href',
    /nature.com/,
  )
  const right = page.getByRole('link', { name: /Right step/ })
  const frame =
    132 * Number(new URL((await right.getAttribute('href'))!, page.url()).searchParams.get('time'))
  expect(frame).toBeCloseTo(128, 7)
  await right.click()
  await ready(page)
  await expect(channel(page)).toHaveValue('anterior')
  await expect(btn(page, 'BW')).toHaveAttribute('aria-pressed', 'true')
  await at(page, Math.round(frame))
})

test('a force study in the project keeps its frame and moment channel when opened full screen', async ({
  page,
}, info) => {
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const host = page.url()
  await page.locator('.schol-stage').scrollIntoViewIfNeeded()
  await page.getByLabel('Explore anatomy').selectOption('walking')
  const mobile = page.getByTestId('mobile-tab-sim')
  if (await mobile.isVisible()) await mobile.click()
  await btn(page, 'Open force analysis').click()
  await ready(page)
  await slider(page).fill('74')
  await at(page, 74)
  await channel(page).selectOption('free')
  await expect(plot(page)).toContainText('N·m')
  await expect(panel(page)).toContainText('resistance to twisting')
  const summary = records(await file(page, 'Results CSV'))
  const frames = records(await file(page, 'Samples CSV'))
  function checkPeak(key: string, column: string) {
    const metric = summary.find((r) => r.metric === key && r.side === 'right')!
    expect(metric.unit).toBe('N·m')
    expect(Number(metric.active)).toBeCloseTo(Number(frames[Number(metric.frame_index)][column]), 5)
    expect(Math.abs(Number(metric.active))).toBeCloseTo(
      Math.max(...frames.map((r) => Math.abs(Number(r[column])))),
      5,
    )
  }
  checkPeak('free_moment_peak', 'right_free_moment_Nm')
  await channel(page).selectOption('knee')
  for (const [name, axis, label] of [
    ['Twist', 'y', 'transverse'],
    ['Sagittal', 'x', 'sagittal'],
  ]) {
    await btn(page, name).click()
    await expect(plot(page)).toContainText('+' + axis.toUpperCase())
    checkPeak('knee_' + label + '_peak', 'tibia_r_m' + axis + '_Nm')
  }
  const link = page.getByRole('link', { name: 'Open full viewer' })
  await expect(link).toHaveAttribute('href', /jointLoad=sagittal/)
  const target = (await link.getAttribute('href'))!
  const params = new URL(target, host).searchParams
  expect(params.get('movement')).toBe('walking')
  expect(params.get('playing')).toBe('0')
  expect(params.get('impact')).toBe('knee')
  expect(page.url()).toBe(host)
  await screenshotChecks(page)
  await page.screenshot({ path: info.outputPath('force-project.png') })
  await page.goto(target, { waitUntil: 'domcontentloaded' })
  await ready(page)
  await at(page, 74)
  await expect(channel(page)).toHaveValue('knee')
  await expect(btn(page, 'Sagittal')).toHaveAttribute('aria-pressed', 'true')
})

test('links paired readings to a matched-leg experiment and keeps the left-right signs in exports', async ({
  page,
}, info) => {
  await page.goto('/schol/forces/#pairs', { waitUntil: 'domcontentloaded' })
  const example = page.locator('#pair-view')
  await expect(example).toBeInViewport()
  await page.screenshot({ path: info.outputPath('cohort-pairs.png') })
  await example.click()
  await ready(page)
  await expect(btn(page, 'Same legs')).toHaveAttribute('aria-pressed', 'true')
  await panel(page).getByText('Left vs right', { exact: true }).click()
  const table = page.getByRole('table', { name: 'Left and right differences' })
  const rows = records(await file(page, 'Results CSV'))
  const differences = rows.filter((row) => row.metric.startsWith('asymmetry_'))
  expect(differences).toHaveLength(7)
  for (const metric of differences) {
    const k = metric.metric.replace('asymmetry_', '')
    const row = table.locator('[data-asymmetry="' + k + '"]')
    for (const [i, key] of (['active', 'reference'] as const).entries()) {
      const [l, r] = ['left', 'right'].map((side) =>
        Number(rows.find((v) => v.side === side && v.metric === k)![key]),
      )
      const gap = (200 * (l - r)) / (l + r)
      expect(Number(metric[key])).toBeCloseTo(gap, 5)
      const content =
        Math.abs(gap) < 0.005 ? '≈ even' : (gap > 0 ? 'Left ' : 'Right ') + Math.abs(gap).toFixed(2) + '%'
      await expect(row.getByRole('cell').nth(i)).toContainText(content)
    }
    expect(Number(metric.delta)).toBeCloseTo(Number(metric.active) - Number(metric.reference), 6)
  }
  await table.scrollIntoViewIfNeeded()
  await screenshotChecks(page)
  await page.screenshot({ path: info.outputPath('step-differences.png') })
  await btn(page, 'Neutral').click()
  await ready(page)
  const neutral = records(await file(page, 'Results CSV')).filter((row) =>
    row.metric.startsWith('asymmetry_'),
  )
  expect(neutral.map((r) => r.active)).toEqual(differences.map((r) => r.active))
  expect(neutral.map((r) => r.reference)).not.toEqual(differences.map((r) => r.reference))
})

test('curve experiment opens the correct matched-leg load at its largest change', async ({ page }, info) => {
  await page.goto('/schol/forces/#effect', { waitUntil: 'domcontentloaded' })
  const study = page.locator('#effect')
  await expect(study.locator('#bars i')).toHaveCount(13)
  const rows = records(await (await page.request.get('/schol/forces/curve-impact.csv')).text())
  expect(rows).toHaveLength(195)
  const bend = study.getByRole('slider', { name: 'Thoracic target in degrees' })
  const leg = study.getByLabel('Left leg')
  const load = study.getByRole('combobox', { name: 'Load', exact: true })
  const link = study.getByRole('link', { name: /Inspect this frame/ })
  await expect(bend).toHaveValue('45')
  await expect(study.locator('#effect-value')).toHaveText('−27.93 N·m')
  await expect(study.locator('#rms')).toHaveText('7.67 N·m')
  await page.screenshot({ path: info.outputPath('curve-walks.png') })
  await bend.fill('0')
  await expect(study.locator('#effect-value')).toHaveText('0.00 N·m')
  await expect(link).not.toBeVisible()
  await leg.selectOption('15')
  for (const [value, angle] of [
    ['knee-right', '-75'],
    ['vertical-left', '15'],
    ['l5-spine', '60'],
  ]) {
    await load.selectOption(value)
    await bend.fill(angle)
    await bend.press('ArrowLeft')
    await bend.press('ArrowRight')
    const row = rows.find(
      (d) => d.channel + '-' + d.side === value && d.left_mm === '15' && d.thoracic_deg === angle,
    )!
    const params = new URL((await link.getAttribute('href'))!, page.url()).searchParams
    expect(params.get('impact')).toBe(row.channel)
    expect(params.get('basis')).toBe('legs')
    expect(params.get('thoracic')).toBe(angle)
    expect(params.get('lumbar')).toBe(row.lumbar_deg)
    expect(params.get('rotation')).toBe(row.rotation_deg)
    expect(params.get('leftLeg')).toBe('15')
    expect(Number(params.get('time')) * 132).toBeCloseTo(Number(row.frame_index), 6)
    await expect(study.locator('#rms')).toContainText(Number(row.rms_change).toFixed(2))
  }
  await page.setViewportSize({ width: 320, height: 760 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await study.scrollIntoViewIfNeeded()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBe(0)
  await page.screenshot({ path: info.outputPath('narrow-curve.png'), fullPage: true })
  await page.setViewportSize({ width: 1440, height: 960 })
  await link.click()
  await ready(page)
  await expect(plot(page)).toHaveAttribute('data-difference', 'true')
  await expect(btn(page, 'Same legs')).toHaveAttribute('aria-pressed', 'true')
  const results = records(await file(page, 'Results CSV'))
  const metric = results.find((row) => row.metric === 'l5_frontal_peak')!
  const measured = rows.find(
    (row) => row.channel === 'l5' && row.left_mm === '15' && row.thoracic_deg === '60',
  )!
  await at(page, Number(measured.frame_index))
  expect(Number(metric.max_change)).toBeCloseTo(Number(measured.change), 4)
  expect(Number(metric.rms_change)).toBeCloseTo(Number(measured.rms_change), 4)
  const frames = records(await file(page, 'Samples CSV'))
  expect(Number(frames[Number(measured.frame_index)].lumbar_l5_mz_Nm)).toBeCloseTo(
    Number(measured.adjusted),
    4,
  )
  expect(Number(frames[132 + Number(measured.frame_index)].lumbar_l5_mz_Nm)).toBeCloseTo(
    Number(measured.straight),
    4,
  )
})

test('reports failed support in the adjusted lunge and its matched-leg control without hiding the samples', async ({
  page,
}, info) => {
  await page.goto(
    '/schol/?movement=lunge&alignment=scoliosis&thoracic=90&lumbar=-90&rotation=16&leftLeg=-25&rightLeg=25&impact=anterior&forceDelta=1&playing=0',
    { waitUntil: 'domcontentloaded' },
  )
  await ready(page)
  await expect(panel(page)).toContainText('Solver limits in 3 of 384 frames and 13 reference frames')
  const frames = records(await file(page, 'Samples CSV'))
  expect(frames).toHaveLength(768)
  const bad = frames.filter((x) => x.limited === '1')
  expect(bad.filter((x) => x.role === 'active').map((x) => Number(x.frame_index))).toEqual([130, 131, 318])
  expect(bad.filter((x) => x.role === 'reference')).toHaveLength(13)
  expect(frames[131].friction_clamped).toBe('1')
  expect(Number(frames[131].friction_ratio)).toBeGreaterThan(0.6)
  const intervals = new Set(bad.map((x) => x.frame_index))
  await expect(plot(page).locator('rect[fill="var(--schol-warning)"]')).toHaveCount(intervals.size)
  await slider(page).fill('131')
  await at(page, 131, 384)
  const svg = await file(page, 'SVG')
  expect(svg).toContain('Shaded intervals include solver limits.')
  const data = await page.evaluate(
    (source) =>
      JSON.parse(
        new DOMParser().parseFromString(source, 'image/svg+xml').querySelector('metadata')!.textContent!,
      ),
    svg,
  )
  expect(data).toMatchObject({ limited_frames: 3, reference_limited_frames: 13, frame: 131 })
  const summary = records(await file(page, 'Results CSV'))
  expect(summary.every((row) => row.limited_frames === '3' && row.reference_limited_frames === '13')).toBe(
    true,
  )
  await screenshotChecks(page)
  await page.screenshot({ path: info.outputPath('support-limits.png') })
})

test('compares the neutral walk independently and opens each left joint at its own peak', async ({
  page,
}, info) => {
  await page.goto('/schol/forces/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: /Check a second dataset/ }).click()
  const check = page.locator('#checks')
  await expect(check.getByRole('heading', { name: 'Where does the walk differ?' })).toBeInViewport()
  await expect(check.locator('.check-plot')).toHaveCount(6)
  await expect(check).toContainText('725 contacts from 35 walkers')
  await expect(check).toContainText('16 walkers')
  await expect(check).toContainText('8.28')
  await expect(check.locator('.check-plot').nth(4)).toContainText('0.74 vs 0.72')
  await check.screenshot({ path: info.outputPath('overground.png') })
  await page.setViewportSize({ width: 320, height: 710 })
  await page.emulateMedia({ colorScheme: 'dark' })
  const rendered = await check.locator('.check-plot').evaluateAll((cards) =>
    cards.every((card) => {
      const svg = card.querySelector('svg')!
      const rect = svg.getBoundingClientRect()
      return (
        rect.width > 220 &&
        rect.height > 100 &&
        card.scrollWidth === card.clientWidth &&
        Array.from(svg.querySelectorAll('path')).every((p) => p.getTotalLength() > 0)
      )
    }),
  )
  expect(rendered).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)
  await check.locator('summary').click()
  await expect(check.getByRole('link', { name: /Walking Biomechanics Dataset/ })).toHaveAttribute(
    'href',
    /5722711\.v6/,
  )
  await check
    .locator('.check-plot')
    .last()
    .screenshot({ path: info.outputPath('overground-phone.png') })
  const download = page.waitForEvent('download')
  await check.getByRole('link', { name: /Download comparison SVG/ }).click()
  const svg = await readFile(await (await download).path(), 'utf8')
  const data = JSON.parse(svg.match(/<metadata>([\s\S]*?)<\/metadata>/)![1])
  expect(data.plates.metrics.early_BW.mean).toBeCloseTo(1.0963, 4)
  expect(data.moments.joints.Hip.trace.model).toHaveLength(101)
  const targets = await check.locator('.check-plot a').evaluateAll((items) =>
    items.map((a) => {
      const params = new URL((a as HTMLAnchorElement).href).searchParams
      return {
        channel: params.get('impact'),
        frame: 132 * Number(params.get('time')),
        output: params.get('jointLoad'),
      }
    }),
  )
  expect(targets.map((t) => t.channel)).toEqual(['ankle', 'knee', 'hip'])
  await page.setViewportSize({ width: 1440, height: 960 })
  await check.getByRole('link', { name: /View left hip peak/ }).click()
  await ready(page)
  await expect(channel(page)).toHaveValue('hip')
  await expect(btn(page, 'Moment')).toHaveAttribute('aria-pressed', 'true')
  await at(page, 11)
  const csv = records(await file(page, 'Results CSV'))
  for (const link of targets) {
    expect(link.output).toBe('moment')
    const metric = csv.find((r) => r.metric === link.channel + '_moment_peak' && r.side === 'left')!
    expect(link.frame).toBeCloseTo(Number(metric.frame_index), 6)
  }
})
