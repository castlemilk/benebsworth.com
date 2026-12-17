import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DoubleDescentRidgeDiagram } from '../../../../components/lab/spatial/diagrams/double-descent-ridge'
import { GRADUATE_STUDIES } from '../graduate-studies'
import { START_FRACTION } from '../models/double-descent-ridge'
import type { SpatialParams } from '../types'
import { lesson, stills } from './double-descent-ridge'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) {
    states.push({ ...lesson.defaults, [control.key]: value })
  }
}
const fractions = [0, 0.15, 0.35, START_FRACTION, 0.55, 0.7, 0.9, 1]
const readoutText = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Double descent ridge lesson contract', () => {
  it('matches the collection entry and names a plate, stops, camera distance and entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'double-descent-ridge')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(DoubleDescentRidgeDiagram)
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

    // CRITICAL E2E CONTRACT: first non-choice control is a range slider with default < max,
    // and setting it to max at inspectionStart changes both readouts and the 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange).toBe(lesson.controls[0])
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)

    const start = lesson.inspectionStart ?? 0
    const atMax: SpatialParams = { ...lesson.defaults, [firstRange!.key]: firstRange!.max }
    expect(readoutText(atMax, start)).not.toBe(readoutText(lesson.defaults, start))
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, start * TAU)),
    )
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
          expect(surface.indices.every(i => Number.isInteger(i) && i >= 0 && i < surface.vertices.length)).toBe(true)
        }
        expect(frame.lines.length).toBeLessThanOrEqual(300)
        expect((frame.points ?? []).length).toBeLessThanOrEqual(150)
        const triangles = (frame.surfaces ?? []).reduce((sum, surface) => sum + surface.indices.length / 3, 0)
        expect(triangles).toBeLessThanOrEqual(6000)
      }
    }
  })

  it('is deterministic and fast enough for a smooth 30 fps tick (< 8 ms average)', () => {
    const startPhase = (lesson.inspectionStart ?? 0) * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(
      JSON.stringify(lesson.build(lesson.defaults, startPhase)),
    )
    const heavy: SpatialParams = { gamma: 1.0, logLambda: -4.0, nsr: 1.0 }
    lesson.build(heavy, 0)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const f = i / 19
      lesson.build(heavy, f * TAU)
      lesson.readouts(heavy, f)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours and displays every legend colour in the default entry frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      const frame = lesson.build(params, START_FRACTION * TAU)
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

  it('reports the exact worked numbers on entry and responds cleanly to every control and stop', () => {
    const entry = readoutText(lesson.defaults, START_FRACTION)
    expect(entry).toContain('3.081 r² (Bias² 0.050 + Var 3.031)')
    expect(entry).toContain('λ* = 0.263 → R* = 0.409 r²')
    expect(entry).toContain('[0.025, 2.025] · κ = 82.0')
    expect(entry).toContain('γ = 1.05 → R = 3.081 r²')

    // Overparameterised valley preset
    const valley = readoutText({ gamma: 2.0, logLambda: -3.0, nsr: 0.25 }, START_FRACTION)
    expect(valley).toContain('0.749 r² (Bias² 0.500 + Var 0.249)')
    expect(valley).toContain('λ* = 0.500 → R* = 0.640 r²')

    // Optimal ridge at threshold preset
    const optimal = readoutText({ gamma: 1.0, logLambda: -0.6, nsr: 0.25 }, 0.35)
    expect(optimal).toContain('0.390 r²')
    expect(optimal).toContain('at optimum')
    expect(optimal).toContain('κ = ∞ (singular)')

    // Slider max end γ = 3.5 drops risk back into the overparameterised valley
    const end = readoutText({ ...lesson.defaults, gamma: 3.5 }, START_FRACTION)
    expect(end).toContain('0.814 r² (Bias² 0.714 + Var 0.100)')

    // High-noise contrast preset
    const highNoise = readoutText({ gamma: 2.0, logLambda: -3.0, nsr: 1.0 }, START_FRACTION)
    expect(highNoise).toContain('1.496 r² (Bias² 0.500 + Var 0.996)')

    // Every state and fraction produces 3-4 well-formed non-NaN readouts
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

    // Scrubbing timeline changes both readouts and 3D scene
    expect(readoutText(lesson.defaults, 0.15)).not.toBe(readoutText(lesson.defaults, 0.7))
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.15 * TAU))).not.toBe(
      JSON.stringify(lesson.build(lesson.defaults, 0.7 * TAU)),
    )
  })

  it('renders a clean ink-on-paper SVG plate without NaN and declares valid stills', () => {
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
        const svg = renderToStaticMarkup(createElement(DoubleDescentRidgeDiagram, { params, fraction }))
        expect(svg).not.toContain('NaN')
        expect(svg).not.toContain('Infinity')
      }
    }

    const entrySvg = renderToStaticMarkup(
      createElement(DoubleDescentRidgeDiagram, { params: lesson.defaults, fraction: START_FRACTION }),
    )
    expect(entrySvg).toContain('At aspect ratio γ = 1.05')
    expect(entrySvg).toContain('excess test risk is 3.081 r²')
    expect(entrySvg).toContain('Bias² 0.050 + Variance 3.031')
    expect(entrySvg).toContain('0.409 r² at optimal ridge λ* = 0.263')
    expect(entrySvg).toContain('[0.025, 2.025]')
  })
})
