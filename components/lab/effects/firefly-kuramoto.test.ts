import { describe, expect, it } from 'vitest'
import {
  FireflyKuramoto,
  controls,
  defaults,
  kuramotoCriticalK,
  kuramotoOrderParameter,
} from './firefly-kuramoto'
import type { EffectTheme } from '@/lib/lab/types'

function createMockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  const texts: string[] = []
  const ctx = new Proxy(state, {
    get(target, key: string) {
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
  return { ctx, texts }
}

describe('firefly-kuramoto helpers', () => {
  it('computes order parameter r=1 for identical phases and r≈0 for uniform phases', () => {
    const aligned = kuramotoOrderParameter([0.7, 0.7, 0.7, 0.7])
    expect(aligned.r).toBeCloseTo(1, 6)
    expect(aligned.psi).toBeCloseTo(0.7, 6)

    const n = 20
    const uniform = Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2)
    const incoherent = kuramotoOrderParameter(uniform)
    expect(incoherent.r).toBeLessThan(1e-6)
  })

  it('handles empty phase arrays cleanly', () => {
    expect(kuramotoOrderParameter([])).toEqual({ r: 0, psi: 0 })
  })

  it('computes analytical Lorentzian critical coupling Kc = 2γ', () => {
    expect(kuramotoCriticalK(0.6)).toBeCloseTo(1.2, 6)
    expect(kuramotoCriticalK(0)).toBe(0)
    expect(kuramotoCriticalK(-0.5)).toBe(0)
    expect(kuramotoCriticalK(Number.NaN)).toBe(0)
  })
})

describe('FireflyKuramoto contract & dynamics', () => {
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

  it('synchronises strongly when coupling K is well above Kc', () => {
    const mock = createMockCtx()
    const renderer = FireflyKuramoto.createRenderer(mock.ctx, { w: 600, h: 360, dpr: 1 })
    const strongParams = { ...defaults, coupling: 3.6, spread: 0.4, speed: 2.0 }
    for (let f = 0; f < 160; f++) {
      mock.texts.length = 0
      renderer.step(f * 32, strongParams)
    }
    const rText = mock.texts.find((t) => t.startsWith('r(t) = '))
    expect(rText).toBeDefined()
    const rVal = parseFloat(rText!.replace('r(t) = ', ''))
    expect(rVal).toBeGreaterThan(0.8)
  })

  it.each<[number, number, EffectTheme]>([
    [640, 360, { bg: '#0a0a0c', fg: '#ececf0' }],
    [360, 360, { bg: '#f6f4ef', fg: '#18181b' }],
    [136, 102, { bg: '#0a0a0c', fg: '#ececf0' }],
    [4, 4, { bg: '#0a0a0c', fg: '#ececf0' }],
  ])('renders cleanly at %d×%d without throwing', (w, h, theme) => {
    const mock = createMockCtx()
    const renderer = FireflyKuramoto.createRenderer(mock.ctx, { w, h, dpr: 1 }, theme)
    for (let f = 0; f < 25; f++) {
      renderer.step(f * 16, defaults)
    }
    if (w >= 360) {
      expect(mock.texts.length).toBeGreaterThan(0)
    }
  })
})
