import { expect, test, type Locator } from '@playwright/test'

async function expectReadablePreviewChrome(reader: Locator) {
  const contrasts = await reader.evaluate(element => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const pixel = canvas.getContext('2d')!
    const luminance = (color: string) => {
      pixel.clearRect(0, 0, 1, 1)
      pixel.fillStyle = color
      pixel.fillRect(0, 0, 1, 1)
      const [red, green, blue] = [...pixel.getImageData(0, 0, 1, 1).data].map(value => {
        const channel = value / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }
    return ['.kg-preview-header [data-slot="dialog-title"]', '.kg-preview-header p', '.kg-preview-footer a'].map(selector => {
      const text = element.querySelector(selector)!
      const foreground = luminance(getComputedStyle(text).color)
      const background = luminance(getComputedStyle(text.closest('header, footer')!).backgroundColor)
      return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
    })
  })
  expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(4.5)
}

test('finds a research note by its body and reads it without leaving the graph', async ({ page }) => {
  await page.goto('/knowledge/')
  const search = page.getByPlaceholder('Title, topic or phrase')
  await search.fill('sandwich normalisation')
  const results = page.getByRole('list', { name: 'Search results' })
  await results.getByRole('button', { name: /Kolibri: Study Packet/ }).click()
  const trigger = page.getByRole('button', { name: 'Read preview' })
  await expect(trigger).toBeVisible()
  await trigger.click()

  const reader = page.getByRole('dialog', { name: 'Kolibri: Study Packet' })
  await expect(reader.getByRole('heading', { name: 'Sparse capacity and routing' })).toBeVisible()
  await expectReadablePreviewChrome(reader)
  await expect(reader.getByText(/sandwich normalisation/)).toBeVisible()
  await expect(reader.getByRole('link', { name: 'Open full page' })).toHaveAttribute('href', '/study/research/kolibri/')
  await expect.poll(() => reader.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await expect(page).toHaveURL(/\/knowledge\/#node=/)

  await page.keyboard.press('Escape')
  await expect(reader).toBeHidden()
  await expect(trigger).toBeFocused()

  await page.getByRole('switch', { name: /^study / }).click()
  await search.fill('sandwich normalisation')
  await expect(results.getByRole('button', { name: /Kolibri/ })).toHaveCount(0)
  await search.press('Escape')
  await expect(search).toHaveValue('')
})

test('keeps the preview readable and recoverable on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.route('**/knowledge-data/preview-*.json', route => route.fulfill({ status: 503 }))
  await page.goto('/knowledge/')
  const search = page.getByPlaceholder('Title, topic or phrase')
  await search.fill('Aliasing and Nyquist')
  await page.getByRole('list', { name: 'Search results' }).getByRole('button', { name: /Aliasing/ }).first().click()
  await page.getByRole('button', { name: 'Read preview' }).click()
  const reader = page.getByRole('dialog')
  await expect(reader.getByText('The preview couldn’t load.')).toBeVisible()
  await expectReadablePreviewChrome(reader)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const bounds = await reader.boundingBox()
  expect(bounds?.width).toBeLessThanOrEqual(390)
  expect(bounds?.height).toBeLessThanOrEqual(740)
  await page.unroute('**/knowledge-data/preview-*.json')
  await reader.getByRole('button', { name: 'Retry preview' }).click()
  await expect(reader.getByText('The preview couldn’t load.')).toBeHidden()
  await expect(reader.getByText('Loading preview…')).toBeHidden()
  await expect(reader.getByRole('link', { name: 'Open full page' })).toBeInViewport()
  await reader.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(reader).toBeHidden()
})

test('uses keyboard search and fetches the article only when its preview opens', async ({ page }) => {
  const previewRequests: string[] = []
  page.on('request', request => {
    if (request.url().includes('/knowledge-data/preview-')) previewRequests.push(request.url())
  })
  await page.goto('/knowledge/')
  const search = page.getByPlaceholder('Title, topic or phrase')
  await search.fill('A wave packet has two speeds')
  await expect(page.getByRole('list', { name: 'Search results' }).getByRole('button').first())
    .toHaveText(/A wave packet has two speeds/)
  await search.press('Enter')
  const trigger = page.getByRole('button', { name: 'Read preview' })
  await expect(trigger).toBeVisible()
  expect(previewRequests).toHaveLength(0)
  await trigger.click()
  const reader = page.getByRole('dialog', { name: 'A wave packet has two speeds' })
  await expect(reader.getByText(/A wave crest can enter the back of a pulse/)).toBeVisible()
  expect(previewRequests).toHaveLength(1)
  await reader.getByRole('link', { name: 'Open full page' }).click()
  await expect(page).toHaveURL(/\/blog\/a-wave-packet-has-two-speeds\/$/)
})

test('restores a graph trail and opens a saved selection', async ({ page }) => {
  await page.goto('/knowledge/#node=lab%3Agroup-velocity')
  const details = page.getByRole('complementary', { name: 'Node details' })
  await expect(details.locator('.kg-sel-title')).toHaveText('Group velocity')
  const connections = details.getByRole('listbox', { name: 'Connections' })
  await connections.getByRole('option', { name: /A wave packet has two speeds/ }).click()
  await expect(details.locator('.kg-sel-title')).toHaveText('A wave packet has two speeds')
  await details.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(details.locator('.kg-sel-title')).toHaveText('Group velocity')
  await page.goForward()
  await expect(details.locator('.kg-sel-title')).toHaveText('A wave packet has two speeds')
  await page.reload()
  await expect(details.locator('.kg-sel-title')).toHaveText('A wave packet has two speeds')
})
