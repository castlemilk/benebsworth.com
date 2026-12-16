import { test, expect } from '@playwright/test'

// Browser acceptance for the look-and-feel slices (#129 Uses/Now, #130 project
// detail, #131 vector gallery, #132 home continuity). Runs against the exported
// site, so it exercises the real routes, keyboard order and native dialog.

test('home has one main the skip link can reach, and both entry sections share a hierarchy', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('main')).toHaveCount(1)
  await expect(page.locator('main#main-content')).toHaveCount(1)
  await expect(page.getByLabel('Primary')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('.skip-link')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#main-content$/)
  await expect(page.getByRole('heading', { name: 'Latest writing' })).toHaveClass(/latest-writing__title/)
  await expect(page.getByRole('heading', { name: 'From the lab' })).toHaveClass(/latest-writing__title/)
  await expect(page.getByRole('link', { name: /All \d+ effects/ })).toHaveAttribute('href', /\/lab\/?$/)
  // Captions follow the paper theme unless the scene paints its own night sky.
  const gallery = page.locator('#lab-previews')
  await expect(gallery.getByRole('heading')).toHaveCount(6)
  expect(await gallery.locator('a').evaluateAll(cards => cards.every(card => {
    const caption = getComputedStyle(card.querySelector('h3')!)
    const ink = card.hasAttribute('data-night-sky') ? 'rgb(255, 255, 255)' : getComputedStyle(document.body).color
    return caption.color === ink && caption.webkitTextStrokeColor !== ink
      && parseFloat(caption.webkitTextStrokeWidth) > 0
  }))).toBe(true)
})

test('project filter survives a detail visit and browser Back, then resets', async ({ page }) => {
  await page.goto('/projects/')
  const filter = page.getByRole('combobox', { name: 'Filter projects by technology' })
  const list = page.getByRole('list', { name: 'Selected projects' })
  const titles = list.getByRole('heading', { level: 2 })
  const count = page.getByRole('main').getByRole('status')
  await expect(titles.first()).toHaveText('Micropod')
  const allTitles = await titles.allTextContents()

  await filter.selectOption({ label: 'Kubernetes' })
  await expect(titles).toHaveText(['Paprika', 'Cuttlefish'])
  await expect(count).toHaveText(`2 of ${allTitles.length} projects`)
  await expect(page).toHaveURL(/\/projects\/?\?.*Kubernetes/i)
  const filteredUrl = page.url()
  await list.getByRole('link', { name: 'Paprika', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paprika')
  await page.goBack()
  await expect(page).toHaveURL(filteredUrl)
  await expect(filter).toHaveValue('Kubernetes')
  await expect(titles).toHaveText(['Paprika', 'Cuttlefish'])

  await filter.selectOption({ label: 'All technologies' })
  await expect(page).toHaveURL(/\/projects\/?$/)
  await expect(titles).toHaveText(allTitles)
  await expect(count).toHaveText(`${allTitles.length} projects`)
})

test('project breadcrumbs line up with the header when a scrollbar takes space', async ({ page }) => {
  for (const path of ['/projects/', '/projects/nutry/']) {
    await page.goto(path)
    // Reproduce an 11px scrollbar gutter even on machines with overlay scrollbars.
    await page.addStyleTag({ content: 'body { margin-inline-end: 11px; }' })
    const header = page.locator('[data-site-nav]')
    const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' })
    await expect(breadcrumb).toBeVisible()
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 780 })
      await expect.poll(async () => {
        const nav = await header.boundingBox()
        const crumb = await breadcrumb.boundingBox()
        if (!nav || !crumb || nav.width >= width) return Infinity
        return Math.max(Math.abs(nav.x - crumb.x), Math.abs(nav.width - crumb.width))
      }, { message: `${path} at ${width}px` }).toBeLessThan(1)
    }
  }
})

test('project comparisons keep one chart visible for keyboard and pointer input', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [slug, width] of [['shorted', 320], ['cuttlefish', 1280], ['brandbrain', 390]] as const) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/projects/' + slug + '/')
    const explorer = page.locator('[data-project-explorer]')
    const choices = explorer.getByRole('radio')
    await expect(choices).toHaveCount(3)
    await choices.first().focus()
    for (let index = 0; index < 3; index++) {
      if (index) await page.keyboard.press('ArrowRight')
      const selected = choices.nth(index)
      await expect(selected).toBeChecked()
      await expect(explorer.locator('div[id]:visible')).toHaveCount(1)
      await expect(explorer.locator('div[id]:visible')).toHaveAttribute('id', (await selected.getAttribute('aria-controls'))!)
      expect(await explorer.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    }
    await explorer.locator('label').first().click()
    await expect(choices.first()).toBeChecked()
  }
})

test('Micropod gives all engines the same time scale within each operation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/projects/micropod/#engine-comparison')
  const comparison = page.getByRole('region', { name: 'Micropod vs Docker Desktop vs OrbStack' })
  await expect(comparison).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1280, 761, 760, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    for (const name of ['Docker-in-Docker', 'CI job', '1 node', '3 nodes']) {
      const button = comparison.getByRole('button', { name, exact: true })
      await button.click()
      await expect(button).toHaveAttribute('aria-pressed', 'true')
      const rows = await comparison.locator('tbody tr').evaluateAll(rows => rows.map(row =>
        [...row.querySelectorAll('td:not([data-against])')].map(cell => {
          const track = cell.querySelector('[aria-hidden]')!
          return {
            seconds: parseFloat(cell.textContent!),
            width: track.getBoundingClientRect().width,
            bar: track.firstElementChild!.getBoundingClientRect().width,
          }
        })
      ))
      expect(rows.length).toBeGreaterThan(0)
      for (const row of rows) {
        expect(row).toHaveLength(3)
        const longest = Math.max(...row.map(cell => cell.seconds))
        expect(row[0].width).toBeGreaterThan(0)
        for (const cell of row) {
          const expected = row[0].width * cell.seconds / longest
          expect(Math.abs(cell.bar - expected), name + ' at ' + width + 'px').toBeLessThan(1)
        }
      }
    }
  }
})

