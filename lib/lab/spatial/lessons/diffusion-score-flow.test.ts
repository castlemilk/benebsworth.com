import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DiffusionScoreFlowDiagram } from '../../../../components/lab/spatial/diagrams/diffusion-score-flow'
import { GRADUATE_STUDIES } from '../graduate-studies'
import type { SpatialParams } from '../types'
import { START_FRACTION, lesson, stills, toWorld } from './diffusion-score-flow'

const TAU = 2 * Math.PI
const states: SpatialParams[] = [lesson.defaults, ...lesson.presets.map(preset => ({ ...lesson.defaults, ...preset.params }))]
for (const control of lesson.controls) {
  for (const value of [control.min, control.max]) states.push({ ...lesson.defaults, [control.key]: value })
}
const fractions = [0, 0.13, 0.35, 0.63, 0.7, 0.85, 0.999, 1]
const text = (params: SpatialParams, fraction: number) =>
  lesson.readouts(params, fraction).map(item => `${item.label}: ${item.value}`).join('\n')

describe('Score-based diffusion and probability flow ODE lesson contract', () => {
  it('matches the collection entry and names a plate, stops and an entry frame', () => {
    const study = GRADUATE_STUDIES.find(item => item.slug === 'diffusion-score-flow')
    expect(lesson.slug).toBe(study?.slug)
    expect(lesson.blogSlug).toBe(study?.blogSlug)
    expect(lesson.category).toBe('ai')
    expect(lesson.accent).toBe('#7c5cff')
    expect(lesson.diagram).toBe(DiffusionScoreFlowDiagram)
    expect(lesson.controls.length).toBeGreaterThanOrEqual(2)
    expect(lesson.controls.length).toBeLessThanOrEqual(4)
    expect(lesson.presets.length).toBeGreaterThanOrEqual(3)
    expect(lesson.presets.length).toBeLessThanOrEqual(4)
    expect(lesson.stops?.some(stop => stop.fraction === lesson.inspectionStart)).toBe(true)
    expect(lesson.cameraDistance).toBeGreaterThanOrEqual(5)
    expect(lesson.cameraDistance).toBeLessThanOrEqual(12)
  })

  it('keeps defaults and every preset inside the control ranges and on a choice where one exists', () => {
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
    // Critical E2E contract: first non-choice control is a range slider with default < max.
    const firstRange = lesson.controls.find(control => !control.choices)
    expect(firstRange).toBeDefined()
    expect(firstRange?.key).toBe('radius')
    expect(lesson.defaults[firstRange!.key]).toBeLessThan(firstRange!.max)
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
    const startPhase = START_FRACTION * TAU
    expect(JSON.stringify(lesson.build(lesson.defaults, startPhase))).toBe(JSON.stringify(lesson.build(lesson.defaults, startPhase)))
    const heavy = { ...lesson.defaults, radius: 2.2, modes: 4 }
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
      const frame = lesson.build(params, START_FRACTION * TAU)
      const colours = [
        ...frame.lines.map(line => line.color),
        ...(frame.points ?? []).map(point => point.color),
        ...(frame.surfaces ?? []).map(surface => surface.color),
      ]
      for (const color of colours) expect(legend.has(color)).toBe(true)
    }
    const defaultFrame = lesson.build(lesson.defaults, (lesson.inspectionStart ?? 0) * TAU)
    const used = new Set([
      ...defaultFrame.lines.map(line => line.color),
      ...(defaultFrame.points ?? []).map(point => point.color),
      ...(defaultFrame.surfaces ?? []).map(surface => surface.color),
    ])
    for (const entry of lesson.legend) expect(used.has(entry.color)).toBe(true)
  })

  it('reports the worked numbers on entry and responds to the first slider, presets and timeline', () => {
    const start = lesson.inspectionStart ?? 0
    const entry = text(lesson.defaults, start)
    expect(entry).toContain('t = 0.30')
    expect(entry).toContain('+0.496 nats')
    expect(entry).toContain('1.187')
    expect(entry).toContain('95.2%')
    expect(entry).toContain('0.372')
    expect(entry).toContain('0.216')
    expect(entry).toContain('0.0000 (exact)')

    // Moving the first non-choice slider to max at inspectionStart must change both readouts and 3D frame.
    const firstRange = lesson.controls.find(control => !control.choices)!
    const atMax = { ...lesson.defaults, [firstRange.key]: firstRange.max }
    const maxText = text(atMax, start)
    expect(maxText).not.toBe(entry)
    expect(maxText).toContain('1.329')
    expect(maxText).toContain('0.485')
    expect(JSON.stringify(lesson.build(atMax, start * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, start * TAU)))

    for (const params of states) {
      for (const fraction of fractions) {
        const items = lesson.readouts(params, fraction)
        expect(items.length).toBeGreaterThanOrEqual(3)
        expect(items.length).toBeLessThanOrEqual(4)
        for (const item of items) {
          expect(item.label.length).toBeGreaterThan(0)
          expect(item.value.length).toBeGreaterThan(0)
          expect(item.value).not.toContain('NaN')
          expect(item.value).not.toContain('undefined')
        }
      }
    }

    expect(text(lesson.defaults, 0)).toContain('−5.044 nats')
    expect(text(lesson.defaults, 1)).toContain('+∞ (clean data)')
    expect(text({ ...lesson.defaults, guidance: 2.0 }, start)).toContain('4.06 nats')
    expect(text({ ...lesson.defaults, modes: 4 }, start)).toContain('0.936')
    expect(JSON.stringify(lesson.build(lesson.defaults, 0.2 * TAU))).not.toBe(JSON.stringify(lesson.build(lesson.defaults, 0.9 * TAU)))
  })

  it('maps spacetime (x₁, x₂, t) to world space via a right-handed frame with time pointing upward', () => {
    const o = toWorld(0, 0, 0, 1)
    const e1 = toWorld(1, 0, 0, 1).map((v, i) => v - o[i])
    const e2 = toWorld(0, 1, 0, 1).map((v, i) => v - o[i])
    const et = toWorld(0, 0, 1, 1).map((v, i) => v - o[i])
    const det = e1[0] * (e2[1] * et[2] - e2[2] * et[1]) - e1[1] * (e2[0] * et[2] - e2[2] * et[0]) + e1[2] * (e2[0] * et[1] - e2[1] * et[0])
    expect(det).toBeGreaterThan(0)
    expect(et[1]).toBeGreaterThan(0)
  })

  it('renders a plate whose title states exact measurements without NaN or Infinity, for valid stills', () => {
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

    const svg = renderToStaticMarkup(createElement(DiffusionScoreFlowDiagram, { params: lesson.defaults, fraction: START_FRACTION }))
    expect(svg).toContain('Score-based VP diffusion for a 3-mode Gaussian mixture at radius R₀ = 1.50')
    expect(svg).toContain('+0.496 nats')
    expect(svg).toContain('1.187')
    expect(svg).toContain('0.372')
    expect(svg).toContain('0.216')
    expect(svg).not.toContain('NaN')
    expect(svg).not.toContain('Infinity')

    // Verify clean rendering at boundary fractions (t = 0 and t = 1) and all presets.
    for (const params of states) {
      for (const fraction of [0, START_FRACTION, 1]) {
        const markup = renderToStaticMarkup(createElement(DiffusionScoreFlowDiagram, { params, fraction }))
        expect(markup).not.toContain('NaN')
        expect(markup).not.toContain('Infinity')
      }
    }
  })
})
