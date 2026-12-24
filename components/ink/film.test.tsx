// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Film } from './film'

type Seen = (entries: { isIntersecting: boolean }[]) => void
let near: Seen
let visible: Seen
const play = vi.fn(() => Promise.resolve())

beforeEach(() => {
  play.mockClear()
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('hover') }))
  vi.stubGlobal('IntersectionObserver', class {
    constructor(run: Seen, options: { threshold?: number }) { if (options.threshold) visible = run; else near = run }
    observe() {}
    disconnect() {}
  })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it.each(['near', 'visible'])('plays once it is near and in view, whichever is noticed first (%s)', (first) => {
  const { container } = render(<Film name="sea">The sea</Film>)
  const order = first === 'near' ? [near, visible] : [visible, near]
  order[0]([{ isIntersecting: true }])
  expect(play).not.toHaveBeenCalled()
  order[1]([{ isIntersecting: true }])
  expect(play).toHaveBeenCalledTimes(1)
  expect(container.querySelectorAll('video')).toHaveLength(1)
})
