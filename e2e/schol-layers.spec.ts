import { expect, test, type Page } from '@playwright/test'
import { scholLaunchOptions } from './schol-browser'

test.use({ launchOptions: scholLaunchOptions })

const path = '/schol/'

async function settled(page: Page, study: string, timeout = 150000) {
  await page.waitForFunction(
    (id) =>
      window.__scholBody?.ready &&
      window.__scholInspect?.state().view?.id === id &&
      window.__scholFocus?.getState().settled,
    study,
    { timeout },
  )
  await expect(page.locator('.schol-context [aria-busy=true]')).toHaveCount(0, { timeout: 90000 })
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.__scholInvalidate?.()
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )
  expect(await page.evaluate(() => window.__scholBody?.failedLayers)).toEqual([])
}

const controls = (page: Page) => page.getByRole('group', { name: 'Surrounding layers' })
const toggle = (page: Page, name: string) => controls(page).getByRole('button', { name, exact: true })
// Hidden layers retain their slider value. Inspect the effective opacity.
const layers = (page: Page) => page.evaluate(() => window.__scholInspect!.effectiveOpacity())
const tissueMeshes = (page: Page) =>
  page.evaluate(() => {
    const drawn: string[] = []
    window.__scholScene!.traverseVisible((o) => {
      if (/^body-(visceral|cardiovascular|muscular|fascia)$/.test(o.name)) drawn.push(o.name)
    })
    return drawn.sort()
  })
const hidden = (page: Page) => page.evaluate(() => window.__scholInspect!.gpuHidden().length)
const camera = (page: Page) => page.evaluate(() => window.__scholCamera!.position.toArray())

async function toolbarFits(page: Page) {
  const issues = await page.locator('.schol-toolbar').evaluate((el) => {
    const controls = Array.from(el.querySelectorAll<HTMLElement>('button, a, select, label')).filter(
      (node) => node.getBoundingClientRect().width > 0,
    )
    const label = (node: HTMLElement) => node.getAttribute('aria-label') || node.innerText
    const bad: string[] = []
    for (const [index, node] of controls.entries()) {
      const box = node.getBoundingClientRect()
      if (box.left < 0 || box.right > innerWidth + 1) bad.push('Off screen: ' + label(node))
      for (const other of controls.slice(index + 1)) {
        if (node.contains(other) || other.contains(node)) continue
        const r = other.getBoundingClientRect()
        if (
          Math.min(box.right, r.right) - Math.max(box.left, r.left) > 1 &&
          Math.min(box.bottom, r.bottom) - Math.max(box.top, r.top) > 1
        ) {
          bad.push(label(node) + ' overlaps ' + label(other))
        }
      }
    }
    return bad
  })
  expect(issues, 'Toolbar width ' + page.viewportSize()?.width).toEqual([])
}

async function reachable(page: Page) {
  await toolbarFits(page)
  const bar = controls(page)
  await expect(bar).toBeVisible()
  const issues = await bar.evaluate((el) => {
    const bad = []
    if (document.documentElement.scrollWidth > innerWidth) bad.push('horizontal overflow')
    for (const b of el.querySelectorAll('button')) {
      const r = b.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      if (
        !b.contains(hit) ||
        r.x < 0 ||
        r.y < 0 ||
        r.right > innerWidth ||
        r.bottom > innerHeight ||
        r.height < 32 ||
        b.scrollWidth > b.clientWidth + 1
      )
        bad.push(b.textContent)
    }
    return bad
  })
  expect(issues).toEqual([])
}

