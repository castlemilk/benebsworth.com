import { expect, test } from '@playwright/test'
import { gotoSettled, waitForSettled } from './settled'

test('home section links lead to the work, and search gives back focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await gotoSettled(page, '/')
  await expect(page.locator('[aria-label="Primary"] canvas[data-lab-preview]')).toBeAttached({ timeout: 45000 })
  const contents = page.getByRole('navigation', { name: 'On this page' })
  const search = page.getByRole('button', { name: 'Search the site' })
  await search.click()
  await expect(page.getByRole('dialog', { name: 'Search', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(search).toBeFocused()
  for (const [name, id] of [
    ['Lab', 'from-the-lab-heading'],
    ['Writing', 'latest-writing-heading'],
    ['Projects', 'projects-heading'],
  ]) {
    await contents.getByRole('link', { name, exact: true }).click()
    await expect(page.locator('#' + id)).toBeInViewport()
  }
  const link = page.getByRole('region', { name: 'Selected projects' }).getByRole('link', { name: 'Schol' })
  await expect(link).toHaveAttribute('href', '/projects/schol/')
  await expect(link.locator('svg[data-project-print="schol"]')).toBeVisible()
})

test('a cold Lab link reveals previews and Back respects a subsequent scroll to the top', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // The fixed clock also exercises a browser without navigation timing entries.
  await page.clock.setFixedTime(new Date('2026-12-12T12:00:00Z'))
  await gotoSettled(page, '/#from-the-lab-heading')
  await expect(page.locator('#from-the-lab-heading')).toBeInViewport()
  await expect(page.locator('#lab-previews canvas[data-ready=true]')).toHaveCount(6)

  const home = page.getByRole('heading', { name: 'Ben Ebsworth', level: 1 })
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(home).toBeInViewport()
  await gotoSettled(page, '/projects/')
  await page.goBack()
  await waitForSettled(page)
  await expect(page).toHaveURL(/\/#from-the-lab-heading$/)
  await expect(page.locator('[aria-label="Primary"] canvas[data-lab-preview]')).toBeAttached()
  await expect(home).toBeInViewport()
})

test('Back from the project index restores the project links even after landing on Lab', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 890 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoSettled(page, '/#from-the-lab-heading')
  await expect(page.locator('#from-the-lab-heading')).toBeInViewport()
  await expect(page.locator('[aria-label="Primary"] canvas[data-lab-preview]')).toBeAttached()
  const link = page.getByRole('link', { name: /All 12 projects/ })
  await link.scrollIntoViewIfNeeded()
  await link.click()
  await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/#from-the-lab-heading$/)
  await expect(page.locator('#projects-heading')).toBeInViewport()
  await expect(link).toBeInViewport()
})

test('focus keeps project identity through navigation, keyboard, filtering and browser Back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await gotoSettled(page, '/projects/?ref=example')
  const index = page.getByRole('list', { name: 'Selected projects' })
  await expect(index.locator('[data-project-print]')).toHaveCount(12)
  await index.getByRole('button', { name: 'Focus on Schol' }).click()
  await expect(page).toHaveURL(/ref=example&focus=schol/)
  const focus = page.getByRole('button', { name: 'Focus', exact: true })
  await expect(focus).toBeFocused()
  await expect(focus).toHaveAttribute('aria-pressed', 'true')
  const rail = page.getByRole('group', { name: 'Choose a project' })
  const selected = rail.locator('button[aria-pressed=true]')
  await expect(selected).toHaveText('05')
  await selected.focus()
  await page.keyboard.press('Home')
  await expect(selected).toHaveText('01')
  await page.keyboard.press('ArrowLeft')
  await expect(selected).toHaveText('12')
  await expect(selected).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(selected).toHaveText('01')
  await page.keyboard.press('End')
  await expect(selected).toHaveText('12')
  await rail.getByRole('button', { name: 'Next project' }).click()
  await expect(page.locator('main h2')).toHaveText('Micropod')
  await page.getByLabel('Filter projects by technology').selectOption('Kubernetes')
  await expect(selected).toHaveText('02')
  await expect(rail.getByRole('button', { name: /^Show / })).toHaveCount(2)
  await rail.getByRole('button', { name: 'Previous project' }).click()
  await expect(selected).toHaveText('03')
  await page.reload()
  await waitForSettled(page)
  // The static HTML includes the whole collection before applying URL filters.
  await expect(page.locator('main h2')).toHaveText(['Cuttlefish'])
  await expect(selected).toHaveText('03')
  const url = page.url()
  await page.getByRole('link', { name: 'Cuttlefish', exact: true }).click()
  await expect(page.locator('main h1')).toHaveText('Cuttlefish')
  await page.goBack()
  await expect(page).toHaveURL(url)
  await expect(selected).toHaveText('03')
  await page.getByRole('button', { name: 'Index', exact: true }).click()
  await expect(index.getByRole('heading')).toHaveText(['Paprika', 'Cuttlefish'])
  await expect(page).toHaveURL(/\?ref=example&technology=Kubernetes$/)
  // Switching layouts should keep the reader's place in the collection.
  await focus.click()
  await expect(selected).toHaveText('03')
  await page.setViewportSize({ width: 375, height: 812 })
  const print = page.locator('svg[data-project-print="cuttlefish"]')
  const box = (await print.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page).toHaveURL(/\/projects\/cuttlefish\/$/)
})

