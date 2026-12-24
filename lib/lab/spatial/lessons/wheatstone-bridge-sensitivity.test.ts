import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { WheatstoneBridgeDiagram } from '../../../../components/lab/spatial/diagrams/wheatstone-bridge-sensitivity'
import {
  NOMINAL_R0, bridgeSurfaceVoltage, fixed, fullBridgeFormula, halfBridgeFormula,
  quarterBridgeFormula, solveBridge, wheatstoneState,
} from '../models/wheatstone-bridge-sensitivity'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, lesson, stills } from './wheatstone-bridge-sensitivity'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}
// Extreme corner cases: ±40% full-bridge under +20% supply drift and heavy Rg = R₀ loading.
states.push(
  { deltaPct: 40, config: 4, supplyDriftPct: 20, loadRatio: 1000 },
  { deltaPct: -40, config: 4, supplyDriftPct: 20, loadRatio: 1 },
  { deltaPct: -40, config: 1, supplyDriftPct: -20, loadRatio: 1 },
  { deltaPct: 0, config: 4, supplyDriftPct: -20, loadRatio: 2 },
)

const fractions = [0, 0.125, 0.25, 0.5, 0.75, 1]

const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Wheatstone bridge mathematical model', () => {
  it('matches exact open-circuit closed forms for quarter, half and full bridges', () => {
    for (const delta of [-0.4, -0.1, 0, 0.000001, 0.1, 0.4]) {
      const q = solveBridge(delta, 1, 10, 1000)
      const h = solveBridge(delta, 2, 10, 1000)
      const f = solveBridge(delta, 4, 10, 1000)

      expect(q.vTh).toBeCloseTo(quarterBridgeFormula(10, delta), 12)
      expect(h.vTh).toBeCloseTo(halfBridgeFormula(10, delta), 12)
      expect(f.vTh).toBeCloseTo(fullBridgeFormula(10, delta), 12)

      // Half-bridge and full-bridge are identically linear for every |δ| < 1.
      expect(h.nonlinearityPct).toBeCloseTo(0, 7)
      expect(f.nonlinearityPct).toBeCloseTo(0, 7)
    }

    // Quarter-bridge at δ = +10%, V_s = 10 V: V_th = 10/42 = 0.238095 V, error = −1/21 = −4.7619%.
    const q10 = solveBridge(0.1, 1, 10, 1000)
    expect(q10.vTh).toBeCloseTo(10 / 42, 12)
    expect(q10.vLinear).toBeCloseTo(0.25, 12)
    expect(q10.nonlinearityPct).toBeCloseTo(-100 / 21, 12)
    expect(q10.rTh).toBeCloseTo(NOMINAL_R0 * (1.1 / 2.1 + 0.5), 10)
    expect(fixed(q10.vTh, 4)).toBe('0.2381')
    expect(fixed(q10.nonlinearityPct, 2)).toBe('−4.76')

    // At 1 ppm (δ = 10⁻⁶) with V_s = 10 V, open-circuit sensitivity is 2.5 µV (quarter) and 10 µV (full).
    const qPpm = solveBridge(1e-6, 1, 10, 1e9)
    expect(qPpm.vTh * 1e6).toBeCloseTo(2.5, 5)
    expect(qPpm.nonlinearityPct).toBeCloseTo(-5e-5, 7)
  })

  it('rejects supply drift completely at balance (V_out = 0.0000 V for any V_s and Rg)', () => {
    for (const drift of [-20, 0, 20]) {
      for (const fraction of fractions) {
        const state = wheatstoneState({ deltaPct: 0, config: 1, supplyDriftPct: drift, loadRatio: 1000 }, fraction)
        expect(state.live.vTh).toBe(0)
        expect(state.live.vOut).toBe(0)
        expect(fixed(state.live.vOut, 4)).toBe('0.0000')
        expect(state.live.rTh).toBeCloseTo(NOMINAL_R0, 12)
      }
    }
    // Surface vanishes identically along the diagonal r_x = r_3.
    for (const r of [0.5, 0.75, 1.0, 1.25, 1.5]) {
      expect(bridgeSurfaceVoltage(r, r, 14.4, 2)).toBe(0)
    }
  })

  it('computes exact Thévenin loading attenuation when Rg = 2 R₀ on a full bridge', () => {
    const loaded = solveBridge(0.1, 4, 10, 2)
    expect(loaded.vTh).toBeCloseTo(1.0, 12)
    expect(loaded.rTh).toBeCloseTo(NOMINAL_R0 * 0.99, 12) // 346.5 Ω
    expect(loaded.vOut).toBeCloseTo(700 / (700 + 346.5), 12)
    expect(fixed(loaded.vOut, 4)).toBe('0.6689')
    expect(fixed(loaded.rTh, 2)).toBe('346.50')
    expect(fixed(loaded.loadingDropPct, 2)).toBe('−33.11')
  })
})