test('organ context loads real anatomy, toggles and restores the same view after reload', async ({
  page,
}, info) => {
  // The same renderer visits all four organ views, reloads the selection,
  // and recomputes each fit at desktop, tablet and phone sizes.
  test.setTimeout(1200000)
  const errors: string[] = []
  const media = new Set<string>()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/Shader Error|VALIDATE_STATUS false|stale .rig fingerprint/i.test(m.text())) errors.push(m.text())
  })
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (/\.(?:glb|webp|wasm)$/.test(url.pathname)) {
      if (response.status() >= 400) errors.push(url.pathname)
      if (response.ok()) media.add(url.pathname.split('/').pop()!)
    }
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(path + '?view=heart', { waitUntil: 'domcontentloaded' })
  await settled(page, 'heart')
  await reachable(page)
  await expect(toggle(page, 'Bones')).toHaveAttribute('aria-pressed', 'true')
  await expect(toggle(page, 'Muscle')).toHaveAttribute('aria-pressed', 'true')
  await expect(toggle(page, 'Vessels')).toHaveAttribute('aria-pressed', 'false')
  expect([...media]).toEqual(expect.arrayContaining(['skeletal.glb', 'muscular.glb', 'cardiovascular.glb']))
  expect(await layers(page)).toMatchObject({ skeletal: 1, muscular: 0.31, cardiovascular: 1 })
  expect(await page.evaluate(() => window.__scholRenderer!.info.render.calls)).toBeGreaterThan(0)
  await page.screenshot({ path: info.outputPath('heart-context.png') })
  expect(await tissueMeshes(page)).toEqual(['body-cardiovascular', 'body-muscular'])
  const eye = await camera(page)
  const cut = await hidden(page)
  expect(cut).toBeGreaterThan(0)
  await toggle(page, 'Bones').focus()
  await page.keyboard.press('Space')
  await expect(toggle(page, 'Bones')).toHaveAttribute('aria-pressed', 'false')
  expect((await layers(page)).skeletal).toBe(0)
  await toggle(page, 'Vessels').click()
  await expect.poll(() => hidden(page)).toBeLessThan(cut)
  expect((await layers(page)).cardiovascular).toBe(1)
  await toggle(page, 'Fascia').click()
  await toggle(page, 'Other organs').click()
  await settled(page, 'heart')
  expect([...media]).toEqual(expect.arrayContaining(['fascia.glb', 'visceral.glb']))
  const custom = await layers(page)
  expect(custom.fascia).toBeGreaterThan(0)
  expect(custom.visceral).toBeGreaterThan(0)
  await toggle(page, 'Isolate').click()
  await settled(page, 'heart')
  expect(await layers(page)).toMatchObject({
    skeletal: 0,
    muscular: 0,
    cardiovascular: 1,
    fascia: 0,
    visceral: 0,
  })
  await expect(toggle(page, 'Vessels')).toHaveAttribute('aria-pressed', 'false')
  expect(await tissueMeshes(page)).toEqual(['body-cardiovascular'])
  await page.screenshot({ path: info.outputPath('heart-alone.png') })
  await toggle(page, 'Restore layers').click()
  await settled(page, 'heart')
  expect(await layers(page)).toEqual(custom)
  await expect(toggle(page, 'Vessels')).toHaveAttribute('aria-pressed', 'true')
  const after = await camera(page)
  eye.forEach((v, i) => expect(after[i]).toBeCloseTo(v, 3))
  await expect(page).toHaveURL(/neighbors=1/)
  expect(new URL(page.url()).pathname).toBe(path)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await settled(page, 'heart')
  expect(await layers(page)).toEqual(custom)
  await expect(toggle(page, 'Vessels')).toHaveAttribute('aria-pressed', 'true')

  for (const [width, height, study] of [
    [1100, 720, 'lungs'],
    [768, 1024, 'liver'],
    [390, 844, 'kidney'],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.getByLabel('Explore anatomy').selectOption(study)
    await settled(page, study, 300000)
    await reachable(page)
    expect(await layers(page)).toMatchObject({ skeletal: 1, muscular: 0.31, visceral: 1 })
    await expect(toggle(page, 'Other organs')).toHaveAttribute('aria-pressed', 'false')
    const obscured = await hidden(page)
    await toggle(page, 'Other organs').click()
    await expect.poll(() => hidden(page), { timeout: 60000 }).toBeLessThan(obscured)
    await toggle(page, 'Other organs').click()
    await expect.poll(() => hidden(page), { timeout: 60000 }).toBe(obscured)
    await page.screenshot({ path: info.outputPath(study + '-context.png') })
    if (study === 'lungs') {
      for (const w of [985, 1040, 1080, 1150, 1190, 1200]) {
        await page.setViewportSize({ width: w, height })
        await toolbarFits(page)
      }
    }
  }
  // The camera should fit the two kidneys, even though the study also includes the urinary tract.
  expect(await page.evaluate(() => window.__scholFocus!.getState().focus?.radius)).toBeLessThan(0.2)
  await page.setViewportSize({ width: 320, height: 650 })
  await toggle(page, 'Isolate').click()
  await reachable(page)
  await toggle(page, 'Restore layers').click()
  await reachable(page)
  await page.goto(path + '?view=heart&layers=cardiovascular&layerCardiovascular=0.67', {
    waitUntil: 'domcontentloaded',
  })
  await settled(page, 'heart')
  await expect(toggle(page, 'Restore layers')).toBeVisible()
  expect(await layers(page)).toMatchObject({ skeletal: 0, muscular: 0, cardiovascular: 0.67 })
  await toggle(page, 'Restore layers').click()
  await settled(page, 'heart')
  expect(await layers(page)).toMatchObject({ skeletal: 1, muscular: 0.31, cardiovascular: 1 })
  await page.getByLabel('Explore anatomy').selectOption('skeleton')
  await expect(controls(page)).toHaveCount(0)
  expect(errors).toEqual([])
})

