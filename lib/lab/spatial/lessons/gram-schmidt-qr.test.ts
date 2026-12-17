import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { GramSchmidtQRDiagram } from '../../../../components/lab/spatial/diagrams/gram-schmidt-qr'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { MIRROR_RADIUS, VECTOR_SCALE, lesson, stills, toWorld } from './gram-schmidt-qr'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.15, 0.35, 0.5, 0.7, 0.88, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Gram-Schmidt QR lesson contract', () => {
  it('matches the collection entry and names a plate, stops, cameraDistance and entry frame', () => {
    expect(lesson.slug).toBe('gram-schmidt-qr')
    expect(lesson.blogSlug).toBe('why-classic-gram-schmidt-loses-orthogonality')
    const studies: readonly { slug: string; blogSlug: string }[] = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'gram-schmidt-qr')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.category).toBe('maths')
    expect(lesson.accent).toBe('#4c9be8')
    expect(lesson.diagram).toBe(GramSchmidtQRDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control bounds and valid choices, with first slider strictly below max', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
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
  })

  it('builds finite geometry strictly inside ±3.2 within object budgets for every state and frame', () => {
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
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    lesson.build(lesson.defaults, startPhase)
    const started = performance.now()
    for (let i = 0; i < 40; i++) {
      const f = i / 39
      lesson.build(lesson.defaults, f * TAU)
      lesson.readouts(lesson.defaults, f)
    }
    expect((performance.now() - started) / 40).toBeLessThan(8)
  })

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colours = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const colour of colours) expect(legend.has(colour)).toBe(true)
      }
    }
    const entry = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entry.lines.map(line => line.color),
      ...(entry.points ?? []).map(point => point.color),
      ...(entry.surfaces ?? []).map(surface => surface.color),
    ])
    for (const item of lesson.legend) expect(used.has(item.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and responds dramatically when first slider moves to max', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('2,241')
    expect(entry).toContain('0.063°')
    expect(entry).toContain('0.192')
    expect(entry).toContain('82.2° vs 90.0°')
    expect(entry).toContain('1.49e−7 vs 1.91e−4')
    expect(lesson.readouts(lesson.defaults)).toEqual(lesson.readouts(lesson.defaults, start))

    // Critical E2E contract: moving the first non-choice slider to max changes BOTH readouts and 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)!
    const atMax: SpatialParams = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('4.47')
    expect(maxText).toContain('30.27°')
    expect(maxText).toContain('90.0° vs 90.0°')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Method toggle and extreme collapse respond cleanly.
    const collapse = text({ ...lesson.defaults, logEps: -4.5 }, start)
    expect(collapse).toContain('44,721')
    expect(collapse).toContain('1.414')
    expect(collapse).toContain('0.9° vs 90.0°')

    const mgs = text({ ...lesson.defaults, logEps: -3.5, method: 1 }, start)
    expect(mgs).toContain('MGS (f32)')
    expect(mgs).toContain('2.74e−4')
    expect(mgs).toContain('90.0° vs 90.0°')

    // Timeline scrub changes both frame and readouts.
    expect(text(lesson.defaults, 0)).not.toBe(entry)
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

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

  it('maps model space to world space by a proper rotation (det > 0) preserving all lengths and angles', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0], 1), toWorld([0, 1, 0], 1), toWorld([0, 0, 1], 1)]
    const det =
      ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) -
      ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) +
      ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeCloseTo(1, 12)
    expect(VECTOR_SCALE).toBeLessThan(2.5)
    expect(MIRROR_RADIUS).toBeLessThan(2.5)
  })

  it('renders a plate with accessible title and exact values, and defines valid scene and plate stills', () => {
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
      const svg = renderToStaticMarkup(createElement(GramSchmidtQRDiagram, { params, fraction: lesson.inspectionStart ?? 1 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
      expect(svg).toContain('<title>')
    }
    const defaultSvg = renderToStaticMarkup(createElement(GramSchmidtQRDiagram, { params: lesson.defaults, fraction: 1 }))
    expect(defaultSvg).toContain('Loss of orthogonality')
    expect(defaultSvg).toContain('2,241')
    expect(defaultSvg).toContain('0.192')
    expect(defaultSvg).toContain('1.91e−4')
    expect(defaultSvg).toContain('1.49e−7')
    expect(defaultSvg).toContain('82.2°')
  })
})
