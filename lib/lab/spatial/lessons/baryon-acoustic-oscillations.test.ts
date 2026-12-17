import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BaryonAcousticOscillationsDiagram } from '../../../../components/lab/spatial/diagrams/baryon-acoustic-oscillations'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { DECOUPLING_FRACTION, EQUALITY_FRACTION, baoState } from '../models/baryon-acoustic-oscillations'
import type { SpatialParams } from '../types'
import { PHOTON_BREAKOUT_FRACTION, lesson, stills } from './baryon-acoustic-oscillations'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.15, EQUALITY_FRACTION, 0.5, DECOUPLING_FRACTION, PHOTON_BREAKOUT_FRACTION, 0.82, 0.95, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Baryon acoustic oscillations lesson contract', () => {
  it('matches the GRADUATE_STUDIES entry and defines controls, presets, stops and camera bounds', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'baryon-acoustic-oscillations')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('cosmology')
    expect(lesson.accent).toBe('#6366f1')
    expect(lesson.diagram).toBe(BaryonAcousticOscillationsDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.length).toBeGreaterThanOrEqual(2)
    expect(lesson.stops?.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control ranges and satisfies the first-slider E2E contract', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }

    // E2E contract: first non-choice control is a range slider whose default < max,
    // and moving it to max at inspectionStart changes both readouts and 3D geometry.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe(lesson.controls[0].key)
    const start = lesson.inspectionStart ?? 0
    const atDefault = lesson.defaults
    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    expect(atDefault[firstRange!.key]).toBeLessThan(firstRange!.max)
    expect(readoutText(atMax, start)).not.toBe(readoutText(atDefault, start))
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(atDefault, start * TAU)))
  })

  it('builds finite geometry strictly inside ±3.15 and within object budgets across all states and fractions', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = [
          ...frame.lines.flatMap(line => line.points),
          ...(frame.points ?? []).map(point => point.position),
          ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
        ]
        expect(vertices.length).toBeGreaterThan(100)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) {
            extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
          }
        }
        expect(extent).toBeLessThanOrEqual(3.15)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and averages well under 8 ms per tick for build + readouts', () => {
    const startPhase = DECOUPLING_FRACTION * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    lesson.build(lesson.defaults, startPhase)
    const started = performance.now()
    for (let i = 0; i < 30; i++) {
      const f = i / 29
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - started) / 30).toBeLessThan(8)
  })

  it('uses only legend colours across all frames, and shows every legend colour at inspectionStart', () => {
    const legendColors = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, EQUALITY_FRACTION, DECOUPLING_FRACTION, PHOTON_BREAKOUT_FRACTION, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legendColors.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const usedAtEntry = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(usedAtEntry.has(entry.color)).toBe(true)
  })

  it('reports verified worked numbers at entry, stops and presets and responds to every control', () => {
    const entry = readoutText(lesson.defaults, DECOUPLING_FRACTION)
    expect(entry).toContain('z = 1060 · 389.7 kyr')
    expect(entry).toContain('147.1 Mpc (frozen at z_drag)')
    expect(entry).toContain('0.451 c · R_b = 0.641')
    expect(entry).toContain('r_γ = 147.1 Mpc · σ_D = 11.1 Mpc')

    // Heavy baryon loading (max omegaB) slows c_s and shrinks r_s to 132.7 Mpc.
    const heavyBaryons = readoutText({ ...lesson.defaults, omegaB: 0.050 }, DECOUPLING_FRACTION)
    expect(heavyBaryons).toContain('132.7 Mpc (frozen at z_drag)')
    expect(heavyBaryons).toContain('0.370 c · R_b = 1.432')
    expect(heavyBaryons).toContain('σ_D = 7.3 Mpc')

    // Low-matter universe expands the frozen ruler past 150 Mpc to 167.2 Mpc.
    const lowMatter = readoutText({ ...lesson.defaults, omegaM: 0.08 }, DECOUPLING_FRACTION)
    expect(lowMatter).toContain('167.2 Mpc (frozen at z_drag)')

    // Ideal fluid toggle removes Silk damping.
    const idealFluid = readoutText({ ...lesson.defaults, silkDamping: 0 }, DECOUPLING_FRACTION)
    expect(idealFluid).toContain('σ_D = 0 (ideal)')

    // Timeline stops: equality and today.
    const atEq = readoutText(lesson.defaults, EQUALITY_FRACTION)
    expect(atEq).toContain('z = 3409 · 50.8 kyr')
    expect(atEq).toContain('62.3 Mpc (expanding)')
    const today = readoutText(lesson.defaults, 1)
    expect(today).toContain('z = 0 · 13.81 Gyr')
    expect(today).toContain('147.1 Mpc (BAO ruler)')
    expect(today).toContain('r_γ = 14.03 Gpc')

    // Photon breakout frame has clearly separated photon sphere inside 225 Mpc box.
    const breakout = baoState({ omegaB: lesson.defaults.omegaB, omegaM: lesson.defaults.omegaM, silkDamping: 1 }, PHOTON_BREAKOUT_FRACTION)
    expect(breakout.baryonRadiusMpc).toBeCloseTo(147.12, 1)
    expect(breakout.photonRadiusMpc).toBeGreaterThan(185)
    expect(breakout.photonRadiusMpc).toBeLessThan(220)

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('Infinity')
        }
      }
    }
  })

  it('renders a valid linked SVG plate with accessible title and exact values, and defines valid stills', () => {
    const defaultKeys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(defaultKeys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const svgEntry = renderToStaticMarkup(createElement(BaryonAcousticOscillationsDiagram, { params: lesson.defaults, fraction: DECOUPLING_FRACTION }))
    expect(svgEntry).toContain('r_s(z_drag): 147.1 Mpc')
    expect(svgEntry).toContain('naive c/√3: 165.4 Mpc')
    expect(svgEntry).toContain('c_s = 0.451 c · R_b = 0.641')
    expect(svgEntry).toContain('σ_D = 11.1 Mpc')
    expect(svgEntry).not.toContain('NaN')
    expect(svgEntry).not.toContain('Infinity')

    const svgHeavy = renderToStaticMarkup(createElement(BaryonAcousticOscillationsDiagram, { params: { ...lesson.defaults, omegaB: 0.050 }, fraction: DECOUPLING_FRACTION }))
    expect(svgHeavy).toContain('r_s(z_drag): 132.7 Mpc')
    expect(svgHeavy).toContain('c_s = 0.370 c · R_b = 1.432')
    expect(svgHeavy).toContain('σ_D = 7.3 Mpc')
    expect(svgHeavy).not.toContain('NaN')

    for (const params of states) {
      for (const fraction of [0, EQUALITY_FRACTION, DECOUPLING_FRACTION, 1]) {
        const svg = renderToStaticMarkup(createElement(BaryonAcousticOscillationsDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }
  })
})
