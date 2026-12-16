// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useReducedMotion } from '@/components/lab/home-embed'
import { LabMatrix } from './lab-matrix'

vi.mock('@/components/lab/home-embed', () => ({
  useReducedMotion: vi.fn(() => false),
  HomeEmbed: ({ paused }: { paused: boolean }) => <canvas data-paused={paused} />,
}))

afterEach(() => {
  cleanup()
  vi.mocked(useReducedMotion).mockReset()
})

it('keeps the gallery still until a pointer hovers and freezes on exit', () => {
  const { container } = render(<LabMatrix />)
  const [first, second] = screen.getAllByRole('link')
  const running = () => [...container.querySelectorAll('canvas[data-paused="false"]')]
  expect(running()).toHaveLength(0)
  fireEvent.pointerOver(first, { pointerType: 'mouse' })
  expect(running()).toEqual([first.querySelector('canvas')])
  fireEvent.pointerOut(first, { pointerType: 'mouse', relatedTarget: second })
  expect(running()).toEqual([second.querySelector('canvas')])
  fireEvent.pointerOut(second, { pointerType: 'mouse' })
  expect(running()).toHaveLength(0)
  fireEvent.pointerOver(first, { pointerType: 'touch' })
  expect(running()).toHaveLength(0)
})

it('allows selection without playback for reduced motion', () => {
  vi.mocked(useReducedMotion).mockReturnValue(true)
  const { container } = render(<LabMatrix />)
  const first = screen.getAllByRole('link')[0]
  fireEvent.pointerOver(first, { pointerType: 'mouse' })
  expect(first.dataset.active).toBe('true')
  expect(container.querySelector('canvas[data-paused="false"]')).toBeNull()
})
