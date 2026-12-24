import { describe, expect, it } from 'vitest'
import {
  SandpileAvalanche,
  controls,
  defaults,
  logLogSlope,
  toppleStep,
} from './sandpile-avalanche'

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

describe('sandpile-avalanche', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map((c) => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl, `missing control for default "${key}"`).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      } else if (ctrl?.type === 'select') {
        expect(ctrl.options.map((o) => o.value)).toContain(val)
      } else if (ctrl?.type === 'toggle') {
        expect(typeof val).toBe('boolean')
      }
    }
  })

  it('conserves grains on interior topples and absorbs grains at open boundaries', () => {
    // 3×3 interior topple at (1,1)
    const interior = new Int32Array(9)
    interior[4] = 4
    expect(toppleStep(interior, 3)).toBe(1)
    expect(Array.from(interior)).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0])
    expect(interior.reduce((a, b) => a + b, 0)).toBe(4)

    // Stable configuration yields 0 topples
    expect(toppleStep(interior, 3)).toBe(0)

    // Corner topple at (0,0): loses 4, only 2 in-bounds neighbours receive +1 (2 absorbed)
    const corner = new Int32Array(9)
    corner[0] = 4
    expect(toppleStep(corner, 3)).toBe(1)
    expect(Array.from(corner)).toEqual([0, 1, 0, 1, 0, 0, 0, 0, 0])
    expect(corner.reduce((a, b) => a + b, 0)).toBe(2)
  })

  it('recovers a known power-law exponent from logLogSlope', () => {
    const counts = new Float64Array(600)
    const targetTau = 1.15
    for (let s = 1; s < counts.length; s++) {
      counts[s] = 100000 * Math.pow(s, -targetTau)
    }
    const slope = logLogSlope(counts)
    expect(Number.isFinite(slope)).toBe(true)
    expect(slope).toBeCloseTo(-targetTau, 1)
    expect(Math.abs(slope + targetTau)).toBeLessThan(0.05)

    // Empty histogram returns NaN
    expect(Number.isNaN(logLogSlope(new Uint32Array(10)))).toBe(true)
  })

  it.each([
    [360, 360, 'random', true],
    [640, 360, 'centre', true],
    [360, 240, 'random', false],
    [0, 0, 'random', true],
  ] as const)('renders cleanly at %d×%d (%s, plot=%s)', (w, h, dropMode, showPowerLaw) => {
    const ctx = makeMockCtx()
    const renderer = SandpileAvalanche.createRenderer(ctx, { w, h, dpr: 1 }, { bg: '#ffffff', fg: '#111111' })
    const params = { ...defaults, dropMode, showPowerLaw }
    for (let f = 0; f < 10; f++) {
      expect(() => renderer.step(f * 16, params)).not.toThrow()
    }
  })
})
