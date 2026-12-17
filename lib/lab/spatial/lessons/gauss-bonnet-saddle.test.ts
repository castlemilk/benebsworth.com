import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { GaussBonnetSaddleDiagram } from '../../../../components/lab/spatial/diagrams/gauss-bonnet-saddle'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './gauss-bonnet-saddle'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Include worst-case corner combinations for bounding-box stress tests.
states.push(
  { alpha: 0, vMax: 1.4, geodesicAngle: 0 },
  { alpha: 45, vMax: 1.4, geodesicAngle: 90 },
  { alpha: 90, vMax: 1.4, geodesicAngle: 0 },
  { alpha: 90, vMax: 1.4, geodesicAngle: 90 },
  { alpha: 90, vMax: 0.6, geodesicAngle: 45 },
)

const fractions = [0, 0.12, 0.25, 0.5, 0.75, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Catenoid to helicoid bending lesson contract', () => {
  it('matches the graduate study entry and defines valid controls, presets, stops and camera', () => {
    const studies: ReadonlyArray<{ slug: string; blogSlug: string }> = GRADUATE_STUDIES
    const study = studies.find(item => item.slug === 'gauss-bonnet-saddle')
    expect(lesson.slug).toBe('gauss-bonnet-saddle')
    expect(lesson.blogSlug).toBe('bending-paper-never-changes-its-curvature')
    if (study) {
      expect(lesson.slug).toBe(study.slug)
      expect(lesson.blogSlug).toBe(study.blogSlug)
    }
    expect(lesson.diagram).toBe(GaussBonnetSaddleDiagram)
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

  it('keeps defaults and every preset inside control ranges and satisfies the E2E first-slider contract', () => {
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
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.controls[0]).toBe(firstRange)
    const key = firstRange!.key
    expect(lesson.defaults[key]).toBeLessThan(firstRange!.max)

    const start = lesson.inspectionStart ?? 0
    const atDefault = text(lesson.defaults, start)
    const atMax = text({ ...lesson.defaults, [key]: firstRange!.max }, start)
    expect(atMax).not.toBe(atDefault)

    const frameDefault = JSON.stringify(lesson.build(lesson.defaults, start * TAU))
    const frameMax = JSON.stringify(lesson.build({ ...lesson.defaults, [key]: firstRange!.max }, start * TAU))
    expect(frameMax).not.toBe(frameDefault)
  })

  it('builds finite geometry inside ±3.15 within object budgets for every state and frame', () => {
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

  it('is deterministic and averages well under 8 ms per tick', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { alpha: 60, vMax: 1.4, geodesicAngle: 35 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 25; i++) {
      const phase = (i / 25) * TAU
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 25).toBeLessThan(8)
  })

  it('uses only legend colours across all states and shows every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      const colors = [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
      for (const color of colors) expect(legend.has(color)).toBe(true)
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports exact worked numbers on entry and responds accurately to controls and timeline', () => {
    const start = lesson.inspectionStart ?? 0.5
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('K = −1.0000, H = 0.0000 (v = 0.00)')
    expect(entry).toContain('±1.0000, turned 22.5° from grid')
    expect(entry).toContain('k_u −0.7071, k_v +0.7071, τ_g +0.7071')
    expect(entry).toContain('3.7205 (κ_n +0.7071, drift ≤1e−12)')

    const catenoid = text({ ...lesson.defaults, alpha: 0 }, start)
    expect(catenoid).toContain('K = −1.0000, H = 0.0000 (v = 0.00)')
    expect(catenoid).toContain('±1.0000, turned 0.0° from grid')
    expect(catenoid).toContain('k_u −1.0000, k_v +1.0000, τ_g 0.0000')
    expect(catenoid).toContain('3.7205 (κ_n 0.0000, drift ≤1e−12)')

    const helicoid = text({ ...lesson.defaults, alpha: 90 }, start)
    expect(helicoid).toContain('K = −1.0000, H = 0.0000 (v = 0.00)')
    expect(helicoid).toContain('±1.0000, turned 45.0° from grid')
    expect(helicoid).toContain('k_u 0.0000, k_v 0.0000, τ_g +1.0000')
    expect(helicoid).toContain('3.7205 (κ_n +1.0000, drift ≤1e−12)')

    const midFlank = text(lesson.defaults, 0.75)
    expect(midFlank).toContain('K = −0.4539, H = 0.0000 (v = 0.65)')
    expect(midFlank).toContain('±0.6737, turned 22.5° from grid')

    const rim = text(lesson.defaults, 1)
    expect(rim).toContain('K = −0.0930, H = 0.0000 (v = 1.20)')
    expect(rim).toContain('±0.3050, turned 22.5° from grid')

    const waistGeo = text({ ...lesson.defaults, alpha: 90, geodesicAngle: 0 }, start)
    expect(waistGeo).toContain('6.2832 (κ_n 0.0000, drift ≤1e−12)')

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
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.25 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.75 * TAU)))
  })

  it('maps model coordinates to the world via a proper right-handed rotation with Z pointing up', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)
  })

  it('renders a valid accessible SVG plate with zero NaN/Infinity and valid still definitions', () => {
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
      for (const fraction of [0, 0.5, 0.75, 1]) {
        const svg = renderToStaticMarkup(createElement(GaussBonnetSaddleDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
        expect(svg).toContain('<title>')
      }
    }

    const entrySvg = renderToStaticMarkup(createElement(GaussBonnetSaddleDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(entrySvg).toContain('At Bonnet angle 45° (principal axes turned 22.5°) and probe v = 0.00')
    expect(entrySvg).toContain('Gaussian curvature is K = −1.0000 and principal curvatures are ±1.0000')
    expect(entrySvg).toContain('arc length L = 3.7205')

    const midSvg = renderToStaticMarkup(createElement(GaussBonnetSaddleDiagram, { params: lesson.defaults, fraction: 0.75 }))
    expect(midSvg).toContain('probe v = 0.65')
    expect(midSvg).toContain('K = −0.4539')
    expect(midSvg).toContain('±0.6737')
  })
})
