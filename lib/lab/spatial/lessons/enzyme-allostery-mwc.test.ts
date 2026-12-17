import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EnzymeAllosteryMwcDiagram } from '../../../../components/lab/spatial/diagrams/enzyme-allostery-mwc'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { START_FRACTION, dimerTransform, intactSaltBridges, lesson, stills } from './enzyme-allostery-mwc'

const TAU = 2 * Math.PI

const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}
// Extreme parameter corners across all three sliders.
states.push(
  { logL: 0, c: 0.005, kr: 1.0 },
  { logL: 5.5, c: 0.005, kr: 6.0 },
  { logL: 5.5, c: 1.0, kr: 6.0 },
  { logL: 0, c: 1.0, kr: 1.0 },
)

const fractions = [0, 1 / 6, START_FRACTION, 0.5, 5 / 6, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('MWC cooperative binding lesson contract', () => {
  it('matches the collection entry, metadata, plate, stops and camera bounds', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'enzyme-allostery-mwc')
    expect(study).toBeDefined()
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.title).toBe('Monod-Wyman-Changeux cooperative binding')
    expect(lesson.category).toBe('biology')
    expect(lesson.accent).toBe('#a3e635')
    expect(lesson.diagram).toBe(EnzymeAllosteryMwcDiagram)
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

  it('builds finite geometry strictly inside ±3.15 within object budgets across every state and frame', () => {
    for (const params of states) {
      for (const fraction of fractions) {
        const frame = lesson.build(params, fraction * TAU)
        const vertices = [
          ...frame.lines.flatMap(line => line.points),
          ...(frame.points ?? []).map(point => point.position),
          ...(frame.surfaces ?? []).flatMap(surface => surface.vertices),
        ]
        expect(vertices.length).toBeGreaterThan(200)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) {
            extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
          }
        }
        expect(extent).toBeLessThanOrEqual(3.15)
        expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
        for (const surface of frame.surfaces ?? []) {
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms average)', () => {
    const startPhase = START_FRACTION * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    lesson.build(lesson.defaults, 0)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 1 / 6, START_FRACTION, 5 / 6]) {
        const frame = lesson.build(params, fraction * TAU)
        for (const color of [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]) {
          expect(legend.has(color)).toBe(true)
        }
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

  it('satisfies the first-slider E2E contract and reports worked numbers across presets and stops', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('logL')
    const startFraction = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const atDefault = readoutText(lesson.defaults, startFraction)
    const atMaxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = readoutText(atMaxParams, startFraction)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Entry frame: pO₂ = 30 mmHg, Hb 55.9%, R̄ = 54.7% (8.2° twist, 2/6 bridges), P₅₀ = 27.6 mmHg, n_H = 2.85, delivery 66.8% vs 9.6% (7.0×).
    expect(atDefault).toContain('Hb 55.9% (2.24/4 O₂) · Mb 91.5% at 30 mmHg')
    expect(atDefault).toContain('54.7% R-state · 8.2° / 15.0° · 2/6 bridges')
    expect(atDefault).toContain('P₅₀ = 27.6 mmHg · n_H = 2.85 (L = 8,913)')
    expect(atDefault).toContain('Hb 66.8% vs Mb 9.6% (7.0×)')

    // Slider max (log₁₀ L = 5.5): sharp rightward shift (P₅₀ = 73.5 mmHg), re-locks all 6 bridges.
    expect(atMax).toContain('Hb 15.6% (0.63/4 O₂)')
    expect(atMax).toContain('3.3% R-state · 0.5° / 15.0° · 6/6 bridges')
    expect(atMax).toContain('P₅₀ = 73.5 mmHg · n_H = 2.29')

    // Alveolar lungs stop (100 mmHg): relaxed R-state, 95.7% saturated, 0/6 bridges.
    const lungs = readoutText(lesson.defaults, 5 / 6)
    expect(lungs).toContain('Hb 95.7% (3.83/4 O₂) · Mb 97.3% at 100 mmHg')
    expect(lungs).toContain('97.6% R-state · 14.6° / 15.0° · 0/6 bridges')

    // Working muscle stop (20 mmHg): mostly tense T-state, 28.9% saturated vs Mb 87.7%.
    const muscle = readoutText(lesson.defaults, 1 / 6)
    expect(muscle).toContain('Hb 28.9% (1.16/4 O₂) · Mb 87.7% at 20 mmHg')
    expect(muscle).toContain('25.2% R-state · 3.8° / 15.0° · 4/6 bridges')

    // Bohr shift + 2,3-BPG preset (log₁₀ L = 4.5).
    const bohr = readoutText({ ...lesson.defaults, logL: 4.5 }, 1 / 6)
    expect(bohr).toContain('P₅₀ = 39.1 mmHg · n_H = 2.75')
    expect(bohr).toContain('Hb 76.2% vs Mb 9.6% (8.0×)')

    // Uncoupled limiting case (c = 1): collapses to myoglobin hyperbola (n_H = 1.00, P₅₀ = 2.8 mmHg).
    const uncoupled = readoutText({ ...lesson.defaults, c: 1.0 }, 1 / 6)
    expect(uncoupled).toContain('Hb 87.7% (3.51/4 O₂) · Mb 87.7% at 20 mmHg')
    expect(uncoupled).toContain('P₅₀ = 2.8 mmHg · n_H = 1.00')
    expect(uncoupled).toContain('Hb 9.6% vs Mb 9.6% (1.0×)')

    // R-locked failure case (L = 1): loses cooperativity and muscle release.
    const rLocked = readoutText({ ...lesson.defaults, logL: 0 }, 1 / 6)
    expect(rLocked).toContain('P₅₀ = 3.1 mmHg · n_H = 1.15')
    expect(rLocked).toContain('100.0% R-state · 15.0° / 15.0° · 0/6 bridges')
    expect(rLocked).toContain('Hb 9.6% vs Mb 9.6% (1.0×)')

    // Timeline scrub changes 3D frame cleanly.
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, (5 / 6) * TAU)),
    )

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

  it('preserves rigid intra-dimer bond lengths and achieves exact 15° relative dimer twist from T to R', () => {
    const a1T = dimerTransform([-0.9, 0.74, 0.8], -1, 0)
    const b1T = dimerTransform([-0.9, -0.74, -0.8], -1, 0)
    const distT = Math.hypot(a1T[0] - b1T[0], a1T[1] - b1T[1], a1T[2] - b1T[2])

    const a1R = dimerTransform([-0.9, 0.74, 0.8], -1, 1)
    const b1R = dimerTransform([-0.9, -0.74, -0.8], -1, 1)
    const distR = Math.hypot(a1R[0] - b1R[0], a1R[1] - b1R[1], a1R[2] - b1R[2])
    expect(distR).toBeCloseTo(distT, 12)

    // Angle between dimer 1 vector (a1 - b1) and its T-state orientation is exactly 7.5°, so relative twist is 15°.
    const vT = [a1T[0] - b1T[0], a1T[1] - b1T[1], a1T[2] - b1T[2]]
    const vR = [a1R[0] - b1R[0], a1R[1] - b1R[1], a1R[2] - b1R[2]]
    const cosHalf = (vT[0] * vR[0] + vT[1] * vR[1] + vT[2] * vR[2]) / (distT * distR)
    const halfDeg = (Math.acos(cosHalf) * 180) / Math.PI
    expect(2 * halfDeg).toBeCloseTo(15, 10)

    expect(intactSaltBridges(0)).toBe(6)
    expect(intactSaltBridges(0.547)).toBe(2)
    expect(intactSaltBridges(1)).toBe(0)
  })

  it('renders an accessible ink-on-paper plate without NaN or Infinity and declares valid stills', () => {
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
      for (const fraction of [0, 1 / 6, START_FRACTION, 5 / 6, 1]) {
        const svg = renderToStaticMarkup(createElement(EnzymeAllosteryMwcDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(EnzymeAllosteryMwcDiagram, { params: lesson.defaults, fraction: START_FRACTION }),
    )
    expect(defaultSvg).toContain('Sigmoid switch &amp; Hill plot')
    expect(defaultSvg).toContain('Half-saturation is P₅₀ = 27.6 mmHg with Hill slope n_H = 2.85')
    expect(defaultSvg).toContain('delivering 66.8% between 100 and 20 mmHg versus 9.6% for myoglobin (7.0×)')
    expect(defaultSvg).toContain('n_H = 2.85')

    const uncoupledSvg = renderToStaticMarkup(
      createElement(EnzymeAllosteryMwcDiagram, { params: { ...lesson.defaults, c: 1.0 }, fraction: 1 / 6 }),
    )
    expect(uncoupledSvg).toContain('Half-saturation is P₅₀ = 2.8 mmHg with Hill slope n_H = 1.00')
    expect(uncoupledSvg).toContain('n_H = 1.00')
  })
})
