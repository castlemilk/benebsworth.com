import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HopfFibrationDiagram } from '../../../../components/lab/spatial/diagrams/hopf-fibration'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { CLIP_RADIUS, INSET_CENTRE, INSET_RADIUS, fibreArc, lesson, stills, toWorld } from './hopf-fibration'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
const fractions = [0, 0.13, 0.25, 0.5, 0.62, 0.9, 0.999, 1]
const text = (params: SpatialParams, fraction: number) => lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Hopf fibration lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'hopf-fibration')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.diagram).toBe(HopfFibrationDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })
  it('keeps defaults and every preset inside the control ranges and on a choice where one exists', () => {
    for (const control of lesson.controls) for (const params of [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]) {
      expect(params[control.key]).toBeGreaterThanOrEqual(control.min)
      expect(params[control.key]).toBeLessThanOrEqual(control.max)
      if (control.choices) expect(control.choices.some(choice => choice.value === params[control.key])).toBe(true)
    }
    for (const preset of lesson.presets) for (const key of Object.keys(preset.params)) expect(lesson.controls.some(control => control.key === key)).toBe(true)
  })
  it('builds finite geometry inside ±3.2 within the object budgets, for every state and frame', () => {
    for (const params of states) for (const fraction of fractions) {
      const frame = lesson.build(params, fraction * TAU)
      const vertices = [...frame.lines.flatMap(line => line.points), ...(frame.points ?? []).map(point => point.position), ...(frame.surfaces ?? []).flatMap(surface => surface.vertices)]
      expect(vertices.length).toBeGreaterThan(100)
      let extent = 0
      for (const vertex of vertices) for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
      expect(extent).toBeLessThanOrEqual(3.2)
      expect(frame.lines.every(line => line.points.length >= 2)).toBe(true)
      for (const surface of frame.surfaces ?? []) expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
      expect(frame.lines.length).toBeLessThanOrEqual(300)
      expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
      expect((frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)).toBeLessThanOrEqual(6000)
    }
  })
  it('is deterministic and fast enough for a 30 fps tick', () => {
    expect(JSON.stringify(lesson.build(lesson.defaults, 2))).toBe(JSON.stringify(lesson.build(lesson.defaults, 2)))
    const heavy = { ...lesson.defaults, fibres: 36, second: 1 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) { lesson.build(heavy, 1 + i * 0.05); lesson.readouts(heavy, (1 + i * 0.05) / TAU) }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })
  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, 2)
      for (const color of [...frame.lines.map(line => line.color), ...(frame.points ?? []).map(point => point.color), ...(frame.surfaces ?? []).map(surface => surface.color)]) expect(legend.has(color)).toBe(true)
    }
    const frame = lesson.build(lesson.defaults, Math.PI)
    const used = new Set([...frame.lines.map(line => line.color), ...(frame.points ?? []).map(point => point.color), ...(frame.surfaces ?? []).map(surface => surface.color)])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })
  it('reports the worked numbers on entry and responds to controls and timeline', () => {
    const entry = text(lesson.defaults, lesson.inspectionStart ?? 0)
    expect(entry).toContain('+1.0000 (128 points each)')
    expect(entry).toContain('once, 0.586 from its centre')
    expect(entry).toContain('1.414 and 1.000')
    expect(entry).toContain('1.414, 1.414')
    for (const params of states) for (const fraction of fractions) {
      const items = lesson.readouts(params, fraction)
      expect(items.length).toBeGreaterThanOrEqual(3)
      expect(items.length).toBeLessThanOrEqual(4)
      for (const item of items) { expect(item.label.length).toBeGreaterThan(0); expect(item.value.length).toBeGreaterThan(0) }
      expect(items[0].value).toContain('+1.0000')
      expect(items[1].value).toContain('once')
    }
    expect(text(lesson.defaults, 1)).toContain('unbounded (a line)')
    expect(text(lesson.defaults, 0)).toContain('1.414, 1.000')
    expect(text({ ...lesson.defaults, latitude: 60 }, 0.5)).toContain('1.035 and 0.268')
    expect(text({ ...lesson.defaults, latitude: 40 }, 0.5)).toContain('1.103 and 0.466')
    expect(text({ ...lesson.defaults, gap: 90 }, 0.5)).not.toBe(entry)
    expect(JSON.stringify(lesson.build(lesson.defaults, 1))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 4)))
  })
  it('clips long fibres to the ball, draws the south-pole fibre as the vertical axis and keeps the inset in the box', () => {
    for (const latitude of [-89, -75, -40, 0, 60]) {
      const arc = fibreArc({ colatitude: (90 - latitude) * Math.PI / 180, longitude: 1 })
      for (const p of arc) expect(Math.hypot(...p)).toBeLessThanOrEqual(CLIP_RADIUS + 1e-9)
    }
    const axis = fibreArc({ colatitude: Math.PI, longitude: 0 })
    expect(axis).toHaveLength(2)
    for (const p of axis) { expect(Math.abs(p[0])).toBeLessThan(1e-12); expect(Math.abs(p[2])).toBeLessThan(1e-12) }
    expect(axis[1][1]).toBeCloseTo(CLIP_RADIUS, 12)
    for (const value of INSET_CENTRE) expect(Math.abs(value) + INSET_RADIUS).toBeLessThanOrEqual(3)
  })
  it('maps model space to the world by a proper rotation, so the drawn link keeps its handedness', () => {
    const [ex, ey, ez] = [toWorld([1, 0, 0]), toWorld([0, 1, 0]), toWorld([0, 0, 1])]
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(ez[1]).toBeGreaterThan(0)
  })
  it('renders a plate whose title states the measurement, for stills that name existing params', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }
    const svg = renderToStaticMarkup(createElement(HopfFibrationDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(svg).toContain('Fibre A over latitude 0° and fibre B over latitude 0°, 180° of longitude apart, are 180.0° apart on the base sphere.')
    expect(svg).toContain('The Gauss linking integral is +1.0000 at 128 points per fibre, linking number +1.')
    expect(renderToStaticMarkup(createElement(HopfFibrationDiagram, { params: lesson.defaults, fraction: 1 }))).toContain('fibre B over latitude −90°')
    expect(svg).not.toContain('NaN')
    // The essay sends the reader to the plate for the coarse sum of a close pair, so the plate must print it.
    const close = renderToStaticMarkup(createElement(HopfFibrationDiagram, { params: { ...lesson.defaults, gap: 30 }, fraction: 0.5 }))
    expect(close).toContain('Sum at 8 points: +0.5952')
    expect(close).toContain('at 128: +1.00000')
    expect(svg).toContain('Sum at 8 points: +1.0002')
  })
})
