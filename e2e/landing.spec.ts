import { test, expect } from '@playwright/test'
import { LAB_DEMO_EFFECTS } from '../lib/lab/registry'

test('home keeps the switch above the introduction and the word grid inside its column', async ({ page }) => {
  await page.goto('/')
  const grid = page.getByRole('navigation', { name: 'Primary', exact: true })
  await expect(grid).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1280, 801, 800, 560, 559, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    // A clamped desktop SVG can fit a phone before the resize handler repacks it.
    await expect.poll(() => grid.evaluate(svg => {
      const dots = [...svg.querySelectorAll(':scope > circle')]
      return dots.filter(dot => dot.getAttribute('cy') === dots[0]?.getAttribute('cy')).length
    }), { message: `word grid columns at ${width}px` }).toBe(width < 560 ? 4 : 5)
    const bounds = await grid.evaluate(svg => {
      const intro = svg.closest('section')!
      return {
        frame: intro.getBoundingClientRect().toJSON(),
        toggle: intro.querySelector('[role="switch"]')!.getBoundingClientRect().toJSON(),
        header: intro.querySelector('header')!.getBoundingClientRect().toJSON(),
        figure: svg.parentElement!.parentElement!.getBoundingClientRect().toJSON(),
        words: svg.getBoundingClientRect().toJSON(),
      }
    })
    const { frame, toggle, header, figure, words } = bounds
    const at = `home at ${width}px`
    expect(words.width, at).toBeGreaterThan(0)
    expect(words.height, at).toBeGreaterThan(0)
    expect(frame.right - toggle.right, at).toBeCloseTo(width >= 640 ? 32 : 16, 0)
    expect(toggle.bottom, at).toBeLessThanOrEqual(header.top)
    expect(words.left, at).toBeGreaterThanOrEqual(figure.left - 1)
    expect(words.right, at).toBeLessThanOrEqual(figure.right + 1)
    expect(figure.right, at).toBeLessThanOrEqual(frame.right)
    if (width > 800) {
      expect(header.right, at).toBeLessThan(figure.left)
      expect(header.top, at).toBeLessThan(figure.bottom)
      expect(header.bottom, at).toBeGreaterThan(figure.top)
    } else {
      expect(figure.top, at).toBeGreaterThanOrEqual(header.bottom)
    }
  }
})

test('a visible blog glyph opens the archive', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const grid = page.getByRole('navigation', { name: 'Primary', exact: true })
  await expect(grid).toBeVisible()
  await expect(grid.locator('.snake-head')).toHaveCount(0)
  // An L-shaped link's centre can fall in an empty cell. Click a real letter.
  await grid.getByRole('link', { name: 'blog', exact: true }).locator('text').first().click()
  await expect(page).toHaveURL(/\/blog\/?$/)
  await expect(page.getByRole('searchbox', { name: 'Search posts', exact: true })).toBeVisible()
})

test('reduced motion keeps all three word links readable without a drawing animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const grid = page.getByRole('navigation', { name: 'Primary', exact: true })
  await expect(grid).toBeVisible()
  await expect(grid.locator('.snake-head')).toHaveCount(0)
  const intro = page.locator('main > section').filter({ has: grid })
  const destinations = [['blog', '/blog/'], ['projects', '/projects/'], ['about', '/about/']]
  for (const [name, href] of destinations) {
    await expect(intro.locator(`a[href="${href}"]`)).toHaveCount(1)
    const word = grid.getByRole('link', { name, exact: true })
    await expect(word).toHaveAttribute('href', href)
    await expect(word.locator('text')).toHaveText([...name.toUpperCase()])
    await expect(word.locator('.snake-body')).toHaveCSS('animation-name', 'none')
    for (const glyph of await word.locator('text').all()) {
      await expect(glyph).toBeVisible()
      await expect(glyph).toHaveCSS('animation-name', 'none')
    }
  }
  await intro.getByRole('button', { name: 'Shuffle grid' }).click()
  for (const [, href] of destinations) {
    await expect(intro.locator(`a[href="${href}"]`)).toHaveCount(1)
  }
})

