import { describe, expect, it } from 'vitest'
import {
  HopfieldMemory,
  controls,
  defaults,
  hebbianWeights,
  hopfieldEnergy,
} from './hopfield-memory'
import type { ControlSpec, EffectTheme } from '@/lib/lab/types'

function mockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  const stack: Record<string, unknown>[] = []
  let textCount = 0
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'arc') {
        return (_x: number, _y: number, r: number) => {
          if (!Number.isFinite(r) || r < 0) throw new Error(`Invalid arc radius: ${r}`)
        }
      }
      if (key === 'fillText') {
        return () => {
          textCount++
        }
      }
      if (key === 'measureText') return (t: string) => ({ width: t.length * 6 })
      if (key === 'save') return () => stack.push({ ...target })
      if (key === 'restore') return () => Object.assign(target, stack.pop() ?? {})
      return key in target ? target[key] : () => {}
    },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, getTextCount: () => textCount }
}

function assertControlMatches(control: ControlSpec, val: unknown) {
  if (control.type === 'range') {
    expect(typeof val).toBe('number')
    expect(val as number).toBeGreaterThanOrEqual(control.min)
    expect(val as number).toBeLessThanOrEqual(control.max)
  } else if (control.type === 'select') {
    expect(control.options.some(o => o.value === val)).toBe(true)
  } else if (control.type === 'toggle') {
    expect(typeof val).toBe('boolean')
  }
}

describe('hopfield-memory', () => {
  it('builds symmetric zero-diagonal Hebbian weights', () => {
    const p1 = [1, -1, 1, -1]
    const p2 = [1, 1, -1, -1]
    const W = hebbianWeights([p1, p2])
    expect(W.length).toBe(16)
    for (let i = 0; i < 4; i++) {
      expect(W[i * 4 + i]).toBe(0)
      for (let j = 0; j < 4; j++) {
        expect(W[i * 4 + j]).toBeCloseTo(W[j * 4 + i], 12)
      }
    }
    // W_01 = (1*(-1) + 1*1)/4 = 0; W_03 = (1*(-1) + 1*(-1))/4 = -0.5
    expect(W[0 * 4 + 1]).toBeCloseTo(0, 12)
    expect(W[0 * 4 + 3]).toBeCloseTo(-0.5, 12)
  })

  it('strictly decreases or preserves Lyapunov energy on asynchronous updates', () => {
    // Two orthogonal 8-bit patterns
    const p1 = [1, 1, 1, 1, -1, -1, -1, -1]
    const p2 = [1, 1, -1, -1, 1, 1, -1, -1]
    const W = hebbianWeights([p1, p2])
    const s = Int8Array.from([1, -1, 1, -1, -1, 1, -1, -1]) // corrupted p1

    let prevE = hopfieldEnergy(s, W)
    for (let sweep = 0; sweep < 3; sweep++) {
      for (let i = 0; i < s.length; i++) {
        let field = 0
        for (let j = 0; j < s.length; j++) field += W[i * s.length + j] * s[j]
        s[i] = field >= 0 ? 1 : -1
        const nextE = hopfieldEnergy(s, W)
        expect(nextE).toBeLessThanOrEqual(prevE + 1e-12)
        prevE = nextE
      }
    }
    // Should settle in the lower-energy stored attractor p1
    expect(hopfieldEnergy(p1, W)).toBeLessThan(0)
    expect(prevE).toBeCloseTo(hopfieldEnergy(p1, W), 8)
  })

  it('matches every default key with an in-range control', () => {
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = controls.find(c => c.key === key)
      expect(ctrl).toBeDefined()
      assertControlMatches(ctrl!, val)
    }
  })

  it('renders cleanly across pattern counts, themes, narrow 360px layout, and tiny sizes', () => {
    const themes: EffectTheme[] = [
      { bg: '#0a0a0c', fg: '#ececf0' },
      { bg: '#faf9f5', fg: '#16161a' },
    ]
    for (const theme of themes) {
      const { ctx, getTextCount } = mockCtx()
      const r = HopfieldMemory.createRenderer(ctx, { w: 360, h: 360, dpr: 1 }, theme)
      for (let f = 0; f < 40; f++) {
        r.step(f * 30, { ...defaults, patterns: f < 20 ? 4 : 9, showWeights: f % 2 === 0 })
      }
      expect(getTextCount()).toBeGreaterThan(0)
    }

    const { ctx, getTextCount } = mockCtx()
    HopfieldMemory.createRenderer(ctx, { w: 10, h: 10, dpr: 1 }).step(16, defaults)
    expect(getTextCount()).toBe(0)
  })
})
