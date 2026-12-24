import { describe, expect, it } from 'vitest'
import {
  BuffonNeedle,
  controls,
  defaults,
  estimatePi,
  needleCrosses,
} from './buffon-needle'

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

describe('BuffonNeedle pure math helpers', () => {
  it('detects plank crossings accurately across angles and offsets', () => {
    const spacing = 100
    const halfLen = 40 // ratio 0.8

    // Horizontal needle midway between lines never crosses
    expect(needleCrosses(50, 0, halfLen, spacing)).toBe(false)
    // Vertical needle at y = 50 with halfLen = 40 < 50 does not reach 0 or 100
    expect(needleCrosses(50, Math.PI / 2, halfLen, spacing)).toBe(false)
    // Vertical needle at y = 30 reaches 0 (30 <= 40)
    expect(needleCrosses(30, Math.PI / 2, halfLen, spacing)).toBe(true)
    // Vertical needle at y = 70 reaches 100 (distance 30 <= 40)
    expect(needleCrosses(70, Math.PI / 2, halfLen, spacing)).toBe(true)
    // Full-length needle (halfLen = 50) vertical at midpoint touches lines
    expect(needleCrosses(50, Math.PI / 2, 50, spacing)).toBe(true)
    // Diagonal needle at 30 deg: vertical reach = 40 * 0.5 = 20
    expect(needleCrosses(19, Math.PI / 6, halfLen, spacing)).toBe(true)
    expect(needleCrosses(21, Math.PI / 6, halfLen, spacing)).toBe(false)
    // Handles periodic plank offsets and invalid inputs
    expect(needleCrosses(230, Math.PI / 2, halfLen, spacing)).toBe(true)
    expect(needleCrosses(50, Math.PI / 2, halfLen, 0)).toBe(false)
  })

  it('estimates π from ratio, total drops, and hits', () => {
    // Exact expectation: H / N = 2 * ratio / π => π̂ = 2 * ratio * N / H
    const ratio = 0.8
    const total = 10_000
    const expectedHits = (2 * ratio * total) / Math.PI
    expect(estimatePi(ratio, total, expectedHits)).toBeCloseTo(Math.PI, 10)
    expect(estimatePi(1.0, 1000, 637)).toBeCloseTo(3.1397, 3)
    expect(Number.isNaN(estimatePi(0.8, 100, 0))).toBe(true)
    expect(Number.isNaN(estimatePi(0, 100, 50))).toBe(true)
  })

  it('matches the analytical crossing probability 2ℓ/(πt) over a deterministic grid', () => {
    const spacing = 1
    const ratio = 0.8
    const halfLen = ratio / 2
    const ny = 100
    const na = 100
    let hits = 0
    for (let iy = 0; iy < ny; iy++) {
      const y = ((iy + 0.5) / ny) * spacing
      for (let ia = 0; ia < na; ia++) {
        const a = ((ia + 0.5) / na) * Math.PI
        if (needleCrosses(y, a, halfLen, spacing)) hits++
      }
    }
    const piEst = estimatePi(ratio, ny * na, hits)
    expect(Math.abs(piEst - Math.PI)).toBeLessThan(0.01)
  })
})

describe('BuffonNeedle contract and renderer', () => {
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
  ])('renders cleanly at %dx%d across frames', (w, h, theme) => {
    const { ctx, fills, texts } = makeMockCtx()
    const renderer = BuffonNeedle.createRenderer(ctx, { w, h, dpr: 1 }, theme)
    for (let f = 0; f < 30; f++) {
      renderer.step(f * 16, defaults)
    }
    expect(fills).toContain(theme.bg)
    expect(texts.some(t => t.startsWith('π̂ ='))).toBe(true)
    expect(texts.some(t => t.startsWith('N='))).toBe(true)
  })
})