test('a missing muscle file can be retried from the organ view without resetting the study', async ({
  page,
}) => {
  test.setTimeout(300000)
  // The static preview and the body engine can start at different times.
  // Keep the file offline until the user explicitly retries the layer.
  let offline = true
  let attempts = 0
  await page.route('**/models/muscular.glb*', async (route) => {
    attempts++
    if (offline) return route.abort('failed')
    return route.continue()
  })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(path + '?view=heart', { waitUntil: 'domcontentloaded' })
  const notice = controls(page).getByRole('status')
  await expect(notice).toContainText('Muscle failed to load', { timeout: 120000 })
  await expect(toggle(page, 'Retry')).toBeInViewport()
  await toggle(page, 'Bones').click()
  const selections = await layers(page)
  expect(selections.skeletal).toBe(0)
  const failed = attempts
  expect(failed).toBeGreaterThan(0)
  offline = false
  await toggle(page, 'Retry').press('Enter')
  await settled(page, 'heart')
  await expect(notice).toHaveCount(0)
  await expect(toggle(page, 'Muscle')).toBeFocused()
  expect(await layers(page)).toEqual(selections)
  expect(await tissueMeshes(page)).toContain('body-muscular')
  expect(attempts - failed).toBe(1)
})

// Check the GPU flags by their registered part names. Parent visibility alone
// cannot distinguish lungs, stomach and liver inside the same geometry.
const drawnOrgans = (page: Page) =>
  page.evaluate(() => {
    const hidden = new Set(window.__scholInspect!.gpuHidden())
    const parts: string[] = []
    window.__scholScene!.traverseVisible((node) => {
      if (!/^body-(visceral|cardiovascular)$/.test(node.name)) return
      const { layer, parts: entries } = node.userData
      entries.forEach((part: { nodeName: string }, index: number) => {
        if (!hidden.has(layer + ':' + index)) parts.push(part.nodeName)
      })
    })
    return parts.sort()
  })
const stack = (page: Page) => page.getByRole('region', { name: 'Anatomy layers' })
const row = (page: Page, id: string) => stack(page).locator(`[data-organ-row="${id}"]`)
const layerAction = (page: Page, name: string) => stack(page).getByRole('button', { name, exact: true })

