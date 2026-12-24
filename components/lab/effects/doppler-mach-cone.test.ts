import { describe, expect, it } from 'vitest'
import {
  DopplerMachCone,
  controls,
  defaults,
  dopplerRatios,
  machAngleDeg,
} from './doppler-mach-cone'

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
    setLineDash() {},
    fillText() {},
    measureText(text: string) {
      return { width: text.length * 6 }
    },
  } as unknown as CanvasRenderingContext2D
}

describe('machAngleDeg', () => {
  it('returns null for subsonic Mach numbers (M < 1)', () => {
    expect(machAngleDeg(0)).toBeNull()
    expect(machAngleDeg(0.5)).toBeNull()
    expect(machAngleDeg(0.99)).toBeNull()
  })

  it('equals 90° at Mach 1 (normal sonic caustic wall)', () => {
    expect(machAngleDeg(1)).toBeCloseTo(90, 8)
  })

  it('equals 30° at Mach 2 and 45° at Mach √2', () => {
    expect(machAngleDeg(2)).toBeCloseTo(30, 8)
    expect(machAngleDeg(Math.SQRT2)).toBeCloseTo(45, 8)
  })

  it('decreases monotonically as Mach number rises above 1', () => {
    const a1 = machAngleDeg(1.2)!
    const a2 = machAngleDeg(1.6)!
    const a3 = machAngleDeg(2.2)!
    expect(a1).toBeGreaterThan(a2)
    expect(a2).toBeGreaterThan(a3)
    expect(a3).toBeGreaterThan(0)
  })
})

describe('dopplerRatios', () => {
  it('returns unity ratios for a stationary source (M = 0)', () => {
    const r = dopplerRatios(0)
    expect(r.ahead).toBeCloseTo(1, 10)
    expect(r.behind).toBeCloseTo(1, 10)
  })

  it('computes 1/(1−M) ahead and 1/(1+M) behind for subsonic speeds', () => {
    const r = dopplerRatios(0.5)
    expect(r.ahead).toBeCloseTo(2, 10)
    expect(r.behind).toBeCloseTo(2 / 3, 10)
  })

  it('returns null ahead and 1/(1+M) behind at sonic and supersonic speeds', () => {
    const sonic = dopplerRatios(1)
    expect(sonic.ahead).toBeNull()
    expect(sonic.behind).toBeCloseTo(0.5, 10)

    const sup = dopplerRatios(1.5)
    expect(sup.ahead).toBeNull()
    expect(sup.behind).toBeCloseTo(0.4, 10)
  })
})

describe('DopplerMachCone module', () => {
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
  ])('renders subsonic, sonic, and supersonic regimes cleanly at %d × %d', (w, h) => {
    const ctx = createMockCtx()
    const renderer = DopplerMachCone.createRenderer(ctx, { w, h, dpr: 1 })
    expect(() => {
      renderer.step(0, { ...defaults, mach: 0 })
      renderer.step(33, { ...defaults, mach: 0.65 })
      renderer.step(66, { ...defaults, mach: 1.0 })
      renderer.step(99, { ...defaults, mach: 1.8, showCone: true })
      renderer.step(132, { ...defaults, mach: 1.8, showCone: false })
    }).not.toThrow()
  })
})
