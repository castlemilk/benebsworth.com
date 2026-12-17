import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MagnetosphereBowShockDiagram } from '../../../../components/lab/spatial/diagrams/magnetosphere-bow-shock'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { gsmToWorld, lesson, stills } from './magnetosphere-bow-shock'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
// Also check extreme parameter-cube corners (rarefied slow southward storm and maximum compression).
states.push({ v_sw: 300, n_p: 2, bz: -15 }, { v_sw: 1400, n_p: 60, bz: -15 })
const fractions = [0, 0.13, 0.25, 0.5, 0.67, 0.75, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Chapman-Ferraro magnetopause lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'magnetosphere-bow-shock')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.diagram).toBe(MagnetosphereBowShockDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and on a choice where one exists', () => {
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

  it('builds finite geometry inside ±3.2 within the object budgets, for every state and frame', () => {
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
    expect(JSON.stringify(lesson.build(lesson.defaults, Math.PI))).toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))
    const heavy = { v_sw: 1200, n_p: 40, bz: -15 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      lesson.build(heavy, 1 + i * 0.05)
      lesson.readouts(heavy, (1 + i * 0.05) / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const defaultFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports worked numbers on entry and responds to the first slider max, presets and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('9.56 R_E · 12.53 R_E')
    expect(entry).toContain('2.03 nPa · α = 0.590')
    expect(entry).toContain('71.5 nT')
    expect(entry).toContain('12:00 LT')
    expect(entry).toContain('shielded (+2.95 R_E inside)')

    // First non-choice slider moved to max must change both readouts and 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)!
    const maxed = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const maxedText = text(maxed, start)
    expect(maxedText).not.toBe(entry)
    expect(maxedText).toContain('6.55 R_E')
    expect(maxedText).toContain('exposed')
    expect(JSON.stringify(lesson.build(maxed, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Severe CME preset pushes magnetopause inside GEO.
    const cme = text({ v_sw: 1200, n_p: 40, bz: -15 }, start)
    expect(cme).toContain('5.02 R_E · 6.67 R_E')
    expect(cme).toContain('96.34 nPa · α = 0.760')
    expect(cme).toContain('exposed (−1.59 R_E outside, 8.9 h/orbit)')

    // Timeline scrubbing moves the satellite and updates both readouts and 3D frame.
    expect(text(lesson.defaults, 0)).toContain('00:00 LT')
    expect(text(lesson.defaults, 0)).toContain('nightside tail')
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
        }
      }
    }
  })

  it('maps GSM to world coordinates by a proper right-handed rotation with +Z north mapped to +y up', () => {
    const o = gsmToWorld([0, 0, 0])
    const ex = gsmToWorld([1, 0, 0]).map((v, i) => v - o[i])
    const ey = gsmToWorld([0, 1, 0]).map((v, i) => v - o[i])
    const ez = gsmToWorld([0, 0, 1]).map((v, i) => v - o[i])
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)
  })

  it('renders a plate whose title states exact measurements with zero NaN across states, and valid stills', () => {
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
      const svg = renderToStaticMarkup(createElement(MagnetosphereBowShockDiagram, { params, fraction: 0.5 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
    }
    const quietSvg = renderToStaticMarkup(createElement(MagnetosphereBowShockDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(quietSvg).toContain('r_mp = 9.56 R_E')
    expect(quietSvg).toContain('12.53 R_E')
    expect(quietSvg).toContain('shielded by 2.95 R_E')

    const cmeSvg = renderToStaticMarkup(createElement(MagnetosphereBowShockDiagram, { params: { v_sw: 1200, n_p: 40, bz: -15 }, fraction: 0.5 }))
    expect(cmeSvg).toContain('96.34 nPa')
    expect(cmeSvg).toContain('r_mp = 5.02 R_E')
    expect(cmeSvg).toContain('exposed 1.59 R_E outside the magnetopause')
  })
})
