import { describe, expect, it } from 'vitest'
import {
  GaltonBoard,
  binomialPmf,
  controls,
  defaults,
  gaussianApprox,
} from './galton-board'

function createMockCtx(): CanvasRenderingContext2D {
  return {
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    save() {},
    restore() {},
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
    fillText() {},
    measureText(text: string) {
      return { width: text.length * 6 }
    },
  } as unknown as CanvasRenderingContext2D
}

describe('binomialPmf', () => {
  it('sums to 1 across k = 0..n for symmetric and skewed p', () => {
    for (const [n, p] of [
      [6, 0.5],
      [12, 0.5],
      [12, 0.3],
      [16, 0.75],
    ] as const) {
      let total = 0
      for (let k = 0; k <= n; k++) total += binomialPmf(n, k, p)
      expect(total).toBeCloseTo(1, 10)
    }
  })

  it('matches exact textbook values', () => {
    // C(4, 2) * 0.5^4 = 6 / 16 = 0.375
    expect(binomialPmf(4, 2, 0.5)).toBeCloseTo(0.375, 10)
    // C(5, 1) * 0.2^1 * 0.8^4 = 5 * 0.2 * 0.4096 = 0.4096
    expect(binomialPmf(5, 1, 0.2)).toBeCloseTo(0.4096, 10)
  })

  it('has expected mean np and variance np(1 − p)', () => {
    const n = 12
    const p = 0.35
    let mean = 0
    let second = 0
    for (let k = 0; k <= n; k++) {
      const pk = binomialPmf(n, k, p)
      mean += k * pk
      second += k * k * pk
    }
    expect(mean).toBeCloseTo(n * p, 10)
    expect(second - mean * mean).toBeCloseTo(n * p * (1 - p), 10)
  })

  it('handles degenerate probabilities and out-of-range k cleanly', () => {
    expect(binomialPmf(10, 0, 0)).toBe(1)
    expect(binomialPmf(10, 3, 0)).toBe(0)
    expect(binomialPmf(10, 10, 1)).toBe(1)
    expect(binomialPmf(10, -1, 0.5)).toBe(0)
    expect(binomialPmf(10, 11, 0.5)).toBe(0)
  })
})

describe('gaussianApprox', () => {
  it('peaks at x = np with height 1 / sqrt(2π np(1−p))', () => {
    const n = 12
    const p = 0.5
    const peak = gaussianApprox(n * p, n, p)
    const expected = 1 / Math.sqrt(2 * Math.PI * n * p * (1 - p))
    expect(peak).toBeCloseTo(expected, 10)
    expect(gaussianApprox(n * p - 1, n, p)).toBeLessThan(peak)
    expect(gaussianApprox(n * p + 1, n, p)).toBeCloseTo(gaussianApprox(n * p - 1, n, p), 10)
  })

  it('closely tracks binomialPmf near the centre for moderate N', () => {
    const n = 16
    const p = 0.5
    for (let k = 5; k <= 11; k++) {
      expect(Math.abs(gaussianApprox(k, n, p) - binomialPmf(n, k, p))).toBeLessThan(0.01)
    }
  })

  it('returns 0 when variance is zero', () => {
    expect(gaussianApprox(0, 10, 0)).toBe(0)
    expect(gaussianApprox(10, 10, 1)).toBe(0)
    expect(gaussianApprox(0, 0, 0.5)).toBe(0)
  })
})

describe('GaltonBoard module', () => {
  it('has an in-range control for every default parameter', () => {
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = controls.find((c) => c.key === key)
      expect(ctrl).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      } else if (ctrl?.type === 'toggle') {
        expect(typeof val).toBe('boolean')
      }
    }
  })

  it.each([
    [136, 102],
    [360, 260],
    [640, 360],
  ])('renders beads, bins, and resets cleanly on param change at %d × %d', (w, h) => {
    const ctx = createMockCtx()
    const renderer = GaltonBoard.createRenderer(ctx, { w, h, dpr: 1 })
    expect(() => {
      for (let f = 0; f < 40; f++) {
        renderer.step(f * 33, defaults)
      }
      renderer.step(1400, { ...defaults, rows: 8, bias: 0.7, showTheory: false })
      renderer.step(1433, { ...defaults, rows: 16, bias: 0.25, showTheory: true })
    }).not.toThrow()
  })
})
