// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, within } from '@testing-library/react'
import { ArticleScroller } from './article-scroller'

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => window.setTimeout(() => cb(0), 0))
  vi.stubGlobal('cancelAnimationFrame', window.clearTimeout)
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(3000)
  history.replaceState({ page: 1 }, '', '/')
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function Essay() {
  return <>
    <ArticleScroller />
    <article>
      <h2 id="one">First</h2>
      <h3 id="two">Detail</h3>
      <figure><h2 id="diagram">Diagram</h2></figure>
      <h2 id="three">Final section</h2>
    </article>
  </>
}

it('opens a single authored index and follows nested anchors', () => {
  const v = render(<Essay />)
  const handle = v.getByRole('button', { name: 'Browse sections' })
  fireEvent.click(handle)
  const index = v.getByRole('navigation', { name: 'Article sections' })
  expect(within(index).getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['#one', '#two', '#three'])
  fireEvent.click(within(index).getByRole('link', { name: 'Detail' }))
  expect(handle.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement?.id).toBe('two')
  expect(window.location.hash).toBe('#two')
  expect(history.state).toEqual({ page: 1 })
})

it('closes with Escape or an outside press, without navigating', () => {
  const v = render(<Essay />)
  const handle = v.getByRole('button', { name: 'Browse sections' })
  fireEvent.click(handle)
  act(() => v.getByRole('link', { name: 'First' }).focus())
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(document.activeElement).toBe(handle)
  expect(handle.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(handle)
  fireEvent.pointerDown(document.body)
  expect(handle.getAttribute('aria-expanded')).toBe('false')
  expect(window.scrollTo).not.toHaveBeenCalled()
})

it('skips pages without multiple authored sections', () => {
  const v = render(<><ArticleScroller /><article><h2 id="one">Summary</h2></article></>)
  expect(v.queryByRole('button')).toBeNull()
})

it('distinguishes a touch tap from a drag and ignores the click after a drag', () => {
  vi.stubGlobal('PointerEvent', class extends MouseEvent {
    pointerId = 1
    pointerType = 'touch'
    isPrimary = true
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 90, 22, 600))
  const v = render(<Essay />)
  const handle = v.getByRole('button', { name: 'Browse sections' })
  handle.setPointerCapture = vi.fn()
  function gesture(end: number) {
    fireEvent.pointerDown(handle, { clientY: 100 })
    fireEvent.pointerMove(handle, { clientY: end })
    fireEvent.pointerUp(handle, { clientY: end })
    fireEvent.click(handle, { detail: 1 })
  }
  gesture(102)
  expect(handle.getAttribute('aria-expanded')).toBe('true')
  expect(window.scrollTo).not.toHaveBeenCalled()
  fireEvent.pointerDown(document.body)
  gesture(400)
  expect(handle.setPointerCapture).toHaveBeenCalledWith(1)
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: expect.closeTo(1500, 3), behavior: 'instant' })
  expect(handle.getAttribute('aria-expanded')).toBe('false')
  expect(window.location.hash).toBe('')
})
