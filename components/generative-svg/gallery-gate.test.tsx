// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { GalleryGate } from './gallery-gate'

vi.mock('./gallery', () => ({
  GenerativeGallery: function Live({ query }: { query?: string }) {
    const [view, setView] = useState('tiles')
    return <div data-gallery="live" data-view={view} data-query={query}><button onClick={() => setView('list')}>List</button></div>
  },
}))
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const still = <div data-gallery="still"><input id="find" type="search" aria-label="Find" /><button>List</button></div>

test('repeats a press on the live gallery without waiting for a frame', async () => {
  // A slow device: no frame is drawn after the code arrives.
  vi.stubGlobal('requestAnimationFrame', () => 0)
  const { container } = render(<GalleryGate>{still}</GalleryGate>)
  fireEvent.click(screen.getByRole('button', { name: 'List' }))
  await act(async () => { await vi.dynamicImportSettled() })
  expect(container.querySelector('[data-gallery="live"]')?.getAttribute('data-view')).toBe('list')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'List' }))
})

test('keeps what was typed and presses nothing by itself', async () => {
  const { container } = render(<GalleryGate>{still}</GalleryGate>)
  const field = screen.getByRole('searchbox')
  fireEvent.change(field, { target: { value: 'fern' } })
  fireEvent.focusIn(field)
  await act(async () => { await vi.dynamicImportSettled() })
  const live = container.querySelector('[data-gallery="live"]')
  expect(live?.getAttribute('data-query')).toBe('fern')
  expect(live?.getAttribute('data-view')).toBe('tiles')
})
