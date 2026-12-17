import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SoftmaxTemperatureSimplexDiagram } from '../../../../components/lab/spatial/diagrams/softmax-temperature-simplex'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { lesson, stills, toWorld } from './softmax-temperature-simplex'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.13, 0.25, 0.4229, 0.5, 0.75, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Softmax temperature simplex lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'softmax-temperature-simplex')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(SoftmaxTemperatureSimplexDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBe(lesson.controls[0])
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
  })

  it('keeps defaults and every preset inside the control ranges and on valid keys', () => {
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
        expect(vertices.length).toBeGreaterThan(100)
        let extent = 0
        for (const vertex of vertices) {
          for (const value of vertex) extent = Number.isFinite(value) ? Math.max(extent, Math.abs(value)) : Infinity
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
    expect(JSON.stringify(lesson.build(lesson.defaults, Math.PI))).toBe(JSON.stringify(lesson.build(lesson.defaults, Math.PI)))
    const heavy = { ...lesson.defaults, gap1: 0.1, gap2: 2.0, shift: 2 }
    lesson.build(heavy, 1)
    const started = performance.now()
    for (let i = 0; i < 20; i++) {
      const phase = 0.5 + i * 0.25
      lesson.build(heavy, phase)
      lesson.readouts(heavy, phase / TAU)
    }
    expect((performance.now() - started) / 20).toBeLessThan(8)
  })

  it('uses only legend colours, and shows every legend colour in the default frame', () => {
    const legend = new Set(lesson.legend.map(entry => entry.color))
    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const frame = lesson.build(params, fraction * TAU)
        const colors = [
          ...frame.lines.map(line => line.color),
          ...(frame.points ?? []).map(point => point.color),
          ...(frame.surfaces ?? []).map(surface => surface.color),
        ]
        for (const color of colors) expect(legend.has(color)).toBe(true)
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

  it('reports the worked numbers on entry and responds to the first range slider, shift and timeline', () => {
    const start = lesson.inspectionStart ?? 0.5
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('(0.696, 0.210, 0.094) at T = 1.00')
    expect(entry).toContain('0.802 nat (73.0%) · exp H = 2.23')
    expect(entry).toContain('2.362 = ⟨p,z⟩ 1.560 + T·H 0.802')
    expect(entry).toContain('λ₁ = 0.342, λ₂ = 0.121, λ₀ = 0')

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

    // E2E contract: setting FIRST non-choice slider to max changes both readouts and 3D frame.
    const first = lesson.controls.find(control => !control.choices)!
    const atMax = { ...lesson.defaults, [first.key]: first.max }
    expect(text(atMax, start)).not.toBe(entry)
    expect(text(atMax, start)).toContain('(0.974, 0.018, 0.008)')
    expect(text(atMax, start)).toContain('exp H = 1.15')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    // Shift invariance check in readouts: p, entropy/perplexity, and Jacobian unchanged; Φ shifted by +2.
    const shifted = lesson.readouts({ ...lesson.defaults, shift: 2 }, start)
    const base = lesson.readouts(lesson.defaults, start)
    expect(shifted[0].value).toBe(base[0].value)
    expect(shifted[1].value).toBe(base[1].value)
    expect(shifted[3].value).toBe(base[3].value)
    expect(shifted[2].value).toContain('4.362 = ⟨p,z⟩ 3.560 + T·H 0.802')

    // Cold and hot stops.
    expect(text(lesson.defaults, 0)).toContain('exp H = 1.00')
    expect(text(lesson.defaults, 1)).toContain('exp H = 2.99')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, TAU)))
  })

  it('maps probability space to world space by a proper similarity placing e₁ at the top apex', () => {
    const o = toWorld([0, 0, 0])
    const ex = toWorld([1, 0, 0]).map((v, i) => v - o[i])
    const ey = toWorld([0, 1, 0]).map((v, i) => v - o[i])
    const ez = toWorld([0, 0, 1]).map((v, i) => v - o[i])
    const det = ex[0] * (ey[1] * ez[2] - ey[2] * ez[1]) - ex[1] * (ey[0] * ez[2] - ey[2] * ez[0]) + ex[2] * (ey[0] * ez[1] - ey[1] * ez[0])
    expect(det).toBeGreaterThan(0)
    expect(toWorld([1, 0, 0])[1]).toBeGreaterThan(toWorld([0, 1, 0])[1])
    expect(toWorld([1, 0, 0])[1]).toBeGreaterThan(toWorld([0, 0, 1])[1])
  })

  it('renders a valid plate with exact measurements and valid stills metadata', () => {
    const keys = new Set(Object.keys(lesson.defaults))
    expect(stills.length).toBeGreaterThanOrEqual(2)
    expect(stills.some(still => still.kind === 'scene')).toBe(true)
    expect(stills.some(still => still.kind === 'plate')).toBe(true)
    for (const still of stills) {
      for (const key of Object.keys(still.params ?? {})) expect(keys.has(key)).toBe(true)
      expect(still.fraction).toBeGreaterThanOrEqual(0)
      expect(still.fraction).toBeLessThanOrEqual(1)
    }

    const svgDefault = renderToStaticMarkup(createElement(SoftmaxTemperatureSimplexDiagram, { params: lesson.defaults, fraction: 0.5 }))
    expect(svgDefault).toContain('At temperature T = 1.00')
    expect(svgDefault).toContain('p1 = 0.696, p2 = 0.210 and p3 = 0.094')
    expect(svgDefault).toContain('perplexity exp(H) is 2.23')
    expect(svgDefault).toContain('Gibbs free energy is 2.362')
    expect(svgDefault).not.toContain('NaN')
    expect(svgDefault).not.toContain('Infinity')

    const svgNearTie = renderToStaticMarkup(createElement(SoftmaxTemperatureSimplexDiagram, { params: { gap1: 0.1, gap2: 2.0, shift: 0 }, fraction: 0.5 }))
    expect(svgNearTie).toContain('p1 = 0.493, p2 = 0.446 and p3 = 0.060')
    expect(svgNearTie).toContain('perplexity exp(H) is 2.41')
    expect(svgNearTie).not.toContain('NaN')

    for (const params of states) {
      for (const fraction of [0, 0.5, 1]) {
        const markup = renderToStaticMarkup(createElement(SoftmaxTemperatureSimplexDiagram, { params, fraction }))
        expect(markup).not.toContain('NaN')
        expect(markup).not.toContain('Infinity')
      }
    }
  })
})
