import { describe, expect, it } from 'vitest'
import { LangtonsAntTurmites, controls, defaults, stepAnt } from './langtons-ant-turmites'
import type { ControlSpec, EffectTheme } from '@/lib/lab/types'

function mockCtx() {
  const state: Record<string, unknown> = { globalAlpha: 1 }
  const stack: Record<string, unknown>[] = []
  let textCount = 0
  let blitCount = 0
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
          blitCount++
        }
      }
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
  return { ctx, getTextCount: () => textCount, getBlitCount: () => blitCount }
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

describe('langtons-ant-turmites', () => {
  it('turns, flips state, advances, and wraps toroidally in stepAnt', () => {
    const w = 8
    const h = 8
    const grid = new Uint8Array(w * h)

    // Start at (7, 0) facing North (0) on state 0 with 'RL':
    // turns Right -> East (1), flips (7,0) to 1, wraps x=7+1 -> 0
    const s1 = stepAnt(7, 0, 0, grid, w, h, 'RL')
    expect(s1).toEqual({ x: 0, y: 0, dir: 1, prevState: 0, nextState: 1 })
    expect(grid[0 * w + 7]).toBe(1)

    // Place state 1 at (0, 0) and step with 'RL':
    // turns Left -> North (0), flips (0,0) back to 0, wraps y=0-1 -> 7
    grid[0] = 1
    const s2 = stepAnt(0, 0, 1, grid, w, h, 'RL')
    expect(s2).toEqual({ x: 0, y: 7, dir: 0, prevState: 1, nextState: 0 })
    expect(grid[0]).toBe(0)
  })

  it('cycles multi-state turmite tile colours modulo rule length', () => {
    const grid = new Uint8Array(25)
    grid[12] = 2 // centre (2,2) in state 2
    const res = stepAnt(2, 2, 0, grid, 5, 5, 'LLRR')
    // rule[2] === 'R' -> dir = 1 (East), state 2 -> 3
    expect(res.dir).toBe(1)
    expect(res.prevState).toBe(2)
    expect(res.nextState).toBe(3)
    expect(grid[12]).toBe(3)

    // State 3 wraps back to 0
    const res2 = stepAnt(2, 2, 1, grid, 5, 5, 'LLRR')
    expect(res2.nextState).toBe(0)
    expect(grid[12]).toBe(0)
  })

  it('enters the 104-step diagonal highway on classic RL', () => {
    const w = 160
    const h = 160
    const grid = new Uint8Array(w * h)
    let x = 80
    let y = 80
    let dir = 0
    for (let i = 0; i < 10500; i++) {
      const r = stepAnt(x, y, dir, grid, w, h, 'RL')
      x = r.x
      y = r.y
      dir = r.dir
    }
    const x0 = x
    const y0 = y
    for (let i = 0; i < 104; i++) {
      const r = stepAnt(x, y, dir, grid, w, h, 'RL')
      x = r.x
      y = r.y
      dir = r.dir
    }
    const dx1 = x - x0
    const dy1 = y - y0
    expect(Math.abs(dx1)).toBe(2)
    expect(Math.abs(dy1)).toBe(2)

    const x1 = x
    const y1 = y
    for (let i = 0; i < 104; i++) {
      const r = stepAnt(x, y, dir, grid, w, h, 'RL')
      x = r.x
      y = r.y
      dir = r.dir
    }
    expect(x - x1).toBe(dx1)
    expect(y - y1).toBe(dy1)
  })

  it('matches every default key with an in-range control', () => {
    for (const [key, val] of Object.entries(defaults)) {
      const ctrl = controls.find(c => c.key === key)
      expect(ctrl).toBeDefined()
      assertControlMatches(ctrl!, val)
    }
  })

  it('renders cleanly across rules, palettes, narrow 360px layout, and tiny sizes', () => {
    const themes: EffectTheme[] = [
      { bg: '#0a0a0c', fg: '#ececf0' },
      { bg: '#faf9f5', fg: '#16161a' },
    ]
    for (const theme of themes) {
      for (const rule of ['RL', 'LLRR', 'RLR', 'RRLR']) {
        const { ctx, getTextCount, getBlitCount } = mockCtx()
        const r = LangtonsAntTurmites.createRenderer(ctx, { w: 360, h: 360, dpr: 1 }, theme)
        for (let f = 0; f < 10; f++) {
          r.step(f * 16, { ...defaults, rule, palette: f % 2 === 0 ? 'mineral' : 'indigo' })
        }
        expect(getBlitCount()).toBe(10)
        expect(getTextCount()).toBeGreaterThan(0)
      }
    }

    const { ctx, getBlitCount } = mockCtx()
    LangtonsAntTurmites.createRenderer(ctx, { w: 20, h: 20, dpr: 1 }).step(16, defaults)
    expect(getBlitCount()).toBe(0)
  })
})