test('composes individual organ meshes, fits, fades, restores, shares and exports the selection', async ({
  page,
}, info) => {
  test.setTimeout(440000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/Shader Error|VALIDATE_STATUS false|WebGL: INVALID|\[focus\] cannot resolve/i.test(m.text()))
      errors.push(m.text())
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.goto(path + '?view=heart', { waitUntil: 'domcontentloaded' })
  await settled(page, 'heart')
  await expect(layerAction(page, 'Focus Heart')).toHaveAttribute('aria-current', 'true')
  const original = await camera(page)
  const heart = await drawnOrgans(page)
  expect(heart).toContain('Right ventricle')
  await layerAction(page, 'Show Lungs').focus()
  await page.keyboard.press('Space')
  await settled(page, 'heart')
  await expect.poll(() => drawnOrgans(page)).toContain('Trachea')
  const chest = await drawnOrgans(page)
  expect(chest).toEqual(expect.arrayContaining(heart))
  expect(chest).not.toContain('Liver')
  expect(chest).not.toContain('Stomach')
  const unchangedCamera = await camera(page)
  original.forEach((v, i) => expect(unchangedCamera[i]).toBeCloseTo(v, 3))

  await layerAction(page, 'Show Liver').click()
  await layerAction(page, 'Show Kidneys').click()
  await layerAction(page, 'Show Stomach').click()
  await layerAction(page, 'Fit visible organs').click()
  await settled(page, 'heart')
  await expect
    .poll(() => drawnOrgans(page))
    .toEqual(expect.arrayContaining(['Liver', 'Kidney.l', 'Kidney.r', 'Stomach']))
  const combined = await drawnOrgans(page)
  expect(combined).not.toContain('Ureter.l')
  expect(combined).not.toContain('Urinary bladder')
  expect(combined).not.toContain('Pancreas')
  expect(await page.evaluate(() => window.__scholFocus!.getState().focus?.radius)).toBeGreaterThan(0.17)
  await layerAction(page, 'Hide Bones').click()
  await layerAction(page, 'Hide Muscle').click()
  await row(page, 'lungs')
    .getByRole('button', { name: /Edit Lungs opacity/ })
    .click()
  const slider = row(page, 'lungs').getByRole('slider', { name: 'Lungs opacity' })
  await slider.press('End')
  await slider.press('PageDown')
  const amount = await slider.getAttribute('aria-valuenow')
  expect(Number(amount)).toBeLessThan(100)
  expect(Number(amount)).toBeGreaterThan(0)
  await expect
    .poll(() =>
      page.evaluate(() => window.__scholScene!.getObjectByName('body-visceral-translucent')?.visible),
    )
    .toBe(true)
  await layerAction(page, 'Hide Lungs').click()
  await expect.poll(() => drawnOrgans(page)).not.toContain('Trachea')
  await layerAction(page, 'Show Lungs').click()
  await expect(slider).toHaveAttribute('aria-valuenow', amount!)
  await expect.poll(() => drawnOrgans(page)).toEqual(combined)
  await expect(page.getByRole('combobox', { name: 'Component', exact: true })).toContainText(/stomach/i)
  const listed = await page.getByRole('combobox', { name: 'Component', exact: true }).innerText()
  expect(listed).not.toMatch(/urinary bladder|ureter/i)
  await page.screenshot({ path: info.outputPath('layer-composition.png') })
  await toggle(page, 'Isolate').click()
  await expect.poll(() => drawnOrgans(page)).toEqual(heart)
  await toggle(page, 'Restore layers').click()
  await settled(page, 'heart')
  await expect.poll(() => drawnOrgans(page)).toEqual(combined)
  await expect(slider).toHaveAttribute('aria-valuenow', amount!)
  await layerAction(page, 'Focus Liver').click()
  await settled(page, 'liver')
  await expect.poll(() => drawnOrgans(page)).toEqual(combined)
  await layerAction(page, 'Hide Kidneys').click()
  await layerAction(page, 'Hide Stomach').click()
  const mix = 'heart,lungs:' + amount + ',liver'
  await expect.poll(() => new URL(page.url()).searchParams.get('organs')).toBe(mix)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await settled(page, 'liver')
  await expect(row(page, 'lungs')).toContainText(amount + '%')
  await expect.poll(() => drawnOrgans(page)).toEqual([...chest, 'Liver'].sort())
  await page.getByRole('button', { name: 'Fit view', exact: true }).click()
  await settled(page, 'liver')
  await expect
    .poll(() => page.evaluate(() => window.__scholFocus!.getState().focus?.name))
    .toBe('Visible organs')
  const download = async (action: RegExp) => {
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Export anatomy' })).toContainText('Visible organs')
    const [file] = await Promise.all([
      page.waitForEvent('download', { timeout: 90000 }),
      page.getByRole('button', { name: action }).click(),
    ])
    const dest = info.outputPath(file.suggestedFilename())
    await file.saveAs(dest)
    return dest
  }
  const cutout = await download(/Transparent cutout/)
  const sharp = (await import('sharp')).default
  const alpha = (await sharp(cutout).stats()).channels[3]
  expect(alpha.min).toBe(0)
  expect(alpha.max).toBe(255)
  const bytes = await (await import('node:fs/promises')).readFile(await download(/3D component/))
  expect(bytes.toString('ascii', 0, 4)).toBe('glTF')
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  const names = json.nodes.map((n: { name?: string }) => n.name).join(' ')
  expect(names).toMatch(/ventricle/i)
  expect(names).toMatch(/trachea/i)
  expect(names).toMatch(/liver/i)
  expect(names).not.toMatch(/kidney|stomach|ureter/i)
  const airway = json.nodes.find((n: { name?: string }) => /trachea/i.test(n.name ?? ''))
  const material = json.materials[json.meshes[airway.mesh].primitives[0].material]
  expect(material.alphaMode).toBe('BLEND')
  expect(material.pbrMetallicRoughness.baseColorFactor[3]).toBeCloseTo(Number(amount) / 100)
  expect(JSON.stringify(json)).toContain('CC BY-SA 4.0')
  await expect.poll(() => drawnOrgans(page)).toEqual([...chest, 'Liver'].sort())
  expect(errors).toEqual([])
})

