import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RocheLobeOverflowDiagram } from '../../../../components/lab/spatial/diagrams/roche-lobe-overflow'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './roche-lobe-overflow'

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
const fractions = [0, 0.13, 0.25, 0.5, 0.62, 0.9, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Roche lobe overflow lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'roche-lobe-overflow')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('cosmology')
    expect(lesson.accent).toBe('#6366f1')
    expect(lesson.diagram).toBe(RocheLobeOverflowDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and on a choice where one exists', () => {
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

  it('builds finite geometry inside ±3.2 within the object budgets, for every state and frame', () => {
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
        expect(extent).toBeLessThanOrEqual(3.2)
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

  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    const heavy = { ...lesson.defaults, q: 3.0, fill: 1.0, streamView: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = 1 + i * 0.05
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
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

  it('reports the worked numbers on entry and responds to the first range slider, other controls, and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('+0.237a, R_L = 0.321a')
    expect(entry).toContain('0.0656a, R_circ = 0.1565a')
    expect(entry).toContain('−16.6, +6.8, +7.8')
    expect(entry).toContain('0.066a, 4.14 aΩ (launch 19.8°)')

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

    // Critical E2E contract: first non-choice control is a range slider with default < max,
    // and setting it to max at inspectionStart changes both readouts and the 3D frame.
    const firstRange = lesson.controls.find(c => !c.choices)
    expect(firstRange).toBeDefined()
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
    const atMax = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('−0.361a, R_L = 0.476a')
    expect(maxText).toContain('0.0339a, R_circ = 0.0942a')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Equal-mass and detached presets plus timeline stops.
    const eqText = text({ ...lesson.defaults, q: 1.0 }, start)
    expect(eqText).toContain('0.000a, R_L = 0.379a')
    expect(eqText).toContain('−17.0, +7.0, +8.0')
    expect(eqText).toContain('0.0488a, R_circ = 0.1250a')

    const detText = text({ ...lesson.defaults, fill: 0.7 }, start)
    expect(detText).toContain('Detached (f = 0.70, ΔΦ = +0.419)')

    expect(text(lesson.defaults, 0)).not.toBe(entry)
    expect(text(lesson.defaults, 1)).not.toBe(entry)
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
    expect(JSON.stringify(lesson.build({ ...lesson.defaults, streamView: 1 }, start * TAU)))
      .not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))
  })

  it('maps model orbital space to the world by a right-handed map with orbital spin along +Y', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1])
      - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0])
      + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)
  })

  it('renders a plate whose title states the active measurements, for stills naming valid params', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const svgDefault = renderToStaticMarkup(createElement(RocheLobeOverflowDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(svgDefault).toContain('q = 0.50')
    expect(svgDefault).toContain('x_L1 = +0.2374a')
    expect(svgDefault).toContain('R_L = 0.3208a')
    expect(svgDefault).toContain('r_min = 0.0656a')
    expect(svgDefault).toContain('R_circ = 0.1565a')
    expect(svgDefault).not.toContain('NaN')
    expect(svgDefault).not.toContain('Infinity')

    for (const params of states) {
      const svg = renderToStaticMarkup(createElement(RocheLobeOverflowDiagram, { params, fraction: 0.5 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
    }

    const svgDetached = renderToStaticMarkup(createElement(RocheLobeOverflowDiagram, { params: { ...lesson.defaults, fill: 0.7 }, fraction: 0.5 }))
    expect(svgDetached).toContain('detached')
    expect(svgDetached).toContain('ΔΦ = +0.419')
  })
})
