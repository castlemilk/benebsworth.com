import { describe, expect, it } from 'vitest'
import { CoralDla, controls, defaults, fractalDimensionEstimate } from './coral-dla'
import type { EffectTheme } from '@/lib/lab/types'

function createMockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  let putImageCalls = 0
  const texts: string[] = []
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
        return (text: string, x: number, y: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite text coord')
          texts.push(text)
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
    texts,
    get putImageCalls() {
      return putImageCalls
    },
  }
}

describe('coral-dla helpers', () => {
  it('computes mass-radius fractal dimension D = ln(N) / ln(Rg)', () => {
    // If N = Rg^1.71, D should equal 1.71
    const rg = 25
    const n = Math.pow(rg, 1.71)
    expect(fractalDimensionEstimate(n, rg)).toBeCloseTo(1.71, 6)
  })

  it('guards small or invalid inputs in fractalDimensionEstimate', () => {
    expect(fractalDimensionEstimate(1, 10)).toBe(0)
    expect(fractalDimensionEstimate(100, 1)).toBe(0)
    expect(fractalDimensionEstimate(100, 0)).toBe(0)
    expect(fractalDimensionEstimate(-5, 10)).toBe(0)
    expect(fractalDimensionEstimate(Number.NaN, 10)).toBe(0)
  })
})

describe('CoralDla contract & renderer', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map((c) => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl).toBeDefined()
      if (ctrl && ctrl.type === 'range') {
        expect(typeof val).toBe('number')
        expect(val as number).toBeGreaterThanOrEqual(ctrl.min)
        expect(val as number).toBeLessThanOrEqual(ctrl.max)
      } else if (ctrl && ctrl.type === 'select') {
        expect(ctrl.options.some((opt) => opt.value === val)).toBe(true)
      }
    }
  })

  it.each(['point', 'line', 'ring'])('grows a cluster cleanly in %s seed mode', (seedMode) => {
    const mock = createMockCtx()
    const renderer = CoralDla.createRenderer(mock.ctx, { w: 480, h: 360, dpr: 1 })
    for (let f = 0; f < 15; f++) {
      mock.texts.length = 0
      renderer.step(f * 16, { ...defaults, seedMode, speed: 20 })
    }
    const hud = mock.texts.find((t) => t.startsWith('DLA'))
    expect(hud).toBeDefined()
    expect(mock.putImageCalls).toBe(15)
  })

  it.each<[number, number, EffectTheme]>([
    [640, 360, { bg: '#0a0a0c', fg: '#ececf0' }],
    [360, 360, { bg: '#f6f4ef', fg: '#18181b' }],
    [136, 102, { bg: '#0a0a0c', fg: '#ececf0' }],
    [4, 4, { bg: '#0a0a0c', fg: '#ececf0' }],
  ])('renders cleanly at %d×%d without throwing', (w, h, theme) => {
    const mock = createMockCtx()
    const renderer = CoralDla.createRenderer(mock.ctx, { w, h, dpr: 1 }, theme)
    for (let f = 0; f < 10; f++) {
      renderer.step(f * 16, defaults)
    }
    if (w >= 8 && h >= 8) {
      expect(mock.putImageCalls).toBe(10)
    }
  })
})