test('holds pulse and breath together and exports the visible geometry even with a different organ focused', async ({
  page,
}, info) => {
  test.setTimeout(330000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/Shader Error|VALIDATE_STATUS false|WebGL: INVALID/i.test(m.text())) errors.push(m.text())
  })
  await page.goto(path + '?view=liver&organs=heart,lungs:55,liver', { waitUntil: 'domcontentloaded' })
  await settled(page, 'liver')
  await expect
    .poll(() => drawnOrgans(page))
    .toEqual(expect.arrayContaining(['Right ventricle', 'Trachea', 'Liver']))
  await layerAction(page, 'Fit visible organs').click()
  await settled(page, 'liver')
  await expect
    .poll(() => page.evaluate(() => window.__scholFocus!.getState().focus?.name))
    .toBe('Visible organs')
  const both = page.getByRole('button', { name: 'Play pulse and breathing', exact: true })
  await expect(both).toBeVisible()
  await toolbarFits(page)
  const geometry = async (name: string) => {
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const result = page.waitForEvent('download', { timeout: 90000 })
    await page.getByRole('button', { name: /3D component/ }).click()
    const file = await result
    const dest = info.outputPath(name + '.glb')
    await file.saveAs(dest)
    const bytes = await (await import('node:fs/promises')).readFile(dest)
    const json = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
    const extent = (part: RegExp, axis: number) => {
      const node = json.nodes.find((n: { name?: string }) => part.test(n.name ?? ''))
      expect(node, part.toString()).toBeDefined()
      const pos = json.accessors[json.meshes[node.mesh].primitives[0].attributes.POSITION]
      return pos.max[axis] - pos.min[axis]
    }
    return {
      heart: extent(/right.*ventricle/i, 0),
      lungs: extent(/inferior.*lobe.*right.*lung/i, 1),
      liver: extent(/^liver/i, 1),
    }
  }
  const before = await geometry('rest')
  const canvas = page.locator('.schol canvas').first()
  const atRest = await canvas.screenshot()
  await both.click()
  await page.waitForFunction(
    () => {
      const scene = window.__scholScene!
      const heart = scene.getObjectByName('body-cardiovascular')?.userData.partUniforms
      const lungs = scene.getObjectByName('body-visceral')?.userData.partUniforms
      const btn = document.querySelector<HTMLButtonElement>('[aria-label="Pause pulse and breathing"]')
      if (!heart || !lungs || !btn || heart.uOrganScale.value.x > 0.965 || lungs.uOrganScale.value.y < 1.035)
        return false
      btn.click()
      return true
    },
    null,
    { timeout: 90000 },
  )
  await expect(both).toBeVisible()
  const read = () =>
    page.evaluate(() =>
      ['cardiovascular', 'visceral'].map((layer) => {
        const u = window.__scholScene!.getObjectByName('body-' + layer)!.userData.partUniforms
        return { scale: u.uOrganScale.value.toArray(), pivot: u.uOrganCenter.value.toArray() }
      }),
    )
  const [pulse, breath] = await read()
  expect(pulse.pivot).not.toEqual(breath.pivot)
  expect(pulse.scale[0]).toBeLessThan(0.98)
  expect(breath.scale[1]).toBeGreaterThan(1.02)
  const held = await canvas.screenshot()
  expect(held.equals(atRest)).toBe(false)
  await page.screenshot({ path: info.outputPath('pulse-and-breath.png') })
  const after = await geometry('held')
  expect(after.heart / before.heart).toBeCloseTo(pulse.scale[0], 2)
  expect(after.lungs / before.lungs).toBeGreaterThan(1.02)
  expect(after.liver).toBeCloseTo(before.liver, 6)
  expect(await read()).toEqual([pulse, breath])
  await layerAction(page, 'Hide Heart').click()
  await expect(page.getByRole('button', { name: 'Play breathing', exact: true })).toBeVisible()
  await layerAction(page, 'Show Heart').click()
  await expect(both).toBeVisible()
  await layerAction(page, 'Hide Lungs').click()
  await expect(page.getByRole('button', { name: 'Play pulse', exact: true })).toBeVisible()
  await layerAction(page, 'Show Lungs').click()
  await expect(both).toBeVisible()
  expect(await read()).toEqual([pulse, breath])
  expect(errors).toEqual([])
})

