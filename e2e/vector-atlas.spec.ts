import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { gotoSettled, openGallery } from './settled'
import { atlasInk, edition, sheetSvg } from '../lib/generative-svg/atlas'

test('regenerates, exports and edits exactly the displayed vector sheet', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await gotoSettled(page, '/vectors/')
  await openGallery(page)
  const atlas = page.locator('#atlas')
  await atlas.getByLabel('Series').selectOption('Instruments')
  const tile = atlas.getByRole('button', { name: 'Edit Meridian cage' })
  // The sheet is drawn as it comes near the screen.
  await tile.scrollIntoViewIfNeeded()
  await expect(tile.locator('img')).toHaveAttribute('src', /^data:image\/svg/)
  const original = await tile.locator('img').getAttribute('src')
  await atlas.getByRole('button', { name: /Generate variation/ }).click()
  const items = edition(
    1,
    undefined,
    atlasInk((await atlas.getAttribute('data-theme')) === 'dark' ? 'dark' : 'light'),
  )
  expect(await tile.locator('img').getAttribute('src')).not.toBe(original)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    atlas.getByRole('button', { name: /Download sheet/ }).click(),
  ])
  expect(await readFile(await download.path(), 'utf8')).toBe(sheetSvg(items))
  await tile.click()
  await expect(page).toHaveURL(/study=meridian-cage/)
  const editor = page.getByRole('region', { name: 'Selected study' })
  await expect(editor).toBeFocused()
  await expect(editor.getByRole('slider')).toHaveValue(String(items[0].values.tilt))
  const link = editor.getByRole('link', { name: 'Download SVG' })
  expect(decodeURIComponent((await link.getAttribute('href'))!.split(',')[1])).toBe(items[0].svg)
  await editor.getByRole('button', { name: 'Copy SVG' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(items[0].svg)
  await atlas.getByRole('button', { name: 'Previous sheet' }).click()
  await expect(tile.locator('img')).toHaveAttribute('src', original!)
})

