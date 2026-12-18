import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { ensurePlayableAudio } from './audio-codec'

const cache = '/study/vol3/05-kv-cache/'
const fabrics = '/study/vol2/03-network-fabrics/'

for (const phone of [false, true]) {
  test.describe(phone ? 'touch figures' : 'keyboard figures', () => {
    test.use({ viewport: { width: phone ? 390 : 1440, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone,
      colorScheme: phone ? 'light' : 'dark', contextOptions: { reducedMotion: 'reduce' } })

    test('append across the block boundary and reset', async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(cache + '#fig-logical-to-physical-kv-blocks')
      const toggle = page.locator('[data-study-explorer] summary')
      if (phone) await toggle.tap()
      else { await toggle.focus(); await page.keyboard.press('Enter') }
      const model = page.getByRole('region', { name: 'KV block allocator' })
      await expect(model.getByRole('status')).toContainText('block 9, slot 1')
      for (const [token, location] of [[10, 'block 9, slot 2'], [11, 'block 9, slot 3'], [12, 'block 4, slot 0']] as const) {
        const append = model.getByRole('button', { name: `Append token ${token}` })
        if (phone) await append.tap()
        else { await append.focus(); await page.keyboard.press('Space') }
        await expect(model.getByRole('status')).toContainText(location)
        await expect(model.getByLabel(`Token ${token}`, { exact: true })).toBeVisible()
      }
      await expect(model.getByRole('status')).toContainText('4 blocks allocated · 3 free tail slots')
      await model.getByRole('button', { name: 'Reset writes' }).click()
      await expect(model.getByRole('status')).toContainText('Position 9')
      expect(await model.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      expect(errors).toEqual([])
    })

    test('count the two cut edges per ring in the model and projection', async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      if (phone) await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          if (type.includes('webgl')) return null
          return original.apply(this, [type, ...args] as Parameters<typeof original>)
        } as typeof original
      })
      await page.goto(fabrics + '#fig-torus-bisection')
      const toggle = page.locator('[data-study-explorer] summary')
      if (phone) await toggle.tap()
      else { await toggle.focus(); await page.keyboard.press('Enter') }
      const model = page.getByRole('region', { name: 'Torus bisection explorer' })
      const svg = model.locator('svg[data-renderer="svg"]')
      const canvas = model.locator('canvas[data-renderer="three"]')
      await expect(phone ? svg : canvas).toBeVisible()
      await expect(model.getByRole('status')).toHaveText('1 ring × 2 links = 2 crossing links.')
      const image = async () => phone ? svg.innerHTML() : canvas.evaluate(el => (el as HTMLCanvasElement).toDataURL())
      const ring = await image()
      await model.getByRole('button', { name: 'One layer' }).click()
      await expect(model.getByRole('status')).toContainText('8 crossing links')
      await model.getByRole('button', { name: 'Whole cube' }).click()
      await expect(model.getByRole('status')).toContainText('32 crossing links')
      await expect.poll(image).not.toBe(ring)
      const cube = await image()
      await model.getByRole('button', { name: 'Front view' }).click()
      await expect.poll(image).not.toBe(cube)
      await model.getByRole('button', { name: 'Reset model' }).click()
      await expect(model.getByRole('status')).toContainText('2 crossing links')
      await expect(model.getByRole('button', { name: 'Oblique view' })).toHaveAttribute('aria-pressed', 'true')
      await toggle.click()
      await expect(model).toHaveCount(0)
      expect(errors).toEqual([])
    })
  })
}

test.describe('static figures', () => {
  test.use({ javaScriptEnabled: false })
  test('both chapter exports preserve the decisive image without hydration', async ({ page, request }) => {
    for (const [url, id, phrase] of [[cache, 'logical-to-physical-kv-blocks', 'Position 12'], [fabrics, 'torus-bisection', '512 cut links'], [fabrics, 'alpha-beta-map', '75 KB crossover']]) {
      const article = await (await request.get(url)).text()
      expect(article).toContain(`id="fig-${id}"`)
      const markdown = await (await request.get(url + 'index.md')).text()
      expect(markdown).toContain(`${url}diagrams/${id}.svg`)
      await page.goto(`${url}diagrams/${id}.svg`)
      await expect(page.locator('svg text').filter({ hasText: phrase })).toBeVisible()
    }
  })
})

test('the torus still appears when the narration reaches the cut', async ({ page }) => {
  const transcript = JSON.parse(readFileSync('study/mlsys/vol2/03-network-fabrics/transcript.json', 'utf8'))
  const cue = transcript.segments.find((segment: { visual?: { src: string } }) => segment.visual?.src.endsWith('/torus-bisection.svg'))
  await ensurePlayableAudio(page)
  await page.goto(fabrics)
  const player = page.locator('.audio-overview')
  await player.getByRole('button', { name: 'Show transcript' }).click()
  await player.locator('audio').evaluate((a: HTMLAudioElement, time: number) => { a.currentTime = time }, cue.start - 0.6)
  await player.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(player.getByRole('figure', { name: 'Current slide' }).getByRole('img')).toHaveAttribute('src', cue.visual.src)
  await expect(player.locator('.ao-seg.is-active')).toContainText('sixteen-cubed torus')
  await player.getByRole('button', { name: 'Pause', exact: true }).click()
})
