import { expect, test, type Page } from '@playwright/test'
import { scholLaunchOptions } from './schol-browser'

const path = '/schol/'
test.use({
  launchOptions: scholLaunchOptions,
  viewport: { width: 1370, height: 887 },
  contextOptions: { reducedMotion: 'reduce' },
})
test.beforeEach(async ({ page }) => {
  test.setTimeout(240000)
  page.setDefaultTimeout(60000)
})
const action = (page: Page, name: string) => page.locator('.schol').getByRole('button', { name, exact: true })
const picker = (page: Page) => page.getByRole('dialog', { name: 'Choose a movement' })
const number = (page: Page, name: string) =>
  page.getByRole('textbox', { name: name + ' degrees', exact: true })
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true })
const menu = (page: Page) => page.getByLabel('Explore anatomy')
const route = (page: Page) => new URL(page.url()).searchParams
const clock = (page: Page) =>
  page.evaluate(() => {
    const { activeMovement, time, cycle, loop, speed, playing, reviewCameraPresetId } =
      window.__scholStore!.getState()
    return { activeMovement, time, cycle, loop, speed, playing, camera: reviewCameraPresetId }
  })
const bones = (page: Page) =>
  page.evaluate(() => {
    const b = window.__scholBody!.getBoneWorldMatrices()
    return { chest: b.thorax, shoulder: b.scapula_r, leg: b.tibia_l }
  })
async function condition(page: Page, id: string) {
  await expect(page.locator('.schol-conditions')).toHaveAttribute('data-condition', id, { timeout: 90000 })
  await page.waitForFunction(
    () =>
      !!window.__scholScene?.getObjectByName('schol-condition') &&
      (window.__scholRenderer?.info.render.triangles ?? 0) > 2000,
  )
  await expect(page.locator('.condition-progress')).toHaveCount(0)
}
async function playback(page: Page, id: string) {
  await page.waitForFunction(
    (id) =>
      window.__scholStore?.getState().activeMovement === id &&
      window.__scholBody?.ready &&
      !!window.__scholBody.getFrame() &&
      !!window.__scholBody.getUi() &&
      (window.__scholRenderer?.info.render.triangles ?? 0) > 2000,
    id,
    { timeout: 120000 },
  )
  await expect(page.getByRole('navigation', { name: 'Condition and movement' })).toBeVisible()
  expect(await page.evaluate(() => window.__scholBody!.failedLayers)).toEqual([])
}
async function editAngle(page: Page, name: string, value: string) {
  const field = number(page, name)
  await field.fill(value)
  await field.press('Enter')
  await expect(field).toHaveValue(value)
}
async function apply(page: Page, title: string) {
  const button = picker(page).getByRole('button', { name: title, exact: true })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await action(page, 'Apply movement').click()
  await expect(picker(page)).toHaveCount(0)
}

