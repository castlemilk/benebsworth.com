import { describe, expect, it } from 'vitest'
import {
  MaxwellBoltzmannEffusion,
  controls,
  defaults,
  grahamRateRatio,
  rmsSpeedRatio,
} from './maxwell-boltzmann-effusion'

function makeMockCtx() {
  const fills: string[] = []
  const texts: string[] = []
  const state: Record<string, unknown> = { globalAlpha: 1, fillStyle: '', strokeStyle: '' }
  const stack: Record<string, unknown>[] = []
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'fillRect') return (x: number, y: number, w: number, h: number) => {
        if (![x, y, w, h].every(Number.isFinite)) throw new Error('Non-finite fillRect')
        fills.push(String(target.fillStyle))
      }
      if (key === 'arc') return (x: number, y: number, r: number) => {
        if (![x, y, r].every(Number.isFinite) || r < 0) throw new Error('Invalid arc')
      }
      if (key === 'moveTo' || key === 'lineTo') return (x: number, y: number) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite path point')
      }
      if (key === 'fillText') return (text: string, x: number, y: number) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite fillText')
        texts.push(text)
      }
      if (key === 'measureText') return (text: string) => ({ width: text.length * 6 })
      if (key === 'save') return () => stack.push({ ...target })
      if (key === 'restore') return () => Object.assign(target, stack.pop())
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, fills, texts }
}

describe('MaxwellBoltzmannEffusion pure chemistry helpers', () => {
  it('computes Graham effusion rate ratio √(m_heavy / m_light)', () => {
    // He (4 u) vs CH4 (16 u) -> √4 = 2
    expect(grahamRateRatio(4, 16)).toBeCloseTo(2, 10)
    // He (4 u) vs Ar (40 u) -> √10 ≈ 3.1623
    expect(grahamRateRatio(4, 40)).toBeCloseTo(Math.sqrt(10), 10)
    // He (4 u) vs SO2 (64 u) -> √16 = 4
    expect(grahamRateRatio(4, 64)).toBeCloseTo(4, 10)
    // Equal masses -> ratio 1
    expect(grahamRateRatio(28, 28)).toBeCloseTo(1, 10)
    // Invalid non-positive masses
    expect(Number.isNaN(grahamRateRatio(0, 40))).toBe(true)
    expect(Number.isNaN(grahamRateRatio(4, -10))).toBe(true)
  })

  it('matches RMS speed ratio to Graham rate ratio at equal kinetic temperature', () => {
    for (const m2 of [16, 28, 40, 64, 84]) {
      expect(rmsSpeedRatio(4, m2)).toBeCloseTo(grahamRateRatio(4, m2), 10)
      // Verify equipartition: m1 * (v1/v2)^2 === m2
      const ratio = rmsSpeedRatio(4, m2)
      expect(4 * ratio * ratio).toBeCloseTo(m2, 10)
    }
    expect(Number.isNaN(rmsSpeedRatio(-4, 40))).toBe(true)
  })
})

describe('MaxwellBoltzmannEffusion contract and renderer', () => {
  it('matches every default key to an in-range control', () => {
    const byKey = new Map(controls.map(c => [c.key, c]))
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = byKey.get(key)
      expect(ctrl).toBeDefined()
      if (ctrl?.type === 'range') {
        expect(val).toBeGreaterThanOrEqual(ctrl.min)
        expect(val).toBeLessThanOrEqual(ctrl.max)
      }
    }
  })

  it.each([
    [360, 360, { bg: '#0a0a0c', fg: '#ececf0' }],
    [640, 360, { bg: '#f7f6f2', fg: '#16161a' }],
  ])('renders cleanly at %dx%d across frames and temperature changes', (w, h, theme) => {
    const { ctx, fills, texts } = makeMockCtx()
    const renderer = MaxwellBoltzmannEffusion.createRenderer(ctx, { w, h, dpr: 1 }, theme)
    for (let f = 0; f < 40; f++) {
      const params = f > 20 ? { ...defaults, temperature: 2.0 } : defaults
      renderer.step(f * 16, params)
    }
    expect(fills).toContain(theme.bg)
    expect(texts.some(t => t.includes('√(m₂/m₁)'))).toBe(true)
    expect(texts.some(t => t.includes('He 4u'))).toBe(true)
  })
})
