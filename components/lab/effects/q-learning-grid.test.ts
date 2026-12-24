import { describe, expect, it } from 'vitest'
import { QLearningGrid, controls, defaults, qBellmanUpdate } from './q-learning-grid'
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
      if (key === 'measureText') {
        return (t: string) => ({ width: t.length * 6 })
      }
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

describe('q-learning-grid', () => {
  it('computes exact Bellman Q-learning backups', () => {
    // Q' = Q + α (r + γ maxNextQ - Q)
    expect(qBellmanUpdate(0, 10, 0, 0.5, 0.9)).toBeCloseTo(5, 10)
    expect(qBellmanUpdate(2, -1, 10, 0.3, 0.95)).toBeCloseTo(2 + 0.3 * (-1 + 9.5 - 2), 10)
    // α = 1 jumps directly to the TD target
    expect(qBellmanUpdate(-5, 4, 8, 1, 0.5)).toBeCloseTo(8, 10)
    // α = 0 leaves Q unchanged
    expect(qBellmanUpdate(3.25, -40, 20, 0, 0.99)).toBeCloseTo(3.25, 10)
  })

  it('converges toward the Bellman fixed point on repeated backups', () => {
    let q = 0
    const reward = -1
    const maxNextQ = 15
    const gamma = 0.9
    const target = reward + gamma * maxNextQ
    for (let i = 0; i < 60; i++) {
      q = qBellmanUpdate(q, reward, maxNextQ, 0.25, gamma)
    }
    expect(q).toBeCloseTo(target, 5)
  })

  it('matches every default key with an in-range control', () => {
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = controls.find(c => c.key === key)
      expect(ctrl).toBeDefined()
      assertControlMatches(ctrl!, val)
    }
  })

  it('renders cleanly across worlds, themes, narrow 360px width, and degenerate sizes', () => {
    const themes: EffectTheme[] = [
      { bg: '#0a0a0c', fg: '#ececf0' },
      { bg: '#faf9f5', fg: '#16161a' },
    ]
    for (const theme of themes) {
      for (const world of ['cliff', 'maze', 'bridge']) {
        const { ctx, getTextCount } = mockCtx()
        const r = QLearningGrid.createRenderer(ctx, { w: 360, h: 360, dpr: 1 }, theme)
        for (let f = 0; f < 25; f++) {
          r.step(f * 16, { ...defaults, world })
        }
        expect(getTextCount()).toBeGreaterThan(0)
      }
    }

    // Tiny dimensions do not throw or render invalid geometry
    const { ctx, getTextCount } = mockCtx()
    QLearningGrid.createRenderer(ctx, { w: 20, h: 20, dpr: 1 }).step(16, defaults)
    expect(getTextCount()).toBe(0)
  })
})
