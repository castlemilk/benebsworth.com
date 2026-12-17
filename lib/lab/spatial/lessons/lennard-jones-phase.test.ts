import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LennardJonesPhaseDiagram } from '../../../../components/lab/spatial/diagrams/lennard-jones-phase'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { START_FRACTION } from '../models/lennard-jones-phase'
import type { SpatialParams } from '../types'
import { WORLD_SCALE, crystalToWorld, lesson, stills } from './lennard-jones-phase'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Extra corner combinations: compressed/stretched across all shell modes and temperature extremes.
  { spacing: 0.96, temperature: 0.5, shells: 2 },
  { spacing: 1.6, temperature: 5.0, shells: 2 },
  { spacing: 0.96, temperature: 5.0, shells: 1 },
  { spacing: 1.6, temperature: 0.5, shells: 1 },
  { spacing: 0.96, temperature: 0.5, shells: 0 },
  { spacing: 1.6, temperature: 5.0, shells: 0 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.13, 0.25, 0.5, 0.75, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Lennard-Jones crystal and virial gas lesson contract', () => {
  it('matches metadata, collection entry when registered, plate, stops and camera bounds', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'lennard-jones-phase')
    expect(lesson.slug).toBe('lennard-jones-phase')
    expect(lesson.blogSlug).toBe('two-exponents-predict-when-argon-melts-and-boils')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.title).toBe('Lennard-Jones crystal and virial gas')
    expect(lesson.category).toBe('chemistry')
    expect(lesson.accent).toBe('#f472b6')
    expect(lesson.diagram).toBe(LennardJonesPhaseDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control ranges and valid choices', () => {
    for (const control of lesson.controls) {
      for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
        expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
        expect(params[control.key]).toBeLessThanOrEqual(control.max)
        if (control.choices) {
          expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
        }
      }
    }
    for (const preset of lesson.presets) {
      for (const key of Object.keys(preset.params)) {
        expect(lesson.controls.some(control => control.key === key)).toBe(true)
      }
    }
  })

  it('builds finite geometry strictly inside ±3.15 and within object budgets across all states and frames', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = [
          ...frame.lines.flatMap(line => line.points),
          ...(frame.points ?? []).map(point => point.position),
          ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
        ]
        expect(vertices.length).toBeGreaterThan(50)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
        }
        expect(extent).toBeLessThanOrEqual(3.15)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms)', () => {
    const startPhase = START_FRACTION * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy: SpatialParams = { spacing: 1.6, temperature: 5.0, shells: 2 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default inspection frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, START_FRACTION * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, START_FRACTION * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('satisfies the first-slider E2E contract and reports worked numbers across presets and timeline', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('spacing')
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const entry = readoutText(lesson.defaults, START_FRACTION)
    const atMaxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = readoutText(atMaxParams, START_FRACTION)
    expect(atMax).not.toBe(entry)
    expect(JSON.stringify(lesson.build(atMaxParams, START_FRACTION * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, START_FRACTION * TAU)),
    )

    // Default FCC equilibrium entry (r/σ = 1.090, T* = 1.20, Full FCC shells).
    expect(entry).toContain('−8.610 ε (min −8.610 ε at 1.090 σ)')
    expect(entry).toContain('A₁₂ = 12.132, A₆ = 14.454 · F₁ +2.53, F₂ −0.99 ε/σ')
    expect(entry).toContain('−3.845 σ³ (rep +1.91, att −5.76 · T_B* = 3.42)')
    expect(entry).toContain('0.098 σ (9.0% of r')

    // Stretched crystal at max slider (r/σ = 1.600): weakens cohesive energy and flips 1st-shell force to attraction.
    expect(atMax).toContain('−1.637 ε (min −8.610 ε at 1.090 σ)')
    expect(atMax).toContain('F₁ −0.79, F₂ −0.08 ε/σ')
    expect(atMax).toContain('unstable tensile cage')

    // 1st-shell-only preset at r/σ = 1.122: misses distant-shell contraction and −2.610 ε of binding.
    const firstOnly = readoutText({ spacing: 1.122, temperature: 1.2, shells: 1 }, START_FRACTION)
    expect(firstOnly).toContain('−6.000 ε (min −6.000 ε at 1.122 σ)')
    expect(firstOnly).toContain('A₁₂ = 12.00, A₆ = 12.00')

    // Boyle gas preset (T* = 3.42): repulsion cancels attraction to within 0.001 σ³.
    const boyle = readoutText({ spacing: 1.09, temperature: 3.42, shells: 2 }, START_FRACTION)
    expect(boyle).toContain('+0.001 σ³ (rep +1.75, att −1.75 · T_B* = 3.42)')

    // Two-atom pair preset at r₀ = 1.122 σ, T* = 0.70.
    const pairPreset = readoutText({ spacing: 1.122, temperature: 0.7, shells: 0 }, START_FRACTION)
    expect(pairPreset).toContain('−1.000 ε (min −1.000 ε at 1.122 σ)')
    expect(pairPreset).toContain('−9.865 σ³')

    // Every state and fraction returns 3 to 4 finite readouts.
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

    // Timeline scrubbing visibly updates the 3D frame.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, START_FRACTION * TAU)),
    )
    expect(JSON.stringify(lesson.build(lesson.defaults, START_FRACTION * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)),
    )
  })

  it('maps crystal space to world space via a proper right-handed rotation', () => {
    const ex = crystalToWorld([1 / WORLD_SCALE, 0, 0])
    const ey = crystalToWorld([0, 1 / WORLD_SCALE, 0])
    const ez = crystalToWorld([0, 0, 1 / WORLD_SCALE])
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
  })

  it('renders an accessible ink-on-paper plate with zero NaN and valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.length).toBeLessThanOrEqual(3)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      for (const fraction of [0, START_FRACTION, 1]) {
        const svg = renderToStaticMarkup(createElement(LennardJonesPhaseDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(LennardJonesPhaseDiagram, { params: lesson.defaults, fraction: START_FRACTION }),
    )
    expect(defaultSvg).toContain('At spacing r/σ = 1.090, Full FCC shells cohesive energy u(r) = −8.610 ε per atom')
    expect(defaultSvg).toContain('second virial B₂* = −3.845 σ³ with Boyle zero at T_B* = 3.42.')
    expect(defaultSvg).toContain('Pair r₀ 1.122 (−1.00 ε)')
    expect(defaultSvg).toContain('FCC r_eq 1.090 (−8.61 ε)')

    const boyleSvg = renderToStaticMarkup(
      createElement(LennardJonesPhaseDiagram, { params: { spacing: 1.09, temperature: 3.42, shells: 2 }, fraction: START_FRACTION }),
    )
    expect(boyleSvg).toContain('At T* = 3.42, second virial B₂* = +0.001 σ³')
  })
})