test('follows labelled thumbnail links, builds a related sheet and returns to the graph on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await gotoSettled(page, '/vectors/')
  await openGallery(page)
  const atlas = page.locator('#atlas')
  const graph = atlas.getByRole('button', { name: 'Knowledge graph' })
  await graph.click()
  const root = atlas.getByRole('combobox')
  await expect(root).toHaveValue('meridian-cage')
  await atlas.getByRole('button', { name: /Orbital winding/ }).press('Enter')
  await expect(root).toHaveValue('orbital-winding')
  await atlas.getByRole('button', { name: /Back one step/ }).click()
  await expect(root).toHaveValue('meridian-cage')
  await root.selectOption('sine-wave')
  await atlas.getByRole('button', { name: 'Build related sheet' }).click()
  await expect(atlas.getByRole('button', { name: 'Edit Sine wave' })).toBeVisible()
  await graph.click()
  await expect(root).toHaveValue('sine-wave')
  await expect(atlas.locator('img').first()).toHaveJSProperty('naturalWidth', 320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('keeps a layered composition intact as the site switches theme', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.emulateMedia({ colorScheme: 'light' })
  await gotoSettled(page, '/vectors/')
  await openGallery(page)
  const atlas = page.locator('#atlas')
  await expect(atlas.locator('img')).toHaveCount(12)
  await atlas.getByRole('button', { name: 'Compose', exact: true }).click()
  await atlas.getByRole('button', { name: 'Signal seal' }).click()
  await atlas.getByRole('combobox', { name: 'Repeat', exact: true }).selectOption('Echo')
  await atlas.getByRole('combobox', { name: 'Frame', exact: true }).selectOption('Card')
  const base = atlas.getByRole('slider', { name: 'base Contacts' })
  await base.press('ArrowRight')
  await atlas.getByRole('slider', { name: 'overlay Circles' }).press('ArrowLeft')
  const preview = atlas.locator('img')
  const light = await preview.getAttribute('src')
  await page.getByRole('switch', { name: 'Toggle dark mode' }).first().click()
  await expect(atlas).toHaveAttribute('data-theme', 'dark')
  await expect(base).toHaveValue('23')
  expect(await preview.getAttribute('src')).not.toBe(light)
  await preview.evaluate((im: HTMLImageElement) => im.decode())
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    atlas.getByText('Download composition', { exact: false }).click(),
  ])
  const svg = await readFile(await file.path(), 'utf8')
  const recipe = JSON.parse(svg.match(/<metadata>(.*?)<\/metadata>/)![1])
  expect(recipe).toMatchObject({
    baseValues: { amount: 23 },
    overlayValues: { amount: 15 },
    frame: 'Card',
    effect: 'Echo',
    appearance: { theme: 'dark' },
  })
  await atlas.getByRole('button', { name: 'Copy composition' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toEqual(svg)
  await atlas.getByRole('button', { name: 'Knowledge graph' }).click()
  await atlas.getByRole('button', { name: 'Compose', exact: true }).click()
  await expect(base).toHaveValue('23')
  await atlas.getByLabel('Base drawing').selectOption('wave-cloth')
  await expect(atlas.getByRole('slider', { name: 'base Fold rate' })).toHaveValue('5')
})

test('exports the displayed 3D view after dragging, zooming and panning', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await gotoSettled(page, '/vectors/#3d/jellyfish-bell')
  const atlas = page.locator('#atlas')
  const model = atlas.getByLabel('3D model')
  await expect(model).toHaveValue('jellyfish-bell')
  const stage = atlas.getByRole('group', { name: /in 3D/ })
  await stage.scrollIntoViewIfNeeded()
  const box = (await stage.boundingBox())!
  const x = box.x + box.width * 0.5,
    y = box.y + box.height * 0.5
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y - 24, { steps: 5 })
  await page.mouse.up()
  await expect(atlas.getByLabel('Yaw', { exact: true })).not.toHaveValue('22')
  await stage.focus()
  await page.mouse.wheel(0, -65)
  await expect(atlas.getByLabel('Zoom', { exact: true })).not.toHaveValue('100')
  await stage.press('ArrowLeft')
  await atlas.getByLabel('Roll', { exact: true }).press('ArrowRight')
  await atlas.getByText('Pan', { exact: true }).click()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 14, y + 24, { steps: 3 })
  await page.mouse.up()
  const preview = stage.locator('img')
  await preview.evaluate((im: HTMLImageElement) => im.decode())
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    atlas.getByText(/Save view as SVG/).click(),
  ])
  const svg = await readFile(await download.path(), 'utf8')
  expect(svg === decodeURIComponent((await preview.getAttribute('src'))!.split(',')[1])).toBe(true)
  const recipe = JSON.parse(svg.match(/<metadata>(.*?)<\/metadata>/)![1])
  expect(recipe.view.x).not.toBe(0)
  expect(recipe.view.roll).toBe(1)
  await atlas.getByText('Copy view', { exact: true }).click()
  await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())) === svg).toBe(true)
  await atlas.getByText('Reset view').click()
  await expect(atlas.getByLabel('Zoom', { exact: true })).toHaveValue('100')
  await model.selectOption('neuron-arbour')
  await atlas.getByText('Top', { exact: true }).click()
  await expect(atlas.getByLabel('Pitch', { exact: true })).toHaveValue('90')
  await expect(page).toHaveURL(/#3d\/neuron-arbour/)
})

test('links from a biology sheet to a rotatable specimen on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await gotoSettled(page, '/vectors/')
  await openGallery(page)
  const a = page.locator('#atlas')
  await a.getByLabel('Series').selectOption('Biology')
  await a.getByRole('button', { name: 'Edit Animal cell' }).click()
  await page.getByRole('link', { name: /View in 3D/ }).click()
  await expect(a.getByLabel('3D model')).toHaveValue('animal-cell')
  await a.getByRole('button', { name: 'Side', exact: true }).click()
  await expect(a.getByLabel('Yaw', { exact: true })).toHaveValue('90')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})

test('pinches to zoom a model with two touch points', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Requires Chromium touch input')
  await page.setViewportSize({ width: 390, height: 844 })
  const client = await context.newCDPSession(page)
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  await gotoSettled(page, '/vectors/#3d/double-helix')
  const stage = page.getByRole('group', { name: 'Double helix in 3D' })
  await stage.scrollIntoViewIfNeeded()
  const rect = (await stage.boundingBox())!
  const x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2
  const fingers = (offset: number) => [
    { id: 1, x: x - offset, y },
    { id: 2, x: x + offset, y },
  ]
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(30) })
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(45) })
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(60) })
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect
    .poll(async () => Number(await page.getByRole('slider', { name: 'Zoom', exact: true }).inputValue()))
    .toBeGreaterThan(150)
})