test('the narrow layer sheet searches, collapses and restores a mix after being closed', async ({
  page,
}, info) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 320, height: 680 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto(path + '?view=liver&organs=liver,kidney:45', { waitUntil: 'domcontentloaded' })
  await settled(page, 'liver')
  const open = page.getByRole('button', { name: 'Layers', exact: true })
  await open.click()
  await expect(row(page, 'kidney')).toContainText('45%')
  await layerAction(page, 'Organs').click()
  await expect(row(page, 'kidney')).toHaveCount(0)
  const search = stack(page).getByRole('searchbox')
  await search.fill('creas')
  await layerAction(page, 'Show Pancreas').click()
  await expect.poll(() => drawnOrgans(page)).toContain('Pancreas')
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await expect(page.getByTestId('mobile-sheet')).toBeVisible()
  await layerAction(page, 'Organs').click()
  await layerAction(page, 'Hide Liver').click()
  await expect.poll(() => drawnOrgans(page)).not.toContain('Liver')
  await expect.poll(() => drawnOrgans(page)).toContain('Kidney.r')
  await layerAction(page, 'Show Liver').click()
  await layerAction(page, 'Fit visible organs').click()
  await settled(page, 'liver')
  const before = await drawnOrgans(page)
  await expect(stack(page)).toBeVisible()
  expect(await stack(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath('phone-layer-sheet.png') })
  await page.getByRole('button', { name: 'Close panel' }).click()
  await toggle(page, 'Isolate').click()
  await open.click()
  await expect(layerAction(page, 'Show Pancreas')).toBeVisible()
  await page.getByRole('button', { name: 'Close panel' }).click()
  await toggle(page, 'Restore layers').click()
  await expect.poll(() => drawnOrgans(page)).toEqual(before)
  await open.click()
  await expect(row(page, 'kidney')).toContainText('45%')
  await layerAction(page, 'Reset organ layers').click()
  await expect.poll(() => drawnOrgans(page)).toEqual(['Liver'])
  await expect(row(page, 'muscular')).toContainText('31%')
})