test('configures a curve, browses without committing and applies it to a chosen movement', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(path + '?condition=scoliosis&layer=bones&strength=89&leftLeg=12', {
    waitUntil: 'domcontentloaded',
  })
  await condition(page, 'scoliosis')
  await editAngle(page, 'Thoracic', '78')
  await editAngle(page, 'Lumbar', '63')
  await expect.poll(() => route(page).get('lumbar')).toBe('-63')
  const setup = page.url()
  const open = action(page, 'Choose movement')
  await expect(open).toBeInViewport()
  await open.click()
  const modal = picker(page)
  await expect(modal.locator('[data-movement]')).toHaveCount(18)
  await expect(
    modal
      .getByRole('group', { name: 'Suggested movements' })
      .getByRole('button', { name: 'Single-leg stance' }),
  ).toBeVisible()
  await expect(modal).toContainText('12 mm leg difference')
  await expect
    .poll(() =>
      modal
        .locator('[data-movement] img')
        .evaluateAll((rows) => rows.filter((i) => (i as HTMLImageElement).naturalWidth > 0).length),
    )
    .toBe(18)
  await modal.getByRole('button', { name: 'Forward lunge' }).click()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  expect(page.url()).toBe(setup)
  await expect(number(page, 'Thoracic')).toHaveValue('78')
  await open.press('Enter')
  const search = modal.getByRole('searchbox')
  await search.fill('no such movement')
  await expect(action(page, 'Apply movement')).toBeDisabled()
  await expect(modal.getByRole('status')).toContainText('No movements found')
  await search.fill('bend side')
  await expect(modal.locator('[data-movement]')).toHaveCount(1)
  await search.press('ArrowDown')
  await expect(modal.getByRole('button', { name: 'Side bend' })).toBeFocused()
  await page.screenshot({ path: info.outputPath('choose-side-bend.png') })
  await apply(page, 'Side bend')
  await playback(page, 'side-bend')
  await expect(slider(page, 'Thoracic bend')).toHaveValue('78')
  await expect(slider(page, 'Lumbar bend')).toHaveValue('-63')
  await expect(slider(page, 'Curve strength')).toHaveValue('89')
  expect(await clock(page)).toMatchObject({ time: 0, playing: false, camera: 'back' })
  expect(route(page).get('alignment')).toBe('scoliosis')
  expect(route(page).get('leftLeg')).toBe('12')
  expect(route(page).has('condition')).toBe(false)
  await expect(page.getByTestId('motion-contact')).toHaveAttribute('aria-busy', 'false', { timeout: 90000 })
  const adjusted = await bones(page)
  await action(page, 'Reference').click()
  await expect.poll(async () => (await bones(page)).chest, { timeout: 45000 }).not.toEqual(adjusted.chest)
  await action(page, 'Adjusted').click()
  await expect.poll(() => bones(page), { timeout: 45000 }).toEqual(adjusted)
  await page.screenshot({ path: info.outputPath('curve-side-bend.png') })
  await page.goBack({ waitUntil: 'domcontentloaded' })
  await condition(page, 'scoliosis')
  await expect(number(page, 'Lumbar')).toHaveValue('63')
  expect(route(page).get('leftLeg')).toBe('12')
  await page.goForward({ waitUntil: 'domcontentloaded' })
  await playback(page, 'side-bend')
  await expect.poll(() => bones(page), { timeout: 45000 }).toEqual(adjusted)
  expect(errors).toEqual([])
})

