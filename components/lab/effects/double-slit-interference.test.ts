import { describe, expect, it } from 'vitest'
import {
  DoubleSlitInterference,
  controls,
  defaults,
  doubleSlitIntensity,
} from './double-slit-interference'

function createMockCtx(): CanvasRenderingContext2D {
  return {
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'top',
    imageSmoothingEnabled: true,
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
    setLineDash() {},
    fillText() {},
    drawImage() {},
    measureText(text: string) {
      return { width: text.length * 6 }
    },
  } as unknown as CanvasRenderingContext2D
}

describe('doubleSlitIntensity', () => {
  it('equals 1 at the central maximum (sinTheta = 0)', () => {
    expect(doubleSlitIntensity(0, 72, 14, 24)).toBeCloseTo(1, 10)
  })

  it('is symmetric around sinTheta = 0', () => {
    expect(doubleSlitIntensity(0.25, 72, 14, 24)).toBeCloseTo(
      doubleSlitIntensity(-0.25, 72, 14, 24),
      10,
    )
  })

  it('vanishes at destructive interference half-orders d sinθ = (m + 1/2) λ', () => {
    const d = 72
    const a = 14
    const lambda = 24
    // m = 0 -> sinTheta = lambda / (2d) = 1/6
    expect(doubleSlitIntensity(lambda / (2 * d), d, a, lambda)).toBeCloseTo(0, 10)
    // m = 1 -> sinTheta = 3*lambda / (2d) = 1/2
    expect(doubleSlitIntensity((3 * lambda) / (2 * d), d, a, lambda)).toBeCloseTo(0, 10)
  })

  it('vanishes at single-slit diffraction zeros a sinθ = m λ (missing orders)', () => {
    const d = 72
    const a = 24
    const lambda = 12
    // a sinθ = lambda -> sinθ = 0.5 (here d sinθ = 3 lambda, a missing order!)
    expect(doubleSlitIntensity(lambda / a, d, a, lambda)).toBeCloseTo(0, 10)
  })

  it('matches cos²(π d sinθ / λ) · sinc²(π a sinθ / λ) at general angles', () => {
    const d = 80
    const a = 16
    const lambda = 20
    const s = 0.17
    const alpha = (Math.PI * d * s) / lambda
    const beta = (Math.PI * a * s) / lambda
    const expected = Math.cos(alpha) ** 2 * (Math.sin(beta) / beta) ** 2
    expect(doubleSlitIntensity(s, d, a, lambda)).toBeCloseTo(expected, 10)
  })

  it('returns 0 for non-positive wavelength', () => {
    expect(doubleSlitIntensity(0.1, 72, 14, 0)).toBe(0)
    expect(doubleSlitIntensity(0.1, 72, 14, -10)).toBe(0)
  })
})

describe('DoubleSlitInterference module', () => {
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
  ])('renders smoothly without error at %d × %d', (w, h) => {
    const ctx = createMockCtx()
    const renderer = DoubleSlitInterference.createRenderer(ctx, { w, h, dpr: 1 })
    expect(() => {
      for (let f = 0; f < 10; f++) {
        renderer.step(f * 33, defaults)
      }
      renderer.step(400, { ...defaults, showEnvelope: false, wavelength: 18, separation: 110 })
    }).not.toThrow()
  })
})