test('each project number fits alongside its illustration, including in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await gotoSettled(page, '/projects/')
  const list = page.getByRole('list', { name: 'Selected projects' })
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 375, 390, 560, 561, 768, 801, 1024, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    const failures = await list.evaluate((el) =>
      [...el.children]
        .filter((item) => {
          const tile = item.getBoundingClientRect()
          const svg = item.querySelector('svg[data-project-print]')!.getBoundingClientRect()
          const number = item.querySelector('button')!.getBoundingClientRect()
          const title = item.querySelector('h2')!.getBoundingClientRect()
          return (
            tile.right > innerWidth ||
            svg.width < 85 ||
            svg.bottom > title.top + 1 ||
            number.height < 44 ||
            number.width < 44 ||
            title.right > tile.right + 1 ||
            tile.left < 0
          )
        })
        .map((item) => item.querySelector('h2')!.textContent),
    )
    expect(failures, 'Project tiles at ' + width + 'px').toEqual([])
  }
  await page.getByRole('button', { name: 'Focus on Micropod' }).click()
  const rail = page.getByRole('group', { name: 'Choose a project' })
  await expect(rail).toBeVisible()
  for (const width of [1440, 1280, 861, 768, 700, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 844 })
    const rows = await rail
      .locator('button[aria-pressed]')
      .evaluateAll((items) => new Set(items.map((el) => el.getBoundingClientRect().top)).size)
    expect(rows, width + 'px').toBe(width >= 700 ? 1 : width >= 384 ? 2 : 3)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await expect(page.locator('[data-project-print]')).toHaveCSS('animation-name', 'none')
})

test('the compact header keeps navigation reachable on a short phone and at the desktop breakpoint', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 460 })
  await gotoSettled(page, '/projects/')
  const header = page.locator('[data-site-nav]')
  const open = header.getByRole('button', { name: 'Open menu' })
  const primary = header.getByRole('navigation', { name: 'Primary' })
  await open.press('Enter')
  await expect(primary.getByRole('link', { name: 'About' })).toBeInViewport({ ratio: 1 })
  await expect(primary.getByRole('link', { name: 'Projects' })).toHaveAttribute('aria-current', 'page')
  const tooSmall = await header.locator('a, button').evaluateAll((items) =>
    items.filter((el) => {
      const { width, height } = el.getBoundingClientRect()
      return width > 0 && (height < 44 || width < 44)
    }).map((el) => el.textContent || el.getAttribute('aria-label')),
  )
  expect(tooSmall).toEqual([])
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await expect(primary).toBeHidden()
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.evaluate(() => document.fonts.ready)
  await expect(open).toBeHidden()
  await expect(primary).toBeVisible()
  await expect(header.getByRole('switch')).toBeInViewport({ ratio: 1 })
  expect(await header.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('archive disclosure keeps the active topic and the query visible on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await gotoSettled(page, '/blog/?ref=example')
  const search = page.getByRole('searchbox', { name: 'Search posts' })
  const more = page.getByRole('button', { name: 'More topics' })
  const topics = page.getByRole('group', { name: 'Filter by topic' })
  const kubernetes = topics.getByRole('button', { name: /^Kubernetes/ })
  await search.fill('cluster')
  await expect(kubernetes).toBeHidden()
  await more.click()
  await kubernetes.focus()
  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await expect(kubernetes).toBeHidden()
  await more.press('Enter')
  await kubernetes.click()
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await expect(kubernetes).toHaveAttribute('aria-pressed', 'true')
  await expect(search).toHaveValue('cluster')
  await page.reload()
  await waitForSettled(page)
  await expect(kubernetes).toBeVisible()
  await expect(kubernetes).toHaveAttribute('aria-pressed', 'true')
  await kubernetes.press('Enter')
  await expect(topics.getByRole('button', { name: /All topics/ })).toBeFocused()
  await expect(kubernetes).toBeHidden()
  await expect(search).toHaveValue('cluster')
})

test('mobile gallery shows its first drawings and reveals library destinations on demand', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await gotoSettled(page, '/vectors/')
  const atlas = page.locator('#atlas')
  const art = atlas.getByRole('button', { name: 'Edit Double helix' })
  await expect(art).toBeInViewport({ ratio: 1 })
  const more = atlas.getByRole('button', { name: 'Collections', exact: true })
  const nav = atlas.getByRole('navigation', { name: 'Library collections' })
  await expect(nav).toBeHidden()
  await more.click()
  await expect(nav.getByRole('link')).toHaveCount(5)
  await expect(nav.getByRole('link', { name: /Schol/ })).toHaveAttribute('href', '/schol/')
  await more.click()
  await expect(nav).toBeHidden()
  await atlas.getByRole('button', { name: 'Generate variation' }).click()
  await expect(atlas.getByText(/Sheet 002/)).toBeAttached()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