test('keeps a paused frame, chain section, camera and draft on edit, reload and reapply', async ({
  page,
}, info) => {
  await page.goto(
    path +
      '?movement=side-bend&alignment=scoliosis&time=0.79&speed=0.5&cycle=2&loop=0&lines=sbl,ll&track=sbl&section=18&preset=skeleton&camera=back&xray=1',
    { waitUntil: 'domcontentloaded' },
  )
  await playback(page, 'side-bend')
  await expect(page.getByTestId('section-detail')).toBeVisible({ timeout: 90000 })
  const original = await clock(page)
  const before = await bones(page)
  await action(page, 'Configure Scoliosis').click()
  await condition(page, 'scoliosis')
  await editAngle(page, 'Thoracic', '74')
  await expect.poll(() => route(page).get('thoracic')).toBe('74')
  expect(route(page).get('resume')).toBe('side-bend')
  expect(route(page).has('movement')).toBe(false)
  await expect(action(page, 'Choose movement')).toContainText('Side bend')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await condition(page, 'scoliosis')
  await expect(number(page, 'Thoracic')).toHaveValue('74')
  await expect(action(page, 'Choose movement')).toContainText('Side bend')
  await action(page, 'Use in Motion').click()
  await playback(page, 'side-bend')
  await expect(page.getByTestId('section-detail')).toBeVisible({ timeout: 90000 })
  await expect.poll(async () => (await bones(page)).chest).not.toEqual(before.chest)
  expect(await clock(page)).toEqual(original)
  expect(route(page).get('section')).toBe('18')
  expect(route(page).get('track')).toBe('sbl')
  expect(route(page).get('xray')).toBe('1')
  await page.screenshot({ path: info.outputPath('retained-section.png') })
  await action(page, 'Edit in Conditions').click()
  await condition(page, 'scoliosis')
  await editAngle(page, 'Thoracic', '82')
  await action(page, 'Use in Motion').click()
  await playback(page, 'side-bend')
  expect(await clock(page)).toEqual(original)
  await page.getByRole('radio', { name: 'Conditions', exact: true }).click()
  await condition(page, 'scoliosis')
  await action(page, 'Undo curve edit').click()
  await expect(number(page, 'Thoracic')).toHaveValue('74')
  await page.getByRole('radio', { name: 'Body', exact: true }).click()
  await playback(page, 'side-bend')
  await page.getByRole('tab', { name: 'Motion' }).click()
  await expect(slider(page, 'Thoracic bend')).toHaveValue('82')
  expect(await clock(page)).toEqual(original)
})
test('preserves independent setups through Explore anatomy and a live movement change', async ({
  page,
}, info) => {
  await page.goto(path + '?condition=scoliosis&lumbar=-77&thoracic=83', { waitUntil: 'domcontentloaded' })
  await condition(page, 'scoliosis')
  await menu(page).selectOption('scapular-winging')
  await condition(page, 'scapular-winging')
  await page.getByRole('radio', { name: 'Right', exact: true }).click()
  await slider(page, 'Internal rotation').press('ArrowLeft')
  await slider(page, 'Arm raise').press('End')
  await expect(slider(page, 'Internal rotation')).toHaveValue('20')
  await menu(page).selectOption('scoliosis')
  await expect(number(page, 'Thoracic')).toHaveValue('83')
  await menu(page).selectOption('scapular-winging')
  await expect(slider(page, 'Arm raise')).toHaveValue('110')
  await menu(page).selectOption('overhead-reach')
  await playback(page, 'overhead-reach')
  await expect(action(page, 'Right shoulder')).toHaveAttribute('aria-pressed', 'true')
  await expect(slider(page, 'Internal rotation')).toHaveValue('20')
  await page.getByRole('button', { name: 'Jump to Top', exact: true }).click()
  await expect(page.getByTestId('motion-contact')).toHaveAttribute('aria-busy', 'false', { timeout: 90000 })
  const right = await bones(page)
  const original = await clock(page)
  await slider(page, 'Internal rotation').press('ArrowLeft')
  await expect.poll(async () => (await bones(page)).shoulder).not.toEqual(right.shoulder)
  await page.getByRole('radio', { name: 'Conditions', exact: true }).click()
  await condition(page, 'scapular-winging')
  await expect(slider(page, 'Internal rotation')).toHaveValue('19')
  await expect(slider(page, 'Arm raise')).toHaveValue('110')
  await action(page, 'Choose movement').click()
  await expect(picker(page)).toContainText('Right shoulder')
  await expect(picker(page)).toContainText('Keep frame at')
  await apply(page, 'Overhead reach')
  await playback(page, 'overhead-reach')
  expect(await clock(page)).toEqual(original)
  await action(page, 'Change applied movement').click()
  await apply(page, 'Lateral raise')
  await playback(page, 'lateral-raise')
  expect(await clock(page)).toMatchObject({ time: 0, cycle: 0, camera: 'back', playing: false })
  await expect(action(page, 'Right shoulder')).toHaveAttribute('aria-pressed', 'true')
  await expect(slider(page, 'Internal rotation')).toHaveValue('19')
  expect(route(page).get('reach')).toBe('110')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await playback(page, 'lateral-raise')
  await action(page, 'Configure Scapular winging').click()
  await condition(page, 'scapular-winging')
  await expect(slider(page, 'Arm raise')).toHaveValue('110')
  await expect(slider(page, 'Internal rotation')).toHaveValue('19')
  await page.screenshot({ path: info.outputPath('right-shoulder-setup.png') })
})

