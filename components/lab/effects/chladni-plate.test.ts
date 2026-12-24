import { describe, expect, it } from 'vitest'
import { ChladniPlate, chladniAmplitude, controls, defaults } from './chladni-plate'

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
    fillText() {},
    drawImage() {},
    measureText(text: string) {
      return { width: text.length * 6 }
    },
  } as unknown as CanvasRenderingContext2D
}

describe('chladniAmplitude', () => {
  it('satisfies diagonal symmetry Z(x, y) = +Z(y, x) when sign = +1', () => {
    const z1 = chladniAmplitude(0.23, 0.71, 3, 5, 1)
    const z2 = chladniAmplitude(0.71, 0.23, 3, 5, 1)
    expect(z1).toBeCloseTo(z2, 10)
  })

  it('satisfies diagonal antisymmetry Z(x, y) = −Z(y, x) and vanishes on y = x when sign = −1', () => {
    const z1 = chladniAmplitude(0.23, 0.71, 3, 5, -1)
    const z2 = chladniAmplitude(0.71, 0.23, 3, 5, -1)
    expect(z1).toBeCloseTo(-z2, 10)
    expect(chladniAmplitude(0.37, 0.37, 3, 5, -1)).toBeCloseTo(0, 10)
  })

  it('hits extreme amplitude +2 at origin (0, 0) for symmetric modes and 0 for antisymmetric', () => {
    expect(chladniAmplitude(0, 0, 3, 5, 1)).toBeCloseTo(2, 10)
    expect(chladniAmplitude(0, 0, 3, 5, -1)).toBeCloseTo(0, 10)
  })

  it('vanishes identically when m = n and sign = −1', () => {
    expect(chladniAmplitude(0.2, 0.8, 4, 4, -1)).toBeCloseTo(0, 10)
    expect(chladniAmplitude(0.5, 0.1, 2, 2, -1)).toBeCloseTo(0, 10)
  })

  it('stays bounded within [−2, 2] across the square plate', () => {
    for (let ix = 0; ix <= 10; ix++) {
      for (let iy = 0; iy <= 10; iy++) {
        const z = chladniAmplitude(ix / 10, iy / 10, 4, 7, 1)
        expect(z).toBeGreaterThanOrEqual(-2 - 1e-12)
        expect(z).toBeLessThanOrEqual(2 + 1e-12)
      }
    }
  })
})

describe('ChladniPlate module', () => {
  it('has an in-range control for every default parameter', () => {
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = controls.find((c) => c.key === key)
      expect(ctrl).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      } else if (ctrl?.type === 'select') {
        expect(ctrl.options.some((o) => o.value === val)).toBe(true)
      }
    }
  })

  it.each([
    [136, 102],
    [360, 260],
    [640, 360],
  ])('renders and handles mode changes smoothly at %d × %d', (w, h) => {
    const ctx = createMockCtx()
    const renderer = ChladniPlate.createRenderer(ctx, { w, h, dpr: 1 })
    expect(() => {
      for (let f = 0; f < 6; f++) {
        renderer.step(f * 33, defaults)
      }
      renderer.step(250, { ...defaults, m: 2, n: 6, symmetry: 'antisymmetric' })
      renderer.step(283, { ...defaults, m: 4, n: 4, symmetry: 'antisymmetric', excitation: 1.6 })
    }).not.toThrow()
  })
})
