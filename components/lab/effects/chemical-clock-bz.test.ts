import { describe, expect, it } from 'vitest'
import {
  ChemicalClockBz,
  barkleyStepCell,
  controls,
  defaults,
} from './chemical-clock-bz'

function makeMockCtx() {
  let putImageCount = 0
  const texts: string[] = []
  const state: Record<string, unknown> = { globalAlpha: 1, fillStyle: '', strokeStyle: '' }
  const stack: Record<string, unknown>[] = []
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'createImageData') return (w: number, h: number) => ({
        width: w,
        height: h,
        data: new Uint8ClampedArray(w * h * 4),
      })
      if (key === 'putImageData') return () => { putImageCount++ }
      if (key === 'fillRect') return (x: number, y: number, w: number, h: number) => {
        if (![x, y, w, h].every(Number.isFinite)) throw new Error('Non-finite fillRect')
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
  return { ctx, getPutCount: () => putImageCount, texts }
}

describe('ChemicalClockBz Barkley reaction-diffusion math', () => {
  it('keeps the resting state (0, 0) as a fixed point without diffusion', () => {
    const next = barkleyStepCell(0, 0, 0, 0.75, 0.04, 0.02, 0.004)
    expect(next.u).toBe(0)
    expect(next.v).toBe(0)
  })

  it('decays sub-threshold perturbations and amplifies super-threshold excitations', () => {
    const a = 0.75
    const b = 0.04
    const eps = 0.02
    const dt = 0.004
    // Threshold at v = 0 is u_th = b / a ≈ 0.0533
    const sub = barkleyStepCell(0.02, 0, 0, a, b, eps, dt)
    expect(sub.u).toBeLessThan(0.02)

    const sup = barkleyStepCell(0.2, 0, 0, a, b, eps, dt)
    expect(sup.u).toBeGreaterThan(0.2)
    expect(sup.v).toBeGreaterThan(0)
  })

  it('recovers when inhibitor v exceeds the excited threshold', () => {
    // At v = 0.7, u_th = (0.7 + 0.04) / 0.75 = 0.9867 > 0.85 => u drops
    const rec = barkleyStepCell(0.85, 0.7, 0, 0.75, 0.04, 0.02, 0.004)
    expect(rec.u).toBeLessThan(0.85)
    expect(rec.v).toBeGreaterThan(0.7) // v still chases u while u > v
  })

  it('clamps outputs cleanly to [0, 1] under strong diffusion', () => {
    const high = barkleyStepCell(0.95, 0.1, 100, 0.75, 0.04, 0.02, 0.01)
    expect(high.u).toBe(1)
    expect(high.v).toBeGreaterThanOrEqual(0)
    expect(high.v).toBeLessThanOrEqual(1)

    const low = barkleyStepCell(0.05, 0.5, -100, 0.75, 0.04, 0.02, 0.01)
    expect(low.u).toBe(0)
  })
})

describe('ChemicalClockBz contract and renderer', () => {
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
  ])('renders twin spirals and phase-plane inset at %dx%d', (w, h, theme) => {
    const { ctx, getPutCount, texts } = makeMockCtx()
    const renderer = ChemicalClockBz.createRenderer(ctx, { w, h, dpr: 1 }, theme)
    for (let f = 0; f < 10; f++) {
      renderer.step(f * 16, defaults)
    }
    expect(getPutCount()).toBe(10)
    expect(texts.some(t => t.startsWith('BZ · Barkley'))).toBe(true)
    expect(texts).toContain('u')
    expect(texts).toContain('v')
  })
})