test('project embed hands off the exact composition without editing the project address', async ({
  page,
}) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 1100, height: 790 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/projects/schol/', { waitUntil: 'domcontentloaded' })
  const stage = page.locator('.schol-stage')
  await stage.scrollIntoViewIfNeeded()
  await stage.getByLabel('Explore anatomy').selectOption('lungs')
  await settled(page, 'lungs')
  await stage.getByRole('button', { name: 'Layers', exact: true }).click()
  await layerAction(page, 'Show Heart').click()
  await layerAction(page, 'Show Liver').click()
  await layerAction(page, 'Hide Muscle').click()
  await settled(page, 'lungs')
  await expect.poll(() => drawnOrgans(page), { timeout: 100000 }).toContain('Right ventricle')
  // A newly built layer contains all vessels until the organ mask reaches
  // the GPU. Capture the composition only after the mask is visible.
  await expect.poll(() => drawnOrgans(page), { timeout: 90000 }).not.toContain('Abdominal aorta')
  await expect.poll(() => drawnOrgans(page), { timeout: 90000 }).toContain('Liver')
  const drawn = await drawnOrgans(page)
  expect(drawn).toContain('Trachea')
  expect(drawn).toContain('Right ventricle')
  expect(drawn).not.toContain('Stomach')
  const link = page.getByRole('link', { name: 'Open full viewer' })
  await expect(link).toHaveAttribute('href', /organs=heart,lungs,liver/)
  const href = (await link.getAttribute('href'))!
  expect(new URL(page.url()).search).toBe('')
  await page.goto(href, { waitUntil: 'domcontentloaded' })
  await settled(page, 'lungs')
  await expect.poll(() => drawnOrgans(page), { timeout: 90000 }).toEqual(drawn)
  await expect(layerAction(page, 'Show Muscle')).toBeVisible()
  await expect(layerAction(page, 'Hide Bones')).toBeVisible()
})

test('adding an organ from Body keeps the existing bone and muscle settings', async ({ page }) => {
  test.setTimeout(300000)
  await page.setViewportSize({ width: 1320, height: 820 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(path + '?layers=skeletal,muscular&layerSkeletal=0.62&layerMuscular=0.24', {
    waitUntil: 'domcontentloaded',
  })
  const add = page.getByRole('combobox', { name: 'Add an organ' })
  await expect(add).toBeVisible({ timeout: 90000 })
  // The static layer panel precedes the WebGL scene and has no motion runtime.
  await expect(page.getByRole('slider', { name: 'Skeletal opacity' })).toHaveValue('0.62')
  await expect(page.getByRole('slider', { name: 'Muscular opacity' })).toHaveValue('0.24')
  await page.waitForFunction(() => !!window.__scholInspect)
  await expect.poll(() => layers(page)).toMatchObject({ skeletal: 0.62, muscular: 0.24, cardiovascular: 0 })
  await add.selectOption('heart')
  await settled(page, 'heart')
  await expect(row(page, 'skeletal')).toContainText('62%')
  await expect(row(page, 'muscular')).toContainText('24%')
  await expect.poll(() => drawnOrgans(page)).toContain('Right ventricle')
  await layerAction(page, 'Show Lungs').click()
  await settled(page, 'heart')
  await expect.poll(() => drawnOrgans(page)).toContain('Trachea')
  expect(await layers(page)).toMatchObject({ skeletal: 0.62, muscular: 0.24, cardiovascular: 1, visceral: 1 })
  await expect.poll(() => new URL(page.url()).searchParams.get('organs')).toBe('heart,lungs')
  await layerAction(page, 'Hide Bones').click()
  await layerAction(page, 'Show Bones').click()
  await expect(row(page, 'skeletal')).toContainText('62%')
})
