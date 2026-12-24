import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TitrationBufferSurfaceDiagram } from '../../../../components/lab/spatial/diagrams/titration-buffer-surface'
import {
  KW, VA_ML, fixed, idealStrongAcidPh, phAtVolume, speciation, titrationPoint, titrationState, volumeAtPh,
} from '../models/titration-buffer-surface'
import type { SpatialFrame, SpatialParams, Vec3 } from '../types'
import { STAGE_LIMIT, START, lesson, stills } from './titration-buffer-surface'

const TAU = 2 * Math.PI

const presets = lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))
const states: SpatialParams[] = [lesson.defaults, ...presets]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
states.push(
  { pka: 1, conc: 0.01, dropMl: 0.02 },
  { pka: 10, conc: 0.5, dropMl: 0.2 },
  { pka: 4.76, conc: 0.01, dropMl: 0.05 },
  { pka: 4.76, conc: 0.5, dropMl: 0.05 },
)

const fractions = [0, 0.25, 0.499, START, 0.501, 0.75, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')
const stateOf = (params: SpatialParams, fraction: number) =>
  titrationState({ pka: params.pka, conc: params.conc, dropMl: params.dropMl }, fraction)
const vertices = (frame: SpatialFrame): Vec3[] => [
  ...frame.lines.flatMap(line => line.points),
  ...(frame.points ?? []).map(point => point.position),
  ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
]

describe('Acid–base titration exact charge-balance model', () => {
  it('satisfies electroneutrality and exact V_b(pH) inversion to < 1e-10 across every preset and volume', () => {
    for (const params of states) {
      for (const vb of [0, 5, 12.5, 24.95, 25, 25.05, 35, 50]) {
        const pt = titrationPoint(params.pka, params.conc, vb)
        const vTot = VA_ML + vb
        const cNa = (params.conc * vb) / vTot
        const lhs = pt.hPlus + cNa
        const rhs = pt.ohMinus + pt.alphaA * pt.cTot
        expect(Math.abs(lhs - rhs)).toBeLessThan(1e-11)
        expect(pt.alphaHA + pt.alphaA).toBeCloseTo(1, 12)
        expect(pt.hPlus * pt.ohMinus).toBeCloseTo(KW, 24)
        // Closed-form V_b(pH) recovers exact V_b.
        expect(volumeAtPh(params.pka, params.conc, pt.ph)).toBeCloseTo(vb, 8)
      }
    }
  })

  it('matches analytical Van Slyke slope d(pH)/dV_b against central finite differences', () => {
    const eps = 1e-7
    for (const pka of [1, 3.75, 4.76, 9.21]) {
      for (const vb of [4, 12.5, 22, 25, 32]) {
        const pt = titrationPoint(pka, 0.1, vb)
        const fd = (phAtVolume(pka, 0.1, vb + eps) - phAtVolume(pka, 0.1, vb - eps)) / (2 * eps)
        expect(Math.abs(pt.slopePerMl - fd) / Math.max(1e-6, Math.abs(fd))).toBeLessThan(1e-5)
      }
    }
  })

  it('reproduces all exact headline numbers for acetic, strong, formic, HCN, and ideal strong acid', () => {
    const acetic = stateOf(presets[0], START)
    expect(acetic.start.ph).toBeCloseTo(2.883, 3)
    expect(acetic.halfEq.ph).toBeCloseTo(4.760, 3)
    expect(acetic.preDrop.ph).toBeCloseTo(7.457, 3)
    expect(acetic.equivalence.ph).toBeCloseTo(8.730, 3)
    expect(acetic.postDrop.ph).toBeCloseTo(10.001, 3)
    expect(acetic.cliffJumpPh).toBeCloseTo(2.544, 3)
    expect(acetic.halfEq.beta * 1000).toBeCloseTo(38.42, 2)
    expect(acetic.equivalence.beta * 1e6).toBeCloseTo(24.70, 2)
    expect(acetic.bufferCollapseRatio).toBeGreaterThan(1500)
    expect(acetic.idealStrongAcidJumpPh).toBeCloseTo(6.000, 3)
    expect(idealStrongAcidPh(0.1, 24.95)).toBeCloseTo(4.000, 3)
    expect(idealStrongAcidPh(0.1, 25.00)).toBeCloseTo(7.000, 3)
    expect(idealStrongAcidPh(0.1, 25.05)).toBeCloseTo(10.000, 3)

    const strong = stateOf(presets[1], START)
    expect(strong.start.ph).toBeCloseTo(1.209, 3)
    expect(strong.preDrop.ph).toBeCloseTo(4.176, 3)
    expect(strong.equivalence.ph).toBeCloseTo(7.088, 3)
    expect(strong.postDrop.ph).toBeCloseTo(10.000, 3)
    expect(strong.cliffJumpPh).toBeCloseTo(5.824, 3)
    expect(strong.equivalence.beta * 1e6).toBeCloseTo(0.56, 2)

    const formic = stateOf(presets[2], START)
    expect(formic.start.ph).toBeCloseTo(2.384, 3)
    expect(formic.halfEq.ph).toBeCloseTo(3.755, 3)
    expect(formic.preDrop.ph).toBeCloseTo(6.450, 3)
    expect(formic.equivalence.ph).toBeCloseTo(8.225, 3)
    expect(formic.postDrop.ph).toBeCloseTo(10.000, 3)
    expect(formic.cliffJumpPh).toBeCloseTo(3.550, 3)

    const hcn = stateOf(presets[3], START)
    expect(hcn.start.ph).toBeCloseTo(5.105, 3)
    expect(hcn.halfEq.ph).toBeCloseTo(9.210, 3)
    expect(hcn.preDrop.ph).toBeCloseTo(10.926, 3)
    expect(hcn.equivalence.ph).toBeCloseTo(10.951, 3)
    expect(hcn.postDrop.ph).toBeCloseTo(10.975, 3)
    expect(hcn.cliffJumpPh).toBeCloseTo(0.049, 3)

    const eqSpec = speciation(4.76, 4.76)
    expect(eqSpec.alphaHA).toBeCloseTo(0.5, 12)
    expect(eqSpec.alphaA).toBeCloseTo(0.5, 12)
  })
})

describe('Acid–base titration lesson contract', () => {
  it('defines valid controls, presets, stops, timelineLabel and camera', () => {
    expect(lesson.slug).toBe('titration-buffer-surface')
    expect(lesson.blogSlug).toBe('why-one-extra-drop-flips-a-titration-by-six-ph-units')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f59e0b')
    expect(lesson.diagram).toBe(TitrationBufferSurfaceDiagram)
    expect(lesson.timelineLabel?.startsWith('Animation timeline')).toBe(true)
    expect(lesson.inspectionStart).toBe(START)
    expect(lesson.stops?.length).toBe(5)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    for (const stop of lesson.stops ?? []) {
      expect(stop.fraction).toBeGreaterThanOrEqual(0)
      expect(stop.fraction).toBeLessThanOrEqual(1)
    }
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    expect(lesson.legend.length).toBeGreaterThanOrEqual(5)
    expect(lesson.explanation.length).toBeGreaterThan(200)
    expect(lesson.limitation.length).toBeGreaterThan(200)
  })

  it('keeps defaults and presets inside control ranges on whole steps and reacts to the first slider at 2π', () => {
    for (const control of lesson.controls) {
      expect(control.max).toBeGreaterThan(control.min)
      for (const params of [lesson.defaults, ...presets]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        const steps = (params[control.key] - control.min) / control.step
        expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9)
      }
    }
    expect(Object.keys(lesson.defaults).sort()).toEqual(lesson.controls.map(c => c.key).sort())
    expect(presets[0]).toEqual(lesson.defaults)

    const first = lesson.controls[0]
    expect(lesson.defaults[first.key]).toBeLessThan(first.max)
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, START)).not.toBe(text(lesson.defaults, START))
    expect(JSON.stringify(lesson.build(atMax, TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('builds finite geometry within ±3 world units and object budgets for every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const all = vertices(frame)
        expect(all.length).toBeGreaterThan(100)
        let maxAbs = 0
        for (const v of all) {
          if (!v.every(Number.isFinite)) maxAbs = Infinity
          maxAbs = Math.max(maxAbs, Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
        }
        expect(maxAbs).toBeLessThanOrEqual(STAGE_LIMIT)
        expect(frame.lines.length).toBeLessThanOrEqual(120)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(12)
        const triangles = (frame.surfaces ?? []).reduce((sum, surf) => sum + surf.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(1200)
      }
    }
  })

  it('uses only legend colours and shows every legend colour on entry', () => {
    const legend = new Set(lesson.legend.map(item => item.color))
    expect(legend.size).toBe(lesson.legend.length)
    const entry = lesson.build(lesson.defaults, START * TAU)
    const used = new Set([
      ...entry.lines.map(l => l.color),
      ...(entry.points ?? []).map(p => p.color),
      ...(entry.surfaces ?? []).map(s => s.color),
    ])
    for (const color of used) expect(legend.has(color)).toBe(true)
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports exact worked readouts for every preset and renders accessible plate and 3 stills', () => {
    const entry = text(lesson.defaults, START)
    expect(entry).toContain('Vb = 25.00 mL, pH = 8.73')
    expect(entry).toContain('ΔpH = 2.54 (7.46 → 10.00, pH_eq 8.73)')
    expect(entry).toContain('now 24.70 µM (half-eq 38.42 mM, eq 24.70 µM)')

    const half = text(lesson.defaults, 0.25)
    expect(half).toContain('Vb = 12.50 mL, pH = 4.76')
    expect(half).toContain('α_HA = 0.500, α_A⁻ = 0.500')

    const strong = text(presets[1], START)
    expect(strong).toContain('Vb = 25.00 mL, pH = 7.09')
    expect(strong).toContain('ΔpH = 5.82 (4.18 → 10.00, pH_eq 7.09)')

    const formic = text(presets[2], START)
    expect(formic).toContain('Vb = 25.00 mL, pH = 8.23')
    expect(formic).toContain('ΔpH = 3.55 (6.45 → 10.00, pH_eq 8.23)')

    const hcn = text(presets[3], START)
    expect(hcn).toContain('Vb = 25.00 mL, pH = 10.95')
    expect(hcn).toContain('ΔpH = 0.05 (10.93 → 10.97, pH_eq 10.95)')

    expect(stills).toHaveLength(3)
    expect(stills.filter(s => s.kind === 'scene')).toHaveLength(2)
    expect(stills.filter(s => s.kind === 'plate')).toHaveLength(1)

    for (const params of states) {
      const svg = renderToStaticMarkup(createElement(TitrationBufferSurfaceDiagram, { params, fraction: START }))
      expect(svg).not.toMatch(/NaN|Infinity|undefined/)
      expect(svg).toContain('role="img"')
      expect(svg).toContain('<title>')
      const s = stateOf(params, START)
      expect(svg).toContain(`pH = ${fixed(s.current.ph, 2)}`)
    }
  })
})
