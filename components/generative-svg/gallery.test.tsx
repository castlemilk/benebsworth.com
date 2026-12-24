// @vitest-environment jsdom
import React from 'react'
vi.mock('@/components/theme/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { localTimeout } from '@/scripts/tests/local-timeout.mjs'
import { GenerativeGallery } from './gallery'
import { FIRST_SHOWN, studyFile } from './wall'
import { STUDIES } from '@/lib/generative-svg/model'
import { renderStudySvg } from '@/lib/generative-svg/render'
import * as svgRenderer from '@/lib/generative-svg/render'

const writeText = vi.fn<(_text: string) => Promise<void>>()
const selected = () => document.getElementById('study-editor') as HTMLElement
const collectionRegion = () => document.getElementById('svg-studies') as HTMLElement
const cards = (root: Element = collectionRegion()) =>
  [...root.querySelectorAll<HTMLButtonElement>('button[aria-label^="Open "]')]
/** Every card, asking for the rest of the wall first when only its opening is hung. */
const openButtons = (root: Element = collectionRegion()) => {
  const more = [...root.querySelectorAll('button')].find((b) => /^\s*Show all [\d,]+$/.test(b.textContent ?? ''))
  if (more) fireEvent.click(more)
  return cards(root)
}
const openButton = (title: string, root: Element = collectionRegion()) => {
  const el = openButtons(root).find((b) => b.getAttribute('aria-label') === `Open ${title}`)
  if (!el) throw new Error(`Missing button: Open ${title}`)
  return el
}
const buttonByText = (label: string, root: Element = document.body) => {
  const el = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label,
  )
  if (!el) throw new Error(`Missing button: ${label}`)
  return el
}
const controlByLabel = (label: string, root: Element = document.body) => {
  for (const el of root.querySelectorAll<HTMLLabelElement>('label')) {
    // A label may hold its select, whose options are part of its text.
    if ([el, el.firstElementChild].some((part) => part?.textContent?.trim() === label)) {
      const target = el.htmlFor
        ? document.getElementById(el.htmlFor)
        : el.querySelector('input,select,textarea')
      if (target) return target as HTMLInputElement | HTMLSelectElement
    }
  }
  const aria = root.querySelector<HTMLInputElement | HTMLSelectElement>(
    `input[aria-label="${label}"],select[aria-label="${label}"]`,
  )
  if (aria) return aria
  throw new Error(`Missing control for label: ${label}`)
}
const download = () => {
  const el = selected().querySelector<HTMLAnchorElement>('a[download]')
  if (!el) throw new Error('Missing Download SVG link')
  return el
}
const source = (link = download()) => decodeURIComponent(link.getAttribute('href')!.split(',').slice(1).join(','))
const geometry = (svg: string) =>
  [...new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('polyline,polygon,circle,text,path')].map(
    (n) => ['points', 'cx', 'cy', 'r', 'x', 'y', 'd'].map((a) => n.getAttribute(a)),
  )
