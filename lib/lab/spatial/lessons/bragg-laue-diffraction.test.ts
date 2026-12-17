import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BraggLaueDiffractionDiagram } from '../../../../components/lab/spatial/diagrams/bragg-laue-diffraction'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { START_FRACTION } from '../models/bragg-laue-diffraction'
import type { SpatialParams } from '../types'
import { crystalDirToWorld, crystalToWorld, lesson, stills } from './bragg-laue-diffraction'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Extra corner cases: BCC extinct (100), BCC extinct (111), FCC extinct (110), FCC cutoff at max lambda/a.
  { lambdaRatio: 0.5, lattice: 1, family: 0 },
  { lambdaRatio: 0.5, lattice: 1, family: 2 },
  { lambdaRatio: 0.5, lattice: 2, family: 1 },
  { lambdaRatio: 1.2, lattice: 2, family: 2 },
  { lambdaRatio: 1.2, lattice: 2, family: 3 },
  { lambdaRatio: 0.25, lattice: 0, family: 3 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.15, 0.33, 0.5, 0.72, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Bragg law and 3D structure factor lesson contract', () => {
  it('matches metadata, collection entry when registered, plate, stops and camera bounds', () => {
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'bragg-laue-diffraction')
    expect(lesson.slug).toBe('bragg-laue-diffraction')
    expect(lesson.blogSlug).toBe('why-a-crystal-only-reflects-at-magic-angles')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.title).toBe('Bragg law and 3D structure factor')
    expect(lesson.category).toBe('physics')
    expect(lesson.accent).toBe('#b16cea')
    expect(lesson.diagram).toBe(BraggLaueDiffractionDiagram)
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

  it('builds finite geometry strictly inside +-3.15 and within object budgets across all states and frames', () => {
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
    const heavy: SpatialParams = { lambdaRatio: 0.25, lattice: 2, family: 0 }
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

  it('satisfies the first-slider E2E contract and reports worked numbers on entry and across presets', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('lambdaRatio')
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const entry = readoutText(lesson.defaults, START_FRACTION)
    const atMaxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = readoutText(atMaxParams, START_FRACTION)
    expect(atMax).not.toBe(entry)
    expect(JSON.stringify(lesson.build(atMaxParams, START_FRACTION * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, START_FRACTION * TAU)),
    )

    // Worked default entry: FCC (111) at lambda/a = 0.50.
    expect(entry).toContain('51.32° (θ = 25.66°) · d/a = 0.5774')
    expect(entry).toContain('|S| = 4.00 (allowed) · |S|² = 16')
    expect(entry).toContain('108.00 at 2α = 51.32° (path 1.00λ)')
    expect(entry).toContain('6 allowed · 8 systematically absent')

    // Max slider on default FCC (111): cut off beyond 180 deg.
    expect(atMax).toContain('cut off (λ/2d = 1.039 > 1)')
    expect(atMax).toContain('0 allowed · 2 systematically absent')

    // FCC (100) systematic absence preset.
    const extinct = readoutText({ lambdaRatio: 0.5, lattice: 2, family: 0 }, START_FRACTION)
    expect(extinct).toContain('28.96° (θ = 14.48°) · d/a = 1.0000')
    expect(extinct).toContain('|S| = 0.00 (extinct) · |S|² = 0')
    expect(extinct).toContain('0.00 at 2α = 28.96° (path 1.00λ)')

    // BCC (110) preset.
    const bcc110 = readoutText({ lambdaRatio: 0.5, lattice: 1, family: 1 }, START_FRACTION)
    expect(bcc110).toContain('41.41° (θ = 20.70°) · d/a = 0.7071')
    expect(bcc110).toContain('|S| = 2.00 (allowed) · |S|² = 4')
    expect(bcc110).toContain('54.00 at 2α = 41.41° (path 1.00λ)')
    expect(bcc110).toContain('8 allowed · 6 systematically absent')

    // SC (100) long-wave limit preset.
    const scLong = readoutText({ lambdaRatio: 1.2, lattice: 0, family: 0 }, START_FRACTION)
    expect(scLong).toContain('73.74° (θ = 36.87°) · d/a = 1.0000')
    expect(scLong).toContain('|S| = 1.00 (allowed) · |S|² = 1')
    expect(scLong).toContain('27.00 at 2α = 73.74° (path 1.00λ)')
    expect(scLong).toContain('2 allowed · 0 systematically absent')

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
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, START_FRACTION * TAU)),
    )
  })

  it('uses a proper right-handed rotation from crystal space to world space', () => {
    const ex = crystalDirToWorld([1, 0, 0])
    const ey = crystalDirToWorld([0, 1, 0])
    const ez = crystalDirToWorld([0, 0, 1])
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(crystalToWorld([0.5, 0.5, 0.5])).toEqual([0, 0, 0])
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
        const svg = renderToStaticMarkup(createElement(BraggLaueDiffractionDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const defaultSvg = renderToStaticMarkup(
      createElement(BraggLaueDiffractionDiagram, { params: lesson.defaults, fraction: START_FRACTION }),
    )
    expect(defaultSvg).toContain('FCC (111) at λ/a = 0.50 has d/a = 0.5774, Bragg angle 2θ = 51.32°')
    expect(defaultSvg).toContain('basis structure factor |S| = 4.00 (allowed, |S|² = 16)')
    expect(defaultSvg).toContain('3×3×3 crystal sum |A| = 108.0')

    const extinctSvg = renderToStaticMarkup(
      createElement(BraggLaueDiffractionDiagram, { params: { lambdaRatio: 0.5, lattice: 2, family: 0 }, fraction: START_FRACTION }),
    )
    expect(extinctSvg).toContain('FCC (100) at λ/a = 0.50 has d/a = 1.0000, Bragg angle 2θ = 28.96°')
    expect(extinctSvg).toContain('basis structure factor |S| = 0.00 (extinct, |S|² = 0)')
    expect(extinctSvg).toContain('100 (S=0)')

    const cutoffSvg = renderToStaticMarkup(
      createElement(BraggLaueDiffractionDiagram, { params: { lambdaRatio: 1.2, lattice: 2, family: 2 }, fraction: START_FRACTION }),
    )
    expect(cutoffSvg).toContain('cut off beyond 180° (λ/2d = 1.039)')
    expect(cutoffSvg).toContain('No allowed lines ≤ 180°')
  })
})
