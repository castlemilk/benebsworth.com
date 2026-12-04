import { describe, expect, it } from 'vitest'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { frameAt } from '../models/supercoiling'
import type { SpatialParams } from '../types'
import { WORLD_SCALE, lesson, stills } from './supercoiling'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
const fractions = [0, 0.2, 0.5, 0.8, 1]
const text = (p: SpatialParams, fraction: number) => lesson.readouts(p, fraction).map(r => `${r.label}: ${r.value}`).join('\n')

describe('supercoiling lesson contract', () => {
  it('is registered under the collection slugs and opens on a named stop', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === lesson.slug)
    expect(study?.blogSlug).toBe(lesson.blogSlug)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and on the control steps', () => {
    for (const p of states) for (const control of lesson.controls) {
      expect(p[control.key]).toBeGreaterThanOrEqual(control.min)
      expect(p[control.key]).toBeLessThanOrEqual(control.max)
      const steps = (p[control.key] - control.min) / control.step
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
    }
    for (const preset of lesson.presets) for (const key of Object.keys(preset.params)) expect(lesson.controls.some(c => c.key === key)).toBe(true)
  })

  it('builds finite geometry within the stage and the object budgets, for presets and control extremes', () => {
    const all = [...states]
    for (const c of lesson.controls) for (const value of [c.min, c.max]) all.push({ ...lesson.defaults, [c.key]: value })
    for (const p of all) for (const fraction of fractions) {
      const frame = lesson.build(p, fraction * TAU)
      const vertices = [...frame.lines.flatMap(l => l.points), ...(frame.points ?? []).map(v => v.position), ...(frame.surfaces ?? []).flatMap(s => s.vertices)]
      expect(vertices.length).toBeGreaterThan(500)
      expect(vertices.every(v => v.every(n => Number.isFinite(n) && Math.abs(n) <= 3.2))).toBe(true)
      expect(frame.lines.length).toBeLessThan(300)
      expect((frame.points ?? []).length).toBeLessThan(150)
      expect((frame.surfaces ?? []).reduce((sum, s) => sum + s.indices.length / 3, 0)).toBeLessThan(6000)
      for (const s of frame.surfaces ?? []) expect(s.indices.every(i => Number.isInteger(i) && i >= 0 && i < s.vertices.length)).toBe(true)
    }
  })

  it('is deterministic and uses exactly the legend colours', () => {
    for (const p of states) {
      expect(JSON.stringify(lesson.build(p, 2.1))).toBe(JSON.stringify(lesson.build(p, 2.1)))
      expect(text(p, 0.3)).toBe(text(p, 0.3))
    }
    const frame = lesson.build(lesson.defaults, Math.PI)
    const used = new Set([...frame.lines.map(l => l.color), ...(frame.surfaces ?? []).map(s => s.color), ...(frame.points ?? []).map(q => q.color)])
    expect([...used].sort()).toEqual(lesson.legend.map(entry => entry.color).sort())
  })

  it('keeps the contour length fixed: the drawn axis is 2π world radii long in every frame', () => {
    for (const p of states) for (const fraction of fractions) {
      const axis = lesson.build(p, fraction * TAU).lines.find(line => line.color === '#eff8ff')!.points
      const length = axis.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - axis[i][0], q[1] - axis[i][1], q[2] - axis[i][2]), 0)
      expect(length / (TAU * WORLD_SCALE)).toBeGreaterThan(0.999)
      expect(length / (TAU * WORLD_SCALE)).toBeLessThan(1.0001)
    }
  })

  it('returns non-empty readouts that respond to every control and to the timeline', () => {
    for (const p of states) for (const fraction of fractions) {
      const readouts = lesson.readouts(p, fraction)
      expect(readouts.length).toBeGreaterThanOrEqual(3)
      expect(readouts.length).toBeLessThanOrEqual(4)
      for (const r of readouts) { expect(r.label.length).toBeGreaterThan(0); expect(r.value.length).toBeGreaterThan(0); expect(r.value).not.toMatch(/NaN|Infinity|undefined/) }
    }
    for (const control of lesson.controls) {
      const other = lesson.defaults[control.key] === control.min ? control.max : control.min
      expect(text({ ...lesson.defaults, [control.key]: other }, 0.5)).not.toBe(text(lesson.defaults, 0.5))
    }
    expect(text(lesson.defaults, 0)).not.toBe(text(lesson.defaults, 0.5))
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))
  })

  it('shows the numbers the essay quotes on entry and at each stop', () => {
    const entry = text(lesson.defaults, 0.5)
    expect(entry).toContain('Wr −4.526 · ΔTw −1.474')
    expect(entry).toContain('−6.000 · edges link −6.000')
    expect(entry).toContain('26.35 E₀ = 72.9 kT, limbs 9.0 nm apart')
    expect(entry).toContain('n = 5.12, Wr/ΔLk = 0.75; ring buckles above |ΔLk| = 0.866')
    expect(entry).toContain('σ = −0.060')
    expect(text(lesson.defaults, 0)).toContain('Wr 0.000 · ΔTw −6.000')
    expect(text(lesson.defaults, 0)).toContain('73.00 E₀ = 201.8 kT')
    expect(text(lesson.defaults, 1)).toContain('Wr −6.597 · ΔTw 0.597')
    const below = { ...lesson.defaults, deltaLk: -1, stiffness: 1.5 }
    expect(text(below, 0.5)).toContain('flat ring, n = 0; ring buckles above |ΔLk| = 1.155')
    expect(text(below, 0.5)).toContain('Wr 0.000 · ΔTw −1.000')
    expect(text(below, 1)).toContain('Wr −1.674 · ΔTw 0.674')
    expect(text({ ...lesson.defaults, deltaLk: -1 }, 0.5)).toContain('n = 0.31, Wr/ΔLk = 0.13')
    expect(text({ ...lesson.defaults, aspectCap: 4 }, 0.5)).toContain('n = 2.43, Wr/ΔLk = 0.24')
    expect(text({ ...lesson.defaults, aspectCap: 4 }, 0.5)).toContain('Wr −1.432 · ΔTw −4.568')
    expect(text({ ...lesson.defaults, deltaLk: 4 }, 0.5)).toContain('Wr 2.767 · ΔTw 1.233')
    expect(text({ ...lesson.defaults, deltaLk: 0 }, 1)).toContain('Wr −0.786 · ΔTw 0.786')
    expect(text({ ...lesson.defaults, stiffness: 1.5 }, 0.5)).toContain('Wr/ΔLk = 0.68')
  })

  it('keeps Wr + ΔTw on ΔLk to the three decimals shown, in every reachable frame', () => {
    for (const p of states) for (const fraction of fractions) {
      const { state, linking } = frameAt(p.deltaLk, p.stiffness, p.aspectCap, fraction)
      expect(Math.abs(state.writhe + state.twist - p.deltaLk)).toBeLessThan(4e-4)
      expect(Math.abs(linking - p.deltaLk)).toBeLessThan(4e-4)
    }
  })

  it('names existing params and unique files in every still', () => {
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    expect(new Set(stills.map(still => still.name)).size).toBe(stills.length)
    for (const still of stills) {
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
      for (const [key, value] of Object.entries(still.params ?? {})) {
        const control = lesson.controls.find(c => c.key === key)
        expect(control).toBeDefined()
        expect(value).toBeGreaterThanOrEqual(control!.min)
        expect(value).toBeLessThanOrEqual(control!.max)
      }
    }
  })
})