test('the animation fills its tile when the word grid is scaled', async ({ page }) => {
  await page.setViewportSize({ width: 801, height: 850 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const grid = page.getByRole('navigation', { name: 'Primary', exact: true })
  await expect(grid).toBeVisible()
  await expect(grid.locator('.snake-head')).toHaveCount(0)
  const preview = grid.getByRole('link', { name: /^Open lab:/ })
  await expect(preview).toHaveCount(1)
  await page.getByRole('button', { name: 'Shuffle grid' }).click()
  await expect(preview).toHaveCount(1)
  const canvas = preview.locator('canvas')
  await expect(canvas).toBeVisible()
  // No floating words over the live tile, including when its neighbour is active.
  const tiles = grid.locator('a').filter({ has: page.locator('g > rect') })
  await expect(tiles).toHaveCount(3)
  for (const tile of await tiles.all()) {
    await tile.hover()
    await expect(grid.locator(':scope > text')).toHaveCount(0)
    await tile.focus()
    await expect(grid.locator(':scope > text')).toHaveCount(0)
  }
  await expect(grid).not.toContainText('↳ NEW')
  await expect(preview.locator('text')).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-ready', 'true')
  for (const width of [801, 1024, 1280, 390, 320]) {
    await page.setViewportSize({ width, height: 850 })
    await expect.poll(() => canvas.evaluate(element => {
      const tile = element.closest('foreignObject')!.getBoundingClientRect()
      const drawing = element.getBoundingClientRect()
      return Math.max(...(['left', 'right', 'top', 'bottom'] as const)
        .map(edge => Math.abs(tile[edge] - drawing[edge])))
    }), { message: `preview at ${width}px` }).toBeLessThan(1)
  }
})

test('latest writing keeps the lead and both summaries readable at each breakpoint', async ({ page }) => {
  await page.goto('/#latest-writing-heading')
  const section = page.getByRole('region', { name: 'Latest writing' })
  const entries = section.getByRole('article').filter({ has: page.getByRole('link') })
  await expect(entries).toHaveCount(3)
  await page.evaluate(() => document.fonts.ready)

  for (const width of [1280, 940, 939, 640, 639, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const [lead, second, third] = await entries.evaluateAll(cards => cards.map(card => {
      const { top, right, bottom, left } = card.getBoundingClientRect()
      const title = card.querySelector('h3')!
      const summary = card.querySelector('p')!
      return {
        top, right, bottom, left,
        fits: card.scrollWidth <= card.clientWidth + 1
          && title.getBoundingClientRect().bottom <= summary.getBoundingClientRect().top
          && summary.getBoundingClientRect().bottom <= bottom + 1,
      }
    }))
    const at = `Latest writing at ${width}px`
    expect([lead, second, third].every(entry => entry.fits), at).toBe(true)
    expect(second.bottom, at).toBeLessThanOrEqual(third.top + 1)
    if (width >= 940) {
      expect(lead.right, at).toBeLessThan(second.left)
      expect(lead.bottom, at).toBeCloseTo(third.bottom, 0)
    } else {
      expect(lead.bottom, at).toBeLessThanOrEqual(second.top + 1)
    }
  }
})

test('only the hovered or keyboard-focused lab card lifts and animates', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // Keep the daily shuffle reproducible while animation frames use the real clock.
  await page.clock.setFixedTime(new Date('2026-12-12T12:00:00Z'))
  await page.goto('/#from-the-lab-heading')
  const gallery = page.getByRole('region', { name: 'From the lab' })
  const cards = gallery.locator('#lab-previews a')
  const first = cards.first()
  const next = gallery.getByRole('button', { name: 'Next lab previews' })
  const running = cards.locator('canvas[data-paused="false"]')
  await expect(cards.locator('canvas[data-ready="true"][data-paused="true"]')).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready)
  const lift = () => first.evaluate(el => el.parentElement!.getBoundingClientRect().top - el.getBoundingClientRect().top)
  const frame = () => first.evaluate(el => el.querySelector('canvas')!.toDataURL())
  const still = await frame()
  expect(await first.evaluate(el => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(0)

  await first.hover()
  await expect(first).toHaveAttribute('data-active', 'true')
  await expect(running).toHaveCount(1)
  await expect.poll(lift).toBeCloseTo(5, 0)
  // The lift must not leave a dead strip at the bottom of the original link.
  expect(await first.evaluate(el => {
    const box = el.parentElement!.getBoundingClientRect()
    return document.elementFromPoint(box.left + box.width / 2, box.bottom - 2)?.closest('a') === el
  })).toBe(true)
  await expect.poll(async () => (await frame()) !== still).toBe(true)

  await next.hover()
  await expect(running).toHaveCount(0)
  const paused = await frame()
  await expect.poll(lift).toBeCloseTo(0, 0)
  expect((await frame()) === paused).toBe(true)
  await next.focus()
  await page.keyboard.press('Tab')
  await expect(first).toBeFocused()
  await expect(first.locator('canvas')).toHaveAttribute('data-paused', 'false')
  await expect.poll(lift).toBeGreaterThan(1)
  await expect.poll(async () => (await frame()) !== paused).toBe(true)
  await page.keyboard.press('Tab')
  await expect(cards.nth(1).locator('canvas')).toHaveAttribute('data-paused', 'false')
  await expect(running).toHaveCount(1)
  await expect.poll(lift).toBeCloseTo(0, 0)
})

test('the homepage gallery visits every lab demo and respects reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#from-the-lab-heading')
  const gallery = page.getByRole('region', { name: 'From the lab' })
  const cards = gallery.locator('#lab-previews a')
  const next = gallery.getByRole('button', { name: 'Next lab previews' })
  const status = gallery.getByRole('status')
  await expect(page.getByRole('link', { name: /^Open lab:/ })).toHaveCount(1)
  await expect(gallery.getByRole('heading', { level: 2 })).toHaveCSS('font-weight', '700')
  const title = cards.first().getByRole('heading')
  expect(await title.evaluate(el => Number(getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(600)
  await expect(cards.first().locator('span')).toHaveCSS('color', await title.evaluate(el => getComputedStyle(el).color))
  await expect(gallery.getByRole('button', { name: /^(Play|Pause) previews$/ })).toHaveCount(0)
  await cards.first().hover()
  await expect(cards.locator('canvas[data-paused="true"]')).toHaveCount(6)
  await expect(cards.first()).toHaveCSS('transform', 'none')

  const expected = LAB_DEMO_EFFECTS.map(entry => `/lab/${entry.slug}/`)
  const seen: string[] = []
  while (seen.length < expected.length) {
    const count = Math.min(6, expected.length - seen.length)
    await expect(status).toHaveText(`${seen.length + 1}–${seen.length + count} of ${expected.length}`)
    await expect(cards).toHaveCount(count)
    await expect(cards.locator('canvas[data-ready="true"]')).toHaveCount(count)
    const links = await cards.evaluateAll(items => items.map(item => {
      const canvas = item.querySelector('canvas')!
      const box = canvas.getBoundingClientRect()
      const stage = canvas.parentElement!.getBoundingClientRect()
      const title = item.querySelector('h3')!
      const category = item.querySelector('span')!.parentElement!
      const overlay = [title, category].every(el => {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return rect.left >= box.left && rect.right <= box.right
          && rect.top >= box.top && rect.bottom <= box.bottom
          && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none'
      })
      return {
        href: item.getAttribute('href'),
        slug: canvas.dataset.labPreview,
        centered: Math.abs(box.left + box.right - stage.left - stage.right) < 2
          && Math.abs(box.top + box.bottom - stage.top - stage.bottom) < 2,
        visible: getComputedStyle(canvas).opacity === '1' && box.width > 0 && box.height > 0,
        overlay: overlay && title.getBoundingClientRect().bottom < category.getBoundingClientRect().top,
      }
    }))
    for (const link of links) {
      expect(link.href).toBe(`/lab/${link.slug}/`)
      expect(link.centered && link.visible, link.slug).toBe(true)
      expect(link.overlay, link.slug).toBe(true)
      seen.push(link.href!)
    }
    await next.click()
  }
  await expect(cards.first()).toHaveAttribute('href', seen[0])
  await gallery.getByRole('button', { name: 'Previous lab previews' }).click()
  await expect(cards.last()).toHaveAttribute('href', seen[seen.length - 1])
  expect(seen.sort()).toEqual(expected.sort())
})
