import { describe, expect, it } from 'vitest'
import { DESK, GOLDEN, LINES, PHONE, seed, seedPaths, seedReading } from './seed-head'

describe('the seed head', () => {
  it('spaces seeds so that every one has the same share of the disc', () => {
    const area = (n: number) => seed(n, GOLDEN, 100, DESK).r ** 2
    expect(area(400) - area(399)).toBeCloseTo(area(20) - area(19), 8)
    expect(seed(DESK.N, GOLDEN, 100, DESK).r).toBeCloseTo(100, 8)
  })
  it('keeps the pinned seed still at every angle', () => {
    for (const angle of [137.2, GOLDEN, 137.8]) expect(seed(DESK.pin, angle, 100, DESK).a).toBe(DESK.at)
  })
  it('really does line up where the page says it does', () => {
    for (const [turns, lines] of LINES) {
      const angle = (turns / lines) * 360
      const directions = new Set(Array.from({ length: DESK.N }, (_, n) => {
        const a = seed(n, angle, 100, DESK).a % 360
        return Math.round(((a + 360) % 360) * 1000) % 360000
      }))
      expect(directions.size).toBe(lines)
      expect(seedReading(angle, DESK.N)).toContain(`${lines} straight lines`)
    }
    expect(seedReading(GOLDEN, 900)).toContain('no two line up')
  })
  it('draws every seed once, with a red one on each arm', () => {
    const { ink, red } = seedPaths(GOLDEN, 180, PHONE)
    expect(ink.split('M').length - 1 + red.split('M').length - 1).toBe(PHONE.N)
    expect(red.split('M').length - 1).toBe(Math.floor(PHONE.N / PHONE.arm))
  })
})
