import { describe, expect, it } from 'vitest'
import { pageWrite, torusCut, torusFrame, type RingView } from './figure-models'

describe('the illustrated four-slot page table', () => {
  it('fills the two tail slots before allocating another physical block', () => {
    const states = [9, 10, 11, 12].map(pageWrite)
    expect(states.map(s => [s.physical, s.slot, s.allocated, s.freeSlots])).toEqual([
      [9, 1, 3, 2], [9, 2, 3, 1], [9, 3, 3, 0], [4, 0, 4, 3],
    ])
    states.forEach((state, i) => {
      const tokens = state.pages.flatMap(page => page.tokens)
      expect(tokens.filter(t => t !== null)).toEqual(Array.from({ length: 10 + i }, (_, n) => n))
      expect(tokens.filter(t => t === null)).toHaveLength(state.freeSlots)
    })
  })
})

describe('counting physical links at the torus partition', () => {
  it.each([['ring', 2], ['layer', 8], ['volume', 32]] as const)('%s draws exactly %i crossing links', (view: RingView, expected) => {
    const frame = torusFrame(view)
    const crosses = frame.lines.filter(({ points }) => points[0][0] * points[points.length - 1][0] < 0)
    expect(crosses).toHaveLength(expected)
    expect(crosses.filter(line => line.points.length > 2)).toHaveLength(expected / 2)
    expect(frame.points).toHaveLength(4 * torusCut(4, view).rings)
    expect(torusCut(4, view).crossing).toBe(expected)
  })
  it('recovers the chapter-scale cut', () => {
    expect(torusCut(16, 'volume').crossing).toBe(512)
  })
})