// Exercise the full DOM open/tune/export journey on representative studies in every category
// (first, middle, and latest studio additions) while verifying max-parameter technical exports
// for 100% of all 1,000 studies without triggering jsdom's O(N) innerHTML parse bottleneck.
const studyGroups = [...new Set(STUDIES.map((s) => s.category))].map((category) => {
  const all = STUDIES.filter((s) => s.category === category)
  const picks = new Set<number>([0, 1, Math.floor(all.length / 2), all.length - 1])
  const domStudies = [...picks].filter((i) => i >= 0 && i < all.length).map((i) => all[i])
  return { category, name: category, domStudies, allStudies: all }
})
beforeEach(() => {
  window.history.replaceState(null, '', '/vectors/')
  writeText.mockReset().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('generative SVG gallery', () => {
  it('opens with the first rows, then shows every registered study and a usable default export', () => {
    const html = renderToString(<GenerativeGallery />)
    expect(html).toContain('/ink/studies/light/')
    expect(html).toContain('download="sine-wave.svg"')
    expect(html).not.toContain('BrandBrain')
    render(<GenerativeGallery />)
    expect(cards()).toHaveLength(FIRST_SHOWN)
    expect(openButtons()).toHaveLength(STUDIES.length)
    expect(source()).toBe(renderStudySvg(STUDIES[0]))
  }, localTimeout(30_000))
  it.each(studyGroups)(
    'opens and exports studies in $name with retained custom appearance',
    ({ category, domStudies, allStudies }) => {
      const parseRecipe = (svg: string) => {
        const m = svg.match(/<metadata>([\s\S]*?)<\/metadata>/)
        if (!m) throw new Error('Missing <metadata> element')
        return JSON.parse(
          m[1]
            .replaceAll('&quot;', '"')
            .replaceAll('&amp;', '&')
            .replaceAll('&lt;', '<')
            .replaceAll('&gt;', '>'),
        )
      }
      render(<GenerativeGallery />)
      fireEvent.change(controlByLabel('Subject'), { target: { value: category } })
      fireEvent.change(controlByLabel('Style preset'), { target: { value: 'technical' } })
      const collection = collectionRegion()
      const editorEl = selected()
      expect(openButtons(collection)).toHaveLength(allStudies.length)
      for (const study of domStudies) {
        fireEvent.click(openButton(study.title, collection))
        for (const parameter of study.parameters) {
          fireEvent.change(controlByLabel(parameter.label, editorEl), { target: { value: String(parameter.max) } })
        }
        const link = download()
        const svg = source(link)
        const recipe = parseRecipe(svg)
        expect(recipe.study).toBe(study.id)
        expect(recipe.parameters).toEqual(Object.fromEntries(study.parameters.map((p) => [p.key, p.max])))
        expect(recipe.appearance.linecap).toBe('butt')
        if (svg.includes(' stroke-width="')) expect(svg).toContain('stroke-linecap="butt"')
        expect(link.getAttribute('download')).toBe(`${study.id}.svg`)
      }
      // Verify every single remaining study in this category renders a valid technical max-parameter SVG
      for (const study of allStudies) {
        const vals = Object.fromEntries(study.parameters.map((p) => [p.key, p.max]))
        const svg = renderStudySvg(study, vals, { palette: 'monochrome', weight: 1.8, linecap: 'butt', guideOpacity: 0.45 })
        const recipe = parseRecipe(svg)
        expect(recipe.study).toBe(study.id)
        expect(recipe.parameters).toEqual(vals)
        expect(recipe.appearance.linecap).toBe('butt')
        if (svg.includes(' stroke-width="')) expect(svg).toContain('stroke-linecap="butt"')
      }
    },
    localTimeout(60_000),
  )
  it('does not regenerate unchanged thumbnails when tuning the selected study', () => {
    const renderSvg = vi.spyOn(svgRenderer, 'renderStudySvg')
    render(<GenerativeGallery />)
    renderSvg.mockClear()
    fireEvent.change(controlByLabel('Amplitude', selected()), { target: { value: '0.4' } })
    expect(renderSvg.mock.calls.map(([study]) => study.id)).toEqual(['sine-wave'])
  })
  it('fetches thumbnails as files until the reader picks other inks', () => {
    render(<GenerativeGallery />)
    const collection = collectionRegion()
    expect(collection.getAttribute('aria-labelledby')).toBe('collection-title')
    expect(document.getElementById('collection-title')?.textContent?.trim()).toBe('The collection')
    expect(collection.querySelectorAll('svg,polyline,polygon,circle')).toHaveLength(0)
    openButtons()
    const images = [...collection.querySelectorAll('img')]
    expect(images.map((image) => image.getAttribute('src')).sort()).toEqual(STUDIES.map((study) => studyFile(study.id, 'light')).sort())
    for (const image of images) {
      expect(image.getAttribute('alt')).toBe('')
      expect(image.getAttribute('loading')).toBe('lazy')
      expect(image.getAttribute('width')).toBe('320')
      expect(image.getAttribute('height')).toBe('240')
    }
    fireEvent.change(controlByLabel('Preview surface'), { target: { value: 'dark' } })
    const thumbnail = () => openButton(STUDIES[0].title).querySelector('img')!.getAttribute('src')!
    expect(thumbnail()).toBe(studyFile(STUDIES[0].id, 'dark'))
    fireEvent.change(controlByLabel('Ink'), { target: { value: 'monochrome' } })
    expect(decodeURIComponent(thumbnail().split(',').slice(1).join(','))).toBe(
      renderStudySvg(STUDIES[0], {}, { theme: 'dark', palette: 'monochrome' }),
    )
    expect(selected().querySelector('svg')).not.toBeNull()
  })
  it('changes all drawing appearances while preserving the selected model coordinates', () => {
    render(<GenerativeGallery />)
    const before = geometry(source())
    fireEvent.change(controlByLabel('Preview surface'), { target: { value: 'dark' } })
    fireEvent.change(controlByLabel('Line weight'), { target: { value: '3.7' } })
    expect(source()).toContain('#f4f1e8')
    expect(source()).toContain('stroke-width="3.7"')
    expect(geometry(source())).toEqual(before)
    fireEvent.change(controlByLabel('Ink'), { target: { value: 'monochrome' } })
    expect(source()).not.toContain('#ffaaa5')
    expect(geometry(source())).toEqual(before)
    fireEvent.click(buttonByText('Reset appearance'))
    expect(source()).toBe(renderStudySvg(STUDIES[0]))
  })
  it('keeps mathematical parameters distinct from appearance reset', () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Amplitude', selected()), { target: { value: '0.4' } })
    fireEvent.change(controlByLabel('Cycles', selected()), { target: { value: '4' } })
    const changed = source()
    expect(changed).toBe(renderStudySvg(STUDIES[0], { amplitude: 0.4, cycles: 4 }))
    fireEvent.click(buttonByText('Reset appearance'))
    expect(source()).toBe(changed)
    fireEvent.click(buttonByText('Reset parameters', selected()))
    expect(source()).toBe(renderStudySvg(STUDIES[0]))
  })
  it('opens a graph, retains appearance and gives keyboard focus to the workbench', () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Preview surface'), { target: { value: 'dark' } })
    fireEvent.click(openButton('Binary search tree'))
    expect(document.activeElement).toBe(selected())
    expect(within(selected()).getByRole('heading', { name: 'Binary search tree' })).toBeTruthy()
    fireEvent.change(controlByLabel('Find key', selected()), { target: { value: '7' } })
    expect(source()).toBe(renderStudySvg(STUDIES[4], { target: 7 }, { theme: 'dark' }))
    expect(download().getAttribute('download')).toBe('binary-search-tree.svg')
  })
  it('labels the prism honestly and does not invent physical parameter controls', () => {
    render(<GenerativeGallery />)
    fireEvent.click(openButton('Prism study'))
    expect(within(selected()).getByText(/not computed with Snell/, { selector: 'p' })).toBeTruthy()
    expect(selected().querySelector('fieldset')).toBeNull()
    expect(source()).toContain('Provenance: illustrative')
  })
  it('filters by name and subject, then recovers an empty result with focus restored', () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Subject'), { target: { value: 'Mathematics' } })
    expect(openButtons()).toHaveLength(STUDIES.filter((s) => s.category === 'Mathematics').length)
    fireEvent.change(controlByLabel('Find a study'), { target: { value: 'prism' } })
    expect(within(collectionRegion()).getByRole('heading', { name: 'No matching studies' })).toBeTruthy()
    const renderSvg = vi.spyOn(svgRenderer, 'renderStudySvg')
    fireEvent.click(buttonByText('Show all studies', collectionRegion()))
    expect(renderSvg).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(controlByLabel('Find a study'))
    expect(openButtons()).toHaveLength(STUDIES.length)
  })
  it('copies exactly the current transparent download bytes, with truthful rejection and retry', async () => {
    writeText.mockRejectedValueOnce(new Error('Permission denied'))
    render(<GenerativeGallery />)
    const expected = source()
    fireEvent.click(buttonByText('Copy SVG', selected()))
    await act(async () => {})
    expect(writeText).toHaveBeenCalledExactlyOnceWith(expected)
    expect(selected().querySelector('[aria-label="SVG export status"]')?.textContent).toContain('Clipboard unavailable')
    fireEvent.click(buttonByText('Retry copy', selected()))
    await act(async () => {})
    expect(buttonByText('SVG copied', selected())).toBeTruthy()
    expect(source()).not.toContain('<rect')
  })
  it('does not transfer old copy success into a changed model or palette', async () => {
    let resolve!: () => void
    writeText.mockReturnValue(
      new Promise<void>((r) => {
        resolve = r
      }),
    )
    render(<GenerativeGallery />)
    fireEvent.click(buttonByText('Copy SVG', selected()))
    await act(async () => {})
    fireEvent.change(controlByLabel('Amplitude', selected()), { target: { value: '0.6' } })
    await act(async () => resolve())
    expect(buttonByText('Copy SVG', selected())).toBeTruthy()
    expect(selected().querySelector('[aria-label="SVG export status"]')?.textContent).toBe('')
  })
  it('removes construction lines without changing measured strokes', () => {
    render(<GenerativeGallery />)
    const initial = geometry(source())
    fireEvent.click(controlByLabel('Construction lines'))
    expect(geometry(source())).toEqual(initial.slice(2))
    fireEvent.click(controlByLabel('Construction lines'))
    expect(geometry(source())).toEqual(initial)
  })
  it('retains zero-vector data and distinguishes monochrome tree searches', () => {
    render(<GenerativeGallery />)
    fireEvent.click(openButton('Rotational field'))
    const field = source()
    fireEvent.click(controlByLabel('Construction lines'))
    expect(geometry(source())).toEqual(geometry(field))
    fireEvent.change(controlByLabel('Ink'), { target: { value: 'monochrome' } })
    fireEvent.click(openButton('Binary search tree'))
    const left = source()
    fireEvent.change(controlByLabel('Find key', selected()), { target: { value: '7' } })
    expect(geometry(source())).toEqual(geometry(left))
    const strokes = (svg: string) =>
      [...new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('polyline')].map((n) =>
        n.getAttribute('stroke-width'),
      )
    expect(strokes(source())).not.toEqual(strokes(left))
    expect(source()).not.toContain('Red follows')
  })
  it('tunes custom inks and stroke settings, embeds them in exports and resets appearance only', () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Amplitude', selected()), { target: { value: '0.4' } })
    const before = geometry(source())
    fireEvent.change(controlByLabel('Style preset'), { target: { value: 'technical' } })
    expect(source()).toContain('stroke-linecap="butt"')
    expect(controlByLabel('Amplitude', selected()).value).toBe('0.4')
    fireEvent.change(controlByLabel('Ink'), { target: { value: 'custom' } })
    fireEvent.change(controlByLabel('Drawing ink'), { target: { value: '#123456' } })
    fireEvent.change(controlByLabel('Accent ink'), { target: { value: '#654321' } })
    fireEvent.change(controlByLabel('Guide opacity'), { target: { value: '0.3' } })
    fireEvent.change(controlByLabel('Selection emphasis'), { target: { value: '1.9' } })
    expect(controlByLabel('Style preset').value).toBe('custom')
    expect(source()).toContain('#123456')
    expect(source()).toContain('#654321')
    expect(source()).toContain('stroke-opacity="0.3"')
    const recipe = JSON.parse(
      new DOMParser().parseFromString(source(), 'image/svg+xml').querySelector('metadata')!.textContent!,
    )
    expect(recipe.appearance).toMatchObject({ inkColor: '#123456', accentColor: '#654321', guideOpacity: 0.3, emphasis: 1.9 })
    expect(geometry(source())).toEqual(before)
    fireEvent.change(controlByLabel('Preview surface'), { target: { value: 'dark' } })
    expect(source()).toContain('#123456')
    expect(document.querySelector('[aria-label="Ink contrast"]')?.textContent).toContain('Low contrast')
    fireEvent.click(buttonByText('Reset appearance'))
    expect(controlByLabel('Amplitude', selected()).value).toBe('0.4')
    expect(controlByLabel('Style preset').value).toBe('folio')
  })
  it('retains each study tuning when browsing and resets only the selected parameters', () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Amplitude', selected()), { target: { value: '0.4' } })
    fireEvent.change(controlByLabel('Style preset'), { target: { value: 'bold' } })
    fireEvent.click(openButton('QAM constellation'))
    fireEvent.change(controlByLabel('Bits per axis', selected()), { target: { value: '3' } })
    expect(source()).toContain('qam-constellation')
    fireEvent.click(openButton('Sine wave'))
    expect(controlByLabel('Amplitude', selected()).value).toBe('0.4')
    fireEvent.click(buttonByText('Reset parameters', selected()))
    expect(controlByLabel('Style preset').value).toBe('bold')
    fireEvent.click(openButton('QAM constellation'))
    expect(controlByLabel('Bits per axis', selected()).value).toBe('3')
    fireEvent.change(controlByLabel('Subject'), { target: { value: 'Electronics' } })
    expect(openButtons()).toHaveLength(STUDIES.filter((s) => s.category === 'Electronics').length)
  })
  it('copies exactly the custom lab export and disables hidden-guide tuning', async () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Ink'), { target: { value: 'custom' } })
    fireEvent.change(controlByLabel('Drawing ink'), { target: { value: '#f4f1e8' } })
    expect(document.querySelector('[aria-label="Ink contrast"]')?.textContent).toContain('Low contrast')
    fireEvent.click(controlByLabel('Construction lines'))
    expect((controlByLabel('Guide opacity') as HTMLInputElement).disabled).toBe(true)
    const expected = source()
    fireEvent.click(buttonByText('Copy SVG', selected()))
    await act(async () => {})
    expect(writeText).toHaveBeenCalledExactlyOnceWith(expected)
  })
  it('does not retain copy success when switching between studies with equal parameter shapes', async () => {
    render(<GenerativeGallery />)
    fireEvent.click(openButton('Rotational field'))
    fireEvent.click(buttonByText('Copy SVG', selected()))
    await act(async () => {})
    expect(buttonByText('SVG copied', selected())).toBeTruthy()
    fireEvent.click(openButton('Prism study'))
    expect(buttonByText('Copy SVG', selected())).toBeTruthy()
    expect(selected().querySelector('[aria-label="SVG export status"]')?.textContent).toBe('')
  })

  it('searches aliases and tags with subject intersection, then clears without resetting tuning', () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Amplitude', selected()), { target: { value: '0.4' } })
    fireEvent.change(controlByLabel('Style preset'), { target: { value: 'bold' } })
    fireEvent.change(controlByLabel('Find a study'), { target: { value: ' 64QAM ' } })
    expect(openButtons()).toHaveLength(1)
    expect(openButton('QAM constellation')).toBeTruthy()
    fireEvent.change(controlByLabel('Tag'), { target: { value: 'modulation' } })
    fireEvent.change(controlByLabel('Subject'), { target: { value: 'Physics' } })
    expect(within(collectionRegion()).getByRole('heading', { name: 'No matching studies' })).toBeTruthy()
    const renderSvg = vi.spyOn(svgRenderer, 'renderStudySvg')
    fireEvent.click(buttonByText('Show all studies', collectionRegion()))
    expect(renderSvg).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(controlByLabel('Find a study'))
    expect(controlByLabel('Tag').value).toBe('')
    expect(controlByLabel('Amplitude', selected()).value).toBe('0.4')
    expect(controlByLabel('Style preset').value).toBe('bold')
    expect(openButtons()).toHaveLength(STUDIES.length)
  })
  it('opens a direct study link and keeps the exact export and permalink aligned', () => {
    window.history.replaceState(null, '', '/vectors/?study=qam-constellation')
    render(<GenerativeGallery />)
    expect(within(selected()).getByRole('heading', { name: 'QAM constellation' })).toBeTruthy()
    expect(download().getAttribute('download')).toBe('qam-constellation.svg')
    expect(within(selected()).getByRole('link', { name: 'Link to this study' }).getAttribute('href')).toBe(
      '/vectors/?study=qam-constellation',
    )
    expect(openButton('QAM constellation').getAttribute('aria-pressed')).toBe('true')
  })
  it('updates selection history once per change and restores Back/Forward selections without losing settings', () => {
    render(<GenerativeGallery />)
    fireEvent.change(controlByLabel('Amplitude', selected()), { target: { value: '0.4' } })
    fireEvent.change(controlByLabel('Preview surface'), { target: { value: 'dark' } })
    const push = vi.spyOn(window.history, 'pushState')
    fireEvent.click(openButton('Binary search tree'))
    fireEvent.click(openButton('Binary search tree'))
    expect(push).toHaveBeenCalledTimes(1)
    expect(window.location.search).toBe('?study=binary-search-tree')
    fireEvent.change(controlByLabel('Find key', selected()), { target: { value: '7' } })
    act(() => {
      window.history.replaceState(null, '', '/vectors/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(controlByLabel('Amplitude', selected()).value).toBe('0.4')
    expect(controlByLabel('Preview surface').value).toBe('dark')
    act(() => {
      window.history.replaceState(null, '', '/vectors/?study=binary-search-tree')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(controlByLabel('Find key', selected()).value).toBe('7')
    expect(push).toHaveBeenCalledTimes(1)
  })
  it('recovers unknown study links honestly, without injecting their value', () => {
    window.history.replaceState(null, '', '/vectors/?study=missing-study')
    render(<GenerativeGallery />)
    expect(screen.getByText('That study link was not found. Showing the first study instead.')).toBeTruthy()
    expect(download().getAttribute('download')).toBe('sine-wave.svg')
    fireEvent.click(openButton('Binary search tree'))
    expect(screen.queryByText(/That study link/)).toBeNull()
  })
})