describe('Wheatstone bridge lesson contract', () => {
  it('defines valid metadata, controls, presets, stops, timeline label and stills', () => {
    expect(lesson.slug).toBe('wheatstone-bridge-sensitivity')
    expect(lesson.blogSlug).toBe('why-a-balanced-bridge-measures-one-part-in-a-million')
    expect(lesson.category).toBe('engineering')
    expect(lesson.accent).toBe('#f5a623')
    expect(lesson.diagram).toBe(WheatstoneBridgeDiagram)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.controls.length).toBe(4)
    expect(lesson.presets.length).toBe(4)
    expect(lesson.stops?.length).toBe(4)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.some(stop => stop.fraction === START)).toBe(true)

    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
        if (control.choices) {
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    // First slider at max changes both readouts and build(atMax, 2π).
    const first = lesson.controls[0]
    expect(first.choices).toBeUndefined()
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))

    // Stills contract: 2 scene + 1 plate.
    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)
  })

  it('builds finite 3D geometry inside ±3 world units using only legend colours', () => {
    const legendColors = new Set(lesson.legend.map(entry => entry.color))
    expect(legendColors.size).toBe(lesson.legend.length)

    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(80)
        let maxAbs = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxAbs = Infinity
          maxAbs = Math.max(maxAbs, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxAbs).toBeLessThanOrEqual(STAGE_LIMIT)
        const used = new Set([
          ...frame.lines.map(l => l.color),
          ...(frame.points ?? []).map(p => p.color),
          ...(frame.surfaces ?? []).map(s => s.color),
        ])
        for (const color of used) expect(legendColors.has(color)).toBe(true)
      }
    }

    // Entry frame uses every legend colour, and supply ripple visibly moves the scene.
    const entry = lesson.build(lesson.defaults, START * TAU)
    const entryColors = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const item of lesson.legend) expect(entryColors.has(item.color)).toBe(true)
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)),
    )
  })

  it('reports exact worked numbers on entry and presets, and renders an accessible SVG plate', () => {
    const entryText = text(lesson.defaults, START)
    expect(entryText).toContain('V_out = 0.2379 V (open-circuit V_th = 0.2381 V)')
    expect(entryText).toContain('−4.76% (linear V_lin = 0.2500 V)')
    expect(entryText).toContain('R_th = 358.33 Ω')

    const nullText = text(presets[1], 0.25)
    expect(nullText).toContain('V_out = 0.0000 V (open-circuit V_th = 0.0000 V)')
    expect(nullText).toContain('V_s = 14.40 V')

    const halfText = text(presets[2], START)
    expect(halfText).toContain('open-circuit V_th = 0.5000 V')
    expect(halfText).toContain('0.00% (linear V_lin = 0.5000 V)')

    const fullLoadedText = text(presets[3], START)
    expect(fullLoadedText).toContain('V_out = 0.6689 V (open-circuit V_th = 1.0000 V)')
    expect(fullLoadedText).toContain('R_th = 346.50 Ω (load −33.11%)')

    for (const params of states) {
      for (const fraction of [0, 0.25, 0.75]) {
        const svg = renderToStaticMarkup(createElement(WheatstoneBridgeDiagram, { params, fraction }))
        expect(svg).not.toMatch(/NaN|Infinity|undefined/)
        expect(svg).toContain('role="img"')
        expect(svg).toContain('<title>')
      }
    }
  })
})
