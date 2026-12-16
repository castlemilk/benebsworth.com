// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createPainter } from '@/components/landing/previews/frame'
import { loadPreview } from '@/components/landing/previews/load'
import { LAB_DEMO_EFFECTS } from '@/lib/lab/registry'
import { HomeEmbed } from './home-embed'

vi.mock('@/components/landing/previews/load', () => ({ loadPreview: vi.fn() }))
vi.mock('@/components/landing/previews/frame', () => ({ createPainter: vi.fn() }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

function setup() {
  let notify!: (batch: { isIntersecting: boolean }[]) => void
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof notify) {
        notify = callback
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 320, 240))
  const paint = vi.fn()
  vi.mocked(createPainter).mockReturnValue(paint)
  const { container } = render(<HomeEmbed entry={LAB_DEMO_EFFECTS[0]} paused />)
  const visibility = (...states: boolean[]) =>
    act(async () => {
      notify(states.map((isIntersecting) => ({ isIntersecting })))
    })
  return { container, paint, visibility }
}

it('uses the final visibility when a section jump and the daily shuffle share a frame', async () => {
  vi.mocked(loadPreview).mockResolvedValue(() => {})
  const { container, paint, visibility } = setup()
  const canvas = container.querySelector('canvas')!
  expect(container.querySelector('img')).toBeTruthy()
  expect(canvas.dataset.ready).toBeUndefined()
  await visibility(true, false)
  expect(loadPreview).not.toHaveBeenCalled()
  await visibility(false, true)
  expect(paint).toHaveBeenCalledOnce()
  expect(canvas.dataset.ready).toBe('true')
  await visibility(false)
  await visibility(true)
  expect(paint).toHaveBeenCalledTimes(2)
  expect(loadPreview).toHaveBeenCalledOnce()
})

it('leaves the artwork in place when the live scene fails to load', async () => {
  vi.mocked(loadPreview).mockRejectedValue(new Error('Preview unavailable'))
  const { container, visibility } = setup()
  const poster = container.querySelector('img')
  await visibility(true)
  expect(container.querySelector('canvas')).toBeNull()
  expect(container.querySelector('img')).toBe(poster)
  expect(poster?.getAttribute('src')).toBeTruthy()
})