test('offers the chooser from the phone canvas and preserves the open Adjust sheet on Escape', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(path + '?condition=scoliosis&thoracic=69&strength=93&layer=bones', {
    waitUntil: 'domcontentloaded',
  })
  await condition(page, 'scoliosis')
  await action(page, 'Adjust').click()
  await editAngle(page, 'Thoracic', '79')
  await action(page, 'Choose movement').click()
  await page.keyboard.press('Escape')
  await expect(action(page, 'Adjust')).toHaveAttribute('aria-expanded', 'true')
  await expect(action(page, 'Choose movement')).toBeFocused()
  await action(page, 'Close panel').click()
  await action(page, 'Motion').click()
  await expect(picker(page)).toBeVisible()
  await expect(action(page, 'Apply movement')).toBeInViewport()
  await expect.poll(() => picker(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  await page.screenshot({ path: info.outputPath('mobile-movements.png') })
  await apply(page, 'Single-leg stance')
  await playback(page, 'single-leg-stand')
  await expect(action(page, 'Configure Scoliosis')).toBeInViewport()
  await expect(action(page, 'Change applied movement')).toContainText('Single-leg stance')
  await page.screenshot({ path: info.outputPath('mobile-pair.png') })
  await action(page, 'Configure Scoliosis').click()
  await condition(page, 'scoliosis')
  await expect(action(page, 'Adjust')).toHaveAttribute('aria-expanded', 'true')
  await expect(number(page, 'Thoracic')).toHaveValue('79')
  await action(page, 'Use in Motion').click()
  await playback(page, 'single-leg-stand')
  await page.getByTestId('mobile-tab-sim').click()
  await expect(slider(page, 'Thoracic bend')).toHaveValue('79')
  await expect(slider(page, 'Curve strength')).toHaveValue('93')
})

test('keeps navigation away from the figure on short screens and fits the smallest picker', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 823, height: 410 })
  await page.goto(path + '?condition=scapular-winging&side=right', { waitUntil: 'domcontentloaded' })
  await condition(page, 'scapular-winging')
  await action(page, 'Motion').click()
  await expect(action(page, 'Apply movement')).toBeInViewport()
  await apply(page, 'Front raise')
  await playback(page, 'front-raise')
  const bounds = (await page.getByRole('navigation', { name: 'Condition and movement' }).boundingBox())!
  expect(bounds.x + bounds.width).toBeLessThan(823 / 2 - 30)
  await page.screenshot({ path: info.outputPath('short-playback.png') })
  await page.setViewportSize({ width: 320, height: 568 })
  await action(page, 'Change applied movement').click()
  await expect(action(page, 'Apply movement')).toBeInViewport()
  const overflow = await picker(page)
    .locator('.schol-move-list, [data-movement]')
    .evaluateAll((nodes) =>
      nodes.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.getAttribute('data-movement')),
    )
  expect(overflow).toEqual([])
  await apply(page, 'Quiet standing')
  await playback(page, 'standing')
  await expect(menu(page)).toHaveValue('standing')
  await expect(action(page, 'Change applied movement')).toContainText('Quiet standing')
})
test('holds the live pose on configure, resumes a cancelled picker and ignores superseded fits', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(path + '?condition=scoliosis&thoracic=70&leftLeg=10', { waitUntil: 'domcontentloaded' })
  await condition(page, 'scoliosis')
  await action(page, 'Use in Motion').click()
  await playback(page, 'walking')
  await expect.poll(async () => (await clock(page)).playing).toBe(true)
  await action(page, 'Change applied movement').click()
  const paused = await clock(page)
  expect(paused.playing).toBe(false)
  await picker(page).getByRole('button', { name: 'Wide squat', exact: true }).click()
  expect(await clock(page)).toEqual(paused)
  await action(page, 'Close movement chooser').click()
  await expect.poll(async () => (await clock(page)).time).not.toEqual(paused.time)
  await action(page, 'Configure Scoliosis').click()
  await condition(page, 'scoliosis')
  const held = await clock(page)
  expect(held.playing).toBe(false)
  await editAngle(page, 'Thoracic', '71')
  await action(page, 'Use in Motion').click()
  await playback(page, 'walking')
  expect(await clock(page)).toEqual(held)
  const input = slider(page, 'Thoracic bend')
  for (let i = 0; i < 6; i++) await input.press('ArrowRight')
  await expect(input).toHaveValue('77')
  await menu(page).selectOption('squat')
  await menu(page).selectOption('lunge')
  await menu(page).selectOption('overhead-press')
  await playback(page, 'overhead-press')
  await action(page, 'Pause motion').click()
  await expect(page.getByTestId('motion-contact')).toHaveAttribute('aria-busy', 'false', { timeout: 90000 })
  await expect(input).toHaveValue('77')
  await expect.poll(() => route(page).get('playing')).toBe('0')
  expect(route(page).get('movement')).toBe('overhead-press')
  const done = await bones(page)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await playback(page, 'overhead-press')
  await expect.poll(() => bones(page), { timeout: 60000 }).toEqual(done)
  expect(errors).toEqual([])
})

