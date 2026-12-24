import { describe, expect, it } from 'vitest'
import {
  PredatorPreyLattice,
  controls,
  defaults,
  latticeCounts,
  lotkaFixedPoint,
} from './predator-prey-lattice'
import type { EffectTheme } from '@/lib/lab/types'

function createMockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  let putImageCalls = 0
  let fillTextCalls = 0
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'createImageData') {
        return (w: number, h: number) => ({
          width: w,
          height: h,
          data: new Uint8ClampedArray(w * h * 4),
        })
      }
      if (key === 'putImageData') {
        return () => {
          putImageCalls++
        }
      }
      if (key === 'measureText') {
        return (text: string) => ({ width: text.length * 6 })
      }
      if (key === 'fillText') {
        return (_text: string, x: number, y: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite text coord')
          fillTextCalls++
        }
      }
      if (key === 'arc') {
        return (x: number, y: number, r: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r < 0) {
            throw new Error('Invalid arc args')
          }
        }
      }
      if (key === 'moveTo' || key === 'lineTo') {
        return (x: number, y: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite path point')
        }
      }
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
  return {
    ctx,
    get stats() {
      return { putImageCalls, fillTextCalls }
    },
  }
}

describe('predator-prey-lattice helpers', () => {
  it('computes the exact Lotka–Volterra coexistence fixed point', () => {
    const fp = lotkaFixedPoint(0.24, 0.34, 0.11, 0.34)
    expect(fp.prey).toBeCloseTo(0.11 / 0.34, 6)
    expect(fp.pred).toBeCloseTo(0.24 / 0.34, 6)
  })

  it('guards non-positive or non-finite parameters in lotkaFixedPoint', () => {
    expect(lotkaFixedPoint(0, 0.3, 0.1, 0.3)).toEqual({ prey: 0, pred: 0 })
    expect(lotkaFixedPoint(0.2, -0.3, 0.1, 0.3)).toEqual({ prey: 0, pred: 0 })
    expect(lotkaFixedPoint(0.2, 0.3, Number.NaN, 0.3)).toEqual({ prey: 0, pred: 0 })
  })

  it('counts empty, prey, and predator cells accurately', () => {
    const grid = new Uint8Array([0, 1, 1, 2, 0, 2, 1, 0, 0])
    expect(latticeCounts(grid)).toEqual({ empty: 4, prey: 3, pred: 2 })
    expect(latticeCounts([])).toEqual({ empty: 0, prey: 0, pred: 0 })
  })
})

describe('PredatorPreyLattice contract & renderer', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map((c) => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl).toBeDefined()
      if (ctrl && ctrl.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      }
    }
  })

  it.each<[number, number, EffectTheme]>([
    [640, 360, { bg: '#0a0a0c', fg: '#ececf0' }],
    [360, 360, { bg: '#f6f4ef', fg: '#18181b' }],
    [136, 102, { bg: '#0a0a0c', fg: '#ececf0' }],
    [4, 4, { bg: '#0a0a0c', fg: '#ececf0' }],
  ])('renders cleanly at %d×%d without throwing', (w, h, theme) => {
    const mock = createMockCtx()
    const renderer = PredatorPreyLattice.createRenderer(mock.ctx, { w, h, dpr: 1 }, theme)
    for (let f = 0; f < 30; f++) {
      renderer.step(f * 16, defaults)
    }
    if (w >= 8 && h >= 8) {
      expect(mock.stats.putImageCalls).toBe(30)
    }
    if (w >= 360) {
      expect(mock.stats.fillTextCalls).toBeGreaterThan(0)
    }
  })
})
