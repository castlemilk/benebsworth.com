// @vitest-environment jsdom

import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { loopWhileVisible, mayAnimate, whenPresent } from './motion'

let frames: FrameRequestCallback[] = []
let now = 0

beforeEach(() => {
  frames = []
  now = 1000
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => frames.push(run))
  vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private seen: (entries: { isIntersecting: boolean }[]) => void) {}
    observe() { this.seen([{ isIntersecting: true }]) }
    disconnect() {}
  })
})
afterEach(() => vi.unstubAllGlobals())

function play(count: number, gap: number) {
  for (let i = 0; i < count; i++) {
    now += gap
    const due = frames
    frames = []
    due.forEach((run) => run(now))
  }
}

it('keeps moving at 60 frames a second, even after a rough start', () => {
  const frame = vi.fn()
  const slow = vi.fn()
  loopWhileVisible(document.body, frame, slow)
  play(16, 90)
  play(199, 16.7)
  expect(frame).toHaveBeenCalledTimes(215)
  expect(slow).not.toHaveBeenCalled()
})

it('stops for good where frames are slow, and says so once', () => {
  const frame = vi.fn()
  const slow = vi.fn()
  loopWhileVisible(document.body, frame, slow)
  play(200, 80)
  expect(slow).toHaveBeenCalledTimes(1)
  expect(frame.mock.calls.length).toBeLessThan(40)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(frames).toHaveLength(0)
})

it('waits for the reader, then runs once', () => {
  vi.useFakeTimers()
  const run = vi.fn()
  whenPresent(run)
  vi.advanceTimersByTime(5000)
  expect(run).not.toHaveBeenCalled()
  window.dispatchEvent(new Event('pointermove'))
  window.dispatchEvent(new Event('pointermove'))
  vi.advanceTimersByTime(5000)
  expect(run).toHaveBeenCalledTimes(1)
  vi.useRealTimers()
})

it('moves in a window of any width on a computer, and never on a phone or with reduced motion', () => {
  const only = (...yes: string[]) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: yes.includes(query) }))
  only('(hover: hover) and (pointer: fine)') // narrower than 900 px
  expect(mayAnimate()).toBe(true)
  only('(min-width: 900px)') // a large touch screen
  expect(mayAnimate()).toBe(false)
  only('(min-width: 900px)', '(hover: hover) and (pointer: fine)', '(prefers-reduced-motion: reduce)')
  expect(mayAnimate()).toBe(false)
})
