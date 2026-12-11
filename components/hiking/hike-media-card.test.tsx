// @vitest-environment jsdom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { hikes } from '@/content/hiking'
import { HikeMediaCard } from './hike-media-card'

const larapinta = hikes.find(hike => hike.slug === 'larapinta-trail')!

function motionQuery(matches: boolean) {
  return {
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn(() => motionQuery(false)))
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('HikeMediaCard reels', () => {
  it('mounts the remaining reel frames only after activation, then advances on focus', () => {
    vi.useFakeTimers()
    const view = render(<HikeMediaCard hike={larapinta} />)
    const link = screen.getByRole('link', { name: /Larapinta Trail/ })
    expect(view.container.querySelectorAll('img,video')).toHaveLength(1)
    expect(screen.getByText('Red ridgeline at first light')).toBeTruthy()

    fireEvent.focus(link)
    expect(view.container.querySelectorAll('img,video')).toHaveLength(10)
    act(() => vi.advanceTimersByTime(1450))
    expect(screen.getByText('Sunrise over the ranges')).toBeTruthy()
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()

    fireEvent.blur(link)
    expect(screen.getByText('Red ridgeline at first light')).toBeTruthy()
  })


  it('falls back from a failed video to its poster and then the primary photograph', () => {
    vi.useFakeTimers()
    const view = render(<HikeMediaCard hike={larapinta} />)
    const link = screen.getByRole('link', { name: /Larapinta Trail/ })
    fireEvent.focus(link)
    act(() => vi.advanceTimersByTime(1450))

    const video = view.container.querySelector('video')!
    expect(video.getAttribute('src')).toBe('/hiking/reels/larapinta-sunrise-range-loop.mp4')
    fireEvent.error(video)
    const poster = view.container.querySelector('img[src="/hiking/reels/larapinta-sunrise-range-loop-poster-1536.webp"]')!
    expect(poster).toBeTruthy()
    expect(view.container.querySelector('video[src="/hiking/reels/larapinta-sunrise-range-loop.mp4"]')).toBeNull()

    fireEvent.error(poster)
    expect(view.container.querySelector('img[src="/hiking/reels/larapinta-red-ridge-dawn-1536.webp"]')).toBeTruthy()
  })

  it('keeps reduced-motion cards static without downloading the inactive reel', () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', vi.fn(() => motionQuery(true)))
    const view = render(<HikeMediaCard hike={larapinta} />)
    const link = screen.getByRole('link', { name: /Larapinta Trail/ })

    fireEvent.focus(link)
    act(() => vi.advanceTimersByTime(5000))
    expect(view.container.querySelectorAll('img,video')).toHaveLength(1)
    expect(screen.getByText('Red ridgeline at first light')).toBeTruthy()
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
  })
})