test('project details pair each title with its emblem and return to the index', async ({ page }) => {
  await page.goto('/projects/nutry/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nutry')
  const header = page.locator('main header')
  await expect(header.getByRole('list', { name: 'Built with' })).toBeVisible()
  await expect(header.locator('img[alt="Nutry emblem"]')).toBeVisible()
  const order = await header.evaluate((el) => {
    const copy = el.querySelector('p')
    const plate = el.querySelector('img')
    return Boolean(copy && plate && copy.compareDocumentPosition(plate) & Node.DOCUMENT_POSITION_FOLLOWING)
  })
  expect(order).toBe(true)
  await expect(page.locator('[data-slot="badge"]')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText('Writeup')
  // Narrow views put the mark beside the title so the full measure is available for the copy.
  for (const slug of ['this-site', 'storagesentry', 'nutry']) {
    await page.goto(`/projects/${slug}/`)
    await page.evaluate(() => document.fonts.ready)
    const naturalWidth = await header.locator('img').evaluate(async img => {
      if (!(img instanceof HTMLImageElement)) return 0
      await img.decode()
      return img.naturalWidth
    })
    expect(naturalWidth, `${slug} emblem`).toBeGreaterThan(0)
    for (const width of [1280, 601, 600, 390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      const context = `/projects/${slug}/ at ${width}px`
      const { frame, copy, title, description, emblem, overflow } = await header.evaluate(el => ({
        frame: el.getBoundingClientRect().toJSON(),
        copy: el.querySelector('div')!.getBoundingClientRect().toJSON(),
        title: el.querySelector('h1')!.getBoundingClientRect().toJSON(),
        description: el.querySelector('p')!.getBoundingClientRect().toJSON(),
        emblem: el.querySelector('img')!.getBoundingClientRect().toJSON(),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }))
      expect(overflow, context).toBe(false)
      for (const item of [title, description, emblem]) {
        expect(item.width, context).toBeGreaterThan(0)
        expect(item.left, context).toBeGreaterThanOrEqual(frame.left - 1)
        expect(item.right, context).toBeLessThanOrEqual(frame.right + 1)
      }
      if (width > 600) {
        expect(emblem.left, context).toBeGreaterThan(copy.right)
        expect(emblem.top, context).toBeLessThan(copy.bottom)
        expect(emblem.bottom, context).toBeGreaterThan(copy.top)
      } else {
        expect(emblem.left, context).toBeGreaterThan(title.right)
        expect(emblem.top, context).toBeLessThan(title.bottom)
        expect(emblem.bottom, context).toBeGreaterThan(title.top)
        expect(description.top, context).toBeGreaterThanOrEqual(Math.max(emblem.bottom, title.bottom))
        expect(description.width, context).toBeGreaterThan(frame.width * .93)
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  const more = page.getByRole('navigation', { name: 'More projects' })
  await expect(more.getByRole('link', { name: /Next project: This Site/ })).toBeVisible()
  await more.getByRole('link', { name: /All projects/ }).click()
  await expect(page).toHaveURL(/\/projects\/?$/)
})

test('Uses and Now keep their authored entries under readable headings', async ({ page }) => {
  await page.goto('/uses/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What I use')
  await expect(page.locator('main section h2')).toHaveCount(5)
  await expect(page.locator('main dl dt')).toHaveCount(20)
  await page.getByRole('navigation', { name: 'Uses sections' }).getByRole('link', { name: 'Machine' }).click()
  await expect(page).toHaveURL(/#machine$/)
  await page.goto('/now/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What I’m doing now')
  // The authored date and labels are pinned by the unit test; here, check the structure survives the export.
  await expect(page.locator('main header time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/)
  const sections = page.locator('main section')
  await expect(sections.first()).toBeVisible()
  expect(await page.locator('main section h2').count()).toBe(await sections.count())
})

test('vector gallery filters, recovers from no results and inspects in a native dialog', async ({ page }) => {
  await page.goto('/vectors/originals/')
  const count = page.locator('[data-vector-count]')
  await expect(count).toContainText('Showing 25 of 25 vectors')
  await page.getByRole('group', { name: 'Filter by category' }).getByRole('button', { name: /RF & Electronics/ }).click()
  await expect(count).toContainText('Showing 5 of 25 vectors in RF & Electronics')
  const search = page.getByRole('textbox', { name: 'Search vectors' })
  await search.fill('quasar')
  await expect(page.locator('[data-vector-empty]')).toContainText('Nothing in RF & Electronics matching “quasar”')
  await page.getByRole('button', { name: 'Clear search and filters' }).click()
  await expect(search).toBeFocused()
  await expect(count).toContainText('Showing 25 of 25 vectors')

  const stage = page.getByRole('button', { name: 'Inspect Sine Wave' })
  await stage.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Sine Wave' })
  await expect(dialog).toBeVisible()
  expect(await page.evaluate(() => document.activeElement?.closest('dialog') !== null)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(stage).toBeFocused()
  // Native close restores focus before its queued close event triggers React cleanup.
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe('')
})
