import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KerrErgosphereDiagram } from '../../../../components/lab/spatial/diagrams/kerr-ergosphere'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { blToWorld, lesson, stills } from './kerr-ergosphere'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Extreme parameter-cube corners including sub-horizon (a = 0, r = 1.5) and near-extremal far probe.
states.push(
  { spin: 0, radius: 1.5, sense: -1 },
  { spin: 0.995, radius: 6.0, sense: -1 },
  { spin: 0.995, radius: 1.5, sense: 1 },
  { spin: 0.9, radius: 2.0, sense: 1 },
)
const fractions = [0, 0.13, 0.25, 0.5, 0.75, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Kerr ergosphere lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'kerr-ergosphere')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.diagram).toBe(KerrErgosphereDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside control ranges, with first non-choice slider strictly below max', () => {
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBe(lesson.controls[0])
    expect(firstRange).toBeDefined()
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

  it('builds finite geometry inside ±3.2 within object budgets for every state and timeline fraction', () => {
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
        expect(extent).toBeLessThanOrEqual(3.2)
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

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 1.5))).toBe(JSON.stringify(lesson.build(lesson.defaults, 1.5)))
    const heavy = { spin: 0.995, radius: 1.75, sense: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      lesson.build(heavy, 1 + i * 0.05)
      lesson.readouts(heavy, (1 + i * 0.05) / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, startPhase)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const defaultFrame = lesson.build(lesson.defaults, startPhase)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports worked numbers on entry and responds to the first slider max, presets, sense and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('1.436 M · 2.000 M (Ω_H = 0.313 M⁻¹)')
    expect(entry).toContain('2.32 M (pro 2.32 · retro 8.72 M)')
    expect(entry).toContain('g_tt = +0.143 · ω = 0.214 M⁻¹ · Ω_min = +0.087')
    expect(entry).toContain('0.847 M · 15.27%')

    // First non-choice slider moved to max (a = 0.995) must change both readouts and 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)!
    const maxed = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const maxedText = text(maxed, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('1.100 M · 2.000 M (Ω_H = 0.452 M⁻¹)')
    expect(maxedText).toContain('1.34 M (pro 1.34 · retro 8.99 M)')
    expect(maxedText).toContain('0.742 M · 25.84%')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Schwarzschild limit and retrograde outside ergosphere presets.
    const schwarz = text({ spin: 0, radius: 2.5, sense: 1 }, start)
    expect(schwarz).toContain('2.000 M · 2.000 M (Ω_H = 0.000 M⁻¹)')
    expect(schwarz).toContain('6.00 M (pro 6.00 · retro 6.00 M)')
    expect(schwarz).toContain('1.000 M · 0.00%')

    const retroOut = text({ spin: 0.9, radius: 3.5, sense: -1 }, start)
    expect(retroOut).toContain('ISCO (retrograde active): 8.72 M')
    expect(retroOut).toContain('g_tt = −0.429')

    // Timeline scrubbing advances coordinate time, probe azimuth, and 3D geometry.
    expect(text(lesson.defaults, 0)).toContain('t = 0.0 M')
    expect(text(lesson.defaults, 0.5)).toContain('t = 15.0 M')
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

  it('maps Boyer-Lindquist space to world coordinates by a proper right-handed rotation (+Z to +y up)', () => {
    const ex = blToWorld([1, 0, 0])
    const ey = blToWorld([0, 1, 0])
    const ez = blToWorld([0, 0, 1])
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)
  })

  it('renders a plate whose title states exact measurements with zero NaN across all states, and valid stills', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    for (const params of states) {
      const svg = renderToStaticMarkup(createElement(KerrErgosphereDiagram, { params, fraction: 0.25 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
    }

    const entrySvg = renderToStaticMarkup(createElement(KerrErgosphereDiagram, { params: lesson.defaults, fraction: 0.25 }))
    expect(entrySvg).toContain('r_+ = 1.436 M')
    expect(entrySvg).toContain('prograde 2.32 M')
    expect(entrySvg).toContain('retrograde 8.72 M')
    expect(entrySvg).toContain('Penrose max extraction 15.27%')
    expect(entrySvg).toContain('g_tt = +0.143')

    const fastSvg = renderToStaticMarkup(createElement(KerrErgosphereDiagram, { params: { spin: 0.995, radius: 1.75, sense: 1 }, fraction: 0.25 }))
    expect(fastSvg).toContain('r_+ = 1.100 M')
    expect(fastSvg).toContain('prograde 1.34 M')
    expect(fastSvg).toContain('Penrose max extraction 25.84%')
  })
})
