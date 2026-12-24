import type { Page } from '@playwright/test'

/**
 * Navigate, then wait for React to finish swapping streamed content into place.
 *
 * A streamed page briefly holds a second, hidden copy of late content in a
 * `<div hidden id="S:n">` container. On a slow runner a locator can resolve while
 * both copies exist and fail strict mode, even though readers only ever see one.
 */
export async function gotoSettled(page: Page, url: string) {
  await page.goto(url)
  await waitForSettled(page)
}

/**
 * Wait until streamed content is in place and, on pages with the site header,
 * until the header has hydrated. Its effect publishes `--site-nav-height`.
 *
 * The page's Suspense boundaries hydrate at normal priority after the shell
 * (docs/postmortem/0009 removed the root re-render that used to force them),
 * so on a slow runner the header's buttons can be painted but not yet live for
 * a second or so after `load`. A click in that window is lost, which a reader
 * would simply repeat; a test must wait instead.
 */
export async function waitForSettled(page: Page) {
  await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'))
  await page.waitForFunction(() => !document.querySelector('[data-site-nav]') || document.documentElement.style.getPropertyValue('--site-nav-height') !== '')
}

/**
 * The vector library's gallery loads its own code when a reader comes to it. Go there the way they
 * would and wait for it, then optionally hang all the drawings.
 */
export async function openGallery(page: Page, { all = false } = {}) {
  // The still copy is swapped out as soon as it is in view, so scroll without waiting for it to settle.
  await page.locator('[data-gallery]').first().evaluate((el) => el.scrollIntoView())
  await page.locator('[data-gallery="live"]').waitFor({ timeout: 30_000 })
  if (all) await page.getByRole('button', { name: /^Show all [\d,]+$/ }).click()
  return page.getByRole('search', { name: 'Search and filter vectors' })
}
