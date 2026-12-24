import { describe, expect, it } from 'vitest'
import {
  ConvectionCells,
  controls,
  criticalRayleighFreeSlip,
  defaults,
  nusseltNumber,
} from './convection-cells'

function makeMockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  return new Proxy(state, {
    get(target, key: string) {
      if (key === 'measureText') return (text: string) => ({ width: text.length * 6 })
      if (key === 'createImageData') {
        return (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) })
      }
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
}

describe('convection-cells', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map((c) => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl, `missing control for default "${key}"`).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      } else if (ctrl?.type === 'toggle') {
        expect(typeof val).toBe('boolean')
      }
    }
  })

  it('computes the exact free-slip critical Rayleigh number (27/4)π^4', () => {
    const raC = criticalRayleighFreeSlip()
    expect(raC).toBeCloseTo(657.5113644795, 6)
  })

  it('computes Nu = 1 for pure linear conduction and Nu > 1 for convective boundary layers', () => {
    const nx = 16
    const ny = 12
    const conductive = new Float32Array(nx * ny)
    for (let j = 0; j < ny; j++) {
      const val = j / (ny - 1)
      for (let i = 0; i < nx; i++) conductive[j * nx + i] = val
    }
    expect(nusseltNumber(conductive, nx, ny)).toBeCloseTo(1.0, 5)

    // Convective boundary-layer profile: sharp gradients at top/bottom plates, well-mixed T ≈ 0.5 core
    const convective = new Float32Array(nx * ny)
    const norm = Math.tanh(4)
    for (let j = 0; j < ny; j++) {
      const y = j / (ny - 1)
      const val =
        y <= 0.5
          ? 0.5 * (Math.tanh(y * 8) / norm)
          : 1 - 0.5 * (Math.tanh((1 - y) * 8) / norm)
      for (let i = 0; i < nx; i++) convective[j * nx + i] = val
    }
    const nuConv = nusseltNumber(convective, nx, ny)
    expect(nuConv).toBeGreaterThan(1.5)
    expect(Number.isFinite(nuConv)).toBe(true)
  })

  it('remains bounded and stable under extreme Ra, Pr, and speed combinations', () => {
    const ctx = makeMockCtx()
    const renderer = ConvectionCells.createRenderer(ctx, { w: 360, h: 240, dpr: 1 }, { bg: '#0a0a0c', fg: '#ececf0' })
    const extremeHigh = { rayleigh: 30, prandtl: 5.0, showVectors: true, speed: 2.5 }
    const extremeLow = { rayleigh: 1, prandtl: 0.5, showVectors: false, speed: 2.5 }

    for (let f = 0; f < 30; f++) {
      expect(() => renderer.step(f * 16, extremeHigh)).not.toThrow()
    }
    for (let f = 30; f < 50; f++) {
      expect(() => renderer.step(f * 16, extremeLow)).not.toThrow()
    }
  })

  it('handles degenerate tiny dimensions safely', () => {
    const ctx = makeMockCtx()
    const renderer = ConvectionCells.createRenderer(ctx, { w: 0, h: 0, dpr: 1 })
    expect(() => renderer.step(16, defaults)).not.toThrow()
  })
})
