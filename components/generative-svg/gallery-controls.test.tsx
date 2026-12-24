// @vitest-environment jsdom
import React from 'react'
vi.mock('@/components/theme/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { GenerativeGallery } from './gallery'
import { STUDIES } from '@/lib/generative-svg/model'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function clickButton(root: Element, label: string | RegExp) {
  const btn = Array.from(root.querySelectorAll('button')).find(
    (b) => typeof label === 'string' ? b.textContent?.trim() === label || b.getAttribute('aria-label') === label : label.test(b.textContent ?? ''),
  )
  if (!btn) throw new Error(`Button not found: ${label}`)
  fireEvent.click(btn)
}

describe('top central search, dense masonry gallery, list view and synced knowledge graph', () => {
  it('switches masonry density and optionally hides study names while keeping accessible labels', () => {
    const { container } = render(<GenerativeGallery />)
    clickButton(container, /^Show all [\d,]+$/)
    const searchDock = container.querySelector('[role="search"]') as HTMLElement
    const collection = container.querySelector('#svg-studies') as HTMLElement
    const masonry = collection.querySelector('[data-view="gallery"]') as HTMLElement
    expect(masonry.getAttribute('data-density')).toBe('compact')
    expect(masonry.getAttribute('data-labels')).toBe('shown')
    expect(collection.querySelectorAll('article').length).toBe(STUDIES.length)

    // Switch to Dense and Ultra masonry density
    clickButton(searchDock, 'Dense')
    expect(masonry.getAttribute('data-density')).toBe('dense')
    clickButton(searchDock, 'Ultra')
    expect(masonry.getAttribute('data-density')).toBe('ultra')

    // Hide visible card names while keeping every Open button accessible and zero inline SVGs in collection
    clickButton(searchDock, 'Hide names')
    expect(masonry.getAttribute('data-labels')).toBe('hidden')
    expect(collection.querySelectorAll('button[aria-label^="Open "]')).toHaveLength(STUDIES.length)
    expect(collection.querySelector('button[aria-label="Open Ringworld megastructure"]')).toBeTruthy()
    expect(collection.querySelectorAll('svg,polyline,polygon,circle')).toHaveLength(0)

    // Restore visible names
    clickButton(searchDock, 'Show names')
    expect(masonry.getAttribute('data-labels')).toBe('shown')
  }, 45_000)

  it('switches between Gallery masonry, List index and synced 1,000-node Knowledge Graph from the top command bar', () => {
    const { container } = render(<GenerativeGallery />)
    clickButton(container, /^Show all [\d,]+$/)
    const searchDock = container.querySelector('[role="search"]') as HTMLElement

    // Quick spotlight filter pill narrows results
    clickButton(searchDock, 'Sci-Fi')
    const scifiCount = STUDIES.filter((s) => s.tags.includes('scifi')).length
    expect((container.querySelector('#svg-studies') as HTMLElement).querySelectorAll('button[aria-label^="Open "]')).toHaveLength(scifiCount)

    // Switch to List view
    clickButton(searchDock, 'List')
    const listRegion = container.querySelector('#svg-studies') as HTMLElement
    expect(listRegion.querySelector('[data-view="list"]')).toBeTruthy()
    expect(listRegion.querySelectorAll('button[aria-label^="Open "]')).toHaveLength(scifiCount)

    // Clear filters & switch to Graph view — all 720 nodes rendered and synced with central search
    clickButton(searchDock, 'Clear filters')
    clickButton(searchDock, 'Graph')
    const graphRegion = container.querySelector('#vector-graph-stage') as HTMLElement
    expect(graphRegion.querySelectorAll('[data-graph-node]')).toHaveLength(STUDIES.length)

    // Typing into the central search bar filters/highlights graph nodes live
    const input = searchDock.querySelector('#vector-central-search') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'kerr black hole' } })
    const kerrNode = graphRegion.querySelector('[data-graph-node="kerr-black-hole"]') as Element
    expect(kerrNode).toBeTruthy()
    fireEvent.click(kerrNode)
    expect(graphRegion.querySelector('h3')?.textContent).toBe('Kerr black hole')
  }, 45_000)

  it('keeps atlas density, label toggle and local-focus knowledge graph working', () => {
    const { container } = render(<GenerativeGallery />)
    clickButton(container, /^Show all [\d,]+$/)
    const atlas = container.querySelector('#atlas') as HTMLElement
    const grid = atlas.querySelector('[data-density]') as HTMLElement
    expect(grid.getAttribute('data-density')).toBe('6')

    clickButton(atlas, '8×')
    expect(grid.getAttribute('data-density')).toBe('8')

    clickButton(atlas, 'Hide names')
    expect(grid.getAttribute('data-labels')).toBe('hidden')

    clickButton(atlas, 'Knowledge graph')
    expect(Array.from(atlas.querySelectorAll('button')).some((b) => /Back one step/.test(b.textContent ?? ''))).toBe(true)
    clickButton(atlas, `All ${STUDIES.length} items`)
    expect(atlas.querySelectorAll('[data-graph-node]')).toHaveLength(STUDIES.length)
    clickButton(atlas, 'Local focus')
    expect(Array.from(atlas.querySelectorAll('button')).some((b) => /Back one step/.test(b.textContent ?? ''))).toBe(true)
  }, 45_000)
})
