import { expect, test } from '@playwright/test'
import { gotoSettled, waitForSettled } from './settled'

for (const width of [390, 1440]) {
  test(`archive topic and query survive article navigation at ${width}px`, async ({ page, browserName }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))

    await gotoSettled(page, '/blog/?ref=archive-test#archive-index')
    const search = page.getByRole('searchbox', { name: 'Search posts' })
    const topics = page.getByRole('group', { name: 'Filter by topic' })
    const software = topics.getByRole('button', { name: /^Software\b/ })
    await software.focus()
    await software.press('Enter')
    await expect(software).toHaveAttribute('aria-pressed', 'true')
    await search.fill('backpressure')

    const resultStatus = page.locator('main [role=status]').filter({ hasText: /backpressure.*Software/ })
    const firstResult = resultStatus.locator('xpath=ancestor::section[1]').locator('a[href^="/blog/"]').first()
    await expect(firstResult).toBeVisible()
    const href = '/blog/backpressure-is-the-system-saying-no/'
    await expect(firstResult).toHaveAttribute('href', href)
    const articleHeading = page.getByRole('heading', { name: 'Backpressure is the system saying no', level: 1 })
    const saved = page.url()
    const params = new URL(saved)
    await firstResult.focus()
    await firstResult.press('Enter')
    await expect(page).toHaveURL(url => url.pathname === href)
    await expect(articleHeading).toBeVisible()
    for (let step = 0; step < 2; step += 1) {
      await page.goBack()
      await expect(page).toHaveURL(saved)
      await expect(search).toHaveValue('backpressure')
      await expect(software).toHaveAttribute('aria-pressed', 'true')
      await expect(firstResult).toHaveAttribute('href', href)
      await page.goForward()
      await expect(page).toHaveURL(url => url.pathname === href)
      await expect(articleHeading).toBeVisible()
    }
    expect(params.searchParams.get('archiveQuery')).toBe('backpressure')
    expect(params.searchParams.get('topic')).toBe('software')
    expect(params.searchParams.get('ref')).toBe('archive-test')
    expect(params.hash).toBe('#archive-index')

    await page.goBack()
    await expect(page).toHaveURL(saved)
    await expect(search).toHaveValue('backpressure')
    // A forced document reload aborts WebKit's in-flight link prefetches.
    if (browserName === 'webkit') await page.waitForLoadState('networkidle')
    await page.reload()
    await waitForSettled(page)
    await expect(search).toHaveValue('backpressure')
    await expect(software).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(search).toBeFocused()
    await expect(software).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(url => !url.searchParams.has('archiveQuery'))
    expect(errors).toEqual([])
  })
}

test('an archive link with an unknown topic still applies its search', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/blog/?topic=not-an-archive-topic&archiveQuery=backpressure')
  await expect(page.getByRole('searchbox', { name: 'Search posts', exact: true })).toHaveValue('backpressure')
  const topics = page.getByRole('group', { name: 'Filter by topic' })
  await expect(topics.getByRole('button', { name: /^All topics\b/ })).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})

test('the site-wide SearchAction still opens its separate search dialog', async ({ page }) => {
  await gotoSettled(page, '/blog/?q=backpressure')
  const dialog = page.getByRole('dialog', { name: 'Search' })
  const globalSearch = dialog.getByLabel('Search posts and assets')
  await expect(globalSearch).toHaveValue('backpressure')
  await dialog.getByRole('button', { name: 'Close search' }).click()
  await expect(page.getByRole('searchbox', { name: 'Search posts', exact: true })).toHaveValue('')
})
