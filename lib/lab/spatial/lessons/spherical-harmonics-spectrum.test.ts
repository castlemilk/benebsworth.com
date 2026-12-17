import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SphericalHarmonicsDiagram } from '../../../../components/lab/spatial/diagrams/spherical-harmonics-spectrum'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './spherical-harmonics-spectrum'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
  // Explicit clamped-order state (m > l) to test clamping contract across geometry and readouts.
  { ...lesson.defaults, l: 2, m: 5 },
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.13, 0.25, 0.5, 0.62, 0.75, 0.999, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Laplace-Beltrami spherical harmonics lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and first range slider', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'spherical-harmonics-spectrum')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(SphericalHarmonicsDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    // E2E contract: first non-choice control is a range slider whose default < max.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('l')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
  })

  it('keeps defaults and every preset inside the control ranges and on valid choices', () => {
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

  it('builds finite geometry inside ±3.2 within the object budgets for every state and frame', () => {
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
          expect(surface.indices.length % 3).toBe(0)
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a 30 fps tick (< 8 ms)', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 1.3))).toBe(JSON.stringify(lesson.build(lesson.defaults, 1.3)))
    const heavy = { l: 6, m: 3, amplitude: 0.75 }
    lesson.build(heavy, 0.5)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = 0.2 + i * 0.25
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and displays every legend colour in the entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const phase of [0, Math.PI / 2, Math.PI]) {
        const frame = lesson.build(params, phase)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
      }
    }
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    const entry = lesson.build(lesson.defaults, startPhase)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entryItem of lesson.legend) expect(used.has(entryItem.color)).toBe(true)
  })

  it('reports the worked numbers on entry and responds to first slider End=6, clamping, and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = readoutText(lesson.defaults, start)
    expect(entry).toContain('12 (flat l² = 9, shift +3; 2l+1 = 7 modes)')
    expect(entry).toContain('3 circles (1 meridian + 2 latitude), 6 lobes')
    expect(entry).toContain('‖Y‖² = 1.00000')
    expect(entry).toContain('⟨Y, Y(5)⟩ = 0.00000')
    expect(entry).toContain('+0.378 R')

    // Setting the FIRST non-choice slider (l) to max (6) changes eigenvalue 12 → 42, nodal count 3 → 6, and 3D frame.
    const firstSlider = lesson.controls.find(control => !control.choices)!
    const maxed = { ...lesson.defaults, [firstSlider.key]: firstSlider.max }
    const maxedText = readoutText(maxed, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('42 (flat l² = 36, shift +6; 2l+1 = 13 modes)')
    expect(maxedText).toContain('6 circles (1 meridian + 5 latitude), 12 lobes')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Clamped azimuthal order m > l is clearly reported.
    expect(readoutText({ ...lesson.defaults, l: 2, m: 5 }, start)).toContain('clamped from 5')

    // Sectoral preset shares eigenvalue 12 with different nodal split (3 meridian + 0 latitude).
    const sectoral = readoutText({ l: 3, m: 3, amplitude: 0.6 }, start)
    expect(sectoral).toContain('12 (flat l² = 9')
    expect(sectoral).toContain('3 circles (3 meridian + 0 latitude), 6 lobes')

    // Timeline scrubbing passes through zero crossing and inverts lobes at Peak −.
    expect(readoutText(lesson.defaults, 0.25)).toContain('+0.000 R')
    expect(readoutText(lesson.defaults, 0.5)).toContain('−0.378 R')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))

    // All states and fractions produce 3 to 4 non-empty readouts.
    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
        }
      }
    }
  })

  it('maps model space to world space by a proper rotation with +Z mapped to +Y up', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0], 1), toWorld([0, 1, 0], 1), toWorld([0, 0, 1], 1)]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(ez[1]).toBeCloseTo(1, 12)
  })

  it('renders a valid plate SVG with exact values and valid stills', () => {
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

    const svg = renderToStaticMarkup(createElement(SphericalHarmonicsDiagram, { params: lesson.defaults, fraction: 0 }))
    expect(svg).toContain('Spherical harmonic Y(3, 1) has Laplace-Beltrami eigenvalue 12 compared with flat square 9')
    expect(svg).toContain('GL(8) ‖Y‖² = 1.00000')
    expect(svg).toContain('⟨Y, Y(5)⟩ = 0.00000')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    const clampedSvg = renderToStaticMarkup(createElement(SphericalHarmonicsDiagram, { params: { l: 2, m: 5, amplitude: 0.6 }, fraction: 0 }))
    expect(clampedSvg).toContain('m clamped from 5')
    expect(clampedSvg).not.toContain('NaN')

    for (const params of states) {
      const markup = renderToStaticMarkup(createElement(SphericalHarmonicsDiagram, { params, fraction: 0.25 }))
      expect(markup).not.toContain('NaN')
      expect(markup).not.toContain('Infinity')
    }
  })
})
