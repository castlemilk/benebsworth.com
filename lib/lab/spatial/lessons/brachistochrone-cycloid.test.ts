import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BrachistochroneCycloidDiagram } from '../../../../components/lab/spatial/diagrams/brachistochrone-cycloid'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills } from './brachistochrone-cycloid'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [
  lesson.defaults,
  ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params })),
]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.15, 0.42, 0.635, 0.761, 0.9, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Brachistochrone and tautochrone lesson contract', () => {
  it('matches the collection entry and names a plate, stops and entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'brachistochrone-cycloid')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.diagram).toBe(BrachistochroneCycloidDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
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

  it('builds finite geometry inside ±3.15 within object budgets across every state and frame', () => {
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
    lesson.build(lesson.defaults, 1)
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
      const frame = lesson.build(params, (lesson.inspectionStart ?? 0) * TAU)
      for (const color of [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]) {
        expect(legend.has(color)).toBe(true)
      }
    }
    const entryFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...entryFrame.lines.map(line => line.color),
      ...(entryFrame.points ?? []).map(point => point.color),
      ...(entryFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('satisfies the first-slider E2E contract and reports worked numbers on entry', () => {
    const firstSlider = lesson.controls.find(control => !control.choices)
    expect(firstSlider).toBeDefined()
    expect(firstSlider?.key).toBe('ratio')
    const startFraction = lesson.inspectionStart ?? 0
    expect(lesson.defaults[firstSlider!.key]).toBeLessThan(firstSlider!.max)

    const atDefault = text(lesson.defaults, startFraction)
    const atMaxParams = { ...lesson.defaults, [firstSlider!.key]: firstSlider!.max }
    const atMax = text(atMaxParams, startFraction)
    expect(atMax).not.toBe(atDefault)
    expect(JSON.stringify(lesson.build(atMaxParams, startFraction * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, startFraction * TAU)),
    )

    // Worked entry readouts at X/Y = 2.4.
    expect(atDefault).toContain('0.893 · 0.924 · 0.984 · 1.174 s')
    expect(atDefault).toContain('0.104 m (215.7°, R = 0.552 m)')
    expect(atDefault).toContain('0.745 s from 0.497 m')
    expect(atDefault).toContain('4.654 m/s')

    // At max X/Y = 3.2.
    expect(atMax).toContain('1.058 · 1.100 · 1.239 · 1.514 s')
    expect(atMax).toContain('0.289 m (236.6°, R = 0.645 m)')
    expect(atMax).toContain('5.030 m/s')

    // Critical flat finish X/Y = 1.57 and steep no-dip X/Y = 0.8.
    expect(text({ ...lesson.defaults, ratio: 1.57 }, startFraction)).toContain('0.000 m (180.0°, R = 0.500 m)')
    expect(text({ ...lesson.defaults, ratio: 0.8 }, startFraction)).toContain('0.000 m (117.9°')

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
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.2 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.8 * TAU)),
    )
  })

  it('renders a valid ink-on-paper plate with accessible measurements and valid stills', () => {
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
      const svg = renderToStaticMarkup(createElement(BrachistochroneCycloidDiagram, { params, fraction: lesson.inspectionStart ?? 0 }))
      expect(svg).not.toContain('NaN')
      expect(svg).not.toContain('Infinity')
    }
    const defaultSvg = renderToStaticMarkup(
      createElement(BrachistochroneCycloidDiagram, { params: lesson.defaults, fraction: lesson.inspectionStart ?? 0 }),
    )
    expect(defaultSvg).toContain('dips 0.104 m below the finish at θ_end = 215.7°')
    expect(defaultSvg).toContain('finishing in 0.893 s against 0.924 s (circle), 0.984 s (parabola) and 1.174 s (ramp)')
    expect(defaultSvg).toContain('v/sin φ = √(4gR) = 4.654 m/s')
    expect(defaultSvg).toContain('Tautochrone π√(R/g) = 0.745 s')

    const steepSvg = renderToStaticMarkup(
      createElement(BrachistochroneCycloidDiagram, { params: { ...lesson.defaults, ratio: 0.8 }, fraction: 0.5 }),
    )
    expect(steepSvg).toContain('does not dip below the finish')
    expect(steepSvg).toContain('no dip')
  })
})