test('the project embed opens a configured movement and its paused editor in the full viewer', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const host = page.url()
  await page.locator('.schol-stage').scrollIntoViewIfNeeded()
  await page.locator('.schol').getByRole('radio', { name: 'Conditions', exact: true }).click()
  await condition(page, 'scoliosis')
  await action(page, 'Adjust').click()
  const select = page.getByRole('combobox', { name: 'Choose condition' })
  await select.selectOption('scapular-winging')
  await condition(page, 'scapular-winging')
  await page.getByRole('radio', { name: 'Right', exact: true }).click()
  await slider(page, 'Internal rotation').press('ArrowLeft')
  await slider(page, 'Arm raise').press('Home')
  await action(page, 'Motion').click()
  await expect(action(page, 'Apply movement')).toBeInViewport()
  await page.screenshot({ path: info.outputPath('embed-picker.png') })
  await apply(page, 'Overhead press')
  await playback(page, 'overhead-press')
  const link = page.getByRole('link', { name: 'Open full viewer' })
  await expect(link).toHaveAttribute('href', /alignment=scapular-winging/)
  const full = (await link.getAttribute('href'))!
  expect(new URL(full, host).searchParams.get('side')).toBe('right')
  expect(new URL(full, host).searchParams.get('wing')).toBe('20')
  expect(page.url()).toBe(host)
  await action(page, 'Configure Scapular winging').click()
  await condition(page, 'scapular-winging')
  await expect(slider(page, 'Arm raise')).toHaveValue('0')
  await slider(page, 'Internal rotation').press('ArrowLeft')
  await expect(link).toHaveAttribute('href', /wing=19/)
  await expect(link).toHaveAttribute('href', /resume=overhead-press/)
  expect(page.url()).toBe(host)
  const editor = (await link.getAttribute('href'))!
  await page.goto(editor, { waitUntil: 'domcontentloaded' })
  await condition(page, 'scapular-winging')
  await expect(slider(page, 'Internal rotation')).toHaveValue('19')
  await expect(action(page, 'Choose movement')).toContainText('Overhead press')
  await action(page, 'Use in Motion').click()
  await playback(page, 'overhead-press')
  await page.getByTestId('mobile-tab-sim').click()
  await expect(slider(page, 'Internal rotation')).toHaveValue('19')
  await expect(action(page, 'Right shoulder')).toHaveAttribute('aria-pressed', 'true')
})
test('remembers each camera orbit and respects an explicit fit on the same clip', async ({ page }) => {
  await page.goto(
    path + '?movement=walking&alignment=scoliosis&time=0.37&camera=back&lines=ll&track=ll&preset=skeleton',
    { waitUntil: 'domcontentloaded' },
  )
  await playback(page, 'walking')
  const view = () =>
    page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const c = window.__scholCamera!
      return [...c.position.toArray(), ...c.quaternion.toArray()].map((n) => Number(n.toFixed(4)))
    })
  const base = await view()
  await action(page, 'Rotate left').click()
  await action(page, 'Zoom in').click()
  const motion = await view()
  expect(motion).not.toEqual(base)
  await action(page, 'Configure Scoliosis').click()
  await condition(page, 'scoliosis')
  await action(page, 'Rotate right').click()
  await action(page, 'Zoom in').click()
  await editAngle(page, 'Thoracic', '54')
  const edit = await view()
  expect(edit).not.toEqual(motion)
  await action(page, 'Use in Motion').click()
  await playback(page, 'walking')
  await expect.poll(view).toEqual(motion)
  await action(page, 'Configure Scoliosis').click()
  await condition(page, 'scoliosis')
  await expect.poll(view).toEqual(edit)
  await action(page, 'Use in Motion').click()
  await playback(page, 'walking')
  await expect.poll(view).toEqual(motion)
  await action(page, 'Fit view').click()
  await expect.poll(view).toEqual(base)
})
test('chooses a clip entirely by keyboard, restores a cancelled preview and applies the whole curve', async ({
  page,
}, info) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(path + '?condition=scoliosis&thoracic=72&strength=85', { waitUntil: 'domcontentloaded' })
  await condition(page, 'scoliosis')
  await action(page, 'Play curve transition').click()
  await action(page, 'Choose movement').click()
  const modal = picker(page)
  await expect(modal).toContainText('85% strength')
  await expect(modal.getByRole('button', { name: 'Walking', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(action(page, 'Pause curve transition')).toBeVisible()
  await action(page, 'Choose movement').click()
  await modal.getByRole('searchbox').press('ArrowDown')
  const tile = (name: string) => modal.getByRole('button', { name, exact: true })
  await expect(tile('Walking')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(tile('Side bend')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(tile('Forward lunge')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(tile('Side bend')).toBeFocused()
  await page.keyboard.press('End')
  await expect(tile('Biceps curl')).toBeFocused()
  await page.keyboard.press('Home')
  await expect(tile('Walking')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(action(page, 'Apply movement')).toBeFocused()
  await expect(tile('Side bend')).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: info.outputPath('full-chooser-dark.png') })
  await page.keyboard.press('Enter')
  await playback(page, 'side-bend')
  expect(route(page).has('blend')).toBe(false)
  await expect(slider(page, 'Thoracic bend')).toHaveValue('72')
  await expect(slider(page, 'Curve strength')).toHaveValue('85')
})

test('changes the configured condition on a neutral clip and removes it without moving the clock', async ({
  page,
}) => {
  await page.goto(
    path + '?movement=overhead-reach&time=0.44&camera=side&speed=0.5&preset=skeleton&lines=ll&track=ll',
    {
      waitUntil: 'domcontentloaded',
    },
  )
  const settled = async () => {
    await expect(page.getByTestId('motion-contact')).toHaveAttribute('aria-busy', 'false', { timeout: 90000 })
    await page.waitForFunction(() => window.__scholBody?.getUi()?.movementId === 'overhead-reach')
  }
  await settled()
  const original = await clock(page)
  const neutral = await bones(page)
  const select = page.getByRole('combobox', { name: 'Choose condition' })
  await page.getByRole('radio', { name: 'Conditions', exact: true }).click()
  await condition(page, 'scoliosis')
  await editAngle(page, 'Thoracic', '69')
  await expect(action(page, 'Choose movement')).toContainText('Overhead reach')
  await action(page, 'Use in Motion').click()
  await playback(page, 'overhead-reach')
  await settled()
  await expect.poll(async () => (await bones(page)).chest).not.toEqual(neutral.chest)
  const curved = await bones(page)
  expect(await clock(page)).toEqual(original)

  await action(page, 'Configure Scoliosis').click()
  await select.selectOption('scapular-winging')
  await condition(page, 'scapular-winging')
  await page.getByRole('radio', { name: 'Right', exact: true }).click()
  await slider(page, 'Internal rotation').press('End')
  await action(page, 'Use in Motion').click()
  await playback(page, 'overhead-reach')
  await settled()
  await expect(slider(page, 'Internal rotation')).toHaveValue('28')
  await expect.poll(() => route(page).get('alignment')).toBe('scapular-winging')
  expect(route(page).has('thoracic')).toBe(false)
  expect((await bones(page)).shoulder).not.toEqual(neutral.shoulder)
  expect(await clock(page)).toEqual(original)

  await action(page, 'Configure Scapular winging').click()
  await select.selectOption('scoliosis')
  await expect(number(page, 'Thoracic')).toHaveValue('69')
  await action(page, 'Use in Motion').click()
  await playback(page, 'overhead-reach')
  await expect.poll(() => bones(page), { timeout: 60000 }).toEqual(curved)
  await page
    .getByRole('region', { name: 'Condition during motion' })
    .getByRole('button', { name: 'Remove' })
    .click()
  await expect(page.getByRole('navigation', { name: 'Condition and movement' })).toHaveCount(0)
  await expect.poll(() => bones(page), { timeout: 60000 }).toEqual(neutral)
  await expect.poll(() => route(page).has('alignment')).toBe(false)
  expect(await clock(page)).toEqual(original)

  // A trip through history must also preserve an explicitly neutral starting point.
  await page.getByRole('radio', { name: 'Conditions', exact: true }).click()
  await condition(page, 'scoliosis')
  await editAngle(page, 'Thoracic', '61')
  await expect.poll(() => route(page).get('thoracic')).toBe('61')
  await page.goBack({ waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('sim-transport')).toBeVisible()
  await page.goForward({ waitUntil: 'domcontentloaded' })
  await condition(page, 'scoliosis')
  await expect(number(page, 'Thoracic')).toHaveValue('61')
  await page.getByRole('radio', { name: 'Body', exact: true }).click()
  await settled()
  await expect(page.getByRole('navigation', { name: 'Condition and movement' })).toHaveCount(0)
  await expect.poll(() => bones(page), { timeout: 60000 }).toEqual(neutral)
  expect(await clock(page)).toEqual(original)
})

test('keeps an unfinished edit separate from the applied curve after a reload', async ({ page }) => {
  await page.goto(
    path + '?movement=side-bend&alignment=scoliosis&thoracic=56&time=0.38&camera=side&preset=skeleton',
    { waitUntil: 'domcontentloaded' },
  )
  await playback(page, 'side-bend')
  await expect(page.getByTestId('motion-contact')).toHaveAttribute('aria-busy', 'false', { timeout: 90000 })
  const applied = await bones(page)
  const position = await clock(page)
  await action(page, 'Configure Scoliosis').click()
  await condition(page, 'scoliosis')
  await editAngle(page, 'Thoracic', '83')
  await expect.poll(() => route(page).get('thoracic')).toBe('83')
  // Firefox's automation reload can create a new navigation via about:blank.
  // Reload the current entry and check that its history position was kept.
  const entries = await page.evaluate(() => history.length)
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => window.location.reload())])
  expect(await page.evaluate(() => history.length)).toBe(entries)
  await condition(page, 'scoliosis')
  await expect(number(page, 'Thoracic')).toHaveValue('83')
  await page.getByRole('radio', { name: 'Body', exact: true }).click()
  await playback(page, 'side-bend')
  await page.getByRole('tab', { name: 'Motion' }).click()
  await expect(slider(page, 'Thoracic bend')).toHaveValue('56', { timeout: 5000 })
  await expect.poll(() => bones(page), { timeout: 60000 }).toEqual(applied)
  expect(await clock(page)).toEqual(position)
  await action(page, 'Configure Scoliosis').click()
  await expect(number(page, 'Thoracic')).toHaveValue('83')
  await action(page, 'Use in Motion').click()
  await playback(page, 'side-bend')
  await expect(slider(page, 'Thoracic bend')).toHaveValue('83')
  expect(await clock(page)).toEqual(position)
})
