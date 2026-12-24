import { expect, test } from '@playwright/test'
import { STUDY_REGISTRY } from '../lib/generative-svg/model'
import { searchStudies } from '../lib/generative-svg/registry'
import { gotoSettled, openGallery } from './settled'

for (const width of [1180, 390]) for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`engraved studies ${width}px ${colorScheme}`, () => {
    test.use({ viewport: { width, height: 900 }, colorScheme })
    test('finds original ornaments, tunes with keyboard and exports the displayed geometry', async ({ page }, testInfo) => {
      test.slow()
      await gotoSettled(page, '/vectors/?study=guilloche-rosette')
      await openGallery(page)
      const selected = page.getByRole('region', { name: 'Selected study' })
      const collection = page.getByRole('region', { name: 'The collection', exact: true })
      await expect(selected.getByRole('heading', { name: 'Guilloché rosette', exact: true })).toBeVisible()
      await page.getByRole('searchbox', { name: 'Find a study' }).fill('ornament')
      const matches = searchStudies(STUDY_REGISTRY, 'ornament')
      await expect(collection.getByRole('button', { name: /^Open / })).toHaveCount(matches.length)
      for (const study of matches) await expect(collection.getByRole('button', { name: `Open ${study.title}`, exact: true })).toBeVisible()
      await expect(collection.getByRole('button', { name: 'Open Sine wave', exact: true })).toHaveCount(0)
      await page.getByRole('combobox', { name: 'Preview surface', exact: true }).selectOption(colorScheme)
      await page.getByRole('combobox', { name: 'Ink', exact: true }).selectOption('monochrome')
      for (const [title, id, parameter] of [
        ['Guilloché rosette', 'guilloche-rosette', 'Rosette lobes'],
        ['Phyllotaxis bloom', 'phyllotaxis-bloom', 'Bloom rotation (degrees)'],
        ['Harmonic medallion', 'harmonic-medallion', 'Medallion lobes'],
      ]) {
        await collection.getByRole('button', { name: `Open ${title}`, exact: true }).click()
        await expect(selected).toBeFocused()
        await page.getByRole('slider', { name: parameter, exact: true }).press('ArrowRight')
        await expect(page).toHaveURL(new RegExp(`study=${id}$`))
        const link = selected.getByRole('link', { name: 'Download SVG' })
        await expect(link).toHaveAttribute('download', `${id}.svg`)
        const same = await selected.evaluate(el => {
          const href = el.querySelector('a[download]')!.getAttribute('href')!
          const source = decodeURIComponent(href.slice(href.indexOf(',') + 1))
          const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
          // Compare after XML parsing on both sides. HTML insertion and XML
          // parsing assign different namespaces to the root xmlns attribute.
          const preview = new DOMParser().parseFromString(el.querySelector('svg')!.outerHTML, 'image/svg+xml')
          return preview.documentElement.isEqualNode(doc.documentElement) && !doc.querySelector('rect,script,image,foreignObject,parsererror')
        })
        expect(same).toBe(true)
      }
      await testInfo.attach('engraved-workbench', { body: await selected.screenshot(), contentType: 'image/png' })
      await page.getByRole('button', { name: 'Search the site' }).click()
      const dialog = page.getByRole('dialog', { name: 'Search', exact: true })
      await dialog.getByRole('textbox', { name: 'Search posts and assets' }).fill('guilloche')
      const result = dialog.getByRole('link', { name: /Guilloché rosette/ })
      await expect(result).toHaveAttribute('href', '/vectors/?study=guilloche-rosette')
      await result.click()
      await expect(dialog).toHaveCount(0)
      // The result is a full page load, so the gallery fetches its code again.
      await openGallery(page)
      await expect(selected.getByRole('heading', { name: 'Guilloché rosette', exact: true })).toBeVisible()
    })
  })
}
